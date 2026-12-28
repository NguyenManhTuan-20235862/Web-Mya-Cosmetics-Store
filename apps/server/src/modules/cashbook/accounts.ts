import {isVietQrBankCode,vietQrBankCodes} from '../../platform/vietqr-bank-catalogue.js';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { auditCash, cashBalance, cashId, cashOperation, cashText, cashVersion, type CashTrx } from './operations.js';

// New and replacement bank codes must come from the supported VietQR catalogue; retain historical codes unchanged.
const name = cashText(120).refine(v => v.length > 0);
const bank = { bankCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,18}$/u), bankNumber: z.string().trim().regex(/^[0-9]{4,34}$/u), holder: name };
export const createFundInput = z.discriminatedUnion('kind', [
  z.strictObject({ requestId: cashId, kind: z.literal('CASH'), name, warehouseId: cashId, note: cashText(500) }),
  z.strictObject({ requestId: cashId, kind: z.literal('BANK'), name, ...bank, bankCode: bank.bankCode.refine(isVietQrBankCode), note: cashText(500), isDefault: z.boolean() }),
]);
export const updateFundInput = z.strictObject({ requestId: cashId, expectedVersion: cashVersion, name, note: cashText(500),
  active: z.boolean(), isDefault: z.boolean(), bankCode: bank.bankCode.optional(), bankNumber: bank.bankNumber.optional(), holder: bank.holder.optional() });
export const removeFundInput = z.strictObject({ requestId: cashId, expectedVersion: cashVersion });
type Account = { id: string; name: string; kind: 'CASH' | 'BANK'; warehouseId: string | null; active: boolean;
  version: number; bankCode: string | null; bankNumber: string | null; holder: string | null; note: string; isDefault: boolean };
const fields = sql`id,name,kind,warehouse_id as "warehouseId",active,version,bank_code as "bankCode",
  bank_number as "bankNumber",holder,note,is_default as "isDefault"`;

export async function listFundSettings(db: Kysely<Schema>) {
  const [accounts, warehouses] = await Promise.all([
    sql<Account>`select ${fields} from cashbook_cash_accounts order by created_at desc nulls last,id`.execute(db),
    db.selectFrom('warehouses').select(['id','name']).where('active','=',true).orderBy('name').execute(),
  ]);
  return { accounts: accounts.rows, warehouses, banks: vietQrBankCodes };
}
async function lockedSettings(trx: CashTrx) {
  await sql`select pg_advisory_xact_lock(hashtextextended('mya:cashbook:settings',0))`.execute(trx);
}
async function account(trx: CashTrx, id: string, version: number) {
  const { rows: [row] } = await sql<Account>`select ${fields} from cashbook_cash_accounts where id=${id} for update`.execute(trx);
  if (!row) throw new Problem(404, 'CASH_ACCOUNT_NOT_FOUND', 'Không tìm thấy quỹ.');
  if (row.version !== version) throw new Problem(409, 'CASH_ACCOUNT_CHANGED', 'Quỹ đã thay đổi. Hãy tải lại.');
  return row;
}
async function wasUsed(trx: CashTrx, id: string) {
  const { rows: [row] } = await sql<{ used: boolean }>`select exists(select 1 from cashbook_cash_entries where account_id=${id})
    or exists(select 1 from sales_pos_invoices where cash_account_id=${id}) as used`.execute(trx);
  return row!.used;
}
function snapshot(a: Account) {
  const { bankNumber, ...rest } = a;
  return { ...rest, last4: bankNumber?.slice(-4) ?? null };
}
function accountConflict(error: unknown): never {
  if (typeof error === 'object' && error && 'code' in error && (error.code === '23505' || error.code === '23503')) {
    throw new Problem(409, 'CASH_ACCOUNT_CONFLICT', 'Quỹ đã tồn tại hoặc có giao dịch liên quan.');
  }
  throw error;
}
async function clearDefault(trx: CashTrx, actor: string, exceptId: string | null) {
  const { rows: [previous] } = await sql<{ id: string }>`update cashbook_cash_accounts set is_default=false,version=version+1
    where is_default and id is distinct from ${exceptId}::uuid returning id`.execute(trx);
  if (previous) await auditCash(trx, actor, 'cashbook.account.default', previous.id, { before: true, after: false });
}
export async function createFund(db: Kysely<Schema>, actor: string, input: z.infer<typeof createFundInput>) {
  return cashOperation(db, actor, 'account.create', input.requestId, input, async trx => {
    await lockedSettings(trx);
    const bank = input.kind === 'BANK' ? input : null;
    const warehouse = input.kind === 'CASH' ? input.warehouseId : null;
    if (warehouse && !(await trx.selectFrom('warehouses').select('id').where('id','=',warehouse).where('active','=',true).executeTakeFirst())) {
      throw new Problem(409, 'CASH_WAREHOUSE_UNAVAILABLE', 'Kho không hoạt động.');
    }
    if (bank?.isDefault) await clearDefault(trx, actor, null);
    const { rows: [row] } = await sql<Account>`insert into cashbook_cash_accounts
      (kind,warehouse_id,name,bank_code,bank_number,holder,note,is_default,created_at)
      values (${input.kind},${warehouse},${input.name},${bank?.bankCode ?? null},${bank?.bankNumber ?? null},
        ${bank?.holder ?? null},${input.note},${bank?.isDefault ?? false},now()) returning ${fields}`.execute(trx);
    await auditCash(trx, actor, 'cashbook.account.create', row!.id, { after: snapshot(row!) });
    return { id: row!.id, version: row!.version };
  }).catch(accountConflict);
}
export async function updateFund(db: Kysely<Schema>, actor: string, id: string, input: z.infer<typeof updateFundInput>) {
  return cashOperation(db, actor, 'account.update', input.requestId, { id, ...input }, async trx => {
    await lockedSettings(trx);
    await sql`select id from cashbook_cash_accounts where id=${id} or is_default order by id for update`.execute(trx);
    const before = await account(trx,id,input.expectedVersion);
    const bankCode = input.bankCode ?? before.bankCode, bankNumber = input.bankNumber ?? before.bankNumber;
    if(bankCode!==before.bankCode && bankCode && !isVietQrBankCode(bankCode)) throw new Problem(422,'UNSUPPORTED_BANK','Ngân hàng không nằm trong danh mục VietQR hỗ trợ.');
    const holder = input.holder ?? before.holder;
    if ((before.kind === 'CASH' && (bankCode || bankNumber || holder || input.isDefault)) || (!input.active && input.isDefault)) {
      throw new Problem(422, 'CASH_ACCOUNT_SHAPE', 'Thiết lập không phù hợp loại hoặc trạng thái quỹ.');
    }
    if ((bankCode !== before.bankCode || bankNumber !== before.bankNumber) && await wasUsed(trx,id)) {
      throw new Problem(409, 'CASH_ACCOUNT_USED', 'Không thể đổi ngân hàng hoặc số tài khoản đã phát sinh.');
    }
    if (before.active && !input.active && await cashBalance(trx,id) !== 0n) {
      throw new Problem(409, 'CASH_ACCOUNT_NOT_EMPTY', 'Quỹ còn số dư theo sổ.');
    }
    if (before.active && !input.active) {
      const {rows:[deposit]}=await sql<{pending:boolean}>`select exists(select 1 from cashbook_cash_entries d
        join bookings b on b.id=booking_effective_id(d.booking_id) where d.account_id=${id} and d.entry_kind='DEPOSIT' and b.status in ('OPEN','COMPLETED','FINISHED')
        and d.amount_vnd+coalesce((select sum(r.amount_vnd) from cashbook_cash_entries r where r.refunds_id=d.id),0)
        -coalesce((select x.amount_vnd from cashbook_deposit_allocations x where x.receipt_id=d.id),0)
        -coalesce((select x.amount_vnd from cashbook_delivery_deposit_allocations x where x.receipt_id=d.id and x.released_at is null),0)>0) as pending`.execute(trx);
      if (deposit?.pending) throw new Problem(409,'CASH_ACCOUNT_PENDING_DEPOSIT','Quỹ còn phiếu đặt có cọc chưa xử lý.');
    }
    if (input.isDefault) await clearDefault(trx, actor,id);
    const { rows: [row] } = await sql<Account>`update cashbook_cash_accounts set
      name=${input.name},note=${input.note},active=${input.active},is_default=${input.isDefault},
      bank_code=${bankCode},bank_number=${bankNumber},holder=${holder},version=version+1
      where id=${id} returning ${fields}`.execute(trx);
    await auditCash(trx,actor,'cashbook.account.update',id,{ before: snapshot(before), after: snapshot(row!) });
    return { id, version: row!.version };
  }).catch(accountConflict);
}
export async function removeFund(db: Kysely<Schema>, actor: string, id: string, input: z.infer<typeof removeFundInput>) {
  return cashOperation(db, actor, 'account.remove', input.requestId, {id,...input}, async trx => {
    await lockedSettings(trx);
    const row = await account(trx,id,input.expectedVersion);
    if (await wasUsed(trx,id)) throw new Problem(409, 'CASH_ACCOUNT_USED', 'Không xóa quỹ đã phát sinh.');
    await sql`delete from cashbook_cash_accounts where id=${id}`.execute(trx);
    await auditCash(trx,actor,'cashbook.account.remove',id,{ before:snapshot(row) });
    return { id };
  }).catch(accountConflict);
}
