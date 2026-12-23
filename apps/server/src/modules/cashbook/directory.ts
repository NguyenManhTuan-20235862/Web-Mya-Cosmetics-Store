import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import {categoryExpr,categoryKey,categoryLabel} from './categories.js';
import {renderTableExport,exportLimit} from '../common-export/table-export.js';
import { cashId, cashText } from './operations.js';

const voucherFilters=z.strictObject({
  accountId: cashId.optional(), q: cashText(80).optional(),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  direction: z.enum(['receipt','expense']).optional(),
  categories:z.string().max(4000).transform(v=>v.split(',')).pipe(z.array(categoryKey).max(50)).optional(),
});
export const voucherQuery=voucherFilters.extend({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine(q => !(q.from && q.to && q.from > q.to));

type Row = { id: string; accountId: string; accountName: string; code: string; amountVnd: string; postedAt: Date;
  sourceKind: string; sourceId: string; sourceCode: string | null; note: string | null;
  counterparty: string | null; categoryId:string;categoryName:string|null; cancelled: boolean; hasAccountSnapshot: boolean };
type Totals = { openingVnd: string; receivedVnd: string; paidVnd: string; balanceVnd: string };
const select = sql`e.id,e.account_id as "accountId",coalesce(e.account_name_snapshot,a.name) as "accountName",e.code,e.amount_vnd::text as "amountVnd",
  e.posted_at as "postedAt", coalesce(e.entry_kind,case when i.id is not null then 'POS_INVOICE' when s.id is not null then 'POS_RETURN'
  else 'PURCHASE_RECEIPT' end) as "sourceKind",coalesce(i.id,s.id,p.id,e.transfer_id,e.booking_id,e.reverses_id,shipment.id,debt.id,dr.id,e.customer_debt_receipt_id,di.id,e.id) as "sourceId",
  coalesce(i.code,s.code,p.code,b.code,original.code,shipment.code,debt.code,dr.code,di.code,case when e.customer_debt_receipt_id is not null then e.code end) as "sourceCode",e.note,e.counterparty,${categoryExpr} as "categoryId",c.name as "categoryName",
  exists(select 1 from cashbook_cash_entries reversal where reversal.reverses_id=e.id) as cancelled,
  e.account_name_snapshot is not null as "hasAccountSnapshot"`;
const joins = sql`from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
  left join sales_pos_invoices i on i.id=e.invoice_id left join sales_pos_returns s on s.id=e.return_id
  left join purchase_receipts p on p.id=e.purchase_receipt_id left join bookings b on b.id=e.booking_id left join cashbook_cash_entries original on original.id=e.reverses_id
  left join delivery_cod_allocations cod on cod.id=e.delivery_cod_id left join shipments shipment on shipment.id=cod.shipment_id
  left join supplier_debt_operations debt on debt.id=e.supplier_debt_operation_id
  left join delivery_sales_returns dr on dr.id=e.delivery_sales_return_id
  left join cashbook_categories c on c.id=e.category_id
  left join delivery_invoice_payments dp on dp.id=e.delivery_invoice_payment_id left join delivery_invoices di on di.id=dp.invoice_id`;
const dto = (row: Row) => ({ ...row, categoryName:categoryLabel(row.categoryId,row.categoryName), postedAt: row.postedAt.toISOString() });

function bounds(query:z.infer<typeof voucherFilters>){
    const lower = query.from ? new Date(query.from + 'T00:00:00+07:00') : null;
    const upper = query.to ? new Date(new Date(query.to + 'T00:00:00+07:00').getTime() + 86_400_000) : null;
    const account = query.accountId ?? null;
    const filter = sql`where (${account}::uuid is null or e.account_id=${account})
      and (${lower}::timestamptz is null or e.posted_at>=${lower})
      and (${upper}::timestamptz is null or e.posted_at<${upper})
      and (${query.direction ?? null}::text is null or (e.amount_vnd>0)=(${query.direction ?? null}::text='receipt'))
      and strpos(lower(e.code),lower(${query.q ?? ''}))>0
      and (${query.categories?.length?sql`${categoryExpr}=any(${query.categories}::text[])`:sql`true`})`;
    return {lower,upper,account,filter};
}
export async function listCashVouchers(db:Kysely<Schema>,query:z.infer<typeof voucherQuery>){
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
 const {lower,upper,account,filter}=bounds(query);
 const [rows,count,totals,funds] = await Promise.all([
      sql<Row>`select ${select} ${joins} ${filter} order by e.posted_at desc,e.id desc limit ${query.pageSize}
        offset ${(query.page-1)*query.pageSize}`.execute(trx),
      sql<{ total: number }>`select count(*)::int as total from cashbook_cash_entries e ${filter}`.execute(trx),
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
      sql<{ id: string; name: string; kind: 'CASH' | 'BANK'; active: boolean }>`
        select id,name,kind,active from cashbook_cash_accounts order by kind,name,id`.execute(trx),
    ]);
    return { items: rows.rows.map(dto), total: count.rows[0]!.total, page: query.page, pageSize: query.pageSize,
      totals: totals.rows[0]!, funds: funds.rows };
  });
}

export const cashExportInput=z.discriminatedUnion('scope',[
 z.strictObject({scope:z.literal('selected'),format:z.enum(['xlsx','csv']),ids:z.array(cashId).min(1).max(5000).refine(x=>new Set(x).size===x.length)}),
 z.strictObject({scope:z.literal('filtered'),format:z.enum(['xlsx','csv']),filters:voucherFilters.refine(x=>!(x.from&&x.to&&x.from>x.to))})
]);
export async function exportCashVouchers(db:Kysely<Schema>,actor:string,input:z.infer<typeof cashExportInput>){
 const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
 const where=input.scope==='selected'?sql`where e.id=any(${input.ids}::uuid[])`:bounds(input.filters).filter;
 const {rows}=await sql<Row>`select ${select} ${joins} ${where} order by e.posted_at desc,e.id desc limit ${exportLimit+1}`.execute(trx);
 if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng.');
 if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'CASH_SELECTION_CHANGED','Danh sách phiếu đã thay đổi.');
 return rows;
 });
 const file=await renderTableExport(input.format,['Mã phiếu','Quỹ','Thời gian','Loại thu chi','Giá trị VND','Trạng thái','Mã nguồn','Người nộp/nhận','Diễn giải'],rows.map(r=>[r.code,r.accountName,r.postedAt,categoryLabel(r.categoryId,r.categoryName),r.amountVnd,r.cancelled?'Đã hủy':'Đã ghi',r.sourceCode,r.counterparty,r.note]),'Sổ quỹ',{textColumns:[0,6],decimalAmountColumns:[4],numericCsv:true});
 await db.insertInto('audit_logs').values({actor_id:actor,entity_id:actor,action:'cashbook.export',details:JSON.stringify({scope:input.scope,count:rows.length,format:input.format})}).execute();
 return {...file,name:'SoQuy.'+input.format};
}
export async function readCashVoucher(db: Kysely<Schema>, id: string) {
  const { rows: [row] } = await sql<Row>`select ${select} ${joins} where e.id=${id}`.execute(db);
  if (!row) throw new Problem(404,'CASH_VOUCHER_NOT_FOUND','Không tìm thấy phiếu.');
  return dto(row);
}
