import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addProductVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addProductNotes } from '../../apps/server/migrations/006-product-notes.js';
import { up as addProductFavorites } from '../../apps/server/migrations/007-product-favorites.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, type Role } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'product_notes_http_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const issuer = 'http://127.0.0.1:58080/realms/test';
const first = randomUUID();
const sibling = randomUUID();
const legacy = randomUUID();
let groupId: string;
const cookies = new Map<Role, string>();
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let storage: Storage;
let app: Awaited<ReturnType<typeof createApp>>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const up of [initial, addBaseUnits, addProductGroups, addProductVariants, addProductNotes, addProductFavorites, addProductStockThresholds]) {
    await db.transaction().execute(up);
  }
  const group = await db.insertInto('product_groups').values({ name: 'Nhóm son' }).returning('id').executeTakeFirstOrThrow();
  groupId = group.id;
  await db.insertInto('products').values([
    { id: first, sku: 'A1', name: 'Son A1', product_group_id: group.id, base_unit_id: null, invoice_note: 'In riêng cho A1' },
    { id: sibling, sku: 'A2', name: 'Son A2', product_group_id: group.id, base_unit_id: null, order_note: 'Hồng' },
  ]).execute();
  const roles = ['ADMIN', 'WAREHOUSE', 'ORDERS'] as const;
  for (const role of roles) {
    const user = await db.insertInto('users').values({ issuer, subject: role, display_name: role, role })
      .returning('id').executeTakeFirstOrThrow();
    const token = randomBytes(32).toString('base64url');
    await db.insertInto('sessions').values({
      token_hash: createHash('sha256').update(token).digest('hex'), user_id: user.id, expires_at: new Date(Date.now() + 300_000),
    }).execute();
    cookies.set(role, 'mya_session=' + token);
  }
  const env: Config = {
    NODE_ENV: 'test', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: issuer, OIDC_CLIENT_ID: 'notes-http-test', OIDC_CLIENT_SECRET: 'test-only',
    S3_REGION: 'us-east-1', S3_BUCKET: 'notes-http-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
});

it('keeps favorites private and filters eligible SKUs before grouping and pagination', async () => {
  const orders = { cookie: cookies.get('ORDERS')!, origin };
  const admin = { cookie: cookies.get('ADMIN')!, origin };
  const set = (id: string, payload: object, headers = orders) => app.inject({
    method: 'PUT', url: `/api/v1/products/${id}/favorite`, headers, payload,
  });
  const list = async (query: string, headers = orders) => {
    const response = await app.inject({ method: 'GET', url: `/api/v1/product-catalog?${query}`, headers });
    expect(response.statusCode).toBe(200);
    return response.json();
  };

  expect((await set(first, { starred: true }, { cookie: '', origin })).statusCode).toBe(401);
  expect((await set(first, { starred: true }, { ...orders, origin: 'http://localhost:5199' })).statusCode).toBe(403);
  expect((await set(first, { starred: 'true' })).statusCode).toBe(422);
  expect((await set(first, { starred: true, userId: randomUUID() })).statusCode).toBe(422);
  expect((await set(groupId, { starred: true })).statusCode).toBe(404);

  await db.insertInto('products').values({ id: legacy, sku: 'LEGACY', name: 'Son cũ', active: false }).execute();
  expect((await set(legacy, { starred: true })).statusCode).toBe(404);
  expect((await set(legacy, { starred: true }, admin)).statusCode).toBe(200);
  expect(await list('starredOnly=true', admin)).toMatchObject({ totalGroups: 0 });
  expect(await list('starredOnly=true&unitStatus=unassigned', admin)).toMatchObject({
    totalGroups: 1, items: [{ skus: [{ id: legacy, starred: true }] }],
  });

  for (const starred of [true, true, false, false, true]) {
    const response = await set(first, { starred });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ starred });
  }
  expect(await list('q=Nh%C3%B3m%20son')).toMatchObject({
    totalSkus: 2, items: [{ skus: expect.arrayContaining([{ id: first, starred: true }, { id: sibling, starred: false }]
      .map(sku => expect.objectContaining(sku))) }],
  });

  await db.insertInto('products').values(Array.from({ length: 11 }, (_, index) => ({ sku: `EXTRA-${index}`, name: 'Extra' }))).execute();
  expect(await list('starredOnly=true&pageSize=10&page=2&stock=out')).toMatchObject({
    page: 1, totalGroups: 1, totalSkus: 1,
    stockSummary: { byUnit: [], unassignedSkuCount: 1 },
    items: [{
      id: groupId, skus: [{ id: first, starred: true }],
      priceSummary: { min: null, max: null, unpricedSkuCount: 1 },
    }],
  });
  for (const otherFilter of ['q=A2', 'stock=in', 'createdTo=2000-01-01']) {
    expect(await list('starredOnly=true&' + otherFilter)).toMatchObject({ totalGroups: 0, totalSkus: 0 });
  }
  expect(await list('starredOnly=true', admin)).toMatchObject({ totalGroups: 0, totalSkus: 0 });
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

it('enforces authenticated reads, write roles and Origin on the notes route', async () => {
  const url = `/api/v1/products/${first}/notes`;
  expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
  const requests = [
    { role: 'ORDERS', requestOrigin: origin, code: 'FORBIDDEN' },
    { role: 'ADMIN', requestOrigin: 'http://localhost:5199', code: 'ORIGIN_REJECTED' },
  ] as const;
  for (const { role, requestOrigin, code } of requests) {
    const response = await app.inject({
      method: 'PATCH', url, headers: { cookie: cookies.get(role)!, origin: requestOrigin }, payload: { orderNote: 'Thử quyền' },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().code).toBe(code);
  }
  const read = await app.inject({ method: 'GET', url, headers: { cookie: cookies.get('ORDERS')! } });
  expect(read.statusCode).toBe(200);
  expect(read.json()).toEqual({ description: '', orderNote: '', invoiceNote: 'In riêng cho A1' });
});

it('allows a warehouse user to edit only the requested SKU fields', async () => {
  const url = `/api/v1/products/${first}/notes`;
  const headers = { cookie: cookies.get('WAREHOUSE')!, origin };
  expect((await app.inject({ method: 'PATCH', url, headers, payload: {} })).statusCode).toBe(422);
  const response = await app.inject({
    method: 'PATCH', url, headers, payload: { description: 'Son đỏ\r\nDòng hai', orderNote: 'Thử màu' },
  });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ description: 'Son đỏ\nDòng hai', orderNote: 'Thử màu', invoiceNote: 'In riêng cho A1' });
  const other = await app.inject({ method: 'GET', url: `/api/v1/products/${sibling}/notes`, headers });
  expect(other.json()).toEqual({ description: '', orderNote: 'Hồng', invoiceNote: '' });
  const search = await app.inject({ method: 'GET', url: '/api/v1/product-catalog?codeName=A2&notes=son%20do', headers });
  expect(search.statusCode).toBe(200);
  expect(search.json()).toMatchObject({ totalGroups: 0, totalSkus: 0 });
  const found = await app.inject({ method: 'GET', url: '/api/v1/product-catalog?codeName=A1&notes=son%20do', headers });
  expect(found.statusCode).toBe(200);
  expect(found.json()).toMatchObject({ totalGroups: 1, totalSkus: 1, items: [{ skus: [{ id: first }] }] });
  const variantName = await app.inject({ method: 'GET', url: '/api/v1/product-catalog?codeName=son%20a1', headers });
  expect(variantName.json()).toMatchObject({ totalGroups: 1, totalSkus: 1, items: [{ skus: [{ id: first }] }] });
});
