import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, type Role } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'receipt_history_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const issuer = 'http://127.0.0.1:58080/realms/test';
const receiptsUrl = '/api/v1/purchase-receipts';
const ledgerUrl = (id: string) => `/api/v1/products/${id}/stock-ledger`;
const cookies = new Map<Role, string>();
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let actor: string;
let warehouse: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const up of [initial, addBaseUnits, addProductGroups]) await db.transaction().execute(up);
  warehouse = (await db.insertInto('warehouses').values({ code: 'TEST', name: 'Test warehouse' })
    .returning('id').executeTakeFirstOrThrow()).id;

  for (const role of ['ADMIN', 'WAREHOUSE', 'ACCOUNTING', 'ORDERS'] as const) {
    const user = await db.insertInto('users').values({ issuer, subject: role, display_name: role, role })
      .returning('id').executeTakeFirstOrThrow();
    if (role === 'WAREHOUSE') actor = user.id;
    const token = randomBytes(32).toString('base64url');
    await db.insertInto('sessions').values({ token_hash: createHash('sha256').update(token).digest('hex'),
      user_id: user.id, expires_at: new Date(Date.now() + 300_000) }).execute();
    cookies.set(role, 'mya_session=' + token);
  }

  const env: Config = {
    NODE_ENV: 'test', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: issuer, OIDC_CLIENT_ID: 'receipt-history-test', OIDC_CLIENT_SECRET: 'test-only',
    S3_REGION: 'us-east-1', S3_BUCKET: 'receipt-history-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
});

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const get = (url: string, role?: Role) => app.inject({ method: 'GET', url,
  headers: role ? { cookie: cookies.get(role)! } : undefined });
const productDefaults = { product_group_id: null, base_unit_id: null };

it('serves a completed receipt snapshot through authorized, read-only endpoints', async () => {
  const product = await db.insertInto('products').values({ ...productDefaults, sku: 'SON-A', name: 'Son cũ' })
    .returning('id').executeTakeFirstOrThrow();
  const headers = { cookie: cookies.get('WAREHOUSE')!, origin };
  const draft = await app.inject({ method: 'POST', url: receiptsUrl, headers, payload: {
    supplier: 'Nhà cung cấp A', note: 'Giao trước trưa',
    lines: [{ productId: product.id, quantity: 3, unitPriceMinor: '2000' }],
  } });
  expect(draft.statusCode).toBe(201);
  const { id, code } = draft.json();
  const url = `${receiptsUrl}/${id}`;
  for (const unavailable of [url, `${receiptsUrl}/${randomUUID()}`]) {
    const response = await get(unavailable, 'WAREHOUSE');
    expect(response.statusCode).toBe(404);
    expect(response.json().code).toBe('RECEIPT_NOT_FOUND');
  }

  const complete = await app.inject({ method: 'POST', url: `${url}/complete`, headers });
  expect(complete.statusCode).toBe(200);
  const { documentId } = complete.json();
  const movementUrl = ledgerUrl(product.id);
  for (const route of [url, movementUrl]) {
    expect((await get(route)).statusCode).toBe(401);
    expect((await get(route, 'ORDERS')).statusCode).toBe(403);
  }

  const { snapshot } = await db.selectFrom('documents').select('snapshot').where('id', '=', documentId).executeTakeFirstOrThrow();
  await db.updateTable('products').set({ sku: 'SON-DOI-MA', name: 'Son mới' }).where('id', '=', product.id).execute();
  await db.updateTable('purchase_receipt_lines').set({ sku_snapshot: 'SON-KHAC', name_snapshot: 'Dòng đã đổi' })
    .where('receipt_id', '=', id).execute();
  const expected = { id, code, supplier: 'Nhà cung cấp A', note: 'Giao trước trưa', completedAt: expect.any(String),
    lines: [{ sku: 'SON-A', name: 'Son cũ', quantity: 3, unitPriceMinor: '2000', lineTotalMinor: '6000' }],
    totalMinor: '6000', documentId, documentStatus: 'PENDING' };

  for (const role of ['ADMIN', 'WAREHOUSE', 'ACCOUNTING'] as const) {
    const response = await get(url, role);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(expected);
    const ledger = await get(movementUrl, role);
    expect(ledger.statusCode).toBe(200);
    expect(ledger.json()).toEqual([{ id: expect.any(String), occurredAt: expect.any(String), kind: 'RECEIPT',
      delta: 3, before: 0, after: 3, receipt: { id, code, supplier: expected.supplier } }]);
  }
  const pdfUrl = `/api/v1/documents/${documentId}/pdf`;
  const pendingPdf = await get(pdfUrl, 'ACCOUNTING');
  expect(pendingPdf.statusCode).toBe(409);
  expect(pendingPdf.json().code).toBe('PDF_UNAVAILABLE');

  for (const documentStatus of ['READY', 'FAILED'] as const) {
    await db.updateTable('documents').set({ status: documentStatus,
      object_key: documentStatus === 'READY' ? 'internal-test-key' : null,
      sha256: documentStatus === 'READY' ? 'internal-test-digest' : null,
    }).where('id', '=', documentId).execute();
    const response = await get(url, 'ACCOUNTING');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ...expected, documentStatus });
  }
  expect((await db.selectFrom('documents').select('snapshot').where('id', '=', documentId).executeTakeFirstOrThrow()).snapshot)
    .toEqual(snapshot);
  expect(await db.selectFrom('jobs').select('status').where('document_id', '=', documentId).executeTakeFirst()).toEqual({ status: 'PENDING' });

  await db.updateTable('documents').set({ snapshot: JSON.stringify({ templateVersion: 'receipt-v1', note: 'private test data' }) })
    .where('id', '=', documentId).execute();
  const corrupt = await get(url, 'ACCOUNTING');
  expect(corrupt.statusCode).toBe(500);
  expect(corrupt.json()).toEqual({ status: 500, code: 'INTERNAL_ERROR', detail: 'Lỗi hệ thống', requestId: expect.any(String) });
});

it('returns the latest 100 movements for the exact SKU with deterministic timestamp ties', async () => {
  const [product, sibling, empty] = await db.insertInto('products').values([
    { sku: 'HISTORY-A', name: 'Son lịch sử' }, { sku: 'HISTORY-B', name: 'Son cùng dòng' },
    { sku: 'HISTORY-C', name: 'Son chưa nhập' },
  ].map(row => ({ ...productDefaults, ...row }))).returning('id').execute();
  const recent = new Date('2026-01-02T03:40:00Z');
  const older = new Date('2026-01-01T03:40:00Z');
  const fixtures = Array.from({ length: 102 }, (_, index) => ({
    receiptId: randomUUID(), lineId: randomUUID(), movementId: randomUUID(),
    code: `HISTORY-PN${index}`, productId: index === 101 ? sibling!.id : product!.id,
    occurredAt: index === 0 ? older : recent,
  }));
  await db.insertInto('purchase_receipts').values(fixtures.map(fixture => ({ id: fixture.receiptId, code: fixture.code,
    status: 'COMPLETED' as const, warehouse_id: warehouse, supplier_name: fixture.code, note: '',
    created_by: actor, completed_at: fixture.occurredAt }))).execute();
  await db.insertInto('purchase_receipt_lines').values(fixtures.map(fixture => ({ id: fixture.lineId,
    receipt_id: fixture.receiptId, product_id: fixture.productId, sku_snapshot: fixture.code, name_snapshot: 'Son',
    quantity: 1, unit_price_minor: '0' }))).execute();
  await db.insertInto('stock_movements').values(fixtures.map(fixture => ({ id: fixture.movementId,
    warehouse_id: warehouse, product_id: fixture.productId, receipt_line_id: fixture.lineId, kind: 'RECEIPT' as const,
    delta: 1, quantity_before: 0, quantity_after: 1, occurred_at: fixture.occurredAt }))).execute();

  const response = await get(ledgerUrl(product!.id), 'ACCOUNTING');
  expect(response.statusCode).toBe(200);
  const expected = fixtures.filter(fixture => fixture.productId === product!.id && fixture.occurredAt === recent)
    .sort((first, second) => second.movementId.localeCompare(first.movementId));
  expect(response.json()).toEqual(expected.map(fixture => ({ id: fixture.movementId, kind: 'RECEIPT', delta: 1,
    before: 0, after: 1, occurredAt: recent.toISOString(),
    receipt: { id: fixture.receiptId, code: fixture.code, supplier: fixture.code } })));
  expect((await get(ledgerUrl(sibling!.id), 'ACCOUNTING')).json()).toMatchObject([{ id: fixtures[101]!.movementId }]);
  expect((await get(ledgerUrl(empty!.id), 'ACCOUNTING')).json()).toEqual([]);
});
