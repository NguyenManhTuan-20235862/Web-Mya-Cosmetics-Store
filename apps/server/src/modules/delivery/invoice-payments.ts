import {randomUUID} from 'node:crypto';
import {sql,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {assertCanSpend,lockCashFunds,type Fund} from '../cashbook/workflow.js';

const nonzero=z.string().regex(/^[1-9][0-9]{0,17}$/u);
export const invoicePaymentsInput=z.array(z.strictObject({accountId:z.uuid().toLowerCase(),amountVnd:nonzero})).min(1).max(2)
  .refine(rows=>new Set(rows.map(row=>row.accountId)).size===rows.length);
type Payment=z.infer<typeof invoicePaymentsInput>[number];
type DB=Transaction<Schema>;
export function paymentTotal(rows:readonly Payment[]) {return rows.reduce((sum,row)=>sum+BigInt(row.amountVnd),0n);}
export async function prepareInvoicePayments(trx:DB,warehouseId:string,rows:readonly Payment[]) {
  const accounts=await lockCashFunds(trx,rows.map(r=>r.accountId));
  if(new Set([...accounts.values()].map(a=>a.kind)).size!==accounts.size)throw new Problem(422,'DELIVERY_PAYMENT_METHOD_DUPLICATE','Chọn tối đa một quỹ tiền mặt và một tài khoản ngân hàng.');
  const cash=[...accounts.values()].find(a=>a.kind==='CASH');
  if(cash){const {rows:[match]}=await sql<{id:string}>`select id from cashbook_cash_accounts where id=${cash.id} and warehouse_id=${warehouseId}`.execute(trx);
    if(!match)throw new Problem(409,'DELIVERY_PAYMENT_WAREHOUSE','Quỹ tiền mặt phải thuộc kho đang chọn.');}
  return accounts;
}
async function voucher(trx:DB,actor:string,id:string,account:Fund,amount:bigint,at:Date,reason:string) {
  const code=await nextDocumentCode(trx,amount>0n?'PT':'PC');
  await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,delivery_invoice_payment_id)
    values(${account.id},${code},${String(amount)},${actor},${at},${amount>0n?'DELIVERY_INVOICE_PAYMENT':'DELIVERY_INVOICE_REFUND'},${account.name},${reason},${id})`.execute(trx);
  return code;
}
export async function postInvoicePayments(trx:DB,actor:string,invoiceId:string,at:Date,rows:readonly Payment[],accounts:Map<string,Fund>) {
  const vouchers=[];
  for(const row of [...rows].sort((a,b)=>a.accountId.localeCompare(b.accountId))){
    const id=randomUUID(),account=accounts.get(row.accountId)!;
    await sql`insert into delivery_invoice_payments(id,invoice_id,account_id,method,amount_vnd,actor_id,posted_at)
      values(${id},${invoiceId},${account.id},${account.kind},${row.amountVnd},${actor},${at})`.execute(trx);
    vouchers.push(await voucher(trx,actor,id,account,BigInt(row.amountVnd),at,'Đã xác nhận nhận tiền hóa đơn giao hàng'));
  }
  return vouchers;
}
export async function refundInvoicePayments(trx:DB,actor:string,invoiceId:string,expected:string,at:Date,reason:string,confirmed:boolean) {
  const {rows}=await sql<{id:string;accountId:string;amountVnd:string;received:string|null;refunded:boolean}>`
    select p.id,p.account_id as "accountId",p.amount_vnd::text as "amountVnd",e.amount_vnd::text as received,
      exists(select 1 from cashbook_cash_entries r where r.delivery_invoice_payment_id=p.id and r.entry_kind='DELIVERY_INVOICE_REFUND') as refunded
    from delivery_invoice_payments p left join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.account_id=p.account_id
    where p.invoice_id=${invoiceId} order by p.account_id`.execute(trx);
  if(paymentTotal(rows)!==BigInt(expected)||rows.some(row=>row.received!==row.amountVnd||row.refunded))throw new Problem(409,'DELIVERY_PAYMENT_UNVERIFIED','Không đối chiếu được phiếu thu hóa đơn gốc.');
  if(rows.length&&!confirmed)throw new Problem(422,'DELIVERY_REFUND_CONFIRM_REQUIRED','Cần xác nhận đã thực hoàn tiền về đúng quỹ trước khi hủy.');
  const accounts=await lockCashFunds(trx,rows.map(row=>row.accountId));
  for(const row of rows)await assertCanSpend(trx,row.accountId,BigInt(row.amountVnd));
  const vouchers=[];
  for(const row of rows)vouchers.push(await voucher(trx,actor,row.id,accounts.get(row.accountId)!,-BigInt(row.amountVnd),at,reason));
  return vouchers;
}
