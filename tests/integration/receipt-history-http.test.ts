import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { testAccount, type Profile } from './accounts.js';
import { up as addProductUnits } from '../../apps/server/migrations/012-product-units.js';
import { up as addInventoryPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { up as addLedgerHistory, down as dropLedgerHistory } from '../../apps/server/migrations/018-stock-ledger-history.js';
import { up as stocktakeDrafts } from '../../apps/server/migrations/019-stocktake-drafts.js';
import { up as stocktakeVersion } from '../../apps/server/migrations/032-stocktake-draft-version.js';
import { up as stocktakeFinalization } from '../../apps/server/migrations/033-stocktake-finalization.js';
import { balanceStocktake, previewStocktake } from '../../apps/server/src/modules/stocktake/finalize.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import { up as addVariants } from '../../apps/server/migrations/005-product-variants.js';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addInventoryLedger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as addInventoryCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'receipt_history_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const issuer = 'http://127.0.0.1:58080/realms/test';
const receiptsUrl = '/api/v1/purchase-receipts';
const ledgerUrl = (id: string) => `/api/v1/products/${id}/stock-ledger`;
const cookies = new Map<Profile, string>();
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
  for (const up of [initial, addCounters, addPermissions, addBaseUnits, addProductGroups, addVariants, addInventoryLedger, addInventoryCost, addProductUnits, addInventoryPosts, addLedgerHistory, stocktakeDrafts, stocktakeVersion, stocktakeFinalization, addStoreProfile, addStoreBranding]) {
    await db.transaction().execute(up);
  }
  warehouse = (await db.insertInto('warehouses').values({ code: 'TEST', name: 'Test warehouse' })
    .returning('id').executeTakeFirstOrThrow()).id;

  for (const role of ['ADMIN', 'EDITOR', 'AUDITOR', 'READER', 'NONE'] as const) {
    const user = await testAccount(db, role, issuer);
    if (role === 'EDITOR') actor = user.id;
    const token = randomBytes(32).toString('base64url');
    await db.insertInto('sessions').values({ token_hash: createHash('sha256').update(token).digest('hex'),
      user_id: user.id, expires_at: new Date(Date.now() + 300_000) }).execute();
    cookies.set(role, 'mya_session=' + token);
  }

  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: issuer, OIDC_CLIENT_ID: 'receipt-history-test', OIDC_CLIENT_SECRET: 'test-only',
    S3_REGION: 'us-east-1', S3_BUCKET: 'receipt-history-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  // This intentionally partial schema still serves the current HTTP app, whose audit INSERT now captures client IP.
  await db.transaction().execute(trx => addAuditClientIp(trx as unknown as Parameters<typeof addAuditClientIp>[0]));
  await db.transaction().execute(trx => installCurrentHttpSecurity(trx as unknown as Parameters<typeof installCurrentHttpSecurity>[0]));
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

const get = (url: string, role?: Profile) => app.inject({ method: 'GET', url,
  headers: role ? { cookie: cookies.get(role)! } : undefined });
const productDefaults = { product_group_id: null, base_unit_id: null };

it('serves a completed receipt snapshot through authorized, read-only endpoints', async () => {
  const product = await db.insertInto('products').values({ ...productDefaults, sku: 'SON-A', name: 'Son cũ' })
    .returning('id').executeTakeFirstOrThrow();
  const headers = { cookie: cookies.get('EDITOR')!, origin };
  const draft = await app.inject({ method: 'POST', url: receiptsUrl, headers, payload: {
    supplier: 'Nhà cung cấp A', note: 'Giao trước trưa',
    lines: [{ productId: product.id, quantity: 3, unitPriceMinor: '2000' }],
  } });
  expect(draft.statusCode).toBe(201);
  const { id, code } = draft.json();
  const url = `${receiptsUrl}/${id}`;
  for (const unavailable of [url, `${receiptsUrl}/${randomUUID()}`]) {
    const response = await get(unavailable, 'EDITOR');
    expect(response.statusCode).toBe(404);
    expect(response.json().code).toBe('RECEIPT_NOT_FOUND');
  }

  const complete = await app.inject({ method: 'POST', url: `${url}/complete`, headers });
  expect(complete.statusCode).toBe(200);
  const { documentId } = complete.json();
  const movementUrl = ledgerUrl(product.id);
  for (const route of [url, movementUrl]) {
    expect((await get(route)).statusCode).toBe(401);
    expect((await get(route, 'NONE')).statusCode).toBe(403);
  }

  const { snapshot } = await db.selectFrom('documents').select('snapshot').where('id', '=', documentId).executeTakeFirstOrThrow();
  await db.updateTable('products').set({ sku: 'SON-DOI-MA', name: 'Son mới' }).where('id', '=', product.id).execute();
  await db.updateTable('purchase_receipt_lines').set({ sku_snapshot: 'SON-KHAC', name_snapshot: 'Dòng đã đổi' })
    .where('receipt_id', '=', id).execute();
  const expected = { id, code, supplier: 'Nhà cung cấp A', note: 'Giao trước trưa', completedAt: expect.any(String),
    lines: [{ sku: 'SON-A', name: 'Son cũ', quantity: 3, unitPriceMinor: '2000', lineTotalMinor: '6000' }],
    totalMinor: '6000', documentId, documentStatus: 'PENDING' };

  for (const role of ['ADMIN', 'EDITOR', 'AUDITOR'] as const) {
    const response = await get(url, role);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(expected);
    const ledger = await get(movementUrl, role);
    expect(ledger.statusCode).toBe(200);
    expect(ledger.json()).toEqual([{ id: expect.any(String), occurredAt: expect.any(String), kind: 'RECEIPT',
      delta: 3, before: 0, after: 3, receipt: { id, code, supplier: expected.supplier },
      ...(role === 'ADMIN' ? { unitCost: '2000.000000', avgCostAfter: '2000.000000' } : {}) }]);
  }
  const pdfUrl = `/api/v1/documents/${documentId}/pdf`;
  const pendingPdf = await get(pdfUrl, 'AUDITOR');
  expect(pendingPdf.statusCode).toBe(409);
  expect(pendingPdf.json().code).toBe('PDF_UNAVAILABLE');

  for (const documentStatus of ['READY', 'FAILED'] as const) {
    await db.updateTable('documents').set({ status: documentStatus,
      object_key: documentStatus === 'READY' ? 'internal-test-key' : null,
      sha256: documentStatus === 'READY' ? 'internal-test-digest' : null,
    }).where('id', '=', documentId).execute();
    const response = await get(url, 'AUDITOR');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ...expected, documentStatus });
  }
  expect((await db.selectFrom('documents').select('snapshot').where('id', '=', documentId).executeTakeFirstOrThrow()).snapshot)
    .toEqual(snapshot);
  expect(await db.selectFrom('jobs').select('status').where('document_id', '=', documentId).executeTakeFirst()).toEqual({ status: 'PENDING' });

  await db.updateTable('documents').set({ snapshot: JSON.stringify({ templateVersion: 'receipt-v1', note: 'private test data' }) })
    .where('id', '=', documentId).execute();
  const corrupt = await get(url, 'AUDITOR');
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
  await db.insertInto('stock_balances').values([
    { warehouse_id: warehouse, product_id: product!.id, on_hand: 101, version: 101 },
    { warehouse_id: warehouse, product_id: sibling!.id, on_hand: 1, version: 1 },
  ]).execute();
  await db.insertInto('stock_movements').values(fixtures.map((fixture, index) => ({ id: fixture.movementId,
    warehouse_id: warehouse, product_id: fixture.productId, receipt_line_id: fixture.lineId, kind: 'RECEIPT' as const,
    document_type: 'PURCHASE_RECEIPT', document_id: fixture.receiptId, line_id: fixture.lineId, source_movement_id: null,
    balance_version: index === 101 ? 1 : index + 1,
    delta: 1, quantity_before: index === 101 ? 0 : index, quantity_after: index === 101 ? 1 : index + 1,
    occurred_at: fixture.occurredAt }))).execute();

  const response = await get(ledgerUrl(product!.id), 'AUDITOR');
  expect(response.statusCode).toBe(200);
  const expected = fixtures.map((fixture, index) => ({ ...fixture, index }))
    .filter(fixture => fixture.productId === product!.id && fixture.occurredAt === recent)
    .sort((first, second) => second.index - first.index);
  expect(response.json()).toEqual(expected.map(fixture => ({ id: fixture.movementId, kind: 'RECEIPT', delta: 1,
    before: fixture.index, after: fixture.index + 1, occurredAt: recent.toISOString(),
    receipt: { id: fixture.receiptId, code: fixture.code, supplier: fixture.code } })));
  expect((await get(ledgerUrl(sibling!.id), 'AUDITOR')).json()).toMatchObject([{ id: fixtures[101]!.movementId }]);
  expect((await get(ledgerUrl(empty!.id), 'AUDITOR')).json()).toEqual([]);

  const exportLedger = (id: string, format: string, role?: Profile, from = origin) => app.inject({
    method: 'POST', url: ledgerUrl(id) + '/export',
    headers: { origin: from, ...(role ? { cookie: cookies.get(role)! } : {}) },
    payload: { format },
  });
  const admin = await db.selectFrom('users').select('id').where('role', '=', 'ADMIN').executeTakeFirstOrThrow();
  await db.updateTable('purchase_receipts').set({ created_by: admin.id, supplier_name: '=Nhà cung cấp khác' })
    .where('id', '=', fixtures[100]!.receiptId).execute();
  expect((await exportLedger(product!.id, 'csv')).statusCode).toBe(401);
  expect((await exportLedger(product!.id, 'csv', 'READER')).statusCode).toBe(403);
  expect((await exportLedger(product!.id, 'csv', 'AUDITOR', 'http://localhost:5111')).json().code).toBe('ORIGIN_REJECTED');
  expect((await exportLedger(product!.id, 'pdf', 'AUDITOR')).statusCode).toBe(422);
  expect((await exportLedger(empty!.id, 'csv', 'AUDITOR')).json().code).toBe('EXPORT_EMPTY');
  await db.updateTable('products').set({ active: false }).where('id', '=', sibling!.id).execute();
  expect((await exportLedger(sibling!.id, 'csv', 'AUDITOR')).statusCode).toBe(404);

  const csv = await exportLedger(product!.id, 'csv', 'AUDITOR');
  expect(csv.statusCode).toBe(200);
  expect(csv.headers['content-type']).toBe('text/csv; charset=utf-8');
  expect(csv.headers['cache-control']).toBe('no-store');
  expect(csv.headers['content-disposition']).toMatch(/attachment; filename="TheKho_ChiTiet_\d{8}-\d{4}\.csv"/);
  const lines = csv.body.trimEnd().split('\r\n');
  expect(csv.rawPayload.subarray(0, 3).toString('hex')).toBe('efbbbf');
  expect(lines).toHaveLength(102);
  expect(lines[1]).toBe('"2026-01-02 10:40","HISTORY-PN100","Nhập hàng","\'=Nhà cung cấp khác",1,100,101');
  expect(lines[100]).toContain('"HISTORY-PN1"');
  expect(lines[101]).toContain('"HISTORY-PN0"');
  const scoped = await exportLedger(product!.id, 'csv', 'EDITOR');
  expect(scoped.statusCode).toBe(200);
  expect(scoped.body.split('\r\n')[1]).toBe('"2026-01-02 10:40",,"Nhập hàng",,1,100,101');
  expect(scoped.body).not.toContain('HISTORY-PN100');
  expect(scoped.body).toContain('HISTORY-PN99');
  const xlsx = await exportLedger(product!.id, 'xlsx', 'AUDITOR');
  expect(xlsx.statusCode).toBe(200);
  expect(xlsx.headers['content-type']).toContain('spreadsheetml.sheet');
  expect(xlsx.rawPayload.subarray(0, 4).toString('hex')).toBe('504b0304');
  const zip = xlsx.rawPayload;
  let sheet = '';
  for (let offset = 0; zip.readUInt32LE(offset) === 0x04034b50;) {
    const nameLength = zip.readUInt16LE(offset + 26);
    const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('ascii');
    const start = offset + 30 + nameLength + zip.readUInt16LE(offset + 28);
    const end = start + zip.readUInt32LE(offset + 18);
    if (name === 'xl/worksheets/sheet1.xml') { sheet = inflateRawSync(zip.subarray(start, end)).toString('utf8'); break; }
    offset = end;
  }
  expect(sheet.match(/<row r=/gu)).toHaveLength(102);
  expect(sheet).toContain('HISTORY-PN0');
  expect(sheet).not.toContain('HISTORY-PN101');
  expect(sheet).not.toMatch(/Đơn giá vốn|Giá vốn sau/u);

  const audit = await db.selectFrom('audit_logs').select(['actor_id', 'entity_id', 'details'])
    .where('action', '=', 'product.stock_ledger_export').execute();
  expect(audit).toHaveLength(3);
  expect(audit).toContainEqual(expect.objectContaining({
    actor_id: actor, entity_id: product!.id,
    details: { scope: 'stock-ledger', format: 'csv', filters: { productId: product!.id, limit: 50_000 }, rowCount: 101 },
  }));
});

it('accepts exactly 50,000 movements and rejects overflow without a truncated file or successful export audit', async () => {
  const { id } = await db.insertInto('products').values({ ...productDefaults, sku: 'LEDGER-LIMIT', name: 'Ledger limit' })
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: id, on_hand: 50_000, version: 50_000 }).execute();
  await sql`insert into stock_movements
    (warehouse_id, product_id, kind, document_type, document_id, line_id, balance_version, delta, quantity_before, quantity_after)
    select ${warehouse}::uuid, ${id}::uuid, 'STOCKTAKE', 'STOCKTAKE', gen_random_uuid(), gen_random_uuid(), n, 1, n-1, n
    from generate_series(1, 50_000) n`.execute(db);
  const exportLarge = () => app.inject({ method: 'POST', url: ledgerUrl(id) + '/export',
    headers: { cookie: cookies.get('ADMIN')!, origin }, payload: { format: 'csv' } });
  const allowed = await exportLarge();
  expect(allowed.statusCode).toBe(200);
  expect(allowed.body.trimEnd().split('\r\n')).toHaveLength(50_001);
  await db.transaction().execute(async trx => {
    await trx.updateTable('stock_balances').set({ on_hand: 50_001, version: 50_001 })
      .where('warehouse_id', '=', warehouse).where('product_id', '=', id).execute();
    await trx.insertInto('stock_movements').values({ warehouse_id: warehouse, product_id: id,
      kind: 'STOCKTAKE', document_type: 'STOCKTAKE', document_id: randomUUID(), line_id: randomUUID(),
      balance_version: 50_001, delta: 1, quantity_before: 50_000, quantity_after: 50_001 }).execute();
  });
  expect((await get(ledgerUrl(id), 'ADMIN')).json()).toHaveLength(100);
  const response = await exportLarge();
  expect(response.statusCode).toBe(422);
  expect(response.json().code).toBe('EXPORT_ROW_LIMIT');
  expect(response.headers['content-disposition']).toBeUndefined();
  expect(await db.selectFrom('audit_logs').select('id').where('action', '=', 'product.stock_ledger_export')
    .where('entity_id', '=', id).execute()).toHaveLength(1);
});

it('reads and exports posted non-receipts without source IDs; only Admin gets exact historical costs', async () => {
  const [product, unknown] = await db.insertInto('products').values([
    { ...productDefaults, sku: 'LEDGER-MIXED', name: 'Ledger mixed' },
    { ...productDefaults, sku: 'LEDGER-UNKNOWN', name: 'Ledger unknown' },
  ]).returning('id').execute();
  const openingId = randomUUID();
  const issueId = randomUUID();
  const dummySource = randomUUID();
  await db.transaction().execute(async trx => {
    await postStock(trx, { warehouseId: warehouse, documentId: openingId, kind: 'OPENING' },
      [{ productId: product!.id, lineId: dummySource, quantityBase: 7, unitCost: '123456789012.123456' }]);
    await postStock(trx, { warehouseId: warehouse, documentId: issueId, kind: 'POS_SALE' },
      [{ productId: product!.id, lineId: randomUUID(), quantityBase: 2 }]);
    await postStock(trx, { warehouseId: warehouse, documentId: randomUUID(), kind: 'OPENING' },
      [{ productId: unknown!.id, lineId: randomUUID(), quantityBase: 3 }]);
  });
  const movements = [
    { id: expect.any(String), occurredAt: expect.any(String), kind: 'POS_SALE', delta: -2, before: 7, after: 5 },
    { id: expect.any(String), occurredAt: expect.any(String), kind: 'OPENING', delta: 7, before: 0, after: 7 },
  ];
  const url = ledgerUrl(product!.id);
  const admin = await get(url, 'ADMIN');
  expect(admin.statusCode).toBe(200);
  expect(admin.json()).toEqual(movements.map(row => ({ ...row, unitCost: '123456789012.123456', avgCostAfter: '123456789012.123456' })));
  for (const sourceId of [openingId, issueId, dummySource]) expect(admin.body).not.toContain(sourceId);
  const staff = await get(url, 'AUDITOR');
  expect(staff.statusCode).toBe(200);
  expect(staff.json()).toEqual(movements);
  const withoutCost = await get(ledgerUrl(unknown!.id), 'ADMIN');
  expect(withoutCost.json()).toEqual([{ id: expect.any(String), occurredAt: expect.any(String),
    kind: 'OPENING', delta: 3, before: 0, after: 3, unitCost: null, avgCostAfter: null }]);
  const exportCsv = (role: Profile) => app.inject({ method: 'POST', url: url + '/export',
    headers: { cookie: cookies.get(role)!, origin }, payload: { format: 'csv' } });
  const adminFile = await exportCsv('ADMIN');
  expect(adminFile.statusCode).toBe(200);
  expect(adminFile.body).toContain('"Đơn giá vốn","Giá vốn sau"');
  expect(adminFile.body).toContain(',"Bán tại quầy",,-2,7,5,"123456789012.123456","123456789012.123456"');
  const staffFile = await exportCsv('AUDITOR');
  expect(staffFile.statusCode).toBe(200);
  expect(staffFile.body).toContain(',"Bán tại quầy",,-2,7,5');
  expect(staffFile.body).toContain(',"Tồn đầu kỳ",,7,0,7');
  expect(staffFile.body).not.toMatch(/123456789012|giá vốn/iu);
});

it('adds a reversible index for the mixed per-SKU ledger access path without changing movements', async () => {
  const rows = async () => db.selectFrom('stock_movements').select(({ fn }) => fn.countAll().as('count')).executeTakeFirst();
  const index = () => sql<{ found: string | null }>`select to_regclass('stock_movements_product_history')::text as found`
    .execute(db).then(result => result.rows[0]?.found);
  expect(await index()).toBe('stock_movements_product_history');
  await db.transaction().execute(async trx => {
    await sql`set local enable_seqscan = off`.execute(trx);
    const plan = await sql`explain (format json)
      select id from stock_movements where product_id = ${randomUUID()}::uuid
      order by balance_version desc, id desc limit 100`.execute(trx);
    expect(JSON.stringify(plan.rows)).toContain('stock_movements_product_history');
  });
  const before = await rows();
  await db.transaction().execute(dropLedgerHistory);
  expect(await index()).toBeNull();
  expect(await rows()).toEqual(before);
  await db.transaction().execute(addLedgerHistory);
  expect(await index()).toBe('stock_movements_product_history');
});

it('links an actual balanced stocktake only when the ledger viewer can open that exact document', async () => {
  const unit = await db.insertInto('units').values({ name: 'Hộp', normalized_name: 'hộp' }).returning('id').executeTakeFirstOrThrow();
  const product = await db.insertInto('products').values({ sku: 'LEDGER-COUNT', name: 'Checked stock', base_unit_id: unit.id })
    .returning('id').executeTakeFirstOrThrow();
  const { id: documentId, code } = await db.insertInto('stocktakes').values({
    code: 'PK-LEDGER-SCOPE', warehouse_id: warehouse, created_by: actor, note: '', request_id: randomUUID(), input_hash: 'fixture',
  }).returning(['id', 'code']).executeTakeFirstOrThrow();
  await db.insertInto('stocktake_lines').values({
    stocktake_id: documentId, product_id: product.id, position: 0, sku_snapshot: 'LEDGER-COUNT', name_snapshot: 'Checked stock',
    unit_id: unit.id, unit_snapshot: 'Hộp', active_snapshot: true, quantity_before: 0, balance_version: 0, actual_quantity: 3,
  }).execute();
  const admin = await db.selectFrom('users').select('id').where('role', '=', 'ADMIN').executeTakeFirstOrThrow();
  const auditor = await db.selectFrom('users').select('id').where('display_name', '=', 'AUDITOR').executeTakeFirstOrThrow();
  const manager = { id: admin.id, role: 'ADMIN' as const };
  const input = { expectedVersion: 1, initialCosts: [{ productId: product.id, unitCost: '100' }] };
  const preview = await previewStocktake(db, manager, documentId, input);
  expect(preview.canBalance).toBe(true);
  await balanceStocktake(db, manager, documentId, { ...input, operationId: randomUUID(), previewToken: preview.previewToken! });
  const url = ledgerUrl(product.id);
  const row = { id: expect.any(String), occurredAt: expect.any(String), kind: 'STOCKTAKE', delta: 3, before: 0, after: 3 };
  for (const role of ['EDITOR', 'AUDITOR'] as const) expect((await get(url, role)).json()).toEqual([row]);
  expect((await get(url, 'ADMIN')).json()).toEqual([{ ...row, stocktake: { id: documentId, code },
    unitCost: '100.000000', avgCostAfter: '100.000000' }]);
  await db.insertInto('user_permissions').values([{ user_id: actor, permission_code: 'stocktake.view' },
    { user_id: auditor.id, permission_code: 'stocktake.view' }]).execute();
  expect((await get(url, 'EDITOR')).json()).toEqual([{ ...row, stocktake: { id: documentId, code } }]);
  expect((await get(url, 'AUDITOR')).json()).toEqual([row]);
  const csv = (role: Profile) => app.inject({ method: 'POST', url: url + '/export',
    headers: { cookie: cookies.get(role)!, origin }, payload: { format: 'csv' } });
  expect((await csv('AUDITOR')).body).not.toContain(code);
  await db.updateTable('stocktakes').set({ assigned_to: auditor.id }).where('id', '=', documentId).execute();
  expect((await get(url, 'AUDITOR')).json()).toEqual([{ ...row, stocktake: { id: documentId, code } }]);
  expect((await csv('AUDITOR')).body).toContain('"' + code + '","Kiểm kho",,3,0,3');
  await db.updateTable('stocktakes').set({ assigned_to: null }).where('id', '=', documentId).execute();
  await db.insertInto('user_permissions').values({ user_id: auditor.id, permission_code: 'stocktake.view.others' }).execute();
  expect((await get(url, 'AUDITOR')).json()).toEqual([{ ...row, stocktake: { id: documentId, code } }]);
});
