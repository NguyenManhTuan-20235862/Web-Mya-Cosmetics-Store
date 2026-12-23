import {sql} from 'kysely';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {auditCash,cashBalance,type CashTrx} from './operations.js';

type Receipt={id:string;customerId:string;accountId:string;amountVnd:string};
export async function reverseCustomerDebtReceipt(trx:CashTrx,actor:string,voucherId:string,reason:string) {
  const {rows:[receipt]}=await sql<Receipt>`select r.id,r.customer_id as "customerId",r.account_id as "accountId",r.amount_vnd::text as "amountVnd"
    from customer_debt_receipts r join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id
    where e.id=${voucherId} and e.entry_kind='CUSTOMER_DEBT_RECEIPT' and e.amount_vnd=r.amount_vnd and e.account_id=r.account_id`.execute(trx);
  if(!receipt)throw new Problem(404,'CUSTOMER_DEBT_RECEIPT_NOT_FOUND','Không tìm thấy phiếu thu nợ khách hàng.');
  // Same customer/invoice serialization as receipt posting and later allocation.
  await sql`select id from customers where id=${receipt.customerId} for update`.execute(trx);
  await sql`select i.id from sales_pos_invoices i join sales_pos_receivables d on d.invoice_id=i.id
    where d.customer_id=${receipt.customerId} order by i.id for update of i`.execute(trx);
  await sql`select id from customer_debt_receipts where id=${receipt.id} for update`.execute(trx);
  if((await sql`select id from customer_debt_receipt_reversals where receipt_id=${receipt.id}`.execute(trx)).rows.length)
    throw new Problem(409,'CASH_ALREADY_VOID','Phiếu đã được hủy.');
  if((await sql`select 1 from customer_debt_allocations a join sales_pos_returns r on r.invoice_id=a.invoice_id
    where a.receipt_id=${receipt.id} limit 1`.execute(trx)).rows.length)
    throw new Problem(409,'CUSTOMER_DEBT_RETURN_DEPENDENCY','Phiếu thu có hóa đơn đã trả hàng; không thể đảo nguồn đã phát sinh.');
  const {rows:[fund]}=await sql<{id:string;name:string;active:boolean}>`select id,name,active from cashbook_cash_accounts where id=${receipt.accountId} for update`.execute(trx);
  if(!fund?.active)throw new Problem(409,'CASH_ACCOUNT_UNAVAILABLE','Cần quỹ đang hoạt động.');
  const amount=BigInt(receipt.amountVnd);
  if(amount>await cashBalance(trx,fund.id))throw new Problem(409,'CASH_BALANCE_INSUFFICIENT','Quỹ không đủ số dư để đảo phiếu thu.');
  const at=new Date();
  const {rows:[reversal]}=await sql<{id:string}>`insert into customer_debt_receipt_reversals(receipt_id,actor_id,posted_at,reason)
    values(${receipt.id},${actor},${at},${reason}) returning id`.execute(trx);
  const code=await nextDocumentCode(trx,'PC'),value=String(-amount);
  const {rows:[entry]}=await sql<{id:string}>`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,
    account_name_snapshot,note,reverses_id,customer_debt_reversal_id) values(${fund.id},${code},${value},${actor},${at},'REVERSAL',${fund.name},${reason},${voucherId},${reversal!.id}) returning id`.execute(trx);
  const result={id:entry!.id,code,amountVnd:value,accountId:fund.id};
  await auditCash(trx,actor,'customer.debt.void',receipt.customerId,{reason,receiptId:receipt.id,sourceVoucherId:voucherId,reversalId:reversal!.id,reversalVoucherId:entry!.id});
  await auditCash(trx,actor,'cashbook.voucher.void',voucherId,{reason,reversal:result});
  return result;
}
