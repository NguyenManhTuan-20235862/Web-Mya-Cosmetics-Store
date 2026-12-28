import {shipmentScope} from '../identity/sales-document-scope.js';
import {deliveryFinancialProof} from '../financial-proof/delivery.js';
export {deliveryFinancialProof} from '../financial-proof/delivery.js';
import {randomUUID} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {postStock,withStockTransaction} from '../inventory/post.js';
import {salesRefundForQuantity} from '../sales/sales-discount.js';
import {assertCanSpend,lockCashFunds} from '../cashbook/workflow.js';
import {confirmation,digest,requestLock,textValue,uuid,vnd} from './create.js';
import {lockShipment} from './workflow.js';

type DB=Transaction<Schema>;
type Shipment=Awaited<ReturnType<typeof lockShipment>>;
const bad=()=>new Problem(409,'DELIVERY_RETURN_FINANCE_UNVERIFIED','Chưa đối chiếu được nguồn tiền của hàng giao.');
const stale=()=>new Problem(409,'DELIVERY_RETURN_EXCEEDS_SOURCE','Số lượng hoặc tiền trả vượt phần còn lại đã xác minh.');
export const codPending=()=>new Problem(409,'DELIVERY_RETURN_COD_PENDING','Đối soát hết COD của đơn này trước khi nhận trả hàng.');
const replayMismatch=()=>new Problem(409,'DELIVERY_REPLAY_MISMATCH','Mã yêu cầu đã ghi nội dung khác.');

type PostedLine={id:string;invoiceLineId:string;quantity:number;quantityBase:number;movementId:string;netVnd:string;sellable?:boolean};
export async function recordDeliveryFinancialReturn(trx:DB,s:Shipment,actor:string,meta:{requestId:string;hash:string;reason:string;kind:'CARRIER_RETURN'|'CUSTOMER_RETURN';id:string;at:Date},lines:PostedLine[],value:bigint,debt:bigint,credit=0n) {
  const offset=value<debt?value:debt,due=value-offset-credit,code=await nextDocumentCode(trx,'TH');
  await sql`insert into delivery_sales_returns(id,shipment_id,code,kind,request_id,input_hash,actor_id,posted_at,reason,return_value_vnd,debt_offset_vnd,refund_due_vnd,exchange_credit_vnd)
    values(${meta.id},${s.id},${code},${meta.kind},${meta.requestId},${meta.hash},${actor},${meta.at},${meta.reason},${String(value)},${String(offset)},${String(due)},${String(credit)})`.execute(trx);
  for(const l of lines)await sql`insert into delivery_sales_return_lines(id,return_id,invoice_line_id,quantity,quantity_base,source_movement_id,net_vnd,sellable)
    values(${l.id},${meta.id},${l.invoiceLineId},${l.quantity},${l.quantityBase},${l.movementId},${l.netVnd},${l.sellable??true})`.execute(trx);
  await sql`update delivery_invoices set cod_vnd=cod_vnd-${String(offset)}::numeric where id=${s.invoiceId}`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:meta.id,action:'delivery.sales_return.received',details:JSON.stringify({shipmentId:s.id,code,value:String(value),offset:String(offset),due:String(due)})}).execute();
  return {id:meta.id,code,returnValueVnd:String(value),debtOffsetVnd:String(offset),refundDueVnd:String(due)};
}
export const deliveredReturnInput=z.strictObject({requestId:uuid,reason:textValue(500),confirmedSellable:z.boolean(),confirmedReceived:confirmation.optional(),expectedValueVnd:vnd,
  lines:z.array(z.strictObject({invoiceLineId:uuid,quantity:z.number().int().min(1).max(2147483647)})).min(1).max(100)
    .refine(xs=>new Set(xs.map(x=>x.invoiceLineId)).size===xs.length)}).refine(x=>x.confirmedSellable||x.confirmedReceived===true);
type Input=z.infer<typeof deliveredReturnInput>;
type Line={id:string;sku:string;name:string;unitName:string;productId:string;factor:number;quantity:number;quantityBase:number;unitPriceVnd:string;netVnd:string;movementId:string;cost:string|null;returned:string;returnedBase:string;damagedUnits:string};
export async function returnedSource(trx:DB,id:string) {
  const {rows:[header]}=await sql<{invoiceId:string;warehouseId:string;goods:string;state:string;status:string}>`select s.invoice_id as "invoiceId",i.warehouse_id as "warehouseId",i.goods_vnd::text as goods,s.state,i.status from shipments s join delivery_invoices i on i.id=s.invoice_id where s.id=${id}`.execute(trx);
  if(!header||header.state!=='DELIVERED'||header.status!=='COMPLETED')throw bad();
  const {rows}=await sql<Line>`select l.id,l.sku,l.name,l.unit_name as "unitName",l.product_id as "productId",l.factor,l.quantity,l.quantity_base as "quantityBase",l.unit_price_vnd::text as "unitPriceVnd",
    coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)::text as "netVnd",m.id as "movementId",m.unit_cost::text as cost,
    coalesce((select sum(x.quantity) from delivery_sales_return_lines x join delivery_sales_returns r on r.id=x.return_id where r.shipment_id=${id} and x.invoice_line_id=l.id),0)::text as returned,
    coalesce((select sum(x.delta) from stock_movements x where x.source_movement_id=m.id),0)::text as "returnedBase",
    coalesce((select sum(x.quantity) from delivery_sales_return_lines x where x.invoice_line_id=l.id and not x.sellable),0)::text as "damagedUnits"
    from delivery_invoice_lines l left join stock_movements m on m.document_type='SHIPMENT' and m.kind='PICKUP' and m.document_id=${id}
      and m.line_id=l.id and m.product_id=l.product_id and m.warehouse_id=${header.warehouseId} and m.delta=-l.quantity_base
    where l.invoice_id=${header.invoiceId} order by l.id`.execute(trx);
  if(!rows.length||new Set(rows.map(r=>r.id)).size!==rows.length||rows.reduce((n,r)=>n+BigInt(r.netVnd),0n)!==BigInt(header.goods))throw bad();
  return rows.map(r=>{const previous=BigInt(r.returned);if(!r.movementId||r.cost===null||previous<0n||previous>BigInt(r.quantity)||(previous-BigInt(r.damagedUnits))*BigInt(r.factor)!==BigInt(r.returnedBase))throw bad();return {...r,previous:Number(previous),remaining:r.quantity-Number(previous)};});
}
export function deliveryReturnOptions(db:Kysely<Schema>,id:string,owner?:string) {
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  const {rows:[s]}=await sql<{state:string}>`select s.state from shipments s join delivery_invoices i on i.id=s.invoice_id where s.id=${id} and ${shipmentScope(owner)}`.execute(trx);
  if(!s)throw new Problem(404,'SHIPMENT_NOT_FOUND','Không tìm thấy vận đơn.');
  const lines=s.state==='DELIVERED'?await returnedSource(trx,id):[];
  const proof=await deliveryFinancialProof(trx,id);
  const {rows:returns}=await sql<{id:string;code:string;kind:string;returnValueVnd:string;debtOffsetVnd:string;refundDueVnd:string;exchangeId?:string;pendingRefund?:boolean}>`select r.id,r.code,r.kind,r.return_value_vnd::text as "returnValueVnd",r.debt_offset_vnd::text as "debtOffsetVnd",r.refund_due_vnd::text as "refundDueVnd",x.id "exchangeId",(r.refund_due_vnd>coalesce((select -sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_sales_return_id=r.id),0)) "pendingRefund" from delivery_sales_returns r left join sales_exchanges x on x.delivery_return_id=r.id where r.shipment_id=${id} order by r.posted_at,r.id`.execute(trx);
  return {debtVnd:String(proof.debt),lines:lines.map(l=>({invoiceLineId:l.id,sku:l.sku,name:l.name,unitName:l.unitName,quantity:l.quantity,previous:l.previous,remaining:l.remaining,netVnd:l.netVnd})),returns:returns.map(({exchangeId,pendingRefund,...r})=>({...r,...(exchangeId?{exchangeId,pendingRefund}: {})}))};
 });
}
export function receiveDeliveredReturn(db:Kysely<Schema>,actor:string,id:string,input:Input,owner?:string) {
 const items=[...input.lines].sort((a,b)=>a.invoiceLineId.localeCompare(b.invoiceLineId));
 const hash=digest([id,items,input.reason,input.expectedValueVnd,input.confirmedSellable,...(input.confirmedReceived?[true]:[])]);
 return withStockTransaction(db,async trx=>{
  await requestLock(trx,'sales-return',actor,input.requestId);
  const s=await lockShipment(trx,id,false,owner);
  const {rows:[old]}=await sql<{id:string;code:string;hash:string;returnValueVnd:string;debtOffsetVnd:string;refundDueVnd:string}>`select id,code,input_hash as hash,return_value_vnd::text as "returnValueVnd",debt_offset_vnd::text as "debtOffsetVnd",refund_due_vnd::text as "refundDueVnd" from delivery_sales_returns where actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
  if(old){if(old.hash!==hash)throw replayMismatch();const {hash:_,...result}=old;void _;return result;}
  const source=await returnedSource(trx,id),proof=await deliveryFinancialProof(trx,id),byId=new Map(source.map(l=>[l.id,l]));
  // The customer may already have paid the carrier: offsetting unsettled COD would lose that refund
  // and later reject the money the carrier really remits.
  if(proof.debt>0n)throw codPending();
  const lines=items.map(item=>{const src=byId.get(item.invoiceLineId);if(!src||item.quantity>src.remaining)throw stale();return {id:randomUUID(),invoiceLineId:src.id,productId:src.productId,quantity:item.quantity,quantityBase:item.quantity*src.factor,movementId:src.movementId,netVnd:salesRefundForQuantity(src,src.previous,item.quantity),sellable:input.confirmedSellable};});
  const value=lines.reduce((n,l)=>n+BigInt(l.netVnd),0n);if(String(value)!==input.expectedValueVnd)throw stale();
  const returnId=randomUUID(),at=new Date();
  if(input.confirmedSellable)await postStock(trx,{kind:'DELIVERY_RETURN',warehouseId:s.warehouseId,documentId:returnId,postedAt:at},lines.map(l=>({lineId:l.id,productId:l.productId,quantityBase:l.quantityBase,sourceMovementId:l.movementId})));
  return recordDeliveryFinancialReturn(trx,s,actor,{id:returnId,at,kind:'CUSTOMER_RETURN',requestId:input.requestId,hash,reason:input.reason},lines,value,proof.debt);
 });
}
export const deliveryRefundInput=z.strictObject({requestId:uuid,receiptId:uuid,accountId:uuid,amountVnd:z.string().regex(/^[1-9][0-9]{0,17}$/u),reason:textValue(500),confirmedDisbursed:confirmation});
type Refund=z.infer<typeof deliveryRefundInput>;
async function refundContext(trx:DB,id:string,write=false) {
 const {rows:[target]}=await sql<{shipmentId:string;due:string;offset:string}>`select shipment_id as "shipmentId",refund_due_vnd::text as due,debt_offset_vnd::text as "offset" from delivery_sales_returns where id=${id}`.execute(trx);
 if(!target)throw bad();if(write)await lockShipment(trx,target.shipmentId);
 const proof=await deliveryFinancialProof(trx,target.shipmentId),{invoice}=proof;
 type Origin={id:string;code:string;amountVnd:string;kind:string;method?:'CASH'|'BANK'};
 const sources:Origin[]=[...proof.sources];
 // Money the customer paid the carrier is refundable before the carrier settles; later remittances become receipts.
 if(invoice.shortfallId)sources.push({id:invoice.shortfallId,code:invoice.shipmentCode,amountVnd:invoice.carrierShortfall,kind:'CARRIER_SHORTFALL'});
 const {rows:[total]}=await sql<{paid:string;invalid:boolean}>`select coalesce(-sum(e.amount_vnd),0)::text as paid,
   coalesce(bool_or((x.voucher_id is null and (d.voucher_id is null or d.return_id<>${id} or src.source_id is null)) or e.amount_vnd>=0 or exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)),false) invalid
   from cashbook_cash_entries e left join delivery_sales_return_disbursements d on d.voucher_id=e.id left join delivery_refund_origins src on src.shipment_id=${target.shipmentId} and src.source_id=coalesce(d.receipt_id,d.carrier_shortfall_id)
   left join sales_exchange_refunds_verified x on x.voucher_id=e.id and x.delivery_return_id=${id} where e.delivery_sales_return_id=${id}`.execute(trx);
 const remaining=BigInt(target.due)-BigInt(total!.paid);if(total!.invalid||remaining<0n)throw bad();
 const {rows:used}=await sql<{id:string;amount:string}>`select id,sum(amount)::text as amount from (select coalesce(d.receipt_id,d.carrier_shortfall_id) as id,-sum(e.amount_vnd) as amount from delivery_sales_return_disbursements d join cashbook_cash_entries e on e.id=d.voucher_id where coalesce(d.receipt_id,d.carrier_shortfall_id)=any(${sources.map(x=>x.id)}::uuid[]) group by 1 union all select receipt_id,sum(amount_vnd) from sales_exchange_sources_used where kind='DELIVERY' and source_id=${target.shipmentId} group by receipt_id) used group by id`.execute(trx);
 const byId=new Map(used.map(x=>[x.id,BigInt(x.amount)]));
 return {target,paid:total!.paid,remaining,sources:sources.map(s=>{let available=BigInt(s.amountVnd)-(byId.get(s.id)??0n);if(available<0n)throw bad();
  if(s.kind==='CARRIER_SHORTFALL'&&available>proof.carrierDebt)available=proof.carrierDebt;return {...s,limit:available<remaining?available:remaining};})};
}
export function deliveryRefundOptions(db:Kysely<Schema>,id:string) {
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  const x=await refundContext(trx,id);const {rows:funds}=await sql<{id:string;name:string;kind:string}>`select id,name,kind from cashbook_cash_accounts where active order by name,id`.execute(trx);
  return {refundDueVnd:x.target.due,paidRefundVnd:x.paid,remainingVnd:String(x.remaining),funds,receipts:x.sources.filter(s=>s.limit>0n).map(s=>({receiptId:s.id,receiptCode:s.code,...(s.method&&{method:s.method}),kind:s.kind,maxVnd:String(s.limit)}))};
 });
}
export function confirmDeliveryRefund(db:Kysely<Schema>,actor:string,id:string,input:Refund) {
 const hash=digest([id,input.receiptId,input.accountId,input.amountVnd,input.reason,input.confirmedDisbursed]);
 return db.transaction().execute(async trx=>{
  await requestLock(trx,'sales-refund',actor,input.requestId);
  const {rows:[old]}=await sql<{voucherId:string;code:string;amountVnd:string;hash:string}>`select e.id as "voucherId",e.code,(-e.amount_vnd)::text as "amountVnd",d.input_hash as hash from delivery_sales_return_disbursements d join cashbook_cash_entries e on e.id=d.voucher_id where d.actor_id=${actor} and d.request_id=${input.requestId}`.execute(trx);
  if(old){if(old.hash!==hash)throw replayMismatch();return {voucherId:old.voucherId,code:old.code,amountVnd:old.amountVnd};}
  const x=await refundContext(trx,id,true);
  const {rows:[exchange]}=await sql`select id from sales_exchanges where delivery_return_id=${id}`.execute(trx);
  if(exchange)throw new Problem(409,'EXCHANGE_REFUND_REQUIRED','Hoàn tiền đổi hàng qua luồng đổi hàng.');
  const receipt=x.sources.find(s=>s.id===input.receiptId),amount=BigInt(input.amountVnd);
  if(!receipt||amount>receipt.limit)throw stale();
  const fromCarrier=receipt.kind==='CARRIER_SHORTFALL';
  const fund=(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!;await assertCanSpend(trx,fund.id,amount);
  const code=await nextDocumentCode(trx,'PC'),voucherId=randomUUID();
  await sql`insert into cashbook_cash_entries(id,account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,delivery_sales_return_id)
    values(${voucherId},${fund.id},${code},${String(-amount)},${actor},now(),'DELIVERY_SALES_REFUND',${fund.name},${input.reason},${id})`.execute(trx);
  await sql`insert into delivery_sales_return_disbursements(voucher_id,return_id,receipt_id,carrier_shortfall_id,actor_id,request_id,input_hash) values(${voucherId},${id},${fromCarrier?null:receipt.id},${fromCarrier?receipt.id:null},${actor},${input.requestId},${hash})`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'delivery.sales_return.refund_confirmed',details:JSON.stringify({voucherId,sourceKind:receipt.kind,receiptId:receipt.id,accountId:fund.id,amountVnd:input.amountVnd})}).execute();
  return {voucherId,code,amountVnd:input.amountVnd};
 });
}
