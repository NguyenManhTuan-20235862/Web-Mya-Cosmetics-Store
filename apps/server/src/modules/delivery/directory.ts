import {sql,type Kysely,type RawBuilder} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {shipmentScope} from '../identity/sales-document-scope.js';
import {beforePickup,routes} from './state.js';
import {alertCondition,shipmentAlert} from './alerts.js';
import {renderTableExport,exportLimit} from '../common-export/table-export.js';
import {matches,searchTerm} from '../sales/invoice-directory.js';
import {administrativeAreaNames,hasProvince,provinceCodeInput,wardBelongsTo,wardCodeInput} from '../administrative-areas/catalog.js';

export const shipmentStates=["PENDING","PICKING","PICKUP_RETRY","PICKED_UP","IN_TRANSIT","DELIVERY_RETRY","DELIVERED","RETURN_PENDING","RETURNING","RETURN_RETRY","RETURNED","CANCELLED"] as const;
export type State=typeof shipmentStates[number];
export type InvoiceStatus='PROCESSING'|'COMPLETED'|'FAILED_DELIVERY'|'CANCELLED';
const people=z.union([z.uuid(),z.array(z.uuid()).min(1).max(50)])
  .transform(value=>typeof value==='string'?[value]:value)
  .refine(ids=>new Set(ids).size===ids.length);
const booleanQuery=z.union([z.boolean(),z.enum(['true','false'])]).transform(value=>value===true||value==='true');
const shipmentFilters=z.strictObject({
  sellerId:z.uuid().optional(),sellerIds:people.optional(),creatorId:z.uuid().optional(),creatorIds:people.optional(),
  q:searchTerm.optional(),customerName:searchTerm.optional(),invoiceCode:searchTerm.optional(),
  alert:shipmentAlert.optional(),alertAsOf:z.iso.datetime({offset:true}).optional(),
  state:z.enum(shipmentStates).optional(),from:z.iso.date().optional(),to:z.iso.date().optional(),
  hasCod:booleanQuery.optional(),starred:booleanQuery.optional(),provinceCode:provinceCodeInput.optional(),wardCode:wardCodeInput.optional(),
});
const validFilters=(q:z.infer<typeof shipmentFilters>)=>!(
  (q.from&&q.to&&q.from>q.to)||(q.sellerId&&q.sellerIds)||(q.creatorId&&q.creatorIds)||(q.alertAsOf&&!q.alert)||
  (q.provinceCode&&!hasProvince(q.provinceCode))||
  (q.wardCode&&(!q.provinceCode||!wardBelongsTo(q.wardCode,q.provinceCode)))
);
export const shipmentQuery=shipmentFilters.extend({
  page:z.coerce.number().int().min(1).max(10000).default(1),pageSize:z.enum(['10','20','50','100']).default('20').transform(Number),
}).refine(validFilters);
export const fromDate=(s:string)=>new Date(s+'T00:00:00+07:00');
export const throughDate=(s:string)=>new Date(fromDate(s).getTime()+86400000);
type Header={sellerId:string|null;sellerName:string|null;id:string;invoiceId:string;code:string;invoiceCode:string;state:State;invoiceStatus:InvoiceStatus;createdAt:Date;version:number;assigneeId:string|null;assigneeName:string|null;
  createdBy:string;creatorName:string;provinceCode:string|null;wardCode:string|null;hasCod:boolean;priceListId:string|null;priceListName:string|null};
type ListRow=Header&{starred:boolean;totalVnd:string;shippingVnd:string;codVnd:string};
type Detail=Header&{recipient:string;phone:string;address:string;warehouseId:string;customerId:string|null;customerCode:string|null;customerName:string;expectedAt:Date|null;
  totalVnd:string;depositVnd:string;prepaidVnd:string;shippingVnd:string;codVnd:string;codReceivedVnd:string;codRemainingVnd:string;carrierShortfallVnd:string;carrierDebtVnd:string};
type Line={id:string;productId:string|null;currentSku:string|null;sku:string;name:string;unitName:string;quantity:number;factor:number;unitPriceVnd:string;netVnd:string;note:string|null};
type Event={fromState:State|null;toState:State;reason:string|null;actorId:string;actorName:string;at:Date};
// Original COD obligation, not amount received or current remaining debt. Cancellation/returns may change cod_vnd.
const hasCod=sql`(i.total_vnd-i.deposit_vnd-i.prepaid_vnd>0)`;
const shape=sql`i.seller_id as "sellerId",i.seller_name as "sellerName",s.id,s.invoice_id as "invoiceId",s.code,i.code as "invoiceCode",s.state,i.status as "invoiceStatus",s.created_at as "createdAt",s.version,s.assignee_id as "assigneeId",s.assignee_name as "assigneeName",
  i.created_by as "createdBy",u.display_name as "creatorName",s.recipient_province_code as "provinceCode",s.recipient_ward_code as "wardCode",${hasCod} as "hasCod",i.price_list_id as "priceListId",i.price_list_name as "priceListName"`;
const joins=sql`from shipments s join delivery_invoices i on i.id=s.invoice_id join users u on u.id=i.created_by`;
const dto=<T extends Header>(r:T)=>({...r,...administrativeAreaNames(r.provinceCode,r.wardCode),createdAt:r.createdAt.toISOString()});
const starOf=(actorId:string)=>sql`exists(select 1 from sales_list_stars f where f.user_id=${actorId} and f.directory='SHIPMENT' and f.document_id=s.id)`;
const listShape=(actorId:string)=>sql`${shape},${starOf(actorId)} as starred,i.total_vnd::text as "totalVnd",i.shipping_vnd::text as "shippingVnd",i.cod_vnd::text as "codVnd"`;
function filterConditions(q:z.infer<typeof shipmentFilters>,actorId:string,includeState=true,owner?:string,asOf=new Date()) {
    const clauses:RawBuilder<unknown>[]=[shipmentScope(owner)];
    const sellers=q.sellerIds??(q.sellerId?[q.sellerId]:[]);
    const creators=q.creatorIds??(q.creatorId?[q.creatorId]:[]);
    if(sellers.length)clauses.push(sql`i.seller_id=any(${sellers}::uuid[])`);
    if(creators.length)clauses.push(sql`i.created_by=any(${creators}::uuid[])`);
    if(q.q) clauses.push(sql`(${matches(sql`s.code`,q.q)} or ${matches(sql`i.code`,q.q)})`);
    if(q.customerName) clauses.push(matches(sql`i.customer_name`,q.customerName));
    if(q.invoiceCode) clauses.push(matches(sql`i.code`,q.invoiceCode));
    if(q.alert) clauses.push(alertCondition(q.alert,q.alertAsOf?new Date(q.alertAsOf):asOf));
    if(q.from) clauses.push(sql`s.created_at>=${fromDate(q.from)}`);
    if(q.to) clauses.push(sql`s.created_at<${throughDate(q.to)}`);
    if(q.state&&includeState) clauses.push(sql`s.state=${q.state}`);
    if(q.hasCod!==undefined)clauses.push(sql`${hasCod}=${q.hasCod}`);
    if(q.starred!==undefined)clauses.push(sql`${starOf(actorId)}=${q.starred}`);
    if(q.provinceCode)clauses.push(sql`s.recipient_province_code=${q.provinceCode}`);
    if(q.wardCode)clauses.push(sql`s.recipient_ward_code=${q.wardCode}`);
    return sql.join(clauses,sql` and `);
}
type Totals={count:number;totalVnd:string;codVnd:string;shippingVnd:string};
export async function listShipments(db:Kysely<Schema>,q:z.infer<typeof shipmentQuery>,actorId:string,owner?:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const asOf=new Date();
    const where=filterConditions(q,actorId,true,owner,asOf);
    const rows=await sql<ListRow>`select ${listShape(actorId)} ${joins} where ${where} order by s.created_at desc,s.id desc
      limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const {rows:[totals]}=await sql<Totals>`select count(*)::int as count,
      coalesce(sum(i.total_vnd) filter(where s.state<>'CANCELLED'),0)::text as "totalVnd",
      coalesce(sum(i.cod_vnd) filter(where s.state<>'CANCELLED'),0)::text as "codVnd",
      coalesce(sum(i.shipping_vnd) filter(where s.state<>'CANCELLED'),0)::text as "shippingVnd"
      ${joins} where ${where}`.execute(trx);
    const counts=await sql<{state:State;count:number}>`select s.state,count(*)::int as count ${joins}
      where ${filterConditions(q,actorId,false,owner,asOf)} group by s.state`.execute(trx);
    const stateCounts=Object.fromEntries(shipmentStates.map(state=>[state,counts.rows.find(r=>r.state===state)?.count??0]));
    return {items:rows.rows.map(dto),total:totals!.count,page:q.page,pageSize:q.pageSize,totals:totals!,stateCounts};
  });
}
export const shipmentExportInput=z.discriminatedUnion('scope',[
  z.strictObject({format:z.enum(['xlsx','csv']),scope:z.literal('selected'),ids:z.array(z.uuid()).min(1).max(5000).refine(ids=>new Set(ids).size===ids.length),filters:shipmentFilters.refine(validFilters).optional()}),
  z.strictObject({format:z.enum(['xlsx','csv']),scope:z.literal('filtered'),filters:shipmentFilters.refine(validFilters)}),
]);
export const stateLabel:Record<State,string>={PENDING:'Chờ xử lý',PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',PICKED_UP:'Đã lấy hàng',
  IN_TRANSIT:'Đang giao hàng',DELIVERY_RETRY:'Chờ giao lại',DELIVERED:'Giao thành công',RETURN_PENDING:'Chờ chuyển hoàn',
  RETURNING:'Đang chuyển hoàn',RETURN_RETRY:'Chờ chuyển hoàn lại',RETURNED:'Đã chuyển hoàn',CANCELLED:'Đã hủy'};
export async function exportShipments(db:Kysely<Schema>,actorId:string,input:z.infer<typeof shipmentExportInput>) {
  const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const where=filterConditions(input.filters??{},actorId);
    const selected=input.scope==='selected'?sql` and s.id=any(${input.ids}::uuid[])`:sql``;
    const {rows}=await sql<ListRow>`select ${listShape(actorId)} ${joins} where ${where}${selected} order by s.created_at desc,s.id desc limit ${exportLimit+1}`.execute(trx);
    if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng; hãy thu hẹp bộ lọc.');
    if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'SHIPMENT_SELECTION_CHANGED','Danh sách chọn đã thay đổi.');
    return rows;
  });
  const file=await renderTableExport(input.format,['Mã vận đơn','Hóa đơn','Trạng thái','Ngày tạo','Người giao','Người bán','Người tạo','Tỉnh/Thành phố','Phường/Xã','Có COD','Tổng tiền','Phí giao','COD dự kiến'],
    rows.map(r=>{const area=administrativeAreaNames(r.provinceCode,r.wardCode);return [r.code,r.invoiceCode,stateLabel[r.state],r.createdAt,r.assigneeName,r.sellerName,r.creatorName,area.province,area.ward,r.hasCod?'Có':'Không',r.totalVnd,r.shippingVnd,r.codVnd];}),
    'Vận đơn',{textColumns:[0,1],decimalAmountColumns:[10,11,12]});
  await db.insertInto('audit_logs').values({actor_id:actorId,entity_id:'00000000-0000-4000-8000-000000000081',action:'delivery.shipment_export',
    details:JSON.stringify({format:input.format,scope:input.scope,count:rows.length})}).execute();
  return {...file,name:'VanDon.'+input.format};
}
export const shipmentCreatorQuery=z.strictObject({q:searchTerm.optional()});
export async function shipmentCreators(db:Kysely<Schema>,actorId:string,q:z.infer<typeof shipmentCreatorQuery>,owner?:string){
  // IDs are account (creator) IDs, not employee (seller) IDs.
  const {rows}=await sql<{id:string;name:string;code:string|null;active:boolean}>`
    select u.id,u.display_name as name,e.code,(u.active and coalesce(e.active,true)) as active
    from users u left join employees e on e.user_id=u.id
    where (u.id=${actorId} or exists(select 1 from delivery_invoices i join shipments s on s.invoice_id=i.id where i.created_by=u.id and ${shipmentScope(owner)}))
      and ${q.q?sql`(${matches(sql`u.display_name`,q.q)} or ${matches(sql`e.code`,q.q)})`:sql`true`}
    order by u.display_name,u.id limit 101`.execute(db);
  return {items:rows.slice(0,100),truncated:rows.length>100};
}
export async function readShipment(db:Kysely<Schema>,id:string,owner?:string,admin=true,links={product:admin,inactive:admin,customer:admin}) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows:[r]}=await sql<Detail>`select ${shape},s.recipient,s.phone,s.address,
      i.warehouse_id as "warehouseId",i.customer_id as "customerId",case when ${links.customer} then i.customer_code end as "customerCode",i.customer_name as "customerName",s.expected_at as "expectedAt",
      i.total_vnd::text as "totalVnd",i.deposit_vnd::text as "depositVnd",i.prepaid_vnd::text as "prepaidVnd",i.shipping_vnd::text as "shippingVnd",i.cod_vnd::text as "codVnd",
      coalesce(c.amount,0)::text as "codReceivedVnd",(i.cod_vnd-coalesce(c.amount,0))::text as "codRemainingVnd",
      coalesce((select d.amount_vnd from delivery_carrier_shortfalls d where d.shipment_id=s.id),0)::text as "carrierShortfallVnd",
      case when exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=s.id) then (i.cod_vnd-coalesce(c.amount,0))::text else '0' end as "carrierDebtVnd"
      ${joins} left join lateral(select sum(gross_vnd) amount from delivery_cod_allocations where shipment_id=s.id) c on true where s.id=${id} and ${shipmentScope(owner)}`.execute(trx);
    if(!r) throw new Problem(404,'SHIPMENT_NOT_FOUND','Không tìm thấy vận đơn.');
    const lines=await sql<Line>`select l.id,case when ${links.product} and (p.active or ${links.inactive}) then l.product_id end as "productId",case when ${links.product} and (p.active or ${links.inactive}) then p.sku end as "currentSku",l.sku,l.name,l.unit_name as "unitName",l.quantity,l.factor,l.unit_price_vnd::text as "unitPriceVnd",coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)::text as "netVnd",l.line_note as note
      from delivery_invoice_lines l left join products p on p.id=l.product_id where l.invoice_id=${r.invoiceId} order by (select b.position from booking_merge_line_sources m join booking_lines b on b.id=m.new_line_id where m.new_line_id=l.booking_line_id) nulls last,l.sku,l.unit_name,l.id`.execute(trx);
    const events=await sql<Event>`select e.from_state as "fromState",e.to_state as "toState",e.reason,e.actor_id as "actorId",u.display_name as "actorName",e.at
      from shipment_events e join users u on u.id=e.actor_id where e.shipment_id=${id} order by e.version`.execute(trx);
    const result=await sql<{lineId:string;good:number;gap:number;reason:string|null}>`select invoice_line_id as "lineId",
      good_quantity as good,gap_quantity as gap,gap_reason as reason from shipment_return_items where shipment_id=${id} order by invoice_line_id`.execute(trx);
    const assignments=await sql<{assigneeId:string|null;assigneeName:string|null;actorId:string;at:Date;version:number}>`select assignee_id as "assigneeId",assignee_name as "assigneeName",actor_id as "actorId",at,version from shipment_assignment_events where shipment_id=${id} order by version`.execute(trx);
    const payments=await sql<{id:string;accountName:string;method:'CASH'|'BANK';amountVnd:string;receiptCode:string}>`
      select p.id,e.account_name_snapshot as "accountName",p.method,p.amount_vnd::text as "amountVnd",e.code as "receiptCode"
      from delivery_invoice_payments p join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT'
      where p.invoice_id=${r.invoiceId} order by p.account_id`.execute(trx);
    return {...dto(r),...(!admin?{carrierShortfallVnd:undefined,carrierDebtVnd:undefined,codReceivedVnd:undefined,codRemainingVnd:r.carrierShortfallVnd!=='0'?'0':r.codRemainingVnd}:{}),assignmentHistory:assignments.rows.map(a=>({...a,at:a.at.toISOString()})),payments:admin?payments.rows:[],returnItems:result.rows,allowed:routes[r.state],cancellable:admin&&beforePickup(r.state),expectedAt:r.expectedAt?.toISOString()??null,lines:lines.rows,events:events.rows.map(e=>({...e,at:e.at.toISOString()}))};
  });
}
