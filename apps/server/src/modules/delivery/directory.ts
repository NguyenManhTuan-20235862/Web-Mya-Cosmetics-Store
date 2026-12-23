import {sql,type Kysely,type RawBuilder} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {beforePickup,routes} from './state.js';
import {renderTableExport,exportLimit} from '../common-export/table-export.js';
import {matches,searchTerm} from '../sales/invoice-directory.js';

export const shipmentStates=["PENDING","PICKING","PICKUP_RETRY","PICKED_UP","IN_TRANSIT","DELIVERY_RETRY","DELIVERED","RETURN_PENDING","RETURNING","RETURN_RETRY","RETURNED","CANCELLED"] as const;
export type State=typeof shipmentStates[number];
export type InvoiceStatus='PROCESSING'|'COMPLETED'|'FAILED_DELIVERY'|'CANCELLED';
const shipmentFilters=z.strictObject({sellerId:z.uuid().optional(),
  q:searchTerm.optional(),state:z.enum(shipmentStates).optional(),from:z.iso.date().optional(),to:z.iso.date().optional(),
});
export const shipmentQuery=shipmentFilters.extend({
  page:z.coerce.number().int().min(1).max(10000).default(1),pageSize:z.enum(['10','20','50','100']).default('20').transform(Number),
}).refine(q=>!(q.from&&q.to&&q.from>q.to));
export const fromDate=(s:string)=>new Date(s+'T00:00:00+07:00');
export const throughDate=(s:string)=>new Date(fromDate(s).getTime()+86400000);
type Header={sellerId:string|null;sellerName:string|null;id:string;invoiceId:string;code:string;invoiceCode:string;state:State;invoiceStatus:InvoiceStatus;createdAt:Date;version:number;assigneeId:string|null;assigneeName:string|null};
type Detail=Header&{recipient:string;phone:string;address:string;warehouseId:string;customerName:string;expectedAt:Date|null;
  totalVnd:string;depositVnd:string;prepaidVnd:string;shippingVnd:string;codVnd:string;codReceivedVnd:string;codRemainingVnd:string;carrierShortfallVnd:string;carrierDebtVnd:string};
type Line={id:string;sku:string;name:string;unitName:string;quantity:number;factor:number;unitPriceVnd:string;netVnd:string};
type Event={fromState:State|null;toState:State;reason:string|null;actorId:string;at:Date};
const shape=sql`i.seller_id as "sellerId",i.seller_name as "sellerName",s.id,s.invoice_id as "invoiceId",s.code,i.code as "invoiceCode",s.state,i.status as "invoiceStatus",s.created_at as "createdAt",s.version,s.assignee_id as "assigneeId",s.assignee_name as "assigneeName"`;
const joins=sql`from shipments s join delivery_invoices i on i.id=s.invoice_id`;
const dto=<T extends Header>(r:T)=>({...r,createdAt:r.createdAt.toISOString()});
function filtersWhere(q:z.infer<typeof shipmentFilters>) {
    const clauses:RawBuilder<unknown>[]=[sql`true`];
    if(q.sellerId)clauses.push(sql`i.seller_id=${q.sellerId}`);
    if(q.q) clauses.push(sql`(${matches(sql`s.code`,q.q)} or ${matches(sql`i.code`,q.q)})`);
    if(q.from) clauses.push(sql`s.created_at>=${fromDate(q.from)}`);
    if(q.to) clauses.push(sql`s.created_at<${throughDate(q.to)}`);
    if(q.state) clauses.push(sql`s.state=${q.state}`);
    return sql`where ${sql.join(clauses,sql` and `)}`;
}
export async function listShipments(db:Kysely<Schema>,q:z.infer<typeof shipmentQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const where=filtersWhere(q);
    const rows=await sql<Header>`select ${shape} ${joins} ${where} order by s.created_at desc,s.id desc
      limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const count=await sql<{n:number}>`select count(*)::int as n ${joins} ${where}`.execute(trx);
    return {items:rows.rows.map(dto),total:count.rows[0]!.n,page:q.page,pageSize:q.pageSize};
  });
}
export const shipmentExportInput=z.discriminatedUnion('scope',[
  z.strictObject({format:z.enum(['xlsx','csv']),scope:z.literal('selected'),ids:z.array(z.uuid()).min(1).max(5000).refine(ids=>new Set(ids).size===ids.length)}),
  z.strictObject({format:z.enum(['xlsx','csv']),scope:z.literal('filtered'),filters:shipmentFilters.refine(q=>!(q.from&&q.to&&q.from>q.to))}),
]);
const stateLabel:Record<State,string>={PENDING:'Chờ xử lý',PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',PICKED_UP:'Đã lấy hàng',
  IN_TRANSIT:'Đang giao hàng',DELIVERY_RETRY:'Chờ giao lại',DELIVERED:'Giao thành công',RETURN_PENDING:'Chờ chuyển hoàn',
  RETURNING:'Đang chuyển hoàn',RETURN_RETRY:'Chờ chuyển hoàn lại',RETURNED:'Đã chuyển hoàn',CANCELLED:'Đã hủy'};
export async function exportShipments(db:Kysely<Schema>,actorId:string,input:z.infer<typeof shipmentExportInput>) {
  const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const where=input.scope==='selected'?sql`where s.id in (${sql.join(input.ids)})`:filtersWhere(input.filters);
    const {rows}=await sql<Header>`select ${shape} ${joins} ${where} order by s.created_at desc,s.id desc limit ${exportLimit+1}`.execute(trx);
    if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng; hãy thu hẹp bộ lọc.');
    if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'SHIPMENT_SELECTION_CHANGED','Danh sách chọn đã thay đổi.');
    return rows;
  });
  const file=await renderTableExport(input.format,['Mã vận đơn','Hóa đơn','Trạng thái','Ngày tạo','Người giao'],
    rows.map(r=>[r.code,r.invoiceCode,stateLabel[r.state],r.createdAt,r.assigneeName]),'Vận đơn',{textColumns:[0,1]});
  await db.insertInto('audit_logs').values({actor_id:actorId,entity_id:'00000000-0000-4000-8000-000000000081',action:'delivery.shipment_export',
    details:JSON.stringify({format:input.format,scope:input.scope,count:rows.length})}).execute();
  return {...file,name:'VanDon.'+input.format};
}
export async function readShipment(db:Kysely<Schema>,id:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows:[r]}=await sql<Detail>`select ${shape},s.recipient,s.phone,s.address,
      i.warehouse_id as "warehouseId",i.customer_name as "customerName",s.expected_at as "expectedAt",
      i.total_vnd::text as "totalVnd",i.deposit_vnd::text as "depositVnd",i.prepaid_vnd::text as "prepaidVnd",i.shipping_vnd::text as "shippingVnd",i.cod_vnd::text as "codVnd",
      coalesce(c.amount,0)::text as "codReceivedVnd",(i.cod_vnd-coalesce(c.amount,0))::text as "codRemainingVnd",
      coalesce((select d.amount_vnd from delivery_carrier_shortfalls d where d.shipment_id=s.id),0)::text as "carrierShortfallVnd",
      case when exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=s.id) then (i.cod_vnd-coalesce(c.amount,0))::text else '0' end as "carrierDebtVnd"
      ${joins} left join lateral(select sum(gross_vnd) amount from delivery_cod_allocations where shipment_id=s.id) c on true where s.id=${id}`.execute(trx);
    if(!r) throw new Problem(404,'SHIPMENT_NOT_FOUND','Không tìm thấy vận đơn.');
    const lines=await sql<Line>`select id,sku,name,unit_name as "unitName",quantity,factor,unit_price_vnd::text as "unitPriceVnd",coalesce(net_vnd,quantity::numeric*unit_price_vnd)::text as "netVnd"
      from delivery_invoice_lines where invoice_id=${r.invoiceId} order by sku,unit_name,id`.execute(trx);
    const events=await sql<Event>`select from_state as "fromState",to_state as "toState",reason,actor_id as "actorId",at
      from shipment_events where shipment_id=${id} order by version`.execute(trx);
    const result=await sql<{lineId:string;good:number;gap:number;reason:string|null}>`select invoice_line_id as "lineId",
      good_quantity as good,gap_quantity as gap,gap_reason as reason from shipment_return_items where shipment_id=${id} order by invoice_line_id`.execute(trx);
    const assignments=await sql<{assigneeId:string|null;assigneeName:string|null;actorId:string;at:Date;version:number}>`select assignee_id as "assigneeId",assignee_name as "assigneeName",actor_id as "actorId",at,version from shipment_assignment_events where shipment_id=${id} order by version`.execute(trx);
    const payments=await sql<{id:string;accountName:string;method:'CASH'|'BANK';amountVnd:string;receiptCode:string}>`
      select p.id,e.account_name_snapshot as "accountName",p.method,p.amount_vnd::text as "amountVnd",e.code as "receiptCode"
      from delivery_invoice_payments p join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT'
      where p.invoice_id=${r.invoiceId} order by p.account_id`.execute(trx);
    return {...dto(r),assignmentHistory:assignments.rows.map(a=>({...a,at:a.at.toISOString()})),payments:payments.rows,returnItems:result.rows,allowed:routes[r.state],cancellable:beforePickup(r.state),expectedAt:r.expectedAt?.toISOString()??null,lines:lines.rows,events:events.rows.map(e=>({...e,at:e.at.toISOString()}))};
  });
}
