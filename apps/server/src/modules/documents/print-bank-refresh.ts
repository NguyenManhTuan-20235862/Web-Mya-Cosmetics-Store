import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import type {PrintKind} from './print-pdf.js';

export const printBankRefreshBatch=12;
type InvoiceKind='POS_INVOICE'|'DELIVERY_INVOICE';

/**
 * Only one refresh worker per schema. No bank-setting row lock during capture:
 * a simultaneous bank switch resets generation and cursor, and this batch
 * cannot advance the new generation. Each immutable revision uses the actual
 * financial capture function and its source advisory lock.
 */
export async function processPrintBankRefresh(db:Kysely<Schema>){
 return db.transaction().execute(async trx=>{
   const {rows:[lease]}=await sql<{locked:boolean}>`select pg_try_advisory_xact_lock(hashtextextended('print-bank-refresh:'||current_schema(),0)) locked`.execute(trx);
   if(!lease?.locked)return 0;
   const state=await trx.selectFrom('print_bank_refresh').select(['generation','cursor_kind','cursor_source_id'])
     .where('id','=',true).where(eb=>eb.or([eb('pending','=',true),eb('completed_at','is',null),
       eb('completed_at','<=',sql<Date>`now()-interval '1 minute'`)]))
     .executeTakeFirst();
   if(!state)return 0;
   // A periodic pass catches a new source captured by a transaction that started
   // just before a bank switch but committed after the cursor had passed it.
   const {rows}=await sql<{kind:InvoiceKind;source_id:string}>`
     select d.kind,d.source_id
     from print_documents d cross join print_bank_refresh r
     where r.id and d.kind in ('POS_INVOICE','DELIVERY_INVOICE') and d.format='A4'
       and (jsonb_typeof(d.snapshot->'bank')='object' or print_bank_snapshot_receivable(d.kind,d.snapshot))
       and (${state.cursor_kind}::text is null or (d.kind,d.source_id)>(${state.cursor_kind}::text,${state.cursor_source_id}::uuid))
       and not print_bank_snapshot_matches(d.kind,d.snapshot,r.destination)
       and not exists(select 1 from print_documents newer where newer.kind=d.kind
         and newer.source_id=d.source_id and newer.source_version>d.source_version)
     order by d.kind,d.source_id limit ${printBankRefreshBatch}
   `.execute(trx);
   for(const row of rows){
     // Match capture_print_snapshot's existing source lock. Do not wait behind
     // a financial transaction (or hold an earlier source while waiting on a
     // later one). A skipped source is retried by the periodic pass.
     const {rows:[sourceLease]}=await sql<{locked:boolean}>`select pg_try_advisory_xact_lock(hashtextextended(${row.kind+':'+row.source_id},0)) locked`.execute(trx);
     if(sourceLease?.locked)await sql`select capture_print_snapshot(${row.kind},${row.source_id})`.execute(trx);
   }
   const more=rows.length===printBankRefreshBatch;
   const tail=more?rows.at(-1):undefined;
   await trx.updateTable('print_bank_refresh').set({
     pending:more,cursor_kind:tail?.kind??null,cursor_source_id:tail?.source_id??null,
     ...(!more?{completed_at:sql<Date>`now()`}:{}),
   }).where('id','=',true).where('generation','=',state.generation).execute();
   return rows.length;
 });
}

// Return current source formats only, with an effective pending status if the
// immutable current snapshot points to the old payment destination. Do not
// expose bank details or fabricate a new source version.
export async function currentPrintSource(db:Kysely<Schema>,kind:PrintKind,sourceId:string){
 const {rows}=await sql<{id:string;format:'A4'|'K80';status:'PENDING'|'RUNNING'|'READY'|'FAILED';sourceVersion:number}>`
   select d.id,d.format,case when not print_bank_snapshot_matches(d.kind,d.snapshot,
     (select destination from print_bank_refresh where id)) then 'PENDING' else d.status end status,
     d.source_version as "sourceVersion"
   from print_documents d
   where d.kind=${kind} and d.source_id=${sourceId}
     and d.source_version=(select max(p.source_version) from print_documents p where p.kind=d.kind and p.source_id=d.source_id)
   order by d.format
 `.execute(db);
 return rows;
}

export async function requireCurrentPrint(db:Kysely<Schema>,id:string){
 const {rows:[state]}=await sql<{superseded:boolean;bankStale:boolean}>`
   select exists(select 1 from print_documents newer where newer.kind=d.kind
       and newer.source_id=d.source_id and newer.source_version>d.source_version) superseded,
     not print_bank_snapshot_matches(d.kind,d.snapshot,(select destination from print_bank_refresh where id)) as "bankStale"
   from print_documents d where d.id=${id}
 `.execute(db);
 if(!state)throw new Problem(404,'PRINT_NOT_FOUND','Không tìm thấy bản in.');
 if(state.superseded)throw new Problem(409,'PRINT_SUPERSEDED','Bản in đã có phiên bản mới. Hãy mở bản mới nhất.');
 if(state.bankStale)throw new Problem(409,'PRINT_SUPERSEDED','Đang cập nhật tài khoản nhận tiền của bản in. Hãy mở lại bản mới nhất.');
}
