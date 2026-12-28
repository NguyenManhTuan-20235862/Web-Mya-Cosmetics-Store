import {categoryKey,lockManualCategory} from './categories.js';
import {initializeAccounting} from './accounting.js';
import {resolveOtherParty} from './other-parties.js';
import {reverseSupplierVoucher} from './supplier-debt-reversal.js';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import {reverseCustomerDebtReceipt} from './customer-debt-reversal.js';
import { Problem } from '../../platform/problem.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { auditCash, cashBalance, cashId, cashOperation, cashReason, cashText, nonzeroVnd, type CashTrx } from './operations.js';

export type Fund = { id: string; name: string; kind: 'CASH' | 'BANK'; active: boolean };
const writeBase = { requestId:cashId, amountVnd:nonzeroVnd, confirmed:z.literal(true), note:cashReason };
export const manualVoucherInput = z.strictObject({...writeBase,accountId:cashId,
  direction:z.enum(['receipt','expense']),categoryId:categoryKey.optional(),counterparty:cashText(150).refine(v=>v.length>0).optional(),
  otherPartyId:cashId.optional(),accounted:z.boolean().optional()}).refine(v=>Boolean(v.counterparty)!==Boolean(v.otherPartyId));
export const transferInput = z.strictObject({...writeBase,fromAccountId:cashId,toAccountId:cashId})
  .refine(v=>v.fromAccountId!==v.toAccountId);
export const voidCashInput = z.strictObject({requestId:cashId,reason:cashReason,confirmed:z.literal(true)});

export async function lockCashFunds(trx: CashTrx, ids: readonly string[]) {
  const unique = [...new Set(ids)].sort();
  const { rows } = await sql<Fund>`select id,name,kind,active from cashbook_cash_accounts
    where id=any(${unique}::uuid[]) order by id for update`.execute(trx);
  if (rows.length!==unique.length || rows.some(f=>!f.active)) {
    throw new Problem(409,'CASH_ACCOUNT_UNAVAILABLE','Cần chọn quỹ đang hoạt động.');
  }
  return new Map(rows.map(row=>[row.id,row]));
}

export async function assertCanSpend(trx: CashTrx, id: string, amount: bigint) {
  if (amount>await cashBalance(trx,id)) throw new Problem(409,'CASH_BALANCE_INSUFFICIENT','Quỹ không đủ số dư theo sổ.');
}

type Entry = { id: string; code: string; accountId: string; amountVnd: string; entryKind: string | null;
  transferId: string | null; reversed: boolean };
export async function writeCashEntry(trx: CashTrx, actor: string, account: Fund, value: bigint, at: Date,
  meta: {kind:'MANUAL'|'TRANSFER'|'REVERSAL';note:string;counterparty?:string;transferId?:string;reversesId?:string;categoryId?:string;otherPartyId?:string}) {
  const code = await nextDocumentCode(trx,value>0n?'PT':'PC');
  const { rows: [entry] } = await sql<{ id: string; code: string }>`
    insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,
      transfer_id,reverses_id,account_name_snapshot,note,counterparty,category_id,other_party_id)
    values (${account.id},${code},${value.toString()},${actor},${at},${meta.kind},${meta.transferId??null},
      ${meta.reversesId??null},${account.name},${meta.note},${meta.counterparty??null},${meta.categoryId??null},${meta.otherPartyId??null}) returning id,code
  `.execute(trx);
  return {...entry!,accountId:account.id,amountVnd:value.toString()};
}

export function createManualVoucher(db: Kysely<Schema>, actor: string, input: z.infer<typeof manualVoucherInput>) {
  return cashOperation(db,actor,'voucher.create',input.requestId,input,async trx=>{
    const fund=(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!;
    const amount=BigInt(input.amountVnd)*(input.direction==='receipt'?1n:-1n);
    if (amount<0n) await assertCanSpend(trx,fund.id,-amount);
    const category=await lockManualCategory(trx,input.categoryId??(input.direction==='receipt'?'OTHER_RECEIPT':'OTHER_EXPENSE'),input.direction);
    const counterparty=input.otherPartyId?await resolveOtherParty(trx,input.otherPartyId):input.counterparty!;
    const row=await writeCashEntry(trx,actor,fund,amount,new Date(),{kind:'MANUAL',note:input.note,counterparty,categoryId:category.id,...(input.otherPartyId&&{otherPartyId:input.otherPartyId})});
    const accounted=await initializeAccounting(trx,row.id,category.id,category.accounted,input.accounted);
    await auditCash(trx,actor,'cashbook.voucher.create',row.id,{code:row.code,amountVnd:row.amountVnd,accountId:fund.id,categoryId:category.id,categoryName:category.name,accounted,otherPartyId:input.otherPartyId});
    return row;
  });
}

export function createCashTransfer(db: Kysely<Schema>, actor:string, input:z.infer<typeof transferInput>) {
  return cashOperation(db,actor,'transfer.create',input.requestId,input,async trx=>{
    const funds=await lockCashFunds(trx,[input.fromAccountId,input.toAccountId]);
    const amount=BigInt(input.amountVnd);
    await assertCanSpend(trx,input.fromAccountId,amount);
    const at=new Date();
    const {rows:[transfer]}=await sql<{id:string}>`insert into cashbook_transfers
      (from_account_id,to_account_id,amount_vnd,created_by,posted_at,reason)
      values (${input.fromAccountId},${input.toAccountId},${input.amountVnd},${actor},${at},${input.note}) returning id`.execute(trx);
    const meta={kind:'TRANSFER' as const,transferId:transfer!.id,note:input.note};
    const debit=await writeCashEntry(trx,actor,funds.get(input.fromAccountId)!,-amount,at,meta);
    const credit=await writeCashEntry(trx,actor,funds.get(input.toAccountId)!,amount,at,meta);
    await auditCash(trx,actor,'cashbook.transfer.create',transfer!.id,{debit,credit});
    return {id:transfer!.id,entries:[debit,credit]};
  });
}

const entryFields=sql`e.id,e.code,e.account_id as "accountId",e.amount_vnd::text as "amountVnd",
  e.entry_kind as "entryKind",e.transfer_id as "transferId",
  exists(select 1 from cashbook_cash_entries r where r.reverses_id=e.id) as reversed`;
export function voidManualVoucher(db: Kysely<Schema>, actor: string, id: string, input:z.infer<typeof voidCashInput>) {
  return cashOperation(db,actor,'voucher.void',input.requestId,{id,...input},async trx=>{
    const {rows:[row]}=await sql<Entry>`select ${entryFields} from cashbook_cash_entries e where e.id=${id} for update`.execute(trx);
    if(!row)throw new Problem(404,'CASH_VOUCHER_NOT_FOUND','Không tìm thấy phiếu.');
    if(row.entryKind==='CUSTOMER_DEBT_RECEIPT')return reverseCustomerDebtReceipt(trx,actor,id,input.reason);
    if(row.entryKind==='SUPPLIER_REFUND')return reverseSupplierVoucher(trx,actor,id,input.reason,'CASHBOOK');
    if(row.entryKind!=='MANUAL')throw new Problem(409,'CASH_SOURCE_ONLY','Chỉ hủy phiếu tự sinh qua chứng từ nguồn.');
    const fund=(await lockCashFunds(trx,[row.accountId])).get(row.accountId)!;
    const prior=await sql`select id from cashbook_cash_entries where reverses_id=${id}`.execute(trx);
    if(prior.rows.length)throw new Problem(409,'CASH_ALREADY_VOID','Phiếu đã được hủy.');
    const value=-BigInt(row.amountVnd);
    if(value<0n)await assertCanSpend(trx,fund.id,-value);
    const reversed=await writeCashEntry(trx,actor,fund,value,new Date(),{kind:'REVERSAL',note:input.reason,reversesId:id});
    await auditCash(trx,actor,'cashbook.voucher.void',id,{reason:input.reason,reversal:reversed});
    return reversed;
  });
}
export function voidCashTransfer(db: Kysely<Schema>, actor: string, id: string, input:z.infer<typeof voidCashInput>) {
  return cashOperation(db,actor,'transfer.void',input.requestId,{id,...input},async trx=>{
    const header=await sql`select id from cashbook_transfers where id=${id} for update`.execute(trx);
    if(!header.rows.length)throw new Problem(404,'CASH_TRANSFER_NOT_FOUND','Không tìm thấy chuyển quỹ.');
    const {rows}=await sql<Entry>`select ${entryFields} from cashbook_cash_entries e
      where e.transfer_id=${id} order by e.amount_vnd desc`.execute(trx);
    const [credit,debit]=rows;
    if(rows.length!==2||!credit||!debit||BigInt(credit.amountVnd)<=0n||BigInt(credit.amountVnd)!==-BigInt(debit.amountVnd)
      ||credit.accountId===debit.accountId||credit.reversed||debit.reversed)
      throw new Problem(409,'CASH_TRANSFER_NOT_REVERSIBLE','Chuyển quỹ đã hủy hoặc không đủ hai vế hợp lệ.');
    const funds=await lockCashFunds(trx,[credit.accountId,debit.accountId]);
    await assertCanSpend(trx,credit.accountId,BigInt(credit.amountVnd));
    const at=new Date();
    const entries=[];
    for(const row of [credit,debit]) {
      entries.push(await writeCashEntry(trx,actor,funds.get(row.accountId)!,-BigInt(row.amountVnd),at,
        {kind:'REVERSAL',note:input.reason,reversesId:row.id}));
    }
    await auditCash(trx,actor,'cashbook.transfer.void',id,{reason:input.reason,entries});
    return {id,entries};
  });
}
