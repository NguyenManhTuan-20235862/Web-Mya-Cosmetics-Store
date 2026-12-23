import {sql,type Kysely,type RawBuilder} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';

export const searchTerm=z.string().trim().max(100).refine(value=>!/[\p{Cc}\p{Cs}]/u.test(value));
const term=searchTerm.optional();
export const invoiceQuery=z.strictObject({
  sellerId:z.uuid().optional(),code:term,bookingCode:term,product:term,customer:term,createdBy:z.uuid().optional(),
  from:z.iso.date().optional(),to:z.iso.date().optional(),page:z.coerce.number().int().min(1).max(10000).default(1),
  pageSize:z.enum(['10','20','50','100']).default('20').transform(Number),
}).refine(q=>!(q.from&&q.to&&q.from>q.to));
const fold=(x:RawBuilder<unknown>)=>sql`lower(translate(normalize(coalesce(${x},''),NFD),${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'},'Dd'))`;
export const matches=(x:RawBuilder<unknown>,q:string)=>sql`strpos(${fold(x)},${fold(sql`${q}::text`)})>0`;
type Head={sellerId:string|null;sellerName:string|null;id:string;code:string;warehouseId:string;createdBy:string;completedAt:Date;totalVnd:string;
  customerId:string|null;customerCode:string|null;customerName:string|null;bookingCode:string|null};
type Line={id:string;productId:string;sku:string;name:string;unitName:string;factor:number;quantity:number;quantityBase:number;unitPriceVnd:string;netVnd:string};
const head=sql`i.seller_id as "sellerId",i.seller_name as "sellerName",i.id,i.code,i.warehouse_id as "warehouseId",i.created_by as "createdBy",i.completed_at as "completedAt",
  i.total_vnd::text as "totalVnd",i.customer_id as "customerId",i.customer_snapshot->>'code' as "customerCode",
  i.customer_snapshot->>'name' as "customerName",b.code as "bookingCode"`;
const source=sql`from sales_pos_invoices i left join lateral (
  select code from bookings where completed_invoice_id=i.id order by id limit 1
) b on true`;
const dto=(r:Head)=>({...r,completedAt:r.completedAt.toISOString(),status:'COMPLETED' as const});

export async function listInvoices(db:Kysely<Schema>,q:z.infer<typeof invoiceQuery>,ownerId?:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const after=q.from?new Date(q.from+'T00:00:00+07:00'):null;
    const before=q.to?new Date(new Date(q.to+'T00:00:00+07:00').getTime()+86400000):null;
    const where=sql`where (${after}::timestamptz is null or i.completed_at>=${after})
      and (${before}::timestamptz is null or i.completed_at<${before})
      and (${ownerId??null}::uuid is null or i.created_by=${ownerId??null})
      and (${q.createdBy??null}::uuid is null or i.created_by=${q.createdBy??null})
      and (${q.sellerId??null}::uuid is null or i.seller_id=${q.sellerId??null})
      and ${q.code?matches(sql`i.code`,q.code):sql`true`}
      and ${q.bookingCode?matches(sql`b.code`,q.bookingCode):sql`true`}
      and ${q.customer?sql`(${matches(sql`i.customer_snapshot->>'name'`,q.customer)} or ${matches(sql`i.customer_snapshot->>'code'`,q.customer)})`:sql`true`}
      and ${q.product?sql`exists(select 1 from sales_pos_invoice_lines l where l.invoice_id=i.id
        and (${matches(sql`l.sku`,q.product)} or ${matches(sql`l.name`,q.product)}))`:sql`true`}`;
    const {rows}=await sql<Head>`select ${head} ${source} ${where} order by i.completed_at desc,i.id desc
      limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const {rows:[count]}=await sql<{total:number}>`select count(*)::int as total ${source} ${where}`.execute(trx);
    return {items:rows.map(dto),total:count!.total,page:q.page,pageSize:q.pageSize};
  });
}
export async function readInvoice(db:Kysely<Schema>,id:string,ownerId?:string) {
  const {rows:[row]}=await sql<Head>`select ${head} ${source} where i.id=${id} and (${ownerId??null}::uuid is null or i.created_by=${ownerId??null})`.execute(db);
  if(!row) throw new Problem(404,'INVOICE_NOT_FOUND','Không tìm thấy hóa đơn.');
  const {rows:lines}=await sql<Line>`select id,product_id as "productId",sku,name,unit_name as "unitName",unit_factor as factor,
    quantity,quantity_base as "quantityBase",unit_price_vnd::text as "unitPriceVnd",coalesce(net_vnd,quantity::numeric*unit_price_vnd)::text as "netVnd"
    from sales_pos_invoice_lines where invoice_id=${id} order by sku,unit_name,id`.execute(db);
  const {rows:[extra]}=await sql<{priceListName:string|null;receivableVnd:string|null;store:{name:string;address:string|null;phone:string|null}|null}>`
    select t.price_list_name as "priceListName",(d.amount_vnd - coalesce((select sum(p.debt_offset_vnd) from sales_pos_return_postings p
      join sales_pos_returns r on r.id=p.return_id where r.invoice_id=i.id),0) - coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.invoice_id=i.id and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0))::text as "receivableVnd",
      case when p.invoice_id is not null then jsonb_build_object('name',p.name,'address',p.address,'phone',p.phone) end as store
    from sales_pos_invoices i left join sales_pos_tenders t on t.invoice_id=i.id
      left join sales_pos_receivables d on d.invoice_id=i.id left join sales_pos_print_profiles p on p.invoice_id=i.id where i.id=${id}
  `.execute(db);
  return {...dto(row),lines,...extra!};
}
