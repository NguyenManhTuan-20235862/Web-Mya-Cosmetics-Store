import {deliveryDebtEvents,deliveryDebtSources} from './customer-delivery-debt.js';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {cashId,cashReason,nonzeroVnd,cashOperation,auditCash,type CashTrx} from '../cashbook/operations.js';
import {lockCashFunds} from '../cashbook/workflow.js';
import {invoiceSettlement} from '../cashbook/invoice-settlement.js';
import {nextDocumentCode} from '../../platform/document-codes.js';

const manual=z.array(z.strictObject({invoiceId:cashId,amountVnd:nonzeroVnd})).max(100)
  .refine(rows=>new Set(rows.map(r=>r.invoiceId)).size===rows.length);
export const collectCustomerDebtInput=z.strictObject({
  requestId:cashId,accountId:cashId,amountVnd:nonzeroVnd,reason:cashReason,confirmed:z.literal(true),
  allocations:manual.optional(),
});
export const allocateCustomerDebtInput=z.strictObject({requestId:cashId,receiptId:cashId,allocations:manual.min(1)});
export const debtHistoryInput=z.strictObject({from:z.iso.date().optional(),to:z.iso.date().optional()})
  .refine(q=>!(q.from&&q.to&&q.from>q.to));
const signedVnd=z.string().regex(/^(0|-?[1-9][0-9]{0,17})$/u);
export const adjustCustomerDebtInput=z.strictObject({
  requestId:cashId,expectedBalanceVnd:signedVnd,targetBalanceVnd:signedVnd,reason:cashReason,confirmed:z.literal(true),
});
const invalid=(message:string)=>new Problem(409,'CUSTOMER_DEBT_INVALID',message);
type Debt={invoiceId:string;code:string;postedAt:Date;remainingVnd:string};
async function lockCustomer(trx:CashTrx,id:string){
  const {rows:[row]}=await sql<{name:string}>`select name from customers where id=${id} for update`.execute(trx);
  if(!row)throw new Problem(404,'CUSTOMER_NOT_FOUND','Không tìm thấy khách hàng.');
  await sql`select i.id from sales_pos_invoices i join sales_pos_receivables d on d.invoice_id=i.id
    where d.customer_id=${id} order by i.id for update of i`.execute(trx);
  return row;
}
async function remaining(db:Kysely<Schema>,id:string){
  const {rows}=await sql<Debt>`select d.invoice_id as "invoiceId",i.code,d.posted_at as "postedAt",d.remaining_vnd::text as "remainingVnd"
    from customer_pos_debt_remaining d join sales_pos_invoices i on i.id=d.invoice_id
    join (${invoiceSettlement}) verified on verified.id=i.id and verified.balanced
    where d.customer_id=${id} and d.remaining_vnd>0 and not exists(
      select 1 from sales_pos_returns r where r.invoice_id=d.invoice_id and not exists(select 1 from sales_pos_return_postings p where p.return_id=r.id))
    order by d.posted_at,i.id`.execute(db);
  return rows;
}
async function unapplied(db:Kysely<Schema>,id:string){
  const {rows}=await sql<{id:string;code:string;remainingVnd:string}>`select r.id,e.code,
    (r.amount_vnd-coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.receipt_id=r.id),0))::text as "remainingVnd"
    from customer_debt_receipts r join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id where r.customer_id=${id} and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=r.id)
    order by r.posted_at,r.id`.execute(db);
  return rows.filter(r=>BigInt(r.remainingVnd)>0n);
}
const sum=(rows:readonly {remainingVnd:string}[])=>rows.reduce((n,r)=>n+BigInt(r.remainingVnd),0n);
function collectible(debts:Debt[],credits:{remainingVnd:string}[],ledgerBalance:string){
  const invoiceDebt=sum(debts)-sum(credits),balance=BigInt(ledgerBalance);
  const cap=invoiceDebt<balance?invoiceDebt:balance;
  return cap>0n?cap:0n;
}
type Allocation=z.infer<typeof manual>[number];
function choose(debts:Debt[],amount:bigint,requested?:Allocation[]){
  if(requested!==undefined){
    const byId=new Map(debts.map(d=>[d.invoiceId,BigInt(d.remainingVnd)]));
    if(requested.reduce((n,a)=>n+BigInt(a.amountVnd),0n)>amount||
      requested.some(a=>BigInt(a.amountVnd)>(byId.get(a.invoiceId)??0n)))throw invalid('Phân bổ vượt số tiền thu hoặc công nợ hóa đơn.');
    return requested;
  }
  const rows:Allocation[]=[];
  for(const d of debts){if(amount===0n)break;const value=BigInt(d.remainingVnd)<amount?BigInt(d.remainingVnd):amount;
    rows.push({invoiceId:d.invoiceId,amountVnd:String(value)});amount-=value;}
  return rows;
}
async function writeAllocations(trx:CashTrx,actor:string,receiptId:string,allocations:Allocation[],at:Date){
  for(const row of allocations)await sql`insert into customer_debt_allocations(receipt_id,invoice_id,amount_vnd,actor_id,posted_at)
    values(${receiptId},${row.invoiceId},${row.amountVnd},${actor},${at})`.execute(trx);
}

type History={id:string;code:string;kind:string;postedAt:Date;amountVnd:string;balanceVnd:string};
async function ledger(db:Kysely<Schema>,customer:string,includeDelivery=false){
  return (await sql<History>`with events as (
    select i.id,i.code,'SALE' as kind,i.completed_at as at,i.total_vnd as amount,0 as seq from sales_pos_invoices i where i.customer_id=${customer}
    union all select e.id,e.code,'SALE_PAYMENT',e.posted_at,-e.amount_vnd,1 from cashbook_cash_entries e join sales_pos_invoices i on i.id=e.invoice_id where i.customer_id=${customer}
    union all select a.receipt_id,e.code,'DEPOSIT_APPLIED',a.posted_at,-a.amount_vnd,1 from cashbook_deposit_allocations a
      join cashbook_cash_entries e on e.id=a.receipt_id join sales_pos_invoices i on i.id=a.invoice_id where i.customer_id=${customer}
    union all select r.id,r.code,'RETURN',r.completed_at,-r.refund_vnd,0 from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where i.customer_id=${customer}
    union all select e.id,e.code,'REFUND',e.posted_at,-e.amount_vnd,1 from cashbook_cash_entries e join sales_pos_returns r on r.id=e.return_id
      join sales_pos_invoices i on i.id=r.invoice_id where i.customer_id=${customer}
    union all select r.id,e.code,'DEBT_RECEIPT',r.posted_at,-r.amount_vnd,1 from customer_debt_receipts r join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id where r.customer_id=${customer}
    union all select v.id,e.code,'DEBT_RECEIPT_REVERSAL',v.posted_at,r.amount_vnd,1
      from customer_debt_receipt_reversals v join customer_debt_receipts r on r.id=v.receipt_id
      join cashbook_cash_entries e on e.customer_debt_reversal_id=v.id where r.customer_id=${customer}
    union all select customer_id,source_reference,'OPENING',as_of,amount_vnd,-1 from customer_debt_opening_balances where customer_id=${customer}
    union all select id,id::text,'ADJUSTMENT',posted_at,amount_vnd,0 from customer_debt_adjustments where customer_id=${customer}
    ${includeDelivery?sql`union all ${deliveryDebtEvents(customer)}`:sql``}
  ) select id,code,kind,at as "postedAt",amount::text as "amountVnd",
    sum(amount) over(order by at,seq,id,code,kind rows unbounded preceding)::text as "balanceVnd"
    from events order by at,seq,id,code,kind`.execute(db)).rows;
}
export async function customerDebtSummary(db:Kysely<Schema>,customer:string,query:z.infer<typeof debtHistoryInput>){
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows:[exists]}=await sql<{openingVerified:boolean}>`select exists(select 1 from customer_debt_opening_balances where customer_id=c.id) as "openingVerified"
      from customers c where c.id=${customer}`.execute(trx);
    if(!exists)throw new Problem(404,'CUSTOMER_NOT_FOUND','Không tìm thấy khách hàng.');
    const rows=await ledger(trx,customer,true),posRows=await ledger(trx,customer),debts=await remaining(trx,customer),credits=await unapplied(trx,customer);
    const carrier=await deliveryDebtSources(trx,customer);
    const lower=query.from?new Date(query.from+'T00:00:00+07:00').getTime():-Infinity;
    const upper=query.to?new Date(query.to+'T00:00:00+07:00').getTime()+86400000:Infinity;
    return {scope:'POS_AND_DELIVERY' as const,openingVerified:exists.openingVerified,ledgerBalanceVnd:rows.at(-1)?.balanceVnd??'0',...carrier,
      receivableVnd:String(collectible(debts,credits,posRows.at(-1)?.balanceVnd??'0')),invoices:debts,unapplied:credits,
      history:rows.filter(r=>r.postedAt.getTime()>=lower&&r.postedAt.getTime()<upper)};
  });
}
export function collectCustomerDebt(db:Kysely<Schema>,actor:string,customer:string,input:z.infer<typeof collectCustomerDebtInput>){
  return cashOperation(db,actor,'customer.debt.collect',input.requestId,{customer,...input},async trx=>{
    const person=await lockCustomer(trx,customer);
    const debts=await remaining(trx,customer),credits=await unapplied(trx,customer), amount=BigInt(input.amountVnd);
    if(amount>collectible(debts,credits,(await ledger(trx,customer)).at(-1)?.balanceVnd??'0'))throw invalid('Số tiền thu vượt công nợ POS đã xác minh.');
    const allocations=choose(debts,amount,input.allocations);
    const account=(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!;
    const at=new Date();
    const {rows:[receipt]}=await sql<{id:string}>`insert into customer_debt_receipts(customer_id,account_id,amount_vnd,actor_id,posted_at,reason)
      values(${customer},${account.id},${input.amountVnd},${actor},${at},${input.reason}) returning id`.execute(trx);
    const code=await nextDocumentCode(trx,'PT');
    const {rows:[voucher]}=await sql<{id:string}>`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,
      customer_debt_receipt_id,account_name_snapshot,note,counterparty)
      values(${account.id},${code},${input.amountVnd},${actor},${at},'CUSTOMER_DEBT_RECEIPT',${receipt!.id},${account.name},${input.reason},${person.name}) returning id`.execute(trx);
    await writeAllocations(trx,actor,receipt!.id,allocations,at);
    const result={receiptId:receipt!.id,voucherId:voucher!.id,code,amountVnd:input.amountVnd,allocations,
      unappliedVnd:String(amount-allocations.reduce((n,a)=>n+BigInt(a.amountVnd),0n))};
    await auditCash(trx,actor,'customer.debt.collect',customer,result);
    return result;
  });
}
export function allocateCustomerDebt(db:Kysely<Schema>,actor:string,customer:string,input:z.infer<typeof allocateCustomerDebtInput>){
  return cashOperation(db,actor,'customer.debt.allocate',input.requestId,{customer,...input},async trx=>{
    await lockCustomer(trx,customer);
    const receipt=(await unapplied(trx,customer)).find(r=>r.id===input.receiptId);
    if(!receipt)throw invalid('Phiếu thu không còn số tiền chưa phân bổ.');
    const allocations=choose(await remaining(trx,customer),BigInt(receipt.remainingVnd),input.allocations);
    await writeAllocations(trx,actor,receipt.id,allocations,new Date());
    const result={receiptId:receipt.id,allocations,unappliedVnd:String(BigInt(receipt.remainingVnd)-allocations.reduce((n,a)=>n+BigInt(a.amountVnd),0n))};
    await auditCash(trx,actor,'customer.debt.allocate',customer,result);
    return result;
  });
}
export function adjustCustomerDebt(db:Kysely<Schema>,actor:string,customer:string,input:z.infer<typeof adjustCustomerDebtInput>){
  return cashOperation(db,actor,'customer.debt.adjust',input.requestId,{customer,...input},async trx=>{
    await lockCustomer(trx,customer);
    await sql`select s.id from shipments s join delivery_invoices i on i.id=s.invoice_id where i.customer_id=${customer} order by s.id for update of s,i`.execute(trx);
    if((await deliveryDebtSources(trx,customer)).deliveryUnverified)throw invalid('Chứng từ giao hàng chưa đối chiếu; chưa thể điều chỉnh số dư chung.');
    const old=(await ledger(trx,customer,true)).at(-1)?.balanceVnd??'0';
    const delta=BigInt(input.targetBalanceVnd)-BigInt(old);
    if(old!==input.expectedBalanceVnd||delta===0n||BigInt(input.targetBalanceVnd)<0n||delta>=10n**18n||delta<=-(10n**18n))
      throw invalid('Số dư đã thay đổi hoặc giá trị điều chỉnh không hợp lệ.');
    const {rows:[row]}=await sql<{id:string}>`insert into customer_debt_adjustments(customer_id,amount_vnd,reason,actor_id,posted_at)
      values(${customer},${String(delta)},${input.reason},${actor},now()) returning id`.execute(trx);
    const result={id:row!.id,amountVnd:String(delta),balanceVnd:input.targetBalanceVnd};
    await auditCash(trx,actor,'customer.debt.adjust',customer,{...result,reason:input.reason});
    return result;
  });
}
