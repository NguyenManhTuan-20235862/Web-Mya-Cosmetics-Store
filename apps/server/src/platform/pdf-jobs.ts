import { createHash, randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import type { Logger } from 'pino';
import type { Schema } from './db.js';
import type { Storage } from './storage.js';
import { readLogoAsset } from '../modules/store-profile/store-logo.js';
import { renderPurchaseReturnPdf } from '../modules/documents/purchase-return-pdf.js';
import { renderReceiptPdf } from '../modules/documents/receipt-pdf.js';

const maxAttempts = 5;

export async function processPdfJob(db: Kysely<Schema>, storage: Storage, log: Pick<Logger, 'error'>) {
  const job = await db.transaction().execute(async trx => {
    const candidate = await trx.selectFrom('jobs').selectAll()
      .where(eb => eb.or([
        eb.and([eb('status', '=', 'PENDING'), eb('run_at', '<=', sql<Date>`now()`)]),
        eb.and([eb('status', '=', 'RUNNING'), eb('lease_until', '<=', sql<Date>`now()`)]),
      ])).orderBy('run_at').orderBy('id').forUpdate().skipLocked().limit(1).executeTakeFirst();
    if (!candidate) return;
    if (candidate.attempts >= maxAttempts) {
      await trx.updateTable('jobs').set({ status: 'FAILED', claim_token: null, lease_until: null, last_error: 'RETRY_LIMIT' })
        .where('id', '=', candidate.id).execute();
      await trx.updateTable('documents').set({ status: 'FAILED' }).where('id', '=', candidate.document_id).execute();
      log.error({ jobId: candidate.id, documentId: candidate.document_id }, 'PDF retry limit reached');
      return;
    }
    return trx.updateTable('jobs').set({
      status: 'RUNNING', attempts: candidate.attempts + 1, claim_token: randomUUID(),
      // A purchase return job renders two variants and can read/write three S3 objects.
      lease_until: sql<Date>`now() + interval '3 minutes'`,
    }).where('id', '=', candidate.id).returningAll().executeTakeFirstOrThrow();
  });
  if (!job?.claim_token) return false;
  const token = job.claim_token;
  try {
    const document = await db.selectFrom('documents').select(['snapshot', 'brand_logo_asset_id', 'purchase_return_id'])
      .where('id', '=', job.document_id).executeTakeFirstOrThrow();
    const logo = document.brand_logo_asset_id ? await readLogoAsset(db, storage, document.brand_logo_asset_id) : undefined;
    const bytes = document.purchase_return_id
      ? await renderPurchaseReturnPdf(document.snapshot, true, logo)
      : await renderReceiptPdf(document.snapshot, logo);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const folder = document.purchase_return_id ? 'purchase-returns' : 'receipts';
    const key = `${folder}/${job.document_id}/${hash}.pdf`;
    let staffKey: string | null = null;
    if (document.purchase_return_id) {
      const staffBytes = await renderPurchaseReturnPdf(document.snapshot, false, logo);
      staffKey = `${folder}/${job.document_id}/staff-${createHash('sha256').update(staffBytes).digest('hex')}.pdf`;
      await storage.putPdf(staffKey, staffBytes);
    }
    await storage.putPdf(key, bytes);
    await db.transaction().execute(async trx => {
      const changed = await trx.updateTable('jobs').set({ status: 'DONE', claim_token: null, lease_until: null, last_error: null })
        .where('id', '=', job.id).where('claim_token', '=', token).returning('id').executeTakeFirst();
      if (changed) await trx.updateTable('documents').set({ status: 'READY', object_key: key, sha256: hash, staff_object_key: staffKey })
        .where('id', '=', job.document_id).executeTakeFirstOrThrow();
    });
  } catch (error) {
    log.error({ jobId: job.id, documentId: job.document_id, attempt: job.attempts, errorType: error instanceof Error ? error.name : 'Unknown' }, 'PDF job failed');
    const retry = job.attempts < maxAttempts;
    await db.transaction().execute(async trx => {
      const changed = await trx.updateTable('jobs').set({ status: retry ? 'PENDING' : 'FAILED',
        run_at: new Date(Date.now() + Math.min(60_000, 2 ** job.attempts * 1_000) + Math.random() * 400),
        lease_until: null, claim_token: null, last_error: 'PDF_FAILED',
      }).where('id', '=', job.id).where('claim_token', '=', token).returning('id').executeTakeFirst();
      if (changed && !retry) await trx.updateTable('documents').set({ status: 'FAILED' }).where('id', '=', job.document_id).execute();
    });
  }
  return true;
}
