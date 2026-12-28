import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { testAccount, type Profile } from './accounts.js';
import { up as addProductUnits } from '../../apps/server/migrations/012-product-units.js';
import { up as addInventoryPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addColumnPreferences } from '../../apps/server/migrations/004-product-list-column-preferences.js';
import { up as addProductVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as addInventoryLedger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as addMasterData } from '../../apps/server/migrations/011-catalog-master-data.js';
import { up as addInventoryCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { assignBaseUnit, listProducts } from '../../apps/server/src/modules/catalog/service.js';
import { createUnit, deleteUnit, listUnits, renameUnit, unitSchema } from '../../apps/server/src/modules/catalog/units.js';
import { completeReceipt, createDraft } from '../../apps/server/src/modules/receiving/receipts.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'units_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const sku = 'LEGACY-SON';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let storage: Storage;
let app: Awaited<ReturnType<typeof createApp>>;
let admin: string;
let legacy: string;
let legacyDocument: string;
let before: Awaited<ReturnType<typeof inventoryHistory>>;

async function inventoryHistory() {
  return {
    balances: await db.selectFrom('stock_balances').selectAll().where('product_id', '=', legacy).execute(),
    movements: await db.selectFrom('stock_movements').selectAll().where('product_id', '=', legacy).execute(),
    document: await db.selectFrom('documents').selectAll().where('id', '=', legacyDocument).executeTakeFirstOrThrow(),
  };
}

async function user(role: Profile) {
  return (await testAccount(db, role)).id;
}

async function session(userId: string, expiresAt = new Date(Date.now() + 600_000)) {
  const token = randomUUID();
  await db.insertInto('sessions').values({ user_id: userId, expires_at: expiresAt,
    token_hash: createHash('sha256').update(token).digest('hex') }).execute();
  return { origin, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await initial(db);
  await db.transaction().execute(addCounters);
  await db.transaction().execute(addPermissions);
  await db.transaction().execute(addBaseUnits);
  await db.transaction().execute(addProductGroups);
  await db.transaction().execute(addColumnPreferences);
  await db.transaction().execute(addProductVariants);
  await addProductStockThresholds(db);

  await db.transaction().execute(addInventoryLedger);
  await db.transaction().execute(addInventoryCost);
  await db.transaction().execute(addMasterData);
  await db.transaction().execute(addProductUnits);
  await db.transaction().execute(addInventoryPosts);
  await db.transaction().execute(addStoreProfile);
  await db.transaction().execute(addStoreBranding);
  admin = await user('ADMIN');
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).execute();
  legacy = (await db.insertInto('products').values({ sku, name: 'Son mẫu' })
    .returning('id').executeTakeFirstOrThrow()).id;
  const draft = await createDraft(db, admin, { supplier: 'NCC thử', note: '',
    lines: [{ productId: legacy, quantity: 12, unitPriceMinor: '2000' }] });
  legacyDocument = (await completeReceipt(db, admin, draft.id)).documentId;
  before = await inventoryHistory();
  const env: Config = {
    APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-test-bucket', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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

describe('base units on PostgreSQL', () => {
  it('preserves existing SKUs, stock and documents through migration, assignment and rename', async () => {
    expect(await inventoryHistory()).toEqual(before);
    expect(await listProducts(db, 'legacy', 'unassigned')).toEqual([{ id: legacy, sku, name: 'Son mẫu', onHand: 12, minStock: 5, maxStock: 999_999_999, baseUnit: null }]);
    const unit = await createUnit(db, admin, 'Thỏi');
    const assigned = await assignBaseUnit(db, admin, legacy, unit.id);
    expect(assigned).toMatchObject({ id: legacy, sku, onHand: 12, baseUnit: { id: unit.id, name: 'Thỏi' } });
    expect(await assignBaseUnit(db, admin, legacy, unit.id)).toEqual(assigned);
    expect(await db.selectFrom('audit_logs').select(['actor_id', 'details']).where('entity_id', '=', legacy)
      .where('action', '=', 'product.base_unit_assigned').execute()).toEqual([
      { actor_id: admin, details: { before: null, after: unit.id } },
    ]);
    expect(await renameUnit(db, admin, unit.id, 'Cây')).toEqual({ ...unit, name: 'Cây', skuCount: 1 });
    await db.updateTable('products').set({ active: false }).where('id', '=', legacy).execute();
    expect(await listUnits(db)).toContainEqual({ ...unit, name: 'Cây', skuCount: 1 });
    await expect(deleteUnit(db, admin, unit.id)).rejects.toMatchObject({ status: 409, code: 'UNIT_IN_USE' });
    await db.updateTable('products').set({ active: true }).where('id', '=', legacy).execute();
    expect(await listProducts(db, sku, 'unassigned')).toEqual([]);
    expect((await listProducts(db, sku))[0]?.baseUnit?.name).toBe('Cây');
    expect(await inventoryHistory()).toEqual(before);
  });

  it('serializes competing names and competing assignments', async () => {
    expect(unitSchema.safeParse({ name: 'Th\u200bỏi' }).success).toBe(false);
    const named = await Promise.allSettled(['  Cha\u0301i   Lớn  ', 'CHÁI LỚN']
      .map(name => createUnit(db, admin, unitSchema.parse({ name }).name)));
    expect(named.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(named.find(result => result.status === 'rejected')).toMatchObject({ reason: { code: 'UNIT_DUPLICATE' } });
    const existing = (await db.insertInto('products').values({ sku: 'ASSIGN-RACE', name: 'SKU gán đồng thời' })
      .returning('id').executeTakeFirstOrThrow()).id;
    const box = await createUnit(db, admin, 'Hộp');
    const pack = await createUnit(db, admin, 'Túi');
    await expect(renameUnit(db, admin, pack.id, 'HỘP')).rejects.toMatchObject({ code: 'UNIT_DUPLICATE' });
    const assigned = await Promise.allSettled([box, pack].map(unit => assignBaseUnit(db, admin, existing, unit.id)));
    expect(assigned.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(assigned.find(result => result.status === 'rejected')).toMatchObject({ reason: { code: 'BASE_UNIT_ALREADY_SET' } });
    const movements = await db.selectFrom('stock_movements').select('id').where('product_id', '=', existing).execute();
    expect(movements).toEqual([]);
  });

  it('either assigns the unit or deletes it without leaving an invalid reference', async () => {
    const existing = (await db.insertInto('products').values({ sku: 'DELETE-RACE', name: 'SKU tranh chấp' })
      .returning('id').executeTakeFirstOrThrow()).id;
    const unit = await createUnit(db, admin, 'Gói');
    const [assigned, deleted] = await Promise.allSettled([
      assignBaseUnit(db, admin, existing, unit.id), deleteUnit(db, admin, unit.id),
    ]);
    const [row] = await listProducts(db, 'DELETE-RACE');
    expect(row?.baseUnit?.id ?? null).toBe(assigned.status === 'fulfilled' ? unit.id : null);
    if (assigned.status === 'fulfilled') expect(deleted).toMatchObject({ reason: { code: 'UNIT_IN_USE' } });
    else {
      expect(assigned.reason).toMatchObject({ status: 422 });
      expect(deleted.status).toBe('fulfilled');
    }
  });

  it('filters missing units before applying the product query limit', async () => {
    const unit = await createUnit(db, admin, 'Bộ');
    const target = await db.insertInto('products').values({ sku: 'LIMIT-UOM-MISSING', name: 'SKU cũ',
      created_at: new Date('2020-01-01') }).returning('id').executeTakeFirstOrThrow();
    await db.insertInto('products').values(Array.from({ length: 101 }, (_, index) => ({
      sku: 'LIMIT-UOM-' + index, name: 'SKU đã gán', base_unit_id: unit.id,
    }))).execute();
    expect(await listProducts(db, 'LIMIT-UOM')).toHaveLength(100);
    expect(await listProducts(db, 'LIMIT-UOM', 'unassigned')).toEqual([
      { ...target, sku: 'LIMIT-UOM-MISSING', name: 'SKU cũ', onHand: 0, minStock: 5, maxStock: 999_999_999, baseUnit: null },
    ]);
  });

  it('authorizes and isolates saved column preferences by the current session', async () => {
    const fastify = app.getHttpAdapter().getInstance();
    const url = '/api/v1/product-list-columns';
    const owner = await session(admin);
    const staff = await session(await user('EDITOR'));
    const saved = { columns: ['stock', 'sku'] };
    const defaults = { columns: ['sku', 'name', 'stock', 'status'] };

    expect((await fastify.inject({ method: 'GET', url })).statusCode).toBe(401);
    expect((await fastify.inject({ method: 'GET', url, headers: owner })).json()).toEqual(defaults);
    const put = await fastify.inject({ method: 'PUT', url, headers: owner, payload: saved });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toEqual(saved);
    expect((await fastify.inject({ method: 'GET', url, headers: staff })).json()).toEqual(defaults);
    expect((await fastify.inject({
      method: 'PUT', url, headers: staff, payload: { ...saved, userId: admin },
    })).statusCode).toBe(422);
    expect((await fastify.inject({ method: 'PUT', url, headers: owner, payload: { columns: [] } })).statusCode).toBe(422);
    const wrongOrigin = await fastify.inject({
      method: 'PUT', url, headers: { ...owner, origin: 'http://localhost:5174' }, payload: defaults,
    });
    expect(wrongOrigin.statusCode).toBe(403);
    expect(wrongOrigin.json().code).toBe('ORIGIN_REJECTED');
    expect((await fastify.inject({ method: 'GET', url, headers: owner })).json()).toEqual(saved);
  });

  it('enforces session, Origin, validation and roles through Fastify', async () => {
    const fastify = app.getHttpAdapter().getInstance();
    const owner = await session(admin);
    const staff = await session(await user('EDITOR'));
    const orders = await session(await user('NONE'));
    const expired = await session(admin, new Date(0));
    const units = '/api/v1/units';
    const products = '/api/v1/products';
    const { id: categoryId } = await db.insertInto('categories').values({ name: 'Danh mục đơn vị' }).returning('id').executeTakeFirstOrThrow();
    const payload = { name: 'Chiếc' };
    const inactive = await db.insertInto('products').values({
      sku: 'ARCHIVED-UNIT', name: 'SKU ngừng kinh doanh', active: false,
    }).returning('id').executeTakeFirstOrThrow();
    await db.insertInto('stock_balances').values({ warehouse_id:
      (await db.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirstOrThrow()).id,
      product_id: inactive.id, on_hand: 4 }).execute();
    const archivedSearch = products + '?q=ARCHIVED-UNIT';
    const auditQueue = archivedSearch + '&unitStatus=unassigned';
    expect((await fastify.inject({ method: 'GET', url: archivedSearch, headers: owner })).json()).toEqual([]);
    expect((await fastify.inject({ method: 'GET', url: auditQueue, headers: staff })).statusCode).toBe(403);
    expect((await fastify.inject({ method: 'GET', url: auditQueue, headers: owner })).json()).toEqual([
      { id: inactive.id, sku: 'ARCHIVED-UNIT', name: 'SKU ngừng kinh doanh', onHand: 4, minStock: 5, maxStock: 999_999_999, baseUnit: null },
    ]);

    expect((await fastify.inject({ method: 'GET', url: units })).statusCode).toBe(401);
    expect((await fastify.inject({ method: 'GET', url: units, headers: expired })).statusCode).toBe(401);
    expect((await fastify.inject({ method: 'GET', url: units, headers: orders })).statusCode).toBe(403);
    expect((await fastify.inject({ method: 'GET', url: units, headers: staff })).statusCode).toBe(200);
    const wrongOrigin = await fastify.inject({ method: 'POST', url: units, headers: { ...owner, origin: 'http://localhost:5174' }, payload });
    expect(wrongOrigin.statusCode).toBe(403);
    expect(wrongOrigin.json().code).toBe('ORIGIN_REJECTED');
    expect((await fastify.inject({ method: 'POST', url: units, headers: staff, payload })).statusCode).toBe(403);
    const add = await fastify.inject({ method: 'POST', url: units, headers: owner, payload });
    expect(add.statusCode).toBe(201);
    const unit = add.json();
    const unitPath = units + '/' + unit.id;
    expect((await fastify.inject({ method: 'PATCH', url: unitPath, headers: staff, payload })).statusCode).toBe(403);
    expect((await fastify.inject({ method: 'DELETE', url: unitPath, headers: staff })).statusCode).toBe(403);
    const unused = await fastify.inject({ method: 'POST', url: units, headers: owner, payload: { name: 'Que' } });
    expect((await fastify.inject({ method: 'DELETE', url: units + '/' + unused.json().id, headers: owner })).statusCode).toBe(204);
    const rename = await fastify.inject({ method: 'PATCH', url: unitPath, headers: owner, payload: { name: 'Miếng' } });
    expect(rename.json()).toMatchObject({ id: unit.id, name: 'Miếng' });
    for (const baseUnitId of [undefined, 'bad-id', randomUUID()]) {
      const response = await fastify.inject({ method: 'POST', url: products, headers: staff,
        payload: { sku: 'API-UNIT', name: 'SKU thử', baseUnitId, categoryId } });
      expect(response.statusCode).toBe(422);
    }
    const product = await fastify.inject({ method: 'POST', url: products, headers: staff,
      payload: { sku: 'API-UNIT', name: 'SKU thử', baseUnitId: unit.id, categoryId } });
    expect(product.statusCode).toBe(201);
    expect(product.json()).toMatchObject({ sku: 'API-UNIT', onHand: 0, baseUnit: { id: unit.id, name: 'Miếng' } });
    const baseUrl = products + '/' + product.json().id + '/base-unit';
    expect((await fastify.inject({ method: 'PUT', url: baseUrl, headers: staff, payload: { baseUnitId: unit.id } })).statusCode).toBe(403);
    expect((await fastify.inject({ method: 'PUT', url: baseUrl, headers: owner, payload: { baseUnitId: unit.id } })).statusCode).toBe(200);
    expect((await fastify.inject({ method: 'DELETE', url: unitPath, headers: owner })).json().code).toBe('UNIT_IN_USE');
    expect((await fastify.inject({ method: 'PATCH', url: units + '/' + randomUUID(), headers: owner, payload })).statusCode).toBe(404);
  });

  it('allows warehouse staff to edit an active SKU with a valid session and Origin', async () => {
    const fastify = app.getHttpAdapter().getInstance();
    const staff = await session(await user('EDITOR'));
    const { id } = await db.insertInto('products').values({ sku: 'PATCH-AUTH', name: 'SKU thử quyền' })
      .returning('id').executeTakeFirstOrThrow();
    const url = '/api/v1/products/' + id;
    const payload = { sku: '  patch-authorized  ', salePriceVnd: 0 };
    expect((await fastify.inject({ method: 'PATCH', url, headers: { origin }, payload })).statusCode).toBe(401);
    expect((await fastify.inject({ method: 'PATCH', url, headers: staff, payload: { ...payload, onHand: 20 } })).statusCode).toBe(422);
    const updated = await fastify.inject({ method: 'PATCH', url, headers: staff, payload });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ id, sku: 'PATCH-AUTHORIZED', onHand: 0, salePrice: 0 });
  });

  it('enforces threshold writes, checks per-account permissions and returns numeric values on reads', async () => {
    const staff = await session(await user('EDITOR'));
    const orders = await session(await user('NONE'));
    const owner = await session(admin);
    const baseUnit = await createUnit(db, admin, unitSchema.parse({ name: 'Đơn vị thử ngưỡng' }).name);
    const productUrl = '/api/v1/products';
    const { id: categoryId } = await db.insertInto('categories').values({ name: 'Danh mục định mức' }).returning('id').executeTakeFirstOrThrow();
    const body = { sku: 'STOCK-LIMIT-API', name: 'Ngưỡng tồn', baseUnitId: baseUnit.id, categoryId };
    const create = (thresholds: object, headers = staff) => app.inject({
      method: 'POST', url: productUrl, headers, payload: { ...body, ...thresholds },
    });

    expect((await create({ minStock: 0 }, orders)).statusCode).toBe(403);
    expect((await create({ minStock: 0 }, { ...staff, origin: 'http://localhost:8000' })).statusCode).toBe(403);
    for (const thresholds of [{ maxStock: 4 }, { minStock: 1_000_000_000 }, { minStock: -1 }, { minStock: '2' },
      { maxStock: 2.5 }, { maxStock: 2_147_483_648 }, { minStock: 10, maxStock: 9 }]) {
      expect((await create(thresholds)).statusCode).toBe(422);
    }
    const created = await create({ maxStock: 2_147_483_647 });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ minStock: 5, maxStock: 2_147_483_647 });
    const { id } = created.json();
    const patch = (payload: object, headers = owner) => app.inject({ method: 'PATCH', url: `${productUrl}/${id}`, headers, payload });
    expect((await patch({ maxStock: 0 }, orders)).statusCode).toBe(403);
    expect((await patch({ maxStock: 0 }, { ...owner, origin: 'http://localhost:8000' })).statusCode).toBe(403);
    expect((await patch({ maxStock: 0, name: 'Không được lưu' })).statusCode).toBe(422);
    expect((await patch({ minStock: 0 })).json()).toMatchObject({ minStock: 0, maxStock: 2_147_483_647, name: body.name });
    expect((await patch({ maxStock: 0 })).json()).toMatchObject({ minStock: 0, maxStock: 0 });
    expect((await patch({ minStock: 7, maxStock: 7 })).json()).toMatchObject({ minStock: 7, maxStock: 7 });
    const read = await app.inject({ method: 'GET', url: `${productUrl}?q=${body.sku}`, headers: await session(await user('READER')) });
    expect(read.json()).toMatchObject([{ id, minStock: 7, maxStock: 7, name: body.name }]);
    expect(await db.selectFrom('audit_logs').select('details').where('entity_id', '=', id).where('action', '=', 'product.update').execute())
      .toEqual(expect.arrayContaining([
        { details: { before: { minStock: 5 }, after: { minStock: 0 } } },
        { details: { before: { maxStock: 2_147_483_647 }, after: { maxStock: 0 } } },
        { details: { before: { minStock: 0, maxStock: 0 }, after: { minStock: 7, maxStock: 7 } } },
      ]));
    await expect(db.updateTable('products').set({ min_stock: 8 }).where('id', '=', id).execute())
      .rejects.toMatchObject({ code: '23514', constraint: 'products_stock_thresholds_check' });
  });
});
