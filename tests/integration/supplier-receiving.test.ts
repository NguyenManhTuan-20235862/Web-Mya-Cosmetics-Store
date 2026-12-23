import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up } from '../../apps/server/migrations/024-supplier-directory.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'supplier42_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const endpoint = '/api/v1/suppliers';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: string;
let staff: string;
let noAccess: string;
let legacyId: string;
let productId: string;

async function account(role: 'ADMIN' | 'STAFF', canView = false) {
  const account = await db.insertInto('users').values({ issuer: 'supplier42', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
    .returning('id').executeTakeFirstOrThrow();
  if (canView) await db.insertInto('user_permissions').values([
    { user_id: account.id, permission_code: 'supplier.view' },
    { user_id: account.id, permission_code: 'product.view' },
    { user_id: account.id, permission_code: 'purchase.view' },
    { user_id: account.id, permission_code: 'purchase.create' },
  ]).execute();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    token_hash: createHash('sha256').update(token).digest('hex'), user_id: account.id, expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id: account.id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const [key, migration] of Object.entries(migrations)) {
    if (key === '024_supplier_directory') break;
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  for (const migration of [migrations['038_store_profile'], migrations['039_store_branding']]) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const owner = await account('ADMIN');
  admin = owner.cookie;
  staff = (await account('STAFF', true)).cookie;
  noAccess = (await account('STAFF')).cookie;
  legacyId = (await db.insertInto('suppliers').values({ name: 'NCC cũ chưa đối soát' }).returning('id').executeTakeFirstOrThrow()).id;
  const warehouse = await db.insertInto('warehouses').values({ code: 'S40', name: 'Kho thử S40' }).returning('id').executeTakeFirstOrThrow();
  productId = (await db.insertInto('products').values({ sku: 'S40-LINK', name: 'SKU đã liên kết' })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_suppliers').values({ product_id: productId, supplier_id: legacyId }).execute();
  await db.insertInto('purchase_receipts').values({
    code: 'PN-S40-LEGACY', status: 'DRAFT', warehouse_id: warehouse.id, supplier_id: legacyId,
    supplier_name: 'Tên NCC lưu trên phiếu', note: '', created_by: owner.id, completed_at: null,
  }).execute();
  const ddl = async (migration: typeof up) => db.transaction().execute(trx => migration(trx as unknown as Parameters<typeof up>[0]));
  await ddl(up);
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-supplier-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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
const get = (url: string, cookie?: string) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
const write = (method: 'POST' | 'PATCH', url: string, payload: object, cookie = admin, browserOrigin = origin) =>
  app.inject({ method, url, headers: { cookie, origin: browserOrigin }, payload });
it('links a selected supplier by ID and preserves the historical name after rename', async () => {
  const supplier = (await write('POST', endpoint, { name: 'Tên NCC trên phiếu', requestId: randomUUID() })).json();
  const lines = [{ productId, quantity: 3, unitPriceMinor: '2100' }];
  const receiving = '/api/v1/purchase-receipts';
  const history = endpoint + '/' + supplier.id + '/receipts';
  const draft = await write('POST', receiving, { supplierId: supplier.id, lines });
  expect(draft.statusCode, draft.body).toBe(201);
  const receipt = draft.json();
  expect(await db.selectFrom('purchase_receipts').select(['supplier_id', 'supplier_name']).where('id', '=', receipt.id).executeTakeFirst())
    .toEqual({ supplier_id: supplier.id, supplier_name: 'Tên NCC trên phiếu' });
  expect((await get(history + '?page=1', admin)).json().items).toEqual([]);
  expect((await write('POST', receiving + '/' + receipt.id + '/complete', {})).statusCode).toBe(200);
  expect((await write('PATCH', endpoint + '/' + supplier.id, { name: 'Tên NCC sau đổi', expectedVersion: 1 })).statusCode).toBe(200);
  expect((await get(history, admin)).json()).toMatchObject({ items: [{
    id: receipt.id, code: receipt.code, supplier: 'Tên NCC trên phiếu', totalMinor: '6300', status: 'COMPLETED',
  }], hasNext: false });
  expect((await get(receiving + '/' + receipt.id, admin)).json()).toMatchObject({ supplier: 'Tên NCC trên phiếu' });
  expect((await get(history, staff)).json().items).toEqual([]);
  expect((await get(history, noAccess)).statusCode).toBe(403);
  expect((await get(endpoint + '/' + legacyId + '/receipts', admin)).json().items).toEqual([]);
  const linked = await write('POST', receiving, { supplierId: supplier.id, lines }, staff);
  expect(linked.statusCode).toBe(201);
  const linkedId = linked.json().id;
  expect((await write('POST', receiving + '/' + linkedId + '/complete', {}, staff)).statusCode).toBe(403);
  expect((await write('POST', receiving + '/' + linkedId + '/complete', {})).statusCode).toBe(200);
  expect((await get(history, staff)).json().items.map((item: { id: string }) => item.id)).toEqual([linkedId]);
});

it('rejects an invalid or mixed supplier reference without creating a receipt, and still permits legacy text', async () => {
  const lines = [{ productId, quantity: 1, unitPriceMinor: '0' }];
  const url = '/api/v1/purchase-receipts';
  const purchaseOnly = await account('STAFF');
  await db.insertInto('user_permissions').values([
    { user_id: purchaseOnly.id, permission_code: 'purchase.view' },
    { user_id: purchaseOnly.id, permission_code: 'purchase.create' },
  ]).execute();
  expect((await write('POST', url, { supplierId: legacyId, lines }, purchaseOnly.cookie)).statusCode).toBe(403);
  expect((await get(endpoint + '/' + legacyId + '/receipts', purchaseOnly.cookie)).statusCode).toBe(403);
  expect((await write('POST', url, { supplier: 'Được nhập tay', lines }, purchaseOnly.cookie)).statusCode).toBe(201);
  const supplierOnly = await account('STAFF');
  await db.insertInto('user_permissions').values({ user_id: supplierOnly.id, permission_code: 'supplier.view' }).execute();
  expect((await get(endpoint + '/' + legacyId + '/receipts', supplierOnly.cookie)).statusCode).toBe(403);
  const missing = await write('POST', url, { supplierId: randomUUID(), lines });
  expect(missing.statusCode, missing.body).toBe(422);
  expect(missing.json().code).toBe('RECEIPT_SUPPLIER_INVALID');
  expect((await write('POST', url, { supplierId: legacyId, supplier: 'Ambiguous', lines })).statusCode).toBe(422);
  const draft = await write('POST', url, { supplier: 'Tên nhập tay', lines });
  expect(draft.statusCode).toBe(201);
  expect(await db.selectFrom('purchase_receipts').select(['supplier_id', 'supplier_name']).where('id', '=', draft.json().id).executeTakeFirst())
    .toEqual({ supplier_id: null, supplier_name: 'Tên nhập tay' });
});
