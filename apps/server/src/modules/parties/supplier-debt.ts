import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { auditCash, cashId, cashOperation, cashReason, nonzeroVnd } from '../cashbook/operations.js';
import { assertCanSpend, lockCashFunds } from '../cashbook/workflow.js';

const kinds = ['RECEIPT','RETURN','PAYMENT','ADJUSTMENT','DISCOUNT','REFUND','REVERSAL'] as const;
export const supplierDebtQuery = z.strictObject({ kind: z.enum(kinds).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1) });
const common = {requestId:cashId,amountVnd:nonzeroVnd,expectedDebtVnd:z.string().regex(/^-?\d{1,24}$/u),reason:cashReason,confirmed:z.literal(true)};
export const supplierDebtInput = z.discriminatedUnion('kind', [
  z.strictObject({...common,kind:z.literal('PAYMENT'),accountId:cashId}),
  z.strictObject({...common,kind:z.literal('ADJUSTMENT'),direction:z.enum(['increase','decrease'])}),
  z.strictObject({...common,kind:z.literal('DISCOUNT')}),
  z.strictObject({...common,kind:z.literal('REFUND'),accountId:cashId,purchaseReturnId:cashId}),
]);
type Row = {id:string;kind:string;sourceId:string;sourceCode:string;cashEntryId:string|null;amountVnd:string;balanceVnd:string;
  postedAt:Date;reason:string|null;actorId:string;voidable:boolean;cancelled:boolean};
type Summary = {debtVnd:string;grossVnd:string;netVnd:string;openingVerified:boolean;legacyUnverified:boolean};
export async function supplierDebtBalance(db:Kysely<Schema>,id:string) {
  const {rows:[r]}=await sql<{amount:string}>`select coalesce(sum(amount_vnd),0)::text as amount from supplier_debt_ledger where supplier_id=${id}`.execute(db);
  return BigInt(r!.amount);
}
async function summary(db:Kysely<Schema>,id:string):Promise<Summary> {
  const {rows:[s]}=await sql<Summary>`
    select coalesce(sum(l.amount_vnd),0)::text as "debtVnd",
      (select coalesce(sum(case when d.snapshot->>'totalMinor' ~ '^[0-9]{1,18}$' then (d.snapshot->>'totalMinor')::numeric else 0 end),0)
       from purchase_receipts p join documents d on d.receipt_id=p.id where p.supplier_id=${id} and p.status='COMPLETED')::text as "grossVnd",
      false as "openingVerified",
      exists(select 1 from purchase_receipts p where p.supplier_id=${id} and p.status='COMPLETED'
        and (p.posting_operation_id is null or not exists(select 1 from documents d where d.receipt_id=p.id and d.snapshot->>'totalMinor' ~ '^[0-9]{1,18}$'))) as "legacyUnverified",
      '0' as "netVnd" from supplier_debt_ledger l where l.supplier_id=${id}
  `.execute(db);
  const {rows:[r]}=await sql<{returns:string}>`select coalesce(sum(total_minor),0)::text as returns from purchase_returns where supplier_id=${id} and status='RETURNED'`.execute(db);
  return {...s!,netVnd:(BigInt(s!.grossVnd)-BigInt(r!.returns)).toString()};
}
export async function listSupplierDebt(db:Kysely<Schema>,id:string,input:z.infer<typeof supplierDebtQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    if(!await trx.selectFrom('suppliers').select('id').where('id','=',id).executeTakeFirst())throw new Problem(404,'SUPPLIER_NOT_FOUND','Không tìm thấy nhà cung cấp.');
    const [state,ledger,funds,refunds]=await Promise.all([summary(trx,id),sql<Row>`
      with running as (select *,sum(amount_vnd) over(order by posted_at,event_order,id rows unbounded preceding) as balance
        from supplier_debt_ledger where supplier_id=${id})
      select id,kind,source_id as "sourceId",source_code as "sourceCode",cash_entry_id as "cashEntryId",
        amount_vnd::text as "amountVnd",balance::text as "balanceVnd",posted_at as "postedAt",reason,actor_id as "actorId",
        exists(select 1 from supplier_debt_operations d where d.id=running.id and d.kind='PAYMENT' and not exists(select 1 from supplier_debt_operations rev where rev.reverses_id=d.id)) as voidable,
        exists(select 1 from supplier_debt_operations rev where rev.reverses_id=running.id) as cancelled
      from running where (${input.kind??null}::text is null or kind=${input.kind??null})
      order by posted_at desc,event_order desc,id desc limit 21 offset ${(input.page-1)*20}`.execute(trx),
      sql<{id:string;name:string;kind:'CASH'|'BANK'}>`select id,name,kind from cashbook_cash_accounts where active order by kind,name,id`.execute(trx),
      sql<{id:string;code:string;remainingVnd:string}>`select r.id,r.code,(-d.amount_vnd-coalesce(sum(o.amount_vnd),0))::text as "remainingVnd"
        from supplier_purchase_return_debt_entries d join purchase_returns r on r.id=d.return_id
        left join supplier_debt_operations o on o.purchase_return_id=r.id and o.kind in ('REFUND','REVERSAL')
        where d.supplier_id=${id} and r.status='RETURNED' group by r.id,r.code,d.amount_vnd
        having -d.amount_vnd>coalesce(sum(o.amount_vnd),0) order by r.completed_at desc,r.id`.execute(trx)]);
    return {...state,items:ledger.rows.slice(0,20).map(row=>({...row,postedAt:row.postedAt.toISOString()})),hasNext:ledger.rows.length>20,funds:funds.rows,refundSources:refunds.rows};
  });
}
export function postSupplierDebt(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof supplierDebtInput>) {
  return cashOperation(db,actor,'supplier.debt',input.requestId,{id,...input},async trx=>{
    // Same lock order as purchase posting: cash fund first, then supplier.
    const fund=(input.kind==='PAYMENT'||input.kind==='REFUND')?(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!:undefined;
    const supplier=await trx.selectFrom('suppliers').select(['id','name']).where('id','=',id).forUpdate().executeTakeFirst();
    if(!supplier)throw new Problem(404,'SUPPLIER_NOT_FOUND','Không tìm thấy nhà cung cấp.');
    const before=await supplierDebtBalance(trx,id);
    if(before!==BigInt(input.expectedDebtVnd))throw new Problem(409,'SUPPLIER_DEBT_CHANGED','Công nợ đã thay đổi. Hãy tải lại và xác nhận lại.');
    const amount=BigInt(input.amountVnd);
    const delta=input.kind==='REFUND'||(input.kind==='ADJUSTMENT'&&input.direction==='increase')?amount:-amount;
    if(input.kind==='REFUND'){
      if(before>=0n||amount>-before)throw new Problem(422,'SUPPLIER_REFUND_EXCEEDS_CREDIT','Tiền hoàn không vượt khoản NCC nợ lại.');
      const {rows:[source]}=await sql<{remaining:string}>`select (-d.amount_vnd-coalesce(sum(o.amount_vnd),0))::text as remaining
        from supplier_purchase_return_debt_entries d join purchase_returns r on r.id=d.return_id
        left join supplier_debt_operations o on o.purchase_return_id=r.id and o.kind in ('REFUND','REVERSAL')
        where r.id=${input.purchaseReturnId} and d.supplier_id=${id} and r.status='RETURNED' group by d.amount_vnd`.execute(trx);
      if(!source||amount>BigInt(source.remaining))throw new Problem(422,'SUPPLIER_REFUND_SOURCE_INVALID','Phiếu trả không thuộc NCC hoặc tiền hoàn vượt giá trị còn lại.');
    }
    if(delta<0n&&(before<=0n||-delta>before))throw new Problem(422,'SUPPLIER_DEBT_EXCEEDS_BALANCE','Số tiền giảm không vượt quá nợ hiện tại.');
    if(input.kind==='ADJUSTMENT'&&before<0n)throw new Problem(422,'SUPPLIER_NEGATIVE_DEBT','Chưa hỗ trợ điều chỉnh khi nhà cung cấp còn phải hoàn tiền.');
    if(fund&&input.kind==='PAYMENT')await assertCanSpend(trx,fund.id,amount);
    const at=new Date(),code=await nextDocumentCode(trx,'NCD');
    const {rows:[op]}=await sql<{id:string}>`insert into supplier_debt_operations(supplier_id,code,kind,amount_vnd,actor_id,posted_at,reason,account_id,purchase_return_id)
      values(${id},${code},${input.kind},${delta.toString()},${actor},${at},${input.reason},${fund?.id??null},${input.kind==='REFUND'?input.purchaseReturnId:null}) returning id`.execute(trx);
    let cashEntryId:string|null=null;
    if(fund){
      const voucherCode=await nextDocumentCode(trx,input.kind==='REFUND'?'PT':'PC');
      const {rows:[voucher]}=await sql<{id:string}>`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,
        account_name_snapshot,note,counterparty,supplier_debt_operation_id)
        values(${fund.id},${voucherCode},${delta.toString()},${actor},${at},${input.kind==='REFUND'?'SUPPLIER_REFUND':'SUPPLIER_PAYMENT'},${fund.name},${input.reason},${supplier.name},${op!.id}) returning id`.execute(trx);
      cashEntryId=voucher!.id;
    }
    await auditCash(trx,actor,'supplier.debt.post',op!.id,{supplierId:id,code,kind:input.kind,before:before.toString(),after:(before+delta).toString(),cashEntryId});
    return {id:op!.id,code,balanceVnd:(before+delta).toString(),cashEntryId};
  });
}

export const supplierFinanceQuery=z.strictObject({q:z.string().max(100).optional(),notes:z.string().max(100).optional(),
  groupId:cashId.optional(),page:z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize:z.coerce.number().int().min(1).max(100).default(20),from:z.iso.date().optional(),to:z.iso.date().optional()})
  .refine(value=>!value.from||!value.to||value.from<=value.to);
export async function supplierFinance(db:Kysely<Schema>,q:z.infer<typeof supplierFinanceQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const base=sql`with filtered as (
      select id,created_at from suppliers s where
      (${q.groupId??null}::uuid is null or s.group_id=${q.groupId??null})
      and (${q.notes??''}='' or strpos(lower(coalesce(s.notes,'')),lower(${q.notes??''}))>0)
      and (${q.q??''}='' or strpos(lower(s.name),lower(${q.q??''}))>0 or strpos(lower(coalesce(s.code,'')),lower(${q.q??''}))>0 or strpos(coalesce(s.phone,''),${q.q??''})>0)
    ), purchases as (
      select p.supplier_id,sum(case when d.snapshot->>'totalMinor' ~ '^[0-9]{1,18}$' then (d.snapshot->>'totalMinor')::numeric else 0 end) as gross
      from purchase_receipts p join filtered f on f.id=p.supplier_id left join documents d on d.receipt_id=p.id
      where p.status='COMPLETED' and (${q.from??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date>=${q.from??null}::date)
      and (${q.to??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date<=${q.to??null}::date) group by p.supplier_id
    ), returns as (
      select p.supplier_id,sum(p.total_minor) as returned from purchase_returns p join filtered f on f.id=p.supplier_id where p.status='RETURNED'
      and (${q.from??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date>=${q.from??null}::date)
      and (${q.to??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date<=${q.to??null}::date) group by p.supplier_id
    ), debt as (select l.supplier_id,sum(l.amount_vnd) as debt from supplier_debt_ledger l join filtered f on f.id=l.supplier_id group by l.supplier_id),
    totals as (select f.id,f.created_at,coalesce(p.gross,0) gross,coalesce(p.gross,0)-coalesce(r.returned,0) net,coalesce(d.debt,0) debt
      from filtered f left join purchases p on p.supplier_id=f.id left join returns r on r.supplier_id=f.id left join debt d on d.supplier_id=f.id)`;
    const [items,total]=await Promise.all([
      sql<{id:string;grossVnd:string;netVnd:string;debtVnd:string}>`${base} select id,gross::text as "grossVnd",net::text as "netVnd",debt::text as "debtVnd"
        from totals order by created_at desc nulls last,id desc limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx),
      sql<{grossVnd:string;netVnd:string;debtVnd:string}>`${base} select coalesce(sum(gross),0)::text as "grossVnd",coalesce(sum(net),0)::text as "netVnd",coalesce(sum(debt),0)::text as "debtVnd" from totals`.execute(trx)
    ]);
    return {items:items.rows,totals:total.rows[0]!,openingVerified:false};
  });
}
