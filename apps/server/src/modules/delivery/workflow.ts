import {shipmentScope} from '../identity/sales-document-scope.js';
import {refundInvoicePayments} from './invoice-payments.js';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {postStock,withStockTransaction} from '../inventory/post.js';
import {confirmation,digest,textValue,uuid,version} from './create.js';
import {shipmentStates,type State,type InvoiceStatus} from './directory.js';
import {beforePickup,requiresReason,routes} from './state.js';

const base=z.strictObject({requestId:uuid,expectedVersion:version,confirmed:confirmation});
export const transitionInput=base.extend({to:z.enum(shipmentStates),reason:textValue(500).optional()});
export const cancelInput=base.extend({reason:textValue(500),confirmedRefunded:confirmation.optional()});
type Locked={id:string;invoiceId:string;state:State;version:number;warehouseId:string;status:InvoiceStatus;pickedUpAt:Date|null;codVnd:string;bookingId:string|null;prepaidVnd:string};
export async function lockShipment(trx:Transaction<Schema>,id:string,invoice=false,owner?:string) {
  const {rows:[row]}=await sql<Locked>`select s.id,s.invoice_id as "invoiceId",s.state,s.version,
    i.warehouse_id as "warehouseId",i.status,s.picked_up_at as "pickedUpAt",i.cod_vnd::text as "codVnd",i.booking_id as "bookingId",i.prepaid_vnd::text as "prepaidVnd"
    from shipments s join delivery_invoices i on i.id=s.invoice_id
    where ${invoice?sql`i.id=${id}`:sql`s.id=${id}`} and ${shipmentScope(owner)} for update of s,i`.execute(trx);
  if(!row)throw new Problem(404,'SHIPMENT_NOT_FOUND','Không tìm thấy vận đơn.');
  return row;
}
export async function existingEvent(trx:Transaction<Schema>,id:string,actor:string,key:string,expectedHash:string) {
  const {rows:[prev]}=await sql<{state:State;version:number;hash:string}>`select to_state as state,version,input_hash as hash
    from shipment_events where shipment_id=${id} and actor_id=${actor} and request_id=${key}`.execute(trx);
  if(!prev)return null;
  if(prev.hash!==expectedHash)throw new Problem(409,'DELIVERY_REPLAY_MISMATCH','Mã yêu cầu đã ghi nội dung khác.');
  return {id,state:prev.state,version:prev.version};
}
export function checkVersion(row:Locked,version:number) {
  if(row.version!==version)throw new Problem(409,'SHIPMENT_CHANGED','Vận đơn đã đổi. Hãy tải lại.');
}
export async function appendEvent(trx:Transaction<Schema>,s:Locked,actor:string,key:string,hash:string,to:State,reason:string|null,at:Date) {
  const version=s.version+1;
  await sql`update shipments set state=${to},version=${version},
    picked_up_at=case when ${to}::text='PICKED_UP' then ${at} else picked_up_at end where id=${s.id}`.execute(trx);
  const status=to==='DELIVERED'?'COMPLETED':to==='RETURNED'?'FAILED_DELIVERY':to==='CANCELLED'?'CANCELLED':null;
  if(status) {
    await sql`update delivery_invoices set status=${status},
      cod_vnd=case when ${to}::text='CANCELLED' then 0 else cod_vnd end where id=${s.invoiceId}`.execute(trx);
  }
  await sql`insert into shipment_events(shipment_id,actor_id,request_id,input_hash,version,from_state,to_state,reason,at)
    values(${s.id},${actor},${key},${hash},${version},${s.state},${to},${reason},${at})`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:s.id,action:'delivery.state_changed',
    details:JSON.stringify({from:s.state,to,version,reason,invoiceId:s.invoiceId})}).execute();
  return {id:s.id,state:to,version};
}
export async function transitionShipment(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof transitionInput>,owner?:string) {
  return withStockTransaction(db,async trx=>{
    const s=await lockShipment(trx,id,false,owner);
    const hash=digest(['transition',input.expectedVersion,input.to,input.reason??null]);
    const previous=await existingEvent(trx,id,actor,input.requestId,hash);
    if(previous)return previous;
    checkVersion(s,input.expectedVersion);
    if(s.status!=='PROCESSING'||!routes[s.state].includes(input.to)) {
      throw new Problem(409,'DELIVERY_TRANSITION_BLOCKED','Không được chuyển trạng thái này.');
    }
    if(requiresReason(input.to)&&!input.reason)throw new Problem(422,'DELIVERY_REASON_REQUIRED','Cần nhập lý do.');
    const at=new Date();
    if(input.to==='PICKED_UP') {
      if(s.pickedUpAt)throw new Problem(409,'SHIPMENT_ALREADY_PICKED_UP','Vận đơn đã xuất kho.');
      const {rows}=await sql<{lineId:string;productId:string;quantityBase:number}>`
        select id as "lineId",product_id as "productId",quantity_base as "quantityBase"
        from delivery_invoice_lines where invoice_id=${s.invoiceId} order by id`.execute(trx);
      await postStock(trx,{kind:'PICKUP',documentId:id,warehouseId:s.warehouseId,postedAt:at},rows);
    }
    return appendEvent(trx,s,actor,input.requestId,hash,input.to,input.reason??null,at);
  });
}
export async function cancelDeliveryInvoice(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof cancelInput>) {
  return db.transaction().execute(async trx=>{
    const s=await lockShipment(trx,id,true);
    const hash=digest(['cancel',input.expectedVersion,input.reason,...(input.confirmedRefunded?[true]:[])]);
    const previous=await existingEvent(trx,s.id,actor,input.requestId,hash);
    if(previous)return previous;
    checkVersion(s,input.expectedVersion);
    if(s.pickedUpAt||s.status!=='PROCESSING'||!beforePickup(s.state)||
      (await sql`select 1 from stock_movements where document_type='SHIPMENT' and document_id=${s.id} and kind='PICKUP' limit 1`.execute(trx)).rows.length) {
      throw new Problem(409,'DELIVERY_CANCEL_BLOCKED','Chỉ hủy hóa đơn giao hàng trước khi xuất kho.');
    }
    const at=new Date();
    const refundVouchers=await refundInvoicePayments(trx,actor,s.invoiceId,s.prepaidVnd,at,input.reason,input.confirmedRefunded===true);
    if(refundVouchers.length)await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:s.invoiceId,action:'delivery.prepayment_refunded',details:JSON.stringify({refundVouchers,prepaidVnd:s.prepaidVnd})}).execute();
    if(s.bookingId){
      const {rows:[booking]}=await sql<{id:string}>`select id from bookings where id=${s.bookingId} and status='COMPLETED' and completed_delivery_invoice_id=${s.invoiceId} for update`.execute(trx);
      if(!booking)throw new Problem(409,'DELIVERY_BOOKING_CHANGED','Không mở lại được phiếu đặt gốc.');
      await sql`update cashbook_delivery_deposit_allocations set released_at=${at},released_by=${actor} where invoice_id=${s.invoiceId} and released_at is null`.execute(trx);
      await sql`update bookings set status='OPEN',completed_delivery_invoice_id=null,finished_at=null,finished_by=null,finish_reason=null,version=version+1 where id=${s.bookingId}`.execute(trx);
      await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:s.bookingId,action:'booking.delivery_reopened',details:JSON.stringify({invoiceId:s.invoiceId})}).execute();
    }
    return appendEvent(trx,s,actor,input.requestId,hash,'CANCELLED',input.reason,at);
  });
}
