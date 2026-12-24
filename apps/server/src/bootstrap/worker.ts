import { setTimeout as sleep } from 'node:timers/promises';
import pino from 'pino';
import { getOriginSettings,relayOriginEvents } from '../modules/origin-integration/outbox.js';
import { cleanExpiredOriginCatalog } from '../modules/origin-integration/catalog.js';
import { cleanupOriginEvents } from '../modules/origin-integration/events.js';
import { runOriginNightlyReconciliation } from '../modules/origin-integration/reconciliation.js';
import { config, originModuleEnabled } from '../platform/config.js';
import { makeDb } from '../platform/db.js';
import { Storage } from '../platform/storage.js';
import { cleanProductImage } from '../modules/catalog/product-images.js';
import { processPdfJob } from '../platform/pdf-jobs.js';
import { processPrintJob } from '../platform/print-jobs.js';
import { processPrintBankRefresh } from '../modules/documents/print-bank-refresh.js';
import { authCleanupBatch, cleanExpiredAuth } from '../modules/identity/auth-cleanup.js';

const env = config();
const log = pino({ level: env.PINO_LEVEL });
const db = makeDb(env.DATABASE_URL);
const storage = new Storage(env);
let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { closing = true; });
log.info({ concurrency: env.WORKER_CONCURRENCY }, 'Worker started');

async function poll() {
  while (!closing) {
    try {
      const legacy=await processPdfJob(db, storage, log);
      const printed=await processPrintJob(db, storage, log);
      if (!legacy&&!printed) await sleep(800);
    } catch (error) {
      log.error({ errorType: error instanceof Error ? error.name : 'Unknown' }, 'Job polling failed');
      await sleep(2_000);
    }
  }
}
// Vòng lặp riêng: in chứng từ chậm hoặc lỗi không được làm trễ sự kiện gửi website (ADR 0016: ≤ 1 phút).
async function relayOrigin() {
  if (!originModuleEnabled(env)) return;
  while (!closing) {
    try {
      if (!(await getOriginSettings(db)).enabled || !(await relayOriginEvents(db))) await sleep(800);
    } catch (error) {
      log.error({ errorType: error instanceof Error ? error.name : 'Unknown' }, 'Origin event relay failed');
      await sleep(2_000);
    }
  }
}
async function cleanImages() {
  while (!closing) {
    try {
      if (!(await cleanProductImage(db, storage))) await sleep(5_000);
    } catch (error) {
      log.error({ errorType: error instanceof Error ? error.name : 'Unknown' }, 'Product image cleanup failed');
      await sleep(5_000);
    }
  }
}
async function cleanAuth() {
  while (!closing) {
    try {
      const result = await cleanExpiredAuth(db);
      if (result.flows === authCleanupBatch || result.sessions === authCleanupBatch) continue;
      await sleep(5_000);
    } catch (error) {
      log.error({ errorType: error instanceof Error ? error.name : 'Unknown' }, 'Expired auth cleanup failed');
      await sleep(5_000);
    }
  }
}
async function maintainOrigin() {
  if (!originModuleEnabled(env)) return;
  let next = 0;
  while (!closing) {
    if (Date.now() >= next) {
      next = Date.now() + 60_000;
      try {
        if ((await getOriginSettings(db)).enabled) {
          await cleanupOriginEvents(db);
          await cleanExpiredOriginCatalog(db);
          const result = await runOriginNightlyReconciliation(db, true);
          if (result.captured) log.info({ captured: result.captured }, 'Origin nightly reconciliation captured');
        }
      } catch (error) {
        log.error({ errorType: error instanceof Error ? error.name : 'Unknown' }, 'Origin maintenance failed');
      }
    }
    await sleep(5_000);
  }
}
// Separate from PDF rendering: bank changes must be reflected even while print jobs are busy.
async function refreshPrintBank() {
  while (!closing) {
    try {
      if (!(await processPrintBankRefresh(db))) await sleep(1000);
    } catch (error) {
      log.error({ errorType: error instanceof Error ? error.name : 'Unknown' }, 'Print bank refresh failed');
      await sleep(2_000);
    }
  }
}
await Promise.all([...Array.from({ length: env.WORKER_CONCURRENCY }, poll), relayOrigin(), cleanImages(), cleanAuth(), maintainOrigin(), refreshPrintBank()]);
storage.destroy();
await db.destroy();
