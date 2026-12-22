import {sql,type Kysely,type RawBuilder} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {beforePickup,routes} from './state.js';
import {matches,searchTerm} from '../sales/invoice-directory.js';

export const shipmentStates=["PENDING","PICKING","PICKUP_RETRY","PICKED_UP","IN_TRANSIT","DELIVERY_RETRY","DELIVERED","RETURN_PENDING","RETURNING","RETURN_RETRY","RETURNED","CANCELLED"] as const;
export type State=typeof shipmentStates[number];
export type InvoiceStatus='PROCESSING'|'COMPLETED'|'FAILED_DELIVERY'|'CANCELLED';
export const shipmentQuery=z.strictObject({
  q:searchTerm.optional(),state:z.enum(shipmentStates).optional(),from:z.iso.date().optional(),to:z.iso.date().optional(),
  page:z.coerce.number().int().min(1).max(10000).default(1),pageSize:z.enum(['10','20','50','100']).default('20').transform(Number),
}).refine(q=>!(q.from&&q.to&&q.from>q.to));
export const fromDate=(s:string)=>new Date(s+'T00:00:00+07:00');
export const throughDate=(s:string)=>new Date(fromDate(s).getTime()+86400000);
type Header={id:string;invoiceId:string;code:string;invoiceCode:string;state:State;invoiceStatus:InvoiceStatus;createdAt:Date;version:number};
type Detail=Header&{recipient:string;phone:string;address:string;warehouseId:string;customerName:string;expectedAt:Date|null;
  totalVnd:string;depositVnd:string;prepaidVnd:string;shippingVnd:string;codVnd:string;codReceivedVnd:string;codRemainingVnd:string};
type Line={id:string;sku:string;name:string;unitName:string;quantity:number;factor:number;unitPriceVnd:string;netVnd:string};
type Event={fromState:State|null;toState:State;reason:string|null;actorId:string;at:Date};
const shape=sql`s.id,s.invoice_id as "invoiceId",s.code,i.code as "invoiceCode",s.state,i.status as "invoiceStatus",s.created_at as "createdAt",s.version`;
const joins=sql`from shipments s join delivery_invoices i on i.id=s.invoice_id`;
const dto=<T extends Header>(r:T)=>({...r,createdAt:r.createdAt.toISOString()});
export async function listShipments(db:Kysely<Schema>,q:z.infer<typeof shipmentQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const clauses:RawBuilder<unknown>[]=[sql`true`];
    if(q.q) clauses.push(sql`(${matches(sql`s.code`,q.q)} or ${matches(sql`i.code`,q.q)})`);
    if(q.from) clauses.push(sql`s.created_at>=${fromDate(q.from)}`);
    if(q.to) clauses.push(sql`s.created_at<${throughDate(q.to)}`);
    if(q.state) clauses.push(sql`s.state=${q.state}`);
    const where=sql`where ${sql.join(clauses,sql` and `)}`;
    const rows=await sql<Header>`select ${shape} ${joins} ${where} order by s.created_at desc,s.id desc
      limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const count=await sql<{n:number}>`select count(*)::int as n ${joins} ${where}`.execute(trx);
    return {items:rows.rows.map(dto),total:count.rows[0]!.n,page:q.page,pageSize:q.pageSize};
  });
}
export async function readShipment(db:Kysely<Schema>,id:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows:[r]}=await sql<Detail>`select ${shape},s.recipient,s.phone,s.address,
      i.warehouse_id as "warehouseId",i.customer_name as "customerName",s.expected_at as "expectedAt",
      i.total_vnd::text as "totalVnd",i.deposit_vnd::text as "depositVnd",i.prepaid_vnd::text as "prepaidVnd",i.shipping_vnd::text as "shippingVnd",i.cod_vnd::text as "codVnd",
      coalesce(c.amount,0)::text as "codReceivedVnd",(i.cod_vnd-coalesce(c.amount,0))::text as "codRemainingVnd"
      ${joins} left join lateral(select sum(gross_vnd) amount from delivery_cod_allocations where shipment_id=s.id) c on true where s.id=${id}`.execute(trx);
    if(!r) throw new Problem(404,'SHIPMENT_NOT_FOUND','Không tìm thấy vận đơn.');
    const lines=await sql<Line>`select id,sku,name,unit_name as "unitName",quantity,factor,unit_price_vnd::text as "unitPriceVnd",coalesce(net_vnd,quantity::numeric*unit_price_vnd)::text as "netVnd"
      from delivery_invoice_lines where invoice_id=${r.invoiceId} order by sku,unit_name,id`.execute(trx);
    const events=await sql<Event>`select from_state as "fromState",to_state as "toState",reason,actor_id as "actorId",at
      from shipment_events where shipment_id=${id} order by version`.execute(trx);
    const result=await sql<{lineId:string;good:number;gap:number;reason:string|null}>`select invoice_line_id as "lineId",
      good_quantity as good,gap_quantity as gap,gap_reason as reason from shipment_return_items where shipment_id=${id} order by invoice_line_id`.execute(trx);
    const payments=await sql<{id:string;accountName:string;method:'CASH'|'BANK';amountVnd:string;receiptCode:string}>`
      select p.id,e.account_name_snapshot as "accountName",p.method,p.amount_vnd::text as "amountVnd",e.code as "receiptCode"
      from delivery_invoice_payments p join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT'
      where p.invoice_id=${r.invoiceId} order by p.account_id`.execute(trx);
    return {...dto(r),payments:payments.rows,returnItems:result.rows,allowed:routes[r.state],cancellable:beforePickup(r.state),expectedAt:r.expectedAt?.toISOString()??null,lines:lines.rows,events:events.rows.map(e=>({...e,at:e.at.toISOString()}))};
  });
}
