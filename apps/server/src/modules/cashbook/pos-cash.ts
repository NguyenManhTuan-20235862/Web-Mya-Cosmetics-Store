import { sql, type Kysely, type Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';

type Source = { kind: 'INVOICE' | 'RETURN'; id: string };

export async function listPosCashWarehouses(db: Kysely<Schema>) {
  const { rows } = await sql<{ id: string; name: string }>`
    select w.id,w.name from warehouses w join cashbook_cash_accounts a on a.warehouse_id=w.id
    where w.active and a.active order by w.name,w.id limit 100
  `.execute(db);
  return rows;
}

export async function lockPosCashAccount(trx: Transaction<Schema>, warehouseId: string, expectedId?: string) {
  const result = await sql<{ id: string }>`
    select id from cashbook_cash_accounts where warehouse_id = ${warehouseId} and active for update
  `.execute(trx);
  const row = result.rows[0];
  if (!row || (expectedId !== undefined && row.id !== expectedId)) {
    throw new Problem(409, 'POS_CASH_ACCOUNT_REQUIRED', 'Cần quỹ tiền mặt đang hoạt động cho kho này.');
  }
  return row.id;
}

// The caller locks the active cash account in the same transaction. Records cash acknowledged
// by the cashier; it does not initiate payment or refund.
export async function postPosCash(trx: Transaction<Schema>, actorId: string, accountId: string,
  source: Source, amount: bigint, at: Date) {
  if (amount === 0n) return null;
  if (amount < 0n) throw new Error('Expected nonnegative cash magnitude');
  const invoice = source.kind === 'INVOICE';
  if (!invoice) {
    const balance = await sql<{ balance: string }>`
      select coalesce(sum(amount_vnd),0)::text as balance from cashbook_cash_entries where account_id = ${accountId}
    `.execute(trx);
    if (BigInt(balance.rows[0]!.balance) < amount) {
      throw new Problem(409, 'POS_CASH_INSUFFICIENT', 'Quỹ tiền mặt không đủ ghi nhận khoản hoàn.');
    }
  }
  const code = await nextDocumentCode(trx, invoice ? 'PT' : 'PC');
  await sql`
    insert into cashbook_cash_entries(account_id, code, amount_vnd, invoice_id, return_id, created_by, posted_at, account_name_snapshot)
    values (${accountId}, ${code}, ${(invoice ? amount : -amount).toString()},
      ${invoice ? source.id : null}, ${invoice ? null : source.id}, ${actorId}, ${at}, (select name from cashbook_cash_accounts where id=${accountId}))
  `.execute(trx);
  return code;
}
