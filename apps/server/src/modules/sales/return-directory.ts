import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {matches,searchTerm} from './invoice-directory.js';

export const salesReturnQuery=z.strictObject({
  sellerId:z.uuid().optional(),code:searchTerm.optional(),invoiceCode:searchTerm.optional(),product:searchTerm.optional(),customer:searchTerm.optional(),
  from:z.iso.date().optional(),to:z.iso.date().optional(),page:z.coerce.number().int().min(1).max(10000).default(1),
  pageSize:z.enum(['10','20','50','100']).default('20').transform(Number),
}).refine(q=>!q.from||!q.to||q.from<=q.to);
type Head={sellerId:string|null;sellerName:string|null;id:string;code:string;invoiceId:string;invoiceCode:string;completedAt:Date;customerCode:string|null;
  customerName:string|null;returnValueVnd:string;paidRefundVnd:string|null};
type Payment={id:string;code:string;postedAt:Date;method:'CASH'|'BANK';amountVnd:string};
type Line={id:string;invoiceLineId:string;sku:string;name:string;unitName:string;factor:number;quantity:number;quantityBase:number;unitPriceVnd:string;netVnd:string};

const source=sql`from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id`;
const payments=sql`from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
  where e.return_id=r.id and e.amount_vnd<0 and not exists (select 1 from cashbook_cash_entries v where v.reverses_id=e.id)`;
const select=sql`i.seller_id as "sellerId",i.seller_name as "sellerName",r.id,r.code,i.id as "invoiceId",i.code as "invoiceCode",r.completed_at as "completedAt",
  i.customer_snapshot->>'code' as "customerCode",i.customer_snapshot->>'name' as "customerName",
  r.refund_vnd::text as "returnValueVnd",
  case when r.refund_vnd=0 or exists(select 1 from sales_pos_return_postings p where p.return_id=r.id)
    then coalesce((select (-sum(e.amount_vnd))::text ${payments}),'0')
    else (select (-sum(e.amount_vnd))::text ${payments}) end as "paidRefundVnd"`;
const dto=(r:Head)=>({...r,status:'COMPLETED' as const,completedAt:r.completedAt.toISOString()});

export function listSalesReturns(db:Kysely<Schema>,q:z.infer<typeof salesReturnQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const from=q.from?new Date(q.from+'T00:00:00+07:00'):null;
    const to=q.to?new Date(new Date(q.to+'T00:00:00+07:00').getTime()+86400000):null;
    const filters=sql`where (${from}::timestamptz is null or r.completed_at>=${from})
      and (${to}::timestamptz is null or r.completed_at<${to})
      and (${q.sellerId??null}::uuid is null or i.seller_id=${q.sellerId??null})
      and ${q.code?matches(sql`r.code`,q.code):sql`true`}
      and ${q.invoiceCode?matches(sql`i.code`,q.invoiceCode):sql`true`}
      and ${q.customer?sql`(${matches(sql`i.customer_snapshot->>'code'`,q.customer)} or ${matches(sql`i.customer_snapshot->>'name'`,q.customer)})`:sql`true`}
      and ${q.product?sql`exists (select 1 from sales_pos_return_lines rl
        join sales_pos_invoice_lines l on l.id=rl.invoice_line_id and l.invoice_id=r.invoice_id
        where rl.return_id=r.id and (${matches(sql`l.sku`,q.product)} or ${matches(sql`l.name`,q.product)}))`:sql`true`}`;
    const {rows}=await sql<Head>`select ${select} ${source} ${filters}
      order by r.completed_at desc,r.id desc limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const {rows:[count]}=await sql<{total:number}>`select count(*)::int as total ${source} ${filters}`.execute(trx);
    return {items:rows.map(dto),total:count!.total,page:q.page,pageSize:q.pageSize};
  });
}

export function readSalesReturn(db:Kysely<Schema>,id:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows:[row]}=await sql<Head & {reason:string;hasPosting:boolean}>`select ${select},r.reason,
      exists(select 1 from sales_pos_return_postings p where p.return_id=r.id) as "hasPosting" ${source} where r.id=${id}`.execute(trx);
    if(!row) throw new Problem(404,'SALES_RETURN_NOT_FOUND','Không tìm thấy phiếu trả hàng bán.');
    const {rows:lines}=await sql<Line>`select rl.id,l.id as "invoiceLineId",l.sku,l.name,l.unit_name as "unitName",
      l.unit_factor as factor,rl.quantity,rl.quantity_base as "quantityBase",l.unit_price_vnd::text as "unitPriceVnd",coalesce(rl.net_vnd,rl.quantity::numeric*l.unit_price_vnd)::text as "netVnd"
      from sales_pos_return_lines rl join sales_pos_invoice_lines l on l.id=rl.invoice_line_id
      where rl.return_id=${id} and l.invoice_id=${row.invoiceId} order by l.sku,l.unit_name,l.id`.execute(trx);
    const {rows:history}=await sql<Payment>`select e.id,e.code,e.posted_at as "postedAt",a.kind as method,
      (-e.amount_vnd)::text as "amountVnd" from sales_pos_returns r
      cross join lateral (select e.id,e.code,e.posted_at,e.account_id,e.amount_vnd ${payments}) e
      join cashbook_cash_accounts a on a.id=e.account_id where r.id=${id} order by e.posted_at,e.id`.execute(trx);
    return {...dto(row),reason:row.reason,hasPosting:row.hasPosting,lines,payments:history.map(x=>({...x,postedAt:x.postedAt.toISOString()}))};
  });
}
