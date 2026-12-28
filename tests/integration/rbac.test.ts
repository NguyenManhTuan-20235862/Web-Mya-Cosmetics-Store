import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { up as addStocktakeDrafts } from '../../apps/server/migrations/019-stocktake-drafts.js';
import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as units } from '../../apps/server/migrations/002-product-base-units.js';
import { up as groups } from '../../apps/server/migrations/003-product-groups.js';
import { up as columns } from '../../apps/server/migrations/004-product-list-column-preferences.js';
import { up as variants } from '../../apps/server/migrations/005-product-variants.js';
import { up as notes } from '../../apps/server/migrations/006-product-notes.js';
import { up as favorites } from '../../apps/server/migrations/007-product-favorites.js';
import { up as thresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as ledger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as costs } from '../../apps/server/migrations/010-inventory-cost.js';
import { up as masterData } from '../../apps/server/migrations/011-catalog-master-data.js';
import { up as productUnits } from '../../apps/server/migrations/012-product-units.js';
import { up as inventoryPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { up as permissions } from '../../apps/server/migrations/014-account-permissions.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'rbac_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const receipts = '/api/v1/purchase-receipts';
const catalog = '/api/v1/product-catalog';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let storage: Storage;
let app: Awaited<ReturnType<typeof createApp>>;
const registeredRoutes: string[] = [];
let productId: string;
let archivedId: string;
let supplierId: string;
let groupId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const up of [initial, addCounters, units, groups, columns, variants, notes, favorites, thresholds, ledger, costs, masterData,
    productUnits, inventoryPosts, permissions, addStocktakeDrafts, addStoreProfile, addStoreBranding]) {
    await db.transaction().execute(trx => up(trx as unknown as Parameters<typeof up>[0]));
  }
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).executeTakeFirst();
  const group = await db.insertInto('product_groups').values({ name: 'Nhóm sản phẩm thử' })
    .returning('id').executeTakeFirstOrThrow();
  groupId = group.id;
  const [product, archived] = await db.insertInto('products').values([
    { sku: 'RBAC-A', name: 'Hàng thử', product_group_id: group.id, base_unit_id: null, sale_price_vnd: '100000' },
    { sku: 'RBAC-B', name: 'Hàng ngừng', product_group_id: group.id, base_unit_id: null, active: false },
  ]).returning('id').execute();
  productId = product!.id;
  archivedId = archived!.id;
  supplierId = (await db.insertInto('suppliers').values({ name: 'NCC riêng' }).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_suppliers').values({ product_id: productId, supplier_id: supplierId }).executeTakeFirst();
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'rbac-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  // This intentionally partial schema still serves the current HTTP app, whose audit INSERT now captures client IP.
  await db.transaction().execute(trx => addAuditClientIp(trx as unknown as Parameters<typeof addAuditClientIp>[0]));
  await db.transaction().execute(trx => installCurrentHttpSecurity(trx as unknown as Parameters<typeof installCurrentHttpSecurity>[0]));
  app = await createApp(env, db, storage);
  app.getHttpAdapter().getInstance().addHook('onRoute', (route: { method: string; url: string }) => {
    if (route.method !== 'HEAD') registeredRoutes.push(route.method + ' ' + route.url);
  });
  await app.init();
});

it('registers exactly the HTTP methods and path parameters declared in OpenAPI', () => {
  const spec = JSON.parse(readFileSync(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8'));
  const expected = Object.keys(spec.paths).flatMap(path => Object.keys(spec.paths[path])
    .filter(key => /^(get|post|patch|put|delete|options|trace)$/.test(key))
    // Hợp đồng đã chốt trước khi có code thì đánh dấu planned; route thật có trước nhãn vẫn bị bắt.
    .filter(key => spec.paths[path][key]['x-implementation-status'] !== 'planned')
    .map(method => method.toUpperCase() + ' ' + path.replace(/\{([^}]+)\}/g, ':$1')));
  expect([...registeredRoutes].sort()).toEqual(expected.sort());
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

async function grant(id: string, ...codes: string[]) {
  await db.insertInto('user_permissions').values(codes.map(permission_code => ({ user_id: id, permission_code }))).execute();
}

async function account(role: 'ADMIN' | 'STAFF', ...codes: string[]) {
  const { id } = await db.insertInto('users').values({ issuer: 'test', subject: randomUUID(), role, display_name: 'Người dùng thử' })
    .returning('id').executeTakeFirstOrThrow();
  if (codes.length) await grant(id, ...codes);
  const token = randomUUID();
  await db.insertInto('sessions').values({
    token_hash: createHash('sha256').update(token).digest('hex'), user_id: id, expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

const get = (url: string, cookie?: string) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
const write = (method: 'POST' | 'PUT' | 'PATCH', url: string, cookie: string, payload?: object) =>
  app.inject({ method, url, headers: { cookie, origin }, ...(payload ? { payload } : {}) });

it('returns 401 and 403 at every protected entry point and checks Origin on browser writes', async () => {
  const staff = await account('STAFF');
  const product = '/api/v1/products/' + productId;
  const attributes = '/api/v1/product-attributes';
  const units = '/api/v1/units';
  const prefs = '/api/v1/product-list-columns';
  const endpoints = [
    ['GET', '/api/v1/products'], ['GET', catalog], ['GET', prefs], ['PUT', prefs], ['POST', '/api/v1/products'],
    ['PATCH', product], ['GET', product + '/notes'], ['PATCH', product + '/notes'], ['PUT', product + '/favorite'],
    ['POST', '/api/v1/product-groups'], ['GET', '/api/v1/product-copies/single/' + productId],
    ['POST', '/api/v1/product-copies/single/' + productId], ['GET', attributes], ['POST', attributes],
    ['PATCH', attributes + '/' + productId], ['DELETE', attributes + '/' + productId], ['GET', units],
    ['POST', units], ['PATCH', units + '/' + productId], ['DELETE', units + '/' + productId],
    ['PUT', product + '/base-unit'], ['GET', product + '/related-skus'], ['POST', product + '/related-skus'],
    ['GET', product + '/stock-ledger'], ['GET', receipts], ['POST', receipts], ['GET', receipts + '/' + productId],
    ['POST', receipts + '/' + productId + '/complete'], ['GET', '/api/v1/documents/' + productId + '/pdf'],
  ] as const;
  for (const [method, url] of endpoints) {
    const result = await app.inject({ method, url, headers: { origin } });
    expect(result.statusCode, method + ' ' + url).toBe(401);
    const forbidden = await app.inject({ method, url, headers: { origin, cookie: staff.cookie } });
    expect(forbidden.statusCode, method + ' ' + url).toBe(403);
    if (method !== 'GET') {
      const untrusted = await app.inject({ method, url, headers: { origin: 'https://example.invalid', cookie: staff.cookie } });
      expect(untrusted.json().code, method + ' ' + url).toBe('ORIGIN_REJECTED');
    }
  }
  expect((await app.inject({ method: 'POST', url: '/auth/logout', headers: { origin } })).statusCode).toBe(401);
  expect((await app.inject({ method: 'POST', url: '/auth/logout', headers: { cookie: staff.cookie } })).json().code).toBe('ORIGIN_REJECTED');
  expect((await write('POST', '/auth/logout', staff.cookie)).statusCode).toBe(204);
  expect((await get('/api/v1/session', staff.cookie)).statusCode).toBe(401);
});

it('reads effective rights again in the same session, denies by default and limits the receive picker', async () => {
  const staff = await account('STAFF');
  const owner = await account('ADMIN');

  const stockCost = '/api/v1/products/' + archivedId + '/stock-balance-cost';
  expect((await get(stockCost)).statusCode).toBe(401);
  const reader = await account('STAFF', 'product.view', 'product.inactive.view', 'product.ledger.view');
  expect((await get(stockCost, reader.cookie)).statusCode).toBe(403);
  expect((await get(stockCost, owner.cookie)).json()).toEqual({ averageCost: null });
  expect((await get('/api/v1/products/' + randomUUID() + '/stock-balance-cost', owner.cookie)).statusCode).toBe(404);
  const warehouse = await db.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse.id, product_id: archivedId,
    avg_cost: '123456789012.123456', on_hand: 0 }).execute();
  expect((await get(stockCost, owner.cookie)).json()).toEqual({ averageCost: '123456789012.123456' });
  await db.updateTable('stock_balances').set({ avg_cost: '0' }).where('product_id', '=', archivedId).execute();
  expect((await get(stockCost, owner.cookie)).json()).toEqual({ averageCost: '0.000000' });
  expect((await get(catalog)).statusCode).toBe(401);
  expect((await get(catalog, staff.cookie)).statusCode).toBe(403);
  expect((await get('/api/v1/session', staff.cookie)).json()).toMatchObject({ role: 'STAFF', permissions: [] });
  expect((await get('/api/v1/session', owner.cookie)).json().permissions).toContain('product.view');
  expect((await get(catalog, owner.cookie)).statusCode).toBe(200);
  await grant(staff.id, 'purchase.create');
  expect((await get('/api/v1/products', staff.cookie)).json()).toEqual([
    { id: productId, sku: 'RBAC-A', name: 'Hàng thử', baseUnit: null },
  ]);
  await grant(staff.id, 'product.view');
  expect((await get(catalog, staff.cookie)).statusCode).toBe(200);
  await db.deleteFrom('user_permissions').where('user_id', '=', staff.id).where('permission_code', '=', 'product.view').execute();
  expect((await get(catalog, staff.cookie)).statusCode).toBe(403);
  expect((await get('/api/v1/session', staff.cookie)).json().permissions).toEqual(['purchase.create']);
  await db.updateTable('users').set({ active: false }).where('id', '=', staff.id).execute();
  expect((await get('/api/v1/session', staff.cookie)).statusCode).toBe(401);
});

it('omits prices and private supplier filters until granted and keeps HH18 assignment Admin-only', async () => {
  const staff = await account('STAFF', 'product.view', 'product.edit', 'product.create');
  const result = await get(catalog + '?includeFilters=true', staff.cookie);
  expect(result.statusCode).toBe(200);
  const page = result.json();
  expect(page.items[0]).not.toHaveProperty('priceSummary');
  expect(page.items[0].skus[0]).not.toHaveProperty('salePrice');
  expect(page.filterOptions).not.toContainEqual(expect.objectContaining({ key: 'supplierId' }));
  expect((await get(catalog + '?supplierId=' + supplierId, staff.cookie)).statusCode).toBe(403);
  expect((await get(catalog + '?businessStatus=all', staff.cookie)).statusCode).toBe(403);
  expect((await get('/api/v1/products/' + archivedId + '/notes', staff.cookie)).statusCode).toBe(404);
  const update = await write('PATCH', '/api/v1/products/' + productId, staff.cookie, { barcode: '001200' });
  expect(update.statusCode).toBe(200);
  expect(update.json()).not.toHaveProperty('salePrice');
  expect((await write('PATCH', '/api/v1/products/' + productId, staff.cookie, { salePriceVnd: 10 })).statusCode).toBe(403);
  expect((await write('POST', '/api/v1/product-groups', staff.cookie, {})).statusCode).toBe(403);
  expect((await write('POST', '/api/v1/products/' + productId + '/related-skus', staff.cookie, {})).statusCode).toBe(403);
  const copy = await get('/api/v1/product-copies/group/' + groupId, staff.cookie);
  expect(copy.statusCode).toBe(200);
  expect(copy.json().rows[0]).not.toHaveProperty('salePriceVnd');
  const related = await get('/api/v1/products/' + productId + '/related-skus', staff.cookie);
  expect(related.statusCode).toBe(200);
  expect(related.json()[0]).not.toHaveProperty('salePrice');
  const config = await write('PUT', '/api/v1/product-list-columns', staff.cookie, { columns: ['sku', 'salePrice'] });
  expect(config.json()).toEqual({ columns: ['sku'] });
  const restricted = await write('PUT', '/api/v1/product-list-columns', staff.cookie, { columns: ['salePrice'] });
  expect(restricted.json()).toEqual({ columns: ['sku', 'name', 'stock', 'status'] });
  expect((await get('/api/v1/product-list-columns', staff.cookie)).json()).toEqual(restricted.json());
  await grant(staff.id, 'product.inactive.view', 'product.saleprice.view', 'supplier.view');
  expect((await get(catalog + '?businessStatus=all&includeFilters=true', staff.cookie)).json().items[0])
    .toMatchObject({ priceSummary: { min: 100000, max: 100000 } });
  expect((await get('/api/v1/products/' + archivedId + '/notes', staff.cookie)).statusCode).toBe(200);
  expect((await get(catalog + '?unitStatus=unassigned', staff.cookie)).statusCode).toBe(403);
  expect((await write('PUT', '/api/v1/products/' + archivedId + '/base-unit', staff.cookie, { baseUnitId: randomUUID() }))
    .statusCode).toBe(403);
});

it('enforces scope on receipt lists, completion, ledger source fields and PDF', async () => {
  const permissions = ['purchase.view', 'purchase.create', 'purchase.complete', 'product.view', 'product.ledger.view'];
  const [author, other] = await Promise.all([account('STAFF', ...permissions), account('STAFF', ...permissions)]);
  const draft = await write('POST', receipts, author.cookie, {
    supplier: 'NCC nguồn', note: 'Ghi chú riêng', lines: [{ productId, quantity: 2, unitPriceMinor: '81' }],
  });
  expect(draft.statusCode).toBe(201);
  const receiptId = draft.json().id;
  const receipt = `${receipts}/${receiptId}`;
  expect((await get(receipts, other.cookie)).json()).toEqual([]);
  expect((await get(receipts, author.cookie)).json()).toMatchObject([{ id: receiptId, canComplete: true }]);
  expect((await write('POST', receipt + '/complete', other.cookie)).statusCode).toBe(404);
  await grant(other.id, 'purchase.view.others');
  expect((await get(receipts, other.cookie)).json()).toMatchObject([{ id: receiptId, canComplete: false }]);
  expect((await write('POST', receipt + '/complete', other.cookie)).statusCode).toBe(403);
  await grant(other.id, 'purchase.edit.others');
  expect((await get(receipts, other.cookie)).json()).toMatchObject([{ id: receiptId, canComplete: true }]);
  const completed = await write('POST', receipt + '/complete', other.cookie);
  expect(completed.statusCode).toBe(200);
  const { documentId } = completed.json();
  expect((await get(receipts, author.cookie)).json()).toMatchObject([{ id: receiptId, canComplete: false }]);
  expect((await write('POST', receipt + '/complete', author.cookie)).json().documentId).toBe(documentId);
  expect((await get(receipt, author.cookie)).statusCode).toBe(200);
  const pdf = '/api/v1/documents/' + documentId + '/pdf';
  expect((await get(pdf, author.cookie)).statusCode).toBe(403);
  await grant(other.id, 'purchase.print');
  expect((await get(pdf, other.cookie)).statusCode).toBe(409);
  await db.deleteFrom('user_permissions').where('user_id', '=', other.id).where('permission_code', '=', 'purchase.view.others').execute();
  expect((await get(receipt, other.cookie)).statusCode).toBe(404);
  expect((await get(pdf, other.cookie)).statusCode).toBe(404);
  expect((await get(receipts, other.cookie)).json()).toEqual([]);
  const ledgerUrl = '/api/v1/products/' + productId + '/stock-ledger';
  const report = await get(ledgerUrl, other.cookie);
  expect(report.statusCode).toBe(200);
  expect(report.json()).toEqual([{ id: expect.any(String), occurredAt: expect.any(String), kind: 'RECEIPT',
    delta: 2, before: 0, after: 2 }]);
  expect((await get(ledgerUrl, author.cookie)).json()[0]).toHaveProperty('receipt.id', receiptId);

  const assignee = await account('STAFF', ...permissions, 'purchase.print');
  await db.updateTable('purchase_receipts').set({ assigned_to: assignee.id }).where('id', '=', receiptId).execute();
  expect((await get(receipt, assignee.cookie)).statusCode).toBe(200);
  expect((await get(pdf, assignee.cookie)).statusCode).toBe(409);
  expect((await get(ledgerUrl, assignee.cookie)).json()[0]).toHaveProperty('receipt.id', receiptId);
  expect((await get(receipts, assignee.cookie)).json()).toMatchObject([{ id: receiptId, canComplete: false }]);
  expect((await write('POST', receipt + '/complete', assignee.cookie)).json().documentId).toBe(documentId);
  await db.updateTable('purchase_receipts').set({ assigned_to: null }).where('id', '=', receiptId).execute();
  expect((await get(receipt, assignee.cookie)).statusCode).toBe(404);
});
