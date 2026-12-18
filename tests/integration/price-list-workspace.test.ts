import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import { completeReceipt, createDraft, readCompletedReceipt } from '../../apps/server/src/modules/receiving/receipts.js';

const schema = 'pricing_workspace_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
import { readWebStockAvailability } from '../../apps/server/src/modules/catalog/web-stock-availability.js';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let owner: Awaited<ReturnType<typeof createAccount>>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw Error('Only isolated local tests');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  const env: Config = {
    NODE_ENV: 'test', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: origin, OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'not-a-credential',
    S3_REGION: 'us-east-1', S3_BUCKET: 'pricing-workspace-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  owner = await createAccount('ADMIN');
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
}, 60_000);

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function createAccount(role: 'ADMIN' | 'STAFF' = 'STAFF') {
  const { id } = await db.insertInto('users').values({
    role, issuer: 'fixture', subject: randomUUID(), display_name: role,
  }).returning('id').executeTakeFirstOrThrow();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    user_id: id, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

const url = (listId: string, productId?: string, unitId?: string) => '/api/v1/price-lists/' + listId + '/items'
  + (productId ? '/' + productId + '/' + unitId : '');
const get = (path: string, cookie?: string) => app.inject({ method: 'GET', url: path, headers: cookie ? { cookie } : {} });
const write = (method: 'POST' | 'PUT' | 'PATCH', path: string, cookie: string, payload: object, from = origin) =>
  app.inject({ method, url: path, headers: { cookie, origin: from }, payload });

let listId: string;
let draftListId: string;
let single: string;
let bundle: string;
let sku: string;
let warehouse: string;

beforeAll(async () => {
  const unit = async (name: string) => (await db.insertInto('units').values({ name, normalized_name: name.toLowerCase() })
    .returning('id').executeTakeFirstOrThrow()).id;
  single = await unit('Chai');
  bundle = await unit('Hộp');
  warehouse = (await db.insertInto('warehouses').values({ code: 'PRICE', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow()).id;
  sku = (await db.insertInto('products').values({ sku: 'PRICE-A', name: 'Serum', base_unit_id: single, sale_price_vnd: '15000' })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.updateTable('product_units').set({ direct_sale: true }).where('product_id', '=', sku).where('unit_id', '=', single).execute();
  await db.insertInto('product_units').values({ product_id: sku, unit_id: bundle, factor: 3, direct_sale: true, sale_price_vnd: null }).execute();
  listId = (await write('POST', '/api/v1/price-lists', owner.cookie, { name: 'Thử giá phụ', active: true })).json().id;
  draftListId = (await write('POST', '/api/v1/price-lists', owner.cookie, { name: 'Chưa áp dụng', active: false })).json().id;
});

it('lists scoped rows, denies Staff and rejects writes from a different Origin', async () => {
  const staff = await createAccount('STAFF');
  await db.insertInto('user_permissions').values(['product.view','product.saleprice.view','price.edit'].map(permission_code =>
    ({ user_id: staff.id, permission_code }))).execute();
  const path = url(listId);
  expect((await get(path)).statusCode).toBe(401);
  expect((await get(path, staff.cookie)).statusCode).toBe(403);
  expect((await write('PUT', url(listId, sku, single), staff.cookie, { action: 'add', expectedCommonPriceVnd: 15000 })).statusCode).toBe(403);
  expect((await write('PUT', url(listId, sku, single), owner.cookie, { action: 'add', expectedCommonPriceVnd: 15000 },
    'https://untrusted.invalid')).json().code).toBe('ORIGIN_REJECTED');
  expect((await get(url(randomUUID()), owner.cookie)).statusCode).toBe(404);
  expect((await get(path + '?q=%25&membership=candidate', owner.cookie)).json()).toMatchObject({ items: [] });
  const result = (await get(path + '?q=serum&membership=candidate', owner.cookie)).json();
  expect(result).toMatchObject({ page: 1, hasNext: false, items: expect.arrayContaining([
    expect.objectContaining({ unitId: single, commonPriceVnd: 15000, specialPriceVnd: null }),
    expect.objectContaining({ unitId: bundle, commonPriceVnd: null, specialPriceVnd: null }),
  ]) });
});

it('adds one member from common price and saves zero without changing the Store web projection', async () => {
  const path = url(listId, sku, single);
  const add = { action: 'add', expectedCommonPriceVnd: 15000 };
  const getWeb = async () => (await readWebStockAvailability(db, warehouse, ['PRICE-A'])).get('PRICE-A');
  const receipt = await createDraft(db, owner.id, {
    supplier: 'NCC thử', note: '', lines: [{ productId: sku, quantity: 3, unitPriceMinor: '9000' }],
  });
  await completeReceipt(db, owner.id, receipt.id);
  const readHistory = async () => ({
    document: await readCompletedReceipt(db, receipt.id),
    lines: await db.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', receipt.id).execute(),
    balance: await db.selectFrom('stock_balances').selectAll().where('product_id', '=', sku)
      .where('warehouse_id', '=', warehouse).executeTakeFirstOrThrow(),
    movements: await db.selectFrom('stock_movements').selectAll().where('product_id', '=', sku).execute(),
  });
  const before = await readHistory();
  expect(before.balance).toMatchObject({ on_hand: 3, avg_cost: '9000.000000' });
  expect(before.movements).toHaveLength(1);
  expect(await getWeb()).toEqual({ sku: 'PRICE-A', availableBase: '3', salePriceVnd: '15000' });
  expect((await write('PUT', url(listId, sku, bundle), owner.cookie, add)).json().code).toBe('PRICE_SOURCE_MISSING');
  expect((await write('PUT', url(draftListId, sku, single), owner.cookie, add)).json().code).toBe('PRICE_LIST_UNAVAILABLE');
  expect((await write('PUT', path, owner.cookie, { ...add, expectedCommonPriceVnd: 14000 })).statusCode).toBe(409);
  const competing = await Promise.all([write('PUT', path, owner.cookie, add), write('PUT', path, owner.cookie, add)]);
  expect(competing.map(r => r.statusCode).sort()).toEqual([200, 409]);
  expect((await get(url(listId) + '?membership=member', owner.cookie)).json().items).toMatchObject([
    { unitId: single, commonPriceVnd: 15000, specialPriceVnd: 15000 },
  ]);
  const modification = await write('PUT', path, owner.cookie, { action: 'edit', expectedPriceVnd: 15000, priceVnd: 0 });
  expect(modification.statusCode).toBe(200);
  expect(modification.json()).toEqual({ priceVnd: 0 });
  expect((await write('PUT', path, owner.cookie, { action: 'edit', expectedPriceVnd: 15000, priceVnd: 123 })).statusCode).toBe(409);
  expect((await write('PUT', path, owner.cookie, { action: 'edit', expectedPriceVnd: 0, priceVnd: -1 })).statusCode).toBe(422);
  expect(await readHistory()).toEqual(before);
  expect(await getWeb()).toEqual({ sku: 'PRICE-A', availableBase: '3', salePriceVnd: '15000' });
  const base = await write('PATCH', '/api/v1/products/' + sku, owner.cookie, { salePriceVnd: 17000 });
  expect(base.statusCode).toBe(200);
  expect(await getWeb()).toEqual({ sku: 'PRICE-A', availableBase: '3', salePriceVnd: '17000' });
  expect((await get(url(listId) + '?membership=member', owner.cookie)).json().items).toMatchObject([
    { commonPriceVnd: 17000, specialPriceVnd: 0 },
  ]);
  const records = await db.selectFrom('audit_logs').select(['actor_id','details']).where('entity_id', '=', sku)
    .where('action', '=', 'product.special_prices').orderBy('created_at').execute();
  expect(records).toEqual([
    { actor_id: owner.id, details: [{ priceListId: listId, unitId: single, before: null, after: 15000 }] },
    { actor_id: owner.id, details: [{ priceListId: listId, unitId: single, before: 15000, after: 0 }] },
  ]);
  expect(await readHistory()).toEqual(before);
  expect(await db.selectFrom('purchase_receipts').select('id').execute()).toEqual([{ id: receipt.id }]);
});
