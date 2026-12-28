import {createHash,randomUUID} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {Problem} from '../../platform/problem.js';
import {postStock,withStockTransaction} from '../inventory/post.js';
import {calculateReturn,posReturnSource,returnLines} from './return-source.js';

const uuid=z.uuid().toLowerCase();
const vnd=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
export const receiveSalesReturnInput=z.strictObject({
  invoiceId:uuid,requestId:uuid,lines:returnLines,reason:z.string().trim().min(1).max(500),
  expectedValueVnd:vnd,confirmedSellable:z.boolean(),confirmedReceived:z.literal(true).optional(),
}).refine(x=>x.confirmedSellable||x.confirmedReceived===true);
type Input=z.infer<typeof receiveSalesReturnInput>;
type DB=Transaction<Schema>;
type PosInvoice=Awaited<ReturnType<typeof posReturnSource>>['invoice'];
type Result={id:string;code:string;returnValueVnd:string;debtOffsetVnd:string;refundDueVnd:string};
export const returnDigest=(input:unknown)=>createHash('sha256').update(JSON.stringify(input)).digest('hex');
export async function lockReturnRequest(trx:DB,scope:string,actor:string,key:string) {
  await sql`select pg_advisory_xact_lock(hashtextextended(${scope+':'+actor+':'+key},0))`.execute(trx);
}
export function returnConflict():never {
  throw new Problem(409,'SALES_RETURN_REPLAY_MISMATCH','Mã xác nhận đã dùng với nội dung khác.');
}

export async function verifiedReceipts(trx:DB,invoice:PosInvoice) {
  const expected=new Map<string,{amount:bigint;method:'CASH'|'BANK'}>();
  const cash=BigInt(invoice.cashVnd),bank=BigInt(invoice.bankVnd),debt=BigInt(invoice.originalDebtVnd);
  if(cash>0n&&invoice.cashId) expected.set(invoice.cashId,{amount:cash,method:'CASH'});
  if(bank>0n&&invoice.bankId) expected.set(invoice.bankId,{amount:bank,method:'BANK'});
  const {rows}=await sql<{id:string;code:string;accountId:string;amountVnd:string;method:'CASH'|'BANK';kind:string}>`
    select e.id,e.code,s.account_id as "accountId",s.amount_vnd::text as "amountVnd",a.kind as method,s.source_kind as kind
    from sales_pos_refund_sources s join cashbook_cash_entries e on e.id=s.receipt_id
    join cashbook_cash_accounts a on a.id=s.account_id where s.invoice_id=${invoice.id} order by e.id`.execute(trx);
  const direct=rows.filter(r=>r.kind==='DIRECT');
  const deposit=rows.filter(r=>r.kind==='DEPOSIT').reduce((n,r)=>n+BigInt(r.amountVnd),0n);
  const allocated=rows.filter(r=>r.kind==='DEBT_RECEIPT').reduce((n,r)=>n+BigInt(r.amountVnd),0n);
  const credit=rows.filter(r=>r.kind==='EXCHANGE').reduce((n,r)=>n+BigInt(r.amountVnd),0n);
  const {rows:[proof]}=await sql<{count:number;allocated:string}>`select
    (select count(*)::int from cashbook_cash_entries where invoice_id=${invoice.id}) as count,
    coalesce((select sum(amount_vnd) from customer_debt_allocations a where invoice_id=${invoice.id} and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0)::text as allocated`.execute(trx);
  if(proof!.count!==direct.length||(cash>0n&&invoice.cashId===null)||(!invoice.bookingId&&(cash>0n)!==(invoice.cashId!==null))||
     (bank>0n)!==(invoice.bankId!==null)||(cash>0n&&bank>0n&&invoice.cashId===invoice.bankId)||
     cash+bank+debt+deposit+credit!==BigInt(invoice.totalVnd)||credit!==BigInt(invoice.exchangeCreditVnd)||deposit!==BigInt(invoice.depositVnd)||allocated!==BigInt(proof!.allocated)||allocated>debt||
     new Set(rows.map(r=>r.id)).size!==rows.length||direct.length!==expected.size||direct.some(r=>{
       const leg=expected.get(r.accountId);
       return !leg||leg.amount!==BigInt(r.amountVnd)||leg.method!==r.method;
     })) throw new Problem(409,'SALES_RETURN_TENDER_UNVERIFIED','Khoản đã thu hoặc công nợ của hóa đơn không đối chiếu được.');
  return rows;
}

export function receiveSalesReturn(db:Kysely<Schema>,actor:string,input:Input) {
  const items=[...input.lines].sort((a,b)=>a.invoiceLineId.localeCompare(b.invoiceLineId));
  const hash=returnDigest([input.invoiceId,items,input.reason,input.expectedValueVnd,input.confirmedSellable,...(input.confirmedReceived?[true]:[])]);
  return withStockTransaction(db,async trx=>{
    await lockReturnRequest(trx,'sales-return',actor,input.requestId);
    const {rows:[previous]}=await sql<Result & {hash:string}>`
      select r.id,r.code,r.refund_vnd::text as "returnValueVnd",r.input_hash as hash,
        p.debt_offset_vnd::text as "debtOffsetVnd",p.refund_due_vnd::text as "refundDueVnd"
      from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id
      where r.created_by=${actor} and r.request_id=${input.requestId}`.execute(trx);
    if(previous) {
      if(previous.hash!==hash) returnConflict();
      const {id,code,returnValueVnd,debtOffsetVnd,refundDueVnd}=previous;
      return {id,code,returnValueVnd,debtOffsetVnd,refundDueVnd};
    }
    // Legacy and new returns share a unique request key, but are never treated as interchangeable.
    const {rows:[legacy]}=await sql<{id:string}>`select id from sales_pos_returns where created_by=${actor} and request_id=${input.requestId}`.execute(trx);
    if(legacy) returnConflict();
    const prep=await preparePosReturn(trx,input.invoiceId,items,input.expectedValueVnd);
    return recordPosReturn(trx,actor,prep,{requestId:input.requestId,hash,reason:input.reason},0n,new Map(items.map(l=>[l.invoiceLineId,input.confirmedSellable])));
  });
}

export async function preparePosReturn(trx:DB,invoiceId:string,items:Input['lines'],expectedValueVnd:string) {
    await sql`select c.id from customers c join sales_pos_invoices i on i.customer_id=c.id where i.id=${invoiceId} for update of c`.execute(trx);
    const source=await posReturnSource(trx,invoiceId,true);
    const {invoice}=source;
    const receipts=await verifiedReceipts(trx,invoice);
    const {value,lines}=calculateReturn(source,items);
    if(value!==BigInt(expectedValueVnd)) throw new Problem(409,'SALES_RETURN_VALUE_CHANGED','Giá trị hàng trả đã khác. Hãy kiểm tra lại trước khi ghi nhận.');
    const {rows:[prior]}=await sql<{offset:string;unverified:boolean}>`
      select coalesce(sum(p.debt_offset_vnd),0)::text as "offset",
        coalesce(bool_or(p.return_id is null),false) as unverified
      from sales_pos_returns r left join sales_pos_return_postings p on p.return_id=r.id where r.invoice_id=${invoice.id}`.execute(trx);
    const {rows:[paid]}=await sql<{allocated:string;unapplied:boolean}>`
      select coalesce((select sum(amount_vnd) from customer_debt_allocations a where invoice_id=${invoice.id} and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0)::text as allocated,
        exists(select 1 from customer_debt_receipts r where r.customer_id=${invoice.customerId}
          and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=r.id)
          and r.amount_vnd>coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.receipt_id=r.id),0)) as unapplied
    `.execute(trx);
    if(paid!.unapplied) throw new Problem(409,'SALES_RETURN_UNAPPLIED_RECEIPT','Cần phân bổ khoản thu công nợ còn dư trước khi trả hàng.');
    const remainingDebt=BigInt(invoice.originalDebtVnd)-BigInt(prior!.offset)-BigInt(paid!.allocated);
    if(remainingDebt<0n||prior!.unverified) throw new Problem(409,'SALES_RETURN_DEBT_UNVERIFIED','Lịch sử trả hoặc cấn nợ chưa đối chiếu được.');
    const debt=value<remainingDebt?value:remainingDebt;
    const due=value-debt;
    return {invoice,value,lines,receipts,debt,due};
}

export async function recordPosReturn(trx:DB,actor:string,prep:Awaited<ReturnType<typeof preparePosReturn>>,meta:{requestId:string;hash:string;reason:string},credit:bigint,sellable:ReadonlyMap<string,boolean>) {
    const {invoice,value,lines,debt}=prep;
    const due=prep.due-credit;
    if(credit<0n||due<0n)throw returnConflict();
    const id=randomUUID(),at=new Date();
    const posted=lines.map(l=>({...l,lineId:randomUUID(),sellable:sellable.get(l.invoiceLineId)!}));
    const code=await nextDocumentCode(trx,'TH');
    const accepted=posted.filter(l=>l.sellable);
    if(accepted.length)await postStock(trx,{kind:'SALES_RETURN',warehouseId:invoice.warehouseId,documentId:id,postedAt:at},accepted);
    await sql`insert into sales_pos_returns(id,invoice_id,created_by,request_id,input_hash,reason,code,refund_vnd,completed_at)
      values(${id},${invoice.id},${actor},${meta.requestId},${meta.hash},${meta.reason},${code},${String(value)},${at})`.execute(trx);
    await sql`insert into sales_pos_return_lines(id,return_id,invoice_line_id,quantity,quantity_base,source_movement_id,net_vnd,sellable)
      select x.id,${id},x.line,x.qty,x.base,x.source,x.net,x.sellable
      from jsonb_to_recordset(${JSON.stringify(posted.map(l=>({id:l.lineId,line:l.invoiceLineId,qty:l.quantity,base:l.quantityBase,source:l.sourceMovementId,net:l.netVnd,sellable:l.sellable})))}::jsonb)
      as x(id uuid,line uuid,qty int,base int,source uuid,net numeric,sellable boolean)`.execute(trx);
    await sql`insert into sales_pos_return_postings(return_id,debt_offset_vnd,refund_due_vnd,exchange_credit_vnd)
      values(${id},${String(debt)},${String(due)},${String(credit)})`.execute(trx);
    await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'sales_return.received',
      details:JSON.stringify({code,invoiceId:invoice.id,lines:posted.length,value:String(value),debt:String(debt),due:String(due),credit:String(credit),damaged:posted.filter(l=>!l.sellable).length})}).execute();
    return {id,code,returnValueVnd:String(value),debtOffsetVnd:String(debt),refundDueVnd:String(due)};
}
