import { sql, type Kysely } from 'kysely';
import { Problem } from '../../platform/problem.js';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { auditCash, cashBalance, cashOperation, cashId, cashReason, type CashTrx } from '../cashbook/operations.js';
import { z } from 'zod';
export const supplierVoidInput=z.strictObject({requestId:cashId,reason:cashReason,confirmed:z.literal(true)});
type Original={id:string;opId:string;kind:'PAYMENT'|'REFUND';supplierId:string;accountId:string;amountVnd:string;sourceReturnId:string|null};

// Call only within the idempotency transaction. Lock voucher, fund, supplier, then post both reversal legs.
export async function reverseSupplierVoucher(trx:CashTrx,actor:string,voucherId:string,reason:string,scope:'CASHBOOK'|'SUPPLIER',supplierId?:string){
 const {rows:[original]}=await sql<Original>`select c.id,o.id as "opId",o.kind,o.supplier_id as "supplierId",c.account_id as "accountId",
      c.amount_vnd::text as "amountVnd",o.purchase_return_id as "sourceReturnId"
    from cashbook_cash_entries c join supplier_debt_operations o on o.id=c.supplier_debt_operation_id
    where c.id=${voucherId} and c.account_id=o.account_id and c.amount_vnd=o.amount_vnd for update of c`.execute(trx);
 if(!original||!['PAYMENT','REFUND'].includes(original.kind)||supplierId&&original.supplierId!==supplierId)
  throw new Problem(404,'SUPPLIER_VOUCHER_NOT_FOUND','Không tìm thấy phiếu công nợ phù hợp.');
 if(scope==='CASHBOOK'&&original.kind!=='REFUND')
  throw new Problem(409,'CASH_SOURCE_ONLY','Chỉ hủy phiếu trả nợ qua chứng từ công nợ nguồn.');
 const fund=(await sql<{id:string;name:string;active:boolean}>`select id,name,active from cashbook_cash_accounts where id=${original.accountId} for update`.execute(trx)).rows[0];
 if(!fund?.active)throw new Problem(409,'CASH_ACCOUNT_UNAVAILABLE','Cần quỹ đang hoạt động.');
 const supplier=await trx.selectFrom('suppliers').select('id').where('id','=',original.supplierId).forUpdate().executeTakeFirstOrThrow();
 const prior=await sql`select id from supplier_debt_operations where reverses_id=${original.opId}
    union all select id from cashbook_cash_entries where reverses_id=${original.id}`.execute(trx);
 if(prior.rows.length)throw new Problem(409,'CASH_ALREADY_VOID','Phiếu đã được hủy.');
 const amount=-BigInt(original.amountVnd);
 if(amount<0n&&-amount>await cashBalance(trx,fund.id))throw new Problem(409,'CASH_BALANCE_INSUFFICIENT','Quỹ không đủ để đảo phiếu thu.');
 const before=(await sql<{sum:string}>`select coalesce(sum(amount_vnd),0)::text as sum from supplier_debt_ledger where supplier_id=${supplier.id}`.execute(trx)).rows[0]!.sum;
 const at=new Date(),debtCode=await nextDocumentCode(trx,'NCD');
 const {rows:[op]}=await sql<{id:string}>`insert into supplier_debt_operations(supplier_id,code,kind,amount_vnd,actor_id,posted_at,reason,account_id,purchase_return_id,reverses_id)
    values(${supplier.id},${debtCode},'REVERSAL',${amount.toString()},${actor},${at},${reason},${fund.id},${original.sourceReturnId},${original.opId}) returning id`.execute(trx);
 const code=await nextDocumentCode(trx,amount>0n?'PT':'PC');
 const {rows:[entry]}=await sql<{id:string}>`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,
      account_name_snapshot,note,reverses_id,supplier_debt_operation_id)
    values(${fund.id},${code},${amount.toString()},${actor},${at},'REVERSAL',${fund.name},${reason},${original.id},${op!.id}) returning id`.execute(trx);
 const after=(BigInt(before)+amount).toString();
 const result={id:entry!.id,code,amountVnd:amount.toString(),accountId:fund.id};
 await auditCash(trx,actor,'supplier.debt.void',original.opId,{reason,supplierId:supplier.id,sourceVoucherId:original.id,reversalOperationId:op!.id,before,after,reversalVoucherId:entry!.id});
 await auditCash(trx,actor,'cashbook.voucher.void',original.id,{reason,reversal:result});
 return result;
}
export function voidSupplierOperation(db:Kysely<Schema>,actor:string,supplierId:string,operationId:string,input:z.infer<typeof supplierVoidInput>){
 return cashOperation(db,actor,'supplier.debt.void',input.requestId,{supplierId,operationId,...input},async trx=>{
  const {rows:[source]}=await sql<{id:string}>`select c.id from cashbook_cash_entries c join supplier_debt_operations o on o.id=c.supplier_debt_operation_id
      where o.id=${operationId} and o.supplier_id=${supplierId} and o.kind='PAYMENT'`.execute(trx);
  if(!source)throw new Problem(404,'SUPPLIER_VOUCHER_NOT_FOUND','Không tìm thấy phiếu trả nợ nguồn.');
  return reverseSupplierVoucher(trx,actor,source.id,input.reason,'SUPPLIER',supplierId);
 });
}
