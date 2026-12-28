import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import {categoryExpr,categoryKey,categoryLabel} from './categories.js';
import {renderTableExport,exportLimit} from '../common-export/table-export.js';
import { cashId, cashText } from './operations.js';
import {accountedExpr,accountingJoin,accountingAllowedExpr,accountingVersionExpr} from './accounting.js';

// GET accepts repeated creatorIds; a comma-separated value also works. Exports reuse the predicate.
const creatorIds=z.union([z.string(),z.array(z.string())]).transform(value=>(Array.isArray(value)?value:[value]).flatMap(v=>v.split(',')))
 .pipe(z.array(cashId).min(1).max(100).refine(ids=>new Set(ids).size===ids.length));
const starredFilter=z.union([z.boolean(),z.enum(['true','false'])]).transform(value=>value===true||value==='true');
const voucherFilters=z.strictObject({
  accountId: cashId.optional(), q: cashText(80).optional(),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  direction: z.enum(['receipt','expense']).optional(),
  status:z.enum(['POSTED','CANCELLED']).optional(),
  categories:z.string().max(4000).transform(v=>v.split(',')).pipe(z.array(categoryKey).max(50)).optional(),
  creatorIds:creatorIds.optional(), note:cashText(80).optional(), starred:starredFilter.optional(), accounted:starredFilter.optional(), otherPartyId:cashId.optional(),
});
export const voucherQuery=voucherFilters.extend({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine(q => !(q.from && q.to && q.from > q.to));

type Row = { id: string; accountId: string; accountName: string; code: string; amountVnd: string; postedAt: Date;
  sourceKind: string; sourceId: string; sourceCode: string | null; note: string | null;
  counterparty: string | null; categoryId:string;categoryName:string|null; cancelled: boolean; hasAccountSnapshot: boolean; createdBy: string; creatorName: string; starred: boolean; metadataVersion: number; otherPartyId:string|null; accounted:boolean; accountingVersion:number; canEditAccounting:boolean };
type Totals = { openingVnd: string; receivedVnd: string; paidVnd: string; balanceVnd: string };
const noteExpr=sql`case when metadata.document_id is not null then metadata.note else e.note end`;
const starExpr=(actor:string)=>sql`exists(select 1 from sales_list_stars star where star.user_id=${actor} and star.directory='CASHBOOK' and star.document_id=e.id)`;
const cancelledExpr=sql`exists(select 1 from cashbook_cash_entries reversal where reversal.reverses_id=e.id)`;
const select = (actor:string)=>sql`e.id,e.account_id as "accountId",coalesce(e.account_name_snapshot,a.name) as "accountName",e.code,e.amount_vnd::text as "amountVnd",
  e.posted_at as "postedAt", coalesce(e.entry_kind,case when i.id is not null then 'POS_INVOICE' when s.id is not null then 'POS_RETURN'
  else 'PURCHASE_RECEIPT' end) as "sourceKind",coalesce(i.id,s.id,p.id,e.transfer_id,e.booking_id,e.reverses_id,shipment.id,debt.id,dr.id,e.customer_debt_receipt_id,di.id,q.id,e.id) as "sourceId",
  coalesce(i.code,s.code,p.code,b.code,original.code,shipment.code,debt.code,dr.code,di.code,q.code,case when e.customer_debt_receipt_id is not null then e.code end) as "sourceCode",${noteExpr} as note,e.counterparty,e.other_party_id as "otherPartyId",${accountedExpr} as accounted,${accountingVersionExpr} as "accountingVersion",(${accountingAllowedExpr} and not ${cancelledExpr}) as "canEditAccounting",${categoryExpr} as "categoryId",c.name as "categoryName",
  ${cancelledExpr} as cancelled,
  e.account_name_snapshot is not null as "hasAccountSnapshot",e.created_by as "createdBy",creator.display_name as "creatorName",
  ${starExpr(actor)} as starred,coalesce(metadata.version,0) as "metadataVersion"`;
const joins = sql`from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
  left join sales_pos_invoices i on i.id=e.invoice_id left join sales_pos_returns s on s.id=e.return_id
  left join purchase_receipts p on p.id=e.purchase_receipt_id left join bookings b on b.id=e.booking_id left join cashbook_cash_entries original on original.id=e.reverses_id
  left join delivery_cod_allocations cod on cod.id=e.delivery_cod_id left join shipments shipment on shipment.id=cod.shipment_id
  left join supplier_debt_operations debt on debt.id=e.supplier_debt_operation_id
  left join delivery_sales_returns dr on dr.id=e.delivery_sales_return_id left join quick_sales_returns q on q.id=e.quick_return_id
  left join cashbook_categories c on c.id=e.category_id
  ${accountingJoin}
  left join delivery_invoice_payments dp on dp.id=e.delivery_invoice_payment_id left join delivery_invoices di on di.id=dp.invoice_id
  join users creator on creator.id=e.created_by
  left join sales_document_metadata metadata on metadata.directory='CASHBOOK' and metadata.document_id=e.id`;
const dto = (row: Row) => ({ ...row, categoryName:categoryLabel(row.categoryId,row.categoryName), postedAt: row.postedAt.toISOString() });

function bounds(query:z.infer<typeof voucherFilters>,actor:string){
    const lower = query.from ? new Date(query.from + 'T00:00:00+07:00') : null;
    const upper = query.to ? new Date(new Date(query.to + 'T00:00:00+07:00').getTime() + 86_400_000) : null;
    const account = query.accountId ?? null;
    const filter = sql`where (${account}::uuid is null or e.account_id=${account})
      and (${lower}::timestamptz is null or e.posted_at>=${lower})
      and (${upper}::timestamptz is null or e.posted_at<${upper})
      and (${query.direction ?? null}::text is null or (e.amount_vnd>0)=(${query.direction ?? null}::text='receipt'))
      and (${query.q?sql`strpos(lower(e.code),lower(${query.q}))>0`:sql`true`})
      and (${query.categories?.length?sql`${categoryExpr}=any(${query.categories}::text[])`:sql`true`})
      and (${query.creatorIds?.length?sql`e.created_by=any(${query.creatorIds}::uuid[])`:sql`true`})
      and (${query.note?sql`strpos(lower(coalesce(${noteExpr},'')),lower(${query.note}))>0`:sql`true`})
      and (${query.starred===undefined?sql`true`:sql`${starExpr(actor)}=${query.starred}`})
      and (${query.accounted===undefined?sql`true`:sql`${accountedExpr}=${query.accounted}`})
      and (${query.otherPartyId?sql`e.other_party_id=${query.otherPartyId}`:sql`true`})
      and (${query.status===undefined?sql`true`:sql`(${cancelledExpr} or e.reverses_id is not null)=${query.status==='CANCELLED'}`})`;
    return {lower,upper,account,filter};
}
export async function listCashVouchers(db:Kysely<Schema>,actor:string,query:z.infer<typeof voucherQuery>){
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
 const {lower,upper,account,filter}=bounds(query,actor);
 // The predicate uses the entry itself (and metadata only for note search).
 // Account/user references are non-null foreign keys; all other detail joins are
 // optional one-to-one references. Resolve these only after selecting the page.
 await sql`set local jit=off`.execute(trx);
 const filterSource=sql`from cashbook_cash_entries e ${query.accounted===undefined?sql``:accountingJoin} ${query.note?sql`left join sales_document_metadata metadata on metadata.directory='CASHBOOK' and metadata.document_id=e.id`:sql``}`;
 const {rows:keys}=await sql<{id:string}>`select e.id ${filterSource} ${filter} order by e.posted_at desc,e.id desc limit ${query.pageSize}
    offset ${(query.page-1)*query.pageSize}`.execute(trx);
 const [rows,totals,funds,filtered,creators] = await Promise.all([
      keys.length?sql<Row>`select ${select(actor)} ${joins} where e.id=any(${keys.map(k=>k.id)}::uuid[]) order by e.posted_at desc,e.id desc`.execute(trx):{rows:[]},
      sql<Totals>`select
        coalesce(sum(e.amount_vnd) filter(where e.posted_at<${lower}::timestamptz),0)::text as "openingVnd",
        coalesce(sum(e.amount_vnd) filter(where (${lower}::timestamptz is null or e.posted_at>=${lower})
          and coalesce(o.amount_vnd,e.amount_vnd)>0 and (${account}::uuid is not null or coalesce(e.transfer_id,o.transfer_id) is null)),0)::text as "receivedVnd",
        coalesce(-sum(e.amount_vnd) filter(where (${lower}::timestamptz is null or e.posted_at>=${lower})
          and coalesce(o.amount_vnd,e.amount_vnd)<0 and (${account}::uuid is not null or coalesce(e.transfer_id,o.transfer_id) is null)),0)::text as "paidVnd",
        coalesce(sum(e.amount_vnd),0)::text as "balanceVnd"
        from cashbook_cash_entries e left join cashbook_cash_entries o on o.id=e.reverses_id
        where (${account}::uuid is null or e.account_id=${account}) and
          (${upper}::timestamptz is null or e.posted_at<${upper})`.execute(trx),
      sql<{ id: string; name: string; kind: 'CASH' | 'BANK'; active: boolean; currentCash:boolean }>`
        select a.id,a.name,a.kind,a.active,(a.kind='CASH' and a.active and coalesce(w.active,false)) as "currentCash"
        from cashbook_cash_accounts a left join warehouses w on w.id=a.warehouse_id order by a.kind,a.name,a.id`.execute(trx),
      // For the filtered result the original and reversal of a cancelled entry are not counted;
      // the account KPIs above retain the full signed ledger and are independent of the filters.
      sql<{total:number;receivedVnd:string;paidVnd:string;netVnd:string}>`select count(*)::int as total,
        coalesce(sum(e.amount_vnd) filter(where e.amount_vnd>0 and reversal.id is null and e.reverses_id is null),0)::text as "receivedVnd",
        coalesce(-sum(e.amount_vnd) filter(where e.amount_vnd<0 and reversal.id is null and e.reverses_id is null),0)::text as "paidVnd",
        coalesce(sum(e.amount_vnd) filter(where reversal.id is null and e.reverses_id is null),0)::text as "netVnd"
        ${filterSource} left join cashbook_cash_entries reversal on reversal.reverses_id=e.id ${filter}`.execute(trx),
      sql<{id:string;name:string;active:boolean}>`select u.id,u.display_name as name,u.active from users u
        where exists(select 1 from cashbook_cash_entries e where e.created_by=u.id) order by name,u.id`.execute(trx),
    ]);
    const {total,...filteredTotals}=filtered.rows[0]!;
    return { items: rows.rows.map(dto), total, page: query.page, pageSize: query.pageSize,
      totals: totals.rows[0]!, funds: funds.rows.map(fund=>({id:fund.id,name:fund.name,kind:fund.kind,active:fund.active})), defaultCashAccountId:funds.rows.find(fund=>fund.currentCash)?.id??null, filteredTotals, creators:creators.rows };
  });
}

const orderedVoucherFilters=voucherFilters.refine(x=>!(x.from&&x.to&&x.from>x.to));
export const cashExportInput=z.discriminatedUnion('scope',[
 z.strictObject({scope:z.literal('selected'),format:z.enum(['xlsx','csv']),ids:z.array(cashId).min(1).max(5000).refine(x=>new Set(x).size===x.length),filters:orderedVoucherFilters.optional()}),
 z.strictObject({scope:z.literal('filtered'),format:z.enum(['xlsx','csv']),filters:orderedVoucherFilters})
]);
const exportBatch=1000;
export async function exportCashVouchers(db:Kysely<Schema>,actor:string,input:z.infer<typeof cashExportInput>){
 const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
 const where=sql`${bounds(input.filters??{},actor).filter} ${input.scope==='selected'?sql`and e.id=any(${input.ids}::uuid[])`:sql``}`;
 // Read through a cursor: parsing 50,000 rows at once would hold up POS requests in the same process.
 await sql`set local cursor_tuple_fraction=1`.execute(trx);
 await sql`declare cash_export no scroll cursor for select ${select(actor)} ${joins} ${where} order by e.posted_at desc,e.id desc limit ${exportLimit+1}`.execute(trx);
 const rows:Row[]=[];
 for(;;){
  const {rows:batch}=await sql<Row>`fetch forward ${sql.raw(String(exportBatch))} from cash_export`.execute(trx);
  rows.push(...batch);
  if(batch.length<exportBatch)break;
 }
 if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng.');
 if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'CASH_SELECTION_CHANGED','Danh sách phiếu đã thay đổi.');
 return rows;
 });
 const file=await renderTableExport(input.format,['Mã phiếu','Quỹ','Thời gian','Loại thu chi','Giá trị VND','Trạng thái','Mã nguồn','Người nộp/nhận','Diễn giải','Hạch toán KQKD'],rows.map(r=>[r.code,r.accountName,r.postedAt,categoryLabel(r.categoryId,r.categoryName),r.amountVnd,r.cancelled?'Đã hủy':r.sourceKind==='REVERSAL'?'Phiếu đảo':'Đã ghi',r.sourceCode,r.counterparty,r.note,r.accounted?'Có':'Không']),'Sổ quỹ',{textColumns:[0,6],decimalAmountColumns:[4],numericCsv:true});
 await db.insertInto('audit_logs').values({actor_id:actor,entity_id:actor,action:'cashbook.export',details:JSON.stringify({scope:input.scope,count:rows.length,format:input.format})}).execute();
 return {...file,name:'SoQuy.'+input.format};
}
export async function readCashVoucher(db: Kysely<Schema>, actor:string, id: string) {
  const { rows: [row] } = await sql<Row>`select ${select(actor)} ${joins} where e.id=${id}`.execute(db);
  if (!row) throw new Problem(404,'CASH_VOUCHER_NOT_FOUND','Không tìm thấy phiếu.');
  return dto(row);
}
