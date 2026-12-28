import {reconcileTender,lockTenderAccounts} from '../sales/pos-tender.js';
import {randomUUID} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {withStockTransaction,postStock} from '../inventory/post.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {salesRefundForQuantity} from '../../platform/sales-pricing.js';
import {lockCashFunds,assertCanSpend} from '../cashbook/workflow.js';
import {recordSalesRefund} from '../cashbook/sales-refund.js';
import {deliveryFinancialProof} from '../financial-proof/delivery.js';
import {recordDeliveryFinancialReturn,returnedSource,codPending} from '../delivery/financial-returns.js';
import {lockShipment} from '../delivery/workflow.js';
import {checkoutPosInTransaction,posCheckoutInput} from '../sales/pos-source.js';
import {lockReturnRequest,returnConflict,returnDigest,preparePosReturn,recordPosReturn,verifiedReceipts} from '../sales/return-post.js';
import {posReturnSource} from '../sales/return-source.js';

type DB=Transaction<Schema>;
type Kind='POS'|'DELIVERY';
type TenderSource={id:string;amountVnd:string;accountId:string};
type Allocation={receiptId:string;amount:string};
const uuid=z.uuid().toLowerCase(),quantity=z.number().int().min(1).max(2147483647),vnd=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
const issue=z.strictObject({productId:uuid,unitId:uuid,quantity,expectedFactor:quantity,expectedUnitPriceVnd:vnd});
const returned=z.strictObject({invoiceLineId:uuid,quantity,sellable:z.boolean()});
export const exchangeInput=z.strictObject({
  sourceKind:z.enum(['POS','DELIVERY']),invoiceId:uuid,requestId:uuid,expectedValueVnd:vnd,expectedDebtOffsetVnd:vnd,expectedCreditVnd:vnd,
  expectedNewTotalVnd:vnd,cashTenderVnd:vnd,bankVnd:vnd,bankAccountId:uuid.optional(),refundAccountId:uuid.optional(),
  confirmed:z.literal(true),reason:z.string().trim().min(1).max(500),
  lines:z.array(returned).min(1).max(100).refine(a=>new Set(a.map(x=>x.invoiceLineId)).size===a.length),
  newLines:z.array(issue).min(1).max(100).refine(a=>new Set(a.map(x=>x.productId+'/'+x.unitId)).size===a.length),
});
type Input=z.infer<typeof exchangeInput>;
export const exchangeRefundInput=z.strictObject({requestId:uuid,accountId:uuid,reason:z.string().trim().min(1).max(500),confirmedDisbursed:z.literal(true)});
type Result={exchangeId:string;returnId:string;returnCode:string;invoiceId:string;invoiceCode:string;returnValueVnd:string;debtOffsetVnd:string;creditVnd:string;
  refundDueVnd:string;additionalVnd:string;refundVoucherId:string|null;refundVoucherCode:string|null};
const shortage=()=>new Problem(409,'EXCHANGE_SOURCE_UNVERIFIED','Không đủ nguồn thực thu đã xác minh để bù hoặc hoàn tiền.');
const stale=()=>new Problem(409,'EXCHANGE_VALUE_CHANGED','Số tiền đổi hàng đã thay đổi, hãy kiểm tra lại.');
const min=(a:bigint,b:bigint)=>a<b?a:b;
type Customer={id:string;code:string;name:string};
async function customerSnapshot(trx:DB,kind:Kind,id:string){
  const {rows:[row]}=await (kind==='POS'?sql<{customer:Customer|null;id:string|null}>`select customer_id id,customer_snapshot customer from sales_pos_invoices where id=${id}`
    :sql<{customer:Customer|null;id:string|null}>`select customer_id id,case when customer_id is not null then jsonb_build_object('id',customer_id,'code',customer_code,'name',customer_name) end customer from delivery_invoices where id=${id}`).execute(trx);
  if(!row||row.id&&(!row.customer||row.customer.id!==row.id||!row.customer.code||!row.customer.name))throw shortage();
  return row.id?row.customer:null;
}

/** Source invoice lock is held by caller. Each real receipt can be split between
 * credit and disbursement, with allocations scoped to the invoice that owns it. */
async function available(trx:DB,kind:Kind,sourceId:string,sources:TenderSource[]) {
  if(!sources.length)return [];
  const ids=sources.map(s=>s.id).sort();
  await sql`select id from cashbook_cash_entries where id=any(${ids}::uuid[]) order by id for update`.execute(trx);
  const direct=kind==='POS'?sql`select d.receipt_id,-sum(v.amount_vnd) amount from sales_pos_return_disbursements d
    join cashbook_cash_entries v on v.id=d.voucher_id join sales_pos_returns r on r.id=d.return_id where r.invoice_id=${sourceId} group by 1`
    :sql`select d.receipt_id,-sum(v.amount_vnd) amount from delivery_sales_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id
    join delivery_sales_returns r on r.id=d.return_id where r.shipment_id=${sourceId} and d.receipt_id is not null group by 1`;
  const {rows:used}=await sql<{id:string;amount:string}>`select receipt_id id,sum(amount)::text amount from (
    ${direct} union all select receipt_id,amount_vnd from sales_exchange_sources_used where kind=${kind} and source_id=${sourceId}
  ) u group by receipt_id`.execute(trx);
  const byId=new Map(used.map(x=>[x.id,BigInt(x.amount)]));
  return sources.sort((a,b)=>a.id.localeCompare(b.id)).map(s=>{
    const remaining=BigInt(s.amountVnd)-(byId.get(s.id)??0n);if(remaining<0n)throw shortage();return {id:s.id,remaining};
  });
}
function allocate(legs:{id:string;remaining:bigint}[],amount:bigint) {
  const allocations:Allocation[]=[];
  for(const leg of legs){const used=min(leg.remaining,amount);if(used>0n){allocations.push({receiptId:leg.id,amount:String(used)});leg.remaining-=used;amount-=used;}}
  if(amount!==0n)throw shortage();
  return allocations;
}
async function payExchange(trx:DB,actor:string,exchangeId:string,kind:Kind,returnId:string,sourceId:string,sources:TenderSource[],due:bigint,input:{requestId:string;accountId:string;reason:string},hash:string) {
  if(due<=0n)throw new Problem(409,'EXCHANGE_NO_REFUND','Phiếu đổi không còn tiền phải hoàn.');
  const allocations=allocate(await available(trx,kind,sourceId,sources),due);
  let voucher:{id:string;code:string};
  if(kind==='POS')voucher=await recordSalesRefund(trx,actor,returnId,input.accountId,due,input.reason);
  else {
    const fund=(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!;
    await assertCanSpend(trx,fund.id,due);voucher={id:randomUUID(),code:await nextDocumentCode(trx,'PC')};
    await sql`insert into cashbook_cash_entries(id,account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,delivery_sales_return_id)
      values(${voucher.id},${fund.id},${voucher.code},${String(-due)},${actor},now(),'DELIVERY_SALES_REFUND',${fund.name},${input.reason},${returnId})`.execute(trx);
  }
  await sql`insert into sales_exchange_refunds(voucher_id,exchange_id,actor_id,request_id,input_hash)
    values(${voucher.id},${exchangeId},${actor},${input.requestId},${hash})`.execute(trx);
  for(const a of allocations)await sql`insert into sales_exchange_refund_sources(voucher_id,receipt_id,amount_vnd) values(${voucher.id},${a.receiptId},${a.amount})`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:exchangeId,action:'sales_exchange.refunded',details:JSON.stringify({voucherId:voucher.id,amount:String(due),sourceCount:allocations.length})}).execute();
  return voucher;
}

export async function exchangeSalesReturn(db:Kysely<Schema>,actor:string,input:Input,owner?:string) {
  const items=[...input.lines].sort((a,b)=>a.invoiceLineId.localeCompare(b.invoiceLineId));
  const hash=returnDigest({...input,lines:items});
  return withStockTransaction(db,async trx=>{
    await lockReturnRequest(trx,'sales-exchange',actor,input.requestId);
    const {rows:[old]}=await sql<{input_hash:string;result:Result}>`select x.input_hash,x.result || jsonb_build_object('refundVoucherId',r.voucher_id,'refundVoucherCode',v.code) result from sales_exchanges x left join sales_exchange_refunds r on r.exchange_id=x.id and r.actor_id=x.actor_id and r.request_id=x.request_id left join cashbook_cash_entries v on v.id=r.voucher_id where x.actor_id=${actor} and x.request_id=${input.requestId}`.execute(trx);
    if(old){if(old.input_hash!==hash)returnConflict();return old.result;}
    const postedAt=new Date();
    const pos=input.sourceKind==='POS'?await preparePosReturn(trx,input.invoiceId,items,input.expectedValueVnd):null;
    const shipment=pos?null:await lockShipment(trx,input.invoiceId,true,owner);
    const proof=shipment?await deliveryFinancialProof(trx,shipment.id):null;
    if(proof&&(proof.debt!==0n||proof.carrierDebt!==0n))throw codPending();
    const deliveryLines=shipment?await returnedSource(trx,shipment.id):[];
    const replacementLines=shipment?items.map(item=>{
      const src=deliveryLines.find(x=>x.id===item.invoiceLineId);if(!src||item.quantity>src.remaining)throw stale();
      return {id:randomUUID(),invoiceLineId:src.id,productId:src.productId,quantity:item.quantity,quantityBase:item.quantity*src.factor,
        movementId:src.movementId,netVnd:salesRefundForQuantity(src,src.previous,item.quantity),sellable:item.sellable};
    }):[];
    const value=pos?.value??replacementLines.reduce((sum,x)=>sum+BigInt(x.netVnd),0n);
    const debt=pos?.debt??0n;
    const due=value-debt,newTotal=BigInt(input.expectedNewTotalVnd),credit=min(due,newTotal),additional=newTotal-credit,refund=due-credit;
    if(String(value)!==input.expectedValueVnd||String(debt)!==input.expectedDebtOffsetVnd||String(credit)!==input.expectedCreditVnd)throw stale();
    if(BigInt(input.cashTenderVnd)+BigInt(input.bankVnd)!==additional||
      (BigInt(input.cashTenderVnd)>0n&&BigInt(input.bankVnd)>0n)||(refund===0n&&!!input.refundAccountId))
      throw new Problem(422,'EXCHANGE_PAYMENT_INVALID','Chỉ ghi đủ phần tiền chênh qua một phương thức.');
    const warehouseId=pos?.invoice.warehouseId??shipment!.warehouseId,sourceId=pos?.invoice.id??shipment!.id;
    const sources=pos?pos.receipts:proof!.sources;
    const customer=await customerSnapshot(trx,input.sourceKind,input.invoiceId);
    const sourceFunds=await available(trx,input.sourceKind,sourceId,sources);
    const creditLegs=allocate(sourceFunds,credit);
    if(refund>sourceFunds.reduce((n,s)=>n+s.remaining,0n))throw shortage();
    // Lock funds before inventory. Ensure there is enough real money for immediate refund, not the noncash credit.
    if(input.refundAccountId){await lockCashFunds(trx,[input.refundAccountId]);await assertCanSpend(trx,input.refundAccountId,refund);}
    await lockTenderAccounts(trx,warehouseId,reconcileTender(additional,input));
    const meta={requestId:randomUUID(),hash,reason:input.reason};
    let returned:{id:string;code:string};
    if(pos)returned=await recordPosReturn(trx,actor,pos,meta,credit,new Map(items.map(l=>[l.invoiceLineId,l.sellable])));
    else{
      const id=randomUUID(),accepted=replacementLines.filter(x=>x.sellable);
      if(accepted.length)await postStock(trx,{kind:'DELIVERY_RETURN',warehouseId,documentId:id,postedAt},accepted.map(l=>({lineId:l.id,productId:l.productId,quantityBase:l.quantityBase,sourceMovementId:l.movementId})));
      returned=await recordDeliveryFinancialReturn(trx,shipment!,actor,{...meta,id,at:postedAt,kind:'CUSTOMER_RETURN'},replacementLines,value,debt,credit);
    }
    const sale=await checkoutPosInTransaction(trx,actor,posCheckoutInput.parse({
      requestId:randomUUID(),warehouseId,expectedTotalVnd:input.expectedNewTotalVnd,cashTenderVnd:input.cashTenderVnd,bankVnd:input.bankVnd,
      bankAccountId:input.bankAccountId,confirmed:true,lines:input.newLines,
    }),credit,customer);
    const exchangeId=randomUUID(),result:Result={exchangeId,returnId:returned.id,returnCode:returned.code,invoiceId:sale.id,invoiceCode:sale.code,
      returnValueVnd:String(value),debtOffsetVnd:String(debt),creditVnd:String(credit),refundDueVnd:String(refund),additionalVnd:String(additional),refundVoucherId:null,refundVoucherCode:null};
    // Insert linkage before optional refund so its lineage can be verified in this transaction.
    await sql`insert into sales_exchanges(id,actor_id,request_id,input_hash,pos_return_id,delivery_return_id,new_invoice_id,credit_vnd,posted_at,result)
      values(${exchangeId},${actor},${input.requestId},${hash},${pos?returned.id:null},${pos?null:returned.id},${sale.id},${String(credit)},${postedAt},${JSON.stringify(result)}::jsonb)`.execute(trx);
    for(const a of creditLegs)await sql`insert into sales_exchange_credit_sources(exchange_id,receipt_id,amount_vnd) values(${exchangeId},${a.receiptId},${a.amount})`.execute(trx);
    // Immutable result contains the pair. Derive refund voucher identity from
    // the refund table for replay, rather than modifying that result.
    if(input.refundAccountId){const voucher=await payExchange(trx,actor,exchangeId,input.sourceKind,returned.id,sourceId,sources,refund,
      {requestId:input.requestId,accountId:input.refundAccountId,reason:input.reason},hash);result.refundVoucherId=voucher.id;result.refundVoucherCode=voucher.code;}
    await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:exchangeId,action:'sales_exchange.completed',details:JSON.stringify(result)}).execute();
    return result;
  });
}

export function confirmExchangeRefund(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof exchangeRefundInput>){
  const hash=returnDigest([id,input]);
  return withStockTransaction(db,async trx=>{
    await lockReturnRequest(trx,'exchange-refund',actor,input.requestId);
    const {rows:[old]}=await sql<{hash:string;voucherId:string;code:string;amountVnd:string}>`select r.input_hash hash,v.id "voucherId",v.code,(-v.amount_vnd)::text "amountVnd" from sales_exchange_refunds r join cashbook_cash_entries v on v.id=r.voucher_id where r.actor_id=${actor} and r.request_id=${input.requestId}`.execute(trx);
    if(old){if(old.hash!==hash)returnConflict();return {voucherId:old.voucherId,code:old.code,amountVnd:old.amountVnd};}
    const {rows:[x]}=await sql<{id:string;posId:string|null;deliveryId:string|null}>`select id,pos_return_id "posId",delivery_return_id "deliveryId" from sales_exchanges where id=${id} for update`.execute(trx);
    if(!x)throw new Problem(404,'EXCHANGE_NOT_FOUND','Không tìm thấy lần đổi hàng.');
    if((await sql`select 1 from sales_exchange_refunds where exchange_id=${id}`.execute(trx)).rows.length)throw new Problem(409,'EXCHANGE_ALREADY_REFUNDED','Phiếu đổi đã hoàn tiền.');
    const kind=x.posId?'POS':'DELIVERY',returnId=x.posId??x.deliveryId!;
    const {rows:[target]}=await (x.posId?sql<{sourceId:string;due:string}>`select r.invoice_id "sourceId",p.refund_due_vnd::text due from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id where r.id=${returnId}`
      :sql<{sourceId:string;due:string}>`select shipment_id "sourceId",refund_due_vnd::text due from delivery_sales_returns where id=${returnId}`).execute(trx);
    if(!target)throw shortage();
    let sources:TenderSource[];
    if(kind==='POS'){
      await sql`select c.id from customers c join sales_pos_invoices i on i.customer_id=c.id where i.id=${target.sourceId} for update of c`.execute(trx);
      const {invoice}=await posReturnSource(trx,target.sourceId,true);sources=await verifiedReceipts(trx,invoice);}
    else {await lockShipment(trx,target.sourceId);const proof=await deliveryFinancialProof(trx,target.sourceId);if(proof.debt||proof.carrierDebt)throw codPending();sources=proof.sources;}
    const voucher=await payExchange(trx,actor,x.id,kind,returnId,target.sourceId,sources,BigInt(target.due),input,hash);
    return {voucherId:voucher.id,code:voucher.code,amountVnd:target.due};
  });
}

export const exchangeSourceInput=z.strictObject({sourceKind:z.enum(['POS','DELIVERY']),invoiceId:uuid});
export const exchangePreviewInput=exchangeSourceInput.extend({lines:z.array(returned).min(1).max(100).refine(a=>new Set(a.map(x=>x.invoiceLineId)).size===a.length),expectedValueVnd:vnd,expectedNewTotalVnd:vnd});
export function exchangeSource(db:Kysely<Schema>,input:z.infer<typeof exchangeSourceInput>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    if(input.sourceKind==='POS'){
      const {invoice,lines}=await posReturnSource(trx,input.invoiceId);
      return {warehouseId:invoice.warehouseId,invoiceCode:invoice.code,lines:lines.map(l=>({invoiceLineId:l.invoiceLineId,sku:l.sku,name:l.name,unitName:l.unitName,quantitySold:l.quantitySold,quantityRemaining:l.quantityRemaining,unitPriceVnd:l.unitPriceVnd,netVnd:l.netVnd}))};
    }
    const {rows:[s]}=await sql<{id:string;warehouseId:string;code:string}>`select s.id,i.warehouse_id "warehouseId",i.code from shipments s join delivery_invoices i on i.id=s.invoice_id where i.id=${input.invoiceId}`.execute(trx);
    if(!s)throw shortage();
    const proof=await deliveryFinancialProof(trx,s.id);if(proof.debt||proof.carrierDebt)throw codPending();
    const lines=await returnedSource(trx,s.id);
    return {warehouseId:s.warehouseId,invoiceCode:s.code,lines:lines.map(l=>({invoiceLineId:l.id,sku:l.sku,name:l.name,unitName:l.unitName,quantitySold:l.quantity,quantityRemaining:l.remaining,unitPriceVnd:l.unitPriceVnd,netVnd:l.netVnd}))};
  });
}
export function previewExchange(db:Kysely<Schema>,input:z.infer<typeof exchangePreviewInput>,owner?:string) {
  return db.transaction().execute(async trx=>{
    let value:bigint,debt:bigint;
    if(input.sourceKind==='POS'){
      const pos=await preparePosReturn(trx,input.invoiceId,input.lines,input.expectedValueVnd);value=pos.value;debt=pos.debt;
    }else{
      const s=await lockShipment(trx,input.invoiceId,true,owner);
      const proof=await deliveryFinancialProof(trx,s.id);if(proof.debt||proof.carrierDebt)throw codPending();
      const lines=await returnedSource(trx,s.id);
      value=input.lines.reduce((n,item)=>{const line=lines.find(l=>l.id===item.invoiceLineId);if(!line||item.quantity>line.remaining)throw stale();return n+BigInt(salesRefundForQuantity(line,line.previous,item.quantity));},0n);
      debt=0n;
    }
    if(String(value)!==input.expectedValueVnd)throw stale();
    const total=BigInt(input.expectedNewTotalVnd),credit=min(value-debt,total);
    return {returnValueVnd:String(value),debtOffsetVnd:String(debt),creditVnd:String(credit),additionalVnd:String(total-credit),refundDueVnd:String(value-debt-credit)};
  });
}