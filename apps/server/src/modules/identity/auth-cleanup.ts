import type { Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

export const authCleanupBatch = 500;

// Existing expiry indexes support bounded batches; skip rows locked by login or account updates.
export async function cleanExpiredAuth(db: Kysely<Schema>, now = new Date()) {
  const flows = await db.deleteFrom('oidc_flows')
    .where('expires_at', '<=', now)
    .where('state_hash', 'in', db.selectFrom('oidc_flows').select('state_hash')
      .where('expires_at', '<=', now).orderBy('expires_at').orderBy('state_hash')
      .limit(authCleanupBatch).forUpdate().skipLocked())
    .executeTakeFirst();
  await db.deleteFrom('reauth_flows').where('expires_at','<=',now).where('state_hash','in',db.selectFrom('reauth_flows').select('state_hash').where('expires_at','<=',now).orderBy('expires_at').limit(authCleanupBatch).forUpdate().skipLocked()).execute();
  const sessions = await db.deleteFrom('sessions')
    .where('expires_at', '<=', now)
    .where('token_hash', 'in', db.selectFrom('sessions').select('token_hash')
      .where('expires_at', '<=', now).orderBy('expires_at').orderBy('token_hash')
      .limit(authCleanupBatch).forUpdate().skipLocked())
    .executeTakeFirst();
  return { flows: Number(flows.numDeletedRows), sessions: Number(sessions.numDeletedRows) };
}
