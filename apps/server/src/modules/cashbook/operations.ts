import { createHash } from 'node:crypto';
import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const cashId = z.uuid().toLowerCase();
export const cashVersion = z.int().min(1).max(2147483646);
export const nonzeroVnd = z.string().regex(/^[1-9][0-9]{0,17}$/u);
export const cashText = (max: number) => z.string().trim().max(max).refine(v => !v.includes('\0'));
export const cashReason = cashText(500).refine(v => v.length > 0);
export type CashTrx = Transaction<Schema>;

export async function cashOperation<R extends object>(db: Kysely<Schema>, actor: string, action: string,
  requestId: string, body: object, run: (trx: CashTrx) => Promise<R>): Promise<R> {
  const fingerprint = createHash('sha256').update(JSON.stringify(body)).digest('hex');
  return db.transaction().execute(async trx => {
    await sql`select pg_advisory_xact_lock(hashtextextended(${'cashbook:' + actor + ':' + action + ':' + requestId},0))`.execute(trx);
    const { rows: [prior] } = await sql<{ fingerprint: string; result: R }>`
      select fingerprint,result from cashbook_operations where actor_id=${actor} and action=${action} and request_id=${requestId}
    `.execute(trx);
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new Problem(409, 'CASH_REQUEST_CONFLICT', 'Mã gửi đã dùng cho dữ liệu khác.');
      return prior.result;
    }
    const result = await run(trx);
    await sql`insert into cashbook_operations values (${actor},${action},${requestId},${fingerprint},${JSON.stringify(result)}::jsonb)`.execute(trx);
    return result;
  });
}

export async function auditCash(trx: CashTrx, actor: string, action: string, id: string, details: object) {
  await trx.insertInto('audit_logs').values({ actor_id: actor, action, entity_id: id, details: JSON.stringify(details) }).execute();
}

export async function cashBalance(db: Kysely<Schema>, id: string) {
  const { rows: [row] } = await sql<{ amount: string }>`
    select coalesce(sum(amount_vnd),0)::text as amount from cashbook_cash_entries where account_id=${id}
  `.execute(db);
  return BigInt(row!.amount);
}
