import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {recordSalesRefund} from '../cashbook/sales-refund.js';
import {lockReturnRequest,returnConflict,returnDigest,verifiedReceipts} from './return-post.js';
import {posReturnSource} from './return-source.js';

const uuid=z.uuid().toLowerCase();
export const salesRefundInput=z.strictObject({
  requestId:uuid,receiptId:uuid,accountId:uuid.optional(),amountVnd:z.string().regex(/^[1-9][0-9]{0,17}$/u),
  reason:z.string().trim().min(1).max(500),confirmedDisbursed:z.literal(true),
});
type Input=z.infer<typeof salesRefundInput>;
type DB=Transaction<Schema>;
type Result={voucherId:string;code:string;amountVnd:string};

const refused=()=>new Problem(409,'SALES_REFUND_SOURCE_UNVERIFIED','Phiếu trả hoặc nguồn tiền chưa đủ điều kiện hoàn.');
async function refundContext(trx:DB,returnId:string,write=false) {
  const {rows:[target]}=await sql<{invoiceId:string;due:string;offset:string;value:string;credit:string}>`
    select r.invoice_id as "invoiceId",p.refund_due_vnd::text as due,p.debt_offset_vnd::text as "offset",r.refund_vnd::text as value,p.exchange_credit_vnd::text as credit
    from sales_pos_return_postings p join sales_pos_returns r on r.id=p.return_id where p.return_id=${returnId}`.execute(trx);
  if(!target||BigInt(target.due)+BigInt(target.offset)+BigInt(target.credit)!==BigInt(target.value)) throw refused();
  if(write) await sql`select c.id from customers c join sales_pos_invoices i on i.customer_id=c.id where i.id=${target.invoiceId} for update of c`.execute(trx);
  const {invoice}=await posReturnSource(trx,target.invoiceId,write);
  const receipts=await verifiedReceipts(trx,invoice);
  const {rows:[totals]}=await sql<{paid:string;unverified:boolean}>`
    select coalesce(-sum(v.amount_vnd),0)::text as paid,
      coalesce(bool_or((x.voucher_id is null and (d.voucher_id is null or d.return_id<>v.return_id or src.receipt_id is null or p.amount_vnd<=0)) or v.amount_vnd>=0 or exists(select 1 from cashbook_cash_entries dual where dual.reverses_id=v.id)),false) as unverified
    from cashbook_cash_entries v join sales_pos_returns r on r.id=v.return_id
    left join sales_pos_return_disbursements d on d.voucher_id=v.id left join cashbook_cash_entries p on p.id=d.receipt_id
    left join sales_pos_refund_sources src on src.receipt_id=d.receipt_id and src.invoice_id=r.invoice_id
    left join sales_exchange_refunds_verified x on x.voucher_id=v.id and x.pos_return_id=r.id
    where v.return_id=${returnId}`.execute(trx);
  const due=BigInt(target.due)-BigInt(totals!.paid);
  if(totals!.unverified||due<0n) throw refused();
  const {rows:used}=await sql<{id:string;amount:string}>`
    select id,sum(amount)::text as amount from (select d.receipt_id as id,-sum(v.amount_vnd) as amount
    from sales_pos_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id
    join sales_pos_returns r on r.id=d.return_id
    where r.invoice_id=${target.invoiceId} and d.receipt_id=any(${receipts.map(r=>r.id)}::uuid[]) group by d.receipt_id union all select receipt_id,sum(amount_vnd) from sales_exchange_sources_used where kind='POS' and source_id=${target.invoiceId} group by receipt_id) used group by id`.execute(trx);
  const usedBy=new Map(used.map(row=>[row.id,BigInt(row.amount)]));
  const sources=receipts.map(r=>{
    const remaining=BigInt(r.amountVnd)-(usedBy.get(r.id)??0n);
    if(remaining<0n) throw refused();
    return {receiptId:r.id,accountId:r.accountId,receiptCode:r.code,method:r.method,
      limit:remaining<due?remaining:due};
  });
  const {rows:[bad]}=await sql<{invalid:boolean}>`select exists(select 1 from sales_pos_return_disbursements d
    join cashbook_cash_entries v on v.id=d.voucher_id join cashbook_cash_entries p on p.id=d.receipt_id
    where d.receipt_id=any(${receipts.map(r=>r.id)}::uuid[]) group by d.receipt_id,p.amount_vnd having -sum(v.amount_vnd)>p.amount_vnd) as invalid`.execute(trx);
  if(bad!.invalid) throw refused();
  return {target,paid:totals!.paid,due,sources};
}
export function salesRefundOptions(db:Kysely<Schema>,returnId:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {target,paid,due,sources}=await refundContext(trx,returnId);
    const {rows:funds}=await sql<{id:string;name:string;kind:"CASH"|"BANK"}>`select id,name,kind from cashbook_cash_accounts where active order by name,id`.execute(trx);
    return {debtOffsetVnd:target.offset,refundDueVnd:target.due,paidRefundVnd:paid,remainingVnd:String(due),funds,
      receipts:sources.filter(s=>s.limit>0n).map(({receiptId,receiptCode,method,limit})=>({receiptId,receiptCode,method,maxVnd:String(limit)}))};
  });
}
export function confirmSalesRefund(db:Kysely<Schema>,actor:string,returnId:string,input:Input) {
  const hash=returnDigest([returnId,input.receiptId,input.amountVnd,input.reason,input.confirmedDisbursed,...(input.accountId?[input.accountId]:[])]);
  return db.transaction().execute(async trx=>{
    await lockReturnRequest(trx,'sales-refund',actor,input.requestId);
    const {rows:[old]}=await sql<Result & {hash:string}>`
      select v.id as "voucherId",v.code,(-v.amount_vnd)::text as "amountVnd",d.input_hash as hash
      from sales_pos_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id
      where d.actor_id=${actor} and d.request_id=${input.requestId}`.execute(trx);
    if(old) {
      if(old.hash!==hash) returnConflict();
      return {voucherId:old.voucherId,code:old.code,amountVnd:old.amountVnd};
    }
    const {sources}=await refundContext(trx,returnId,true);
    const {rows:[exchange]}=await sql`select id from sales_exchanges where pos_return_id=${returnId}`.execute(trx);
    if(exchange)throw new Problem(409,'EXCHANGE_REFUND_REQUIRED','Hoàn tiền đổi hàng qua luồng đổi hàng.');
    const receipt=sources.find(r=>r.receiptId===input.receiptId);
    const amount=BigInt(input.amountVnd);
    if(!receipt||amount>receipt.limit) throw new Problem(409,'SALES_REFUND_EXCEEDS_SOURCE','Số hoàn vượt nghĩa vụ còn lại hoặc số thực thu của phiếu thu gốc.');
    const voucher=await recordSalesRefund(trx,actor,returnId,input.accountId??receipt.accountId,amount,input.reason);
    await sql`insert into sales_pos_return_disbursements(voucher_id,return_id,receipt_id,actor_id,request_id,input_hash)
      values(${voucher.id},${returnId},${receipt.receiptId},${actor},${input.requestId},${hash})`.execute(trx);
    await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:returnId,action:'sales_return.refund_confirmed',
      details:JSON.stringify({voucherId:voucher.id,receiptId:receipt.receiptId,accountId:input.accountId??receipt.accountId,amountVnd:String(amount)})}).execute();
    return {voucherId:voucher.id,code:voucher.code,amountVnd:String(amount)};
  });
}
