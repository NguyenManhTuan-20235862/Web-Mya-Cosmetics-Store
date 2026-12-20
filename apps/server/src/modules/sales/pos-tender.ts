import {sql,type Transaction} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';

type Input={cashTenderVnd:string;bankVnd:string;bankAccountId?:string|undefined;allowReceivable?:true|undefined;customerId?:string|undefined};
export function reconcileTender(total:bigint,input:Input) {
  const tender=BigInt(input.cashTenderVnd);
  const bank=BigInt(input.bankVnd);
  if(bank>total||(bank>0n)!==Boolean(input.bankAccountId)) {
    throw new Problem(422,'POS_BANK_INVALID','Số chuyển khoản hoặc tài khoản nhận không hợp lệ.');
  }
  const remaining=total-bank;
  if((remaining===0n&&tender>0n)) throw new Problem(422,'POS_CASH_INVALID','Không nhập tiền mặt khi đã trả đủ bằng phương thức khác.');
  const cash=tender<remaining?tender:remaining;
  const debt=remaining-cash;
  if(debt>0n&&(!input.allowReceivable||!input.customerId)) {
    throw new Problem(422,'POS_PAYMENT_SHORT','Cần khách cụ thể và xác nhận ghi khoản còn phải thu.');
  }
  return {cash,bank,debt,change:tender-cash,bankAccountId:input.bankAccountId??null};
}
export async function lockTenderAccounts(trx:Transaction<Schema>,warehouseId:string,
  tender:ReturnType<typeof reconcileTender>) {
  const {rows}=await sql<{id:string;kind:string}>`
    select id,kind from cashbook_cash_accounts
    where active and ((${tender.cash>0n} and kind='CASH' and warehouse_id=${warehouseId})
      or (kind='BANK' and id=${tender.bankAccountId}::uuid)) order by id for update
  `.execute(trx);
  const cashId=rows.find(r=>r.kind==='CASH')?.id??null;
  const bankId=rows.find(r=>r.kind==='BANK')?.id??null;
  if(tender.cash>0n&&!cashId) throw new Problem(409,'POS_CASH_ACCOUNT_REQUIRED','Kho chưa có quỹ tiền mặt đang hoạt động.');
  if(tender.bank>0n&&!bankId) throw new Problem(409,'POS_BANK_ACCOUNT_REQUIRED','Tài khoản ngân hàng đã ngừng hoặc không tồn tại.');
  return {cashId,bankId};
}
