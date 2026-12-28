import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { createHash, randomUUID } from 'node:crypto';
import { up as salePriceLists } from '../../apps/server/migrations/017-sale-price-lists.js';
import { up as priceListFormula } from '../../apps/server/migrations/069-price-list-formula.js';
import { up as productImages } from '../../apps/server/migrations/016-product-images.js';
import { cleanProductImage } from '../../apps/server/src/modules/catalog/product-images.js';
import { testPng } from '../product-image-fixture.js';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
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
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'settings_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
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
  for (const up of [initial, addCounters, units, groups, columns, variants, notes, favorites, thresholds, ledger, costs, masterData,
    productUnits, inventoryPosts, permissions, productImages, salePriceLists, priceListFormula, addStoreProfile, addStoreBranding]) {
    await db.transaction().execute(trx => up(trx as unknown as Parameters<typeof up>[0]));
  }
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).executeTakeFirst();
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

const settings = '/api/v1/catalog-settings';
type Row = { id: string; name: string; parentId?: string | null; sortOrder?: number; warehouseId?: string; skuCount?: number };
let owner: Awaited<ReturnType<typeof account>>;
let editor: typeof owner;
beforeAll(async () => {
  owner = await account('ADMIN');
  editor = await account('STAFF', 'product.view', 'product.edit');
});
const mutation = (method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, user: typeof owner, payload?: object) =>
  app.inject({ method, url: settings + '/' + path, headers: { cookie: user.cookie, origin }, ...(payload ? { payload } : {}) });
async function add(kind: string, payload: object, user = owner) {
  const result = await mutation('POST', kind, user, payload);
  expect(result.statusCode, result.body).toBe(201);
  return result.json<Row>();
}

it('enforces session, product permissions, Admin edits and Origin', async () => {
  const denied = await account('STAFF', 'product.view');
  const none = await account('STAFF');
  const creator = await account('STAFF', 'product.create');
  expect((await get(settings + '/brands')).statusCode).toBe(401);
  expect((await get(settings + '/brands', none.cookie)).statusCode).toBe(403);
  expect((await get(settings + '/brands', denied.cookie)).statusCode).toBe(200);
  expect((await mutation('POST', 'brands', denied, { name: 'Không được tạo' })).statusCode).toBe(403);
  expect((await mutation('POST', 'types', owner, { name: 'Ẩn' })).statusCode).toBe(422);
  expect((await mutation('POST', 'brands', owner, { name: 'B', parentId: null })).statusCode).toBe(422);
  const brand = await add('brands', { name: ' Người   tạo ' }, creator);
  expect(brand.name).toBe('Người tạo');
  const where = await add('locations', { name: 'Kệ chỉnh sửa' }, editor);
  expect(where.warehouseId).toBeTruthy();
  expect((await mutation('PATCH', 'brands/' + brand.id, editor, { name: 'Đổi' })).statusCode).toBe(403);
  expect((await mutation('DELETE', 'locations/' + where.id, editor)).statusCode).toBe(403);
  expect((await mutation('PUT', 'categories/order', editor, { parentId: null, ids: [where.id] })).statusCode).toBe(403);
  expect((await app.inject({ method: 'POST', url: settings + '/brands',
    headers: { origin: 'https://example.invalid', cookie: owner.cookie }, payload: { name: 'B' } })).json().code).toBe('ORIGIN_REJECTED');
});

it('normalizes names, checks parent references and blocks cycles even on concurrent writes', async () => {
  const a = await add('categories', { name: '   Nhóm   A ' });
  const b = await add('categories', { name: 'Nhóm B' });
  const child = await add('categories', { name: 'Mỹ phẩm', parentId: a.id });
  await add('categories', { name: 'Mỹ phẩm', parentId: b.id });
  expect(a).toMatchObject({ name: 'Nhóm A', parentId: null });
  expect((await mutation('POST', 'categories', owner, { name: 'nhóm  A' })).json().code).toBe('CATALOG_DUPLICATE');
  expect((await mutation('POST', 'categories', owner, { name: 'mỹ   phẩm', parentId: a.id })).statusCode).toBe(409);
  expect((await mutation('POST', 'categories', owner, { name: 'Khác', parentId: randomUUID() })).json().code).toBe('INVALID_PARENT');
  expect((await mutation('PATCH', 'categories/' + a.id, owner, { name: a.name, parentId: a.id })).json().code).toBe('CATEGORY_CYCLE');
  expect((await mutation('PATCH', 'categories/' + a.id, owner, { name: a.name, parentId: child.id })).json().code).toBe('CATEGORY_CYCLE');
  expect((await mutation('DELETE', 'categories/' + a.id, owner)).json().code).toBe('CATALOG_IN_USE');
  const results = await Promise.all([mutation('PATCH', 'categories/' + a.id, owner, { name: a.name, parentId: b.id }),
    mutation('PATCH', 'categories/' + b.id, owner, { name: b.name, parentId: a.id })]);
  expect(results.map(result => result.statusCode).sort()).toEqual([200, 409]);
  expect(results.find(result => result.statusCode === 409)?.json().code).toBe('CATEGORY_CYCLE');
});

it('reorders only siblings and shares that order with the product-catalog filter', async () => {
  const parent = await add('categories', { name: 'Đổi thứ tự' });
  const a = await add('categories', { name: 'Sắp xếp A', parentId: parent.id });
  const b = await add('categories', { name: 'Sắp xếp B', parentId: parent.id });
  const url = 'categories/order';
  expect((await mutation('PUT', url, owner, { parentId: parent.id, ids: [a.id, a.id] })).statusCode).toBe(422);
  expect((await mutation('PUT', url, owner, { parentId: parent.id, ids: [a.id] })).json().code).toBe('CATEGORY_ORDER_CHANGED');
  expect((await mutation('PUT', url, owner, { parentId: parent.id, ids: [a.id, parent.id] })).statusCode).toBe(409);
  expect((await mutation('PUT', url, owner, { parentId: parent.id, ids: [b.id, a.id] })).statusCode).toBe(204);
  const rows = (await get(settings + '/categories', owner.cookie)).json<Row[]>().filter(row => row.parentId === parent.id);
  expect(rows.map(row => [row.id, row.sortOrder])).toEqual([[b.id, 0], [a.id, 1]]);
  const page = (await get('/api/v1/product-catalog?includeFilters=true', owner.cookie)).json<{ filterOptions: Row[] }>();
  expect(page.filterOptions.filter(row => row.parentId === parent.id).map(row => row.id)).toEqual([b.id, a.id]);
  const log = await db.selectFrom('audit_logs').select(['actor_id', 'details']).where('action', '=', 'category.reorder')
    .where('entity_id', '=', parent.id).executeTakeFirstOrThrow();
  expect(log).toMatchObject({ actor_id: owner.id, details: { before: [a.id, b.id], after: [b.id, a.id] } });
});

it('counts only direct visible SKUs; never deletes referenced items and audits changes', async () => {
  const parent = await add('categories', { name: 'Chăm sóc' });
  const child = await add('categories', { name: 'Chăm sóc tóc', parentId: parent.id });
  const brand = await add('brands', { name: 'Nhà Mya' });
  const where = await add('locations', { name: 'Kệ bảo quản' });
  expect((await mutation('POST', 'brands', owner, { name: 'nhà  MYA' })).statusCode).toBe(409);
  expect((await mutation('POST', 'locations', owner, { name: 'kệ bảo quản' })).statusCode).toBe(409);
  const [shown, hidden] = await db.insertInto('products').values([
    { sku: 'MSET-VISIBLE', name: 'Hiện', category_id: child.id, brand_id: brand.id },
    { sku: 'MSET-HIDDEN', name: 'Ẩn', category_id: child.id, brand_id: brand.id, active: false },
  ]).returning('id').execute();
  await db.insertInto('product_locations').values([shown!, hidden!].map(p => ({ product_id: p.id, location_id: where.id }))).execute();
  for (const [kind, row] of [['categories', child], ['brands', brand], ['locations', where]] as const) {
    expect((await get(settings + '/' + kind, owner.cookie)).json<Row[]>()).toContainEqual(expect.objectContaining({ id: row.id, skuCount: 2 }));
    expect((await get(settings + '/' + kind, editor.cookie)).json<Row[]>()).toContainEqual(expect.objectContaining({ id: row.id, skuCount: 1 }));
    expect((await mutation('DELETE', kind + '/' + row.id, owner)).json().code).toBe('CATALOG_IN_USE');
  }
  const parents = (await get(settings + '/categories', owner.cookie)).json<Row[]>();
  expect(parents).toContainEqual(expect.objectContaining({ id: parent.id, skuCount: 0 }));
  const renamed = await mutation('PATCH', 'brands/' + brand.id, owner, { name: 'Mya mới' });
  expect(renamed.json()).toMatchObject({ id: brand.id, name: 'Mya mới' });
  const search = (await get(settings + '/brands?q=' + encodeURIComponent('MYA MỚI'), owner.cookie)).json<Row[]>();
  expect(search.map(row => row.id)).toEqual([brand.id]);
  const unused = await add('locations', { name: 'Kệ trống' });
  expect((await mutation('DELETE', 'locations/' + unused.id, owner)).statusCode).toBe(204);
  expect((await mutation('DELETE', 'locations/' + unused.id, owner)).statusCode).toBe(404);
  const logs = await db.selectFrom('audit_logs').select(['entity_id', 'action', 'details'])
    .where('entity_id', 'in', [brand.id, unused.id]).execute();
  expect(logs.map(log => log.action).sort()).toEqual(['brand.create', 'brand.update', 'location.create', 'location.delete']);
  expect(logs.find(log => log.action === 'brand.update')?.details).toMatchObject({ before: { name: 'Nhà Mya' }, after: { name: 'Mya mới' } });
  expect(logs.find(log => log.action === 'location.delete')?.details).toMatchObject({ before: { id: unused.id }, after: null });
});

it('saves product catalog fields atomically and preserves previous links on a rejected edit', async () => {
  const unit = await app.inject({ method: 'POST', url: '/api/v1/units', headers: { cookie: owner.cookie, origin }, payload: { name: 'Lọ' } });
  expect(unit.statusCode).toBe(201);
  const parent = await add('categories', { name: 'Trang điểm AC31' });
  const category = await add('categories', { name: 'Chăm sóc môi', parentId:parent.id });
  const brand = await add('brands', { name: 'Mya môi' });
  const where = await add('locations', { name: 'Kệ son' });
  const secondLocation = await add('locations', { name: 'Kệ son trưng bày' });
  const writer = await account('STAFF', 'product.view', 'product.create', 'product.edit', 'supplier.view');
  const save = (method: 'POST' | 'PATCH', url: string, payload: object) => app.inject({
    method, url, payload, headers: { cookie: writer.cookie, origin },
  });
  const suppliers = await db.insertInto('suppliers').values([{ name: 'NCC được chọn' }, { name: 'NCC thay thế' }])
    .returning(['id', 'name']).execute();
  const [first, second] = suppliers;
  const found = await get('/api/v1/product-suppliers?q=' + encodeURIComponent('NCC được chọn'), writer.cookie);
  expect(found.json()).toEqual([first]);
  expect((await get('/api/v1/product-suppliers', editor.cookie)).statusCode).toBe(403);
  const input = { name: 'Son thử danh mục', baseUnitId: unit.json().id, categoryId: category.id,
    brandId: brand.id, locationIds: [where.id,secondLocation.id], weightGrams: 125, barcode: '0012345', supplierIds: [first!.id,second!.id] };
  const missingCategory = await save('POST', '/api/v1/products', { ...input, categoryId: undefined });
  expect(missingCategory.statusCode).toBe(422);
  expect(missingCategory.json().detail).toContain('categoryId');
  const bad = await save('POST', '/api/v1/products', { ...input, categoryId: randomUUID() });
  expect(bad.json().code).toBe('INVALID_CATEGORY');
  const created = await save('POST', '/api/v1/products', input);
  expect(created.statusCode, created.body).toBe(201);
  const { id, sku } = created.json();
  const path = '/api/v1/products/' + id;
  const attribute = await db.insertInto('product_attributes').values({ name: 'Mùi', normalized_name: 'mùi' })
    .returning('id').executeTakeFirstOrThrow();
  const newRow = { baseUnitId: input.baseUnitId, salePriceVnd: 0 };
  for (const [url, payload] of [
    ['/api/v1/product-groups', { name: 'Nhóm chưa phân loại', attributes: [{ attributeId: attribute.id, values: ['Hoa'] }],
      variants: [{ ...newRow, values: ['Hoa'] }] }],
    [path + '/related-skus', { ...newRow, values: [{ attributeId: attribute.id, value: 'Hoa' }] }],
    ['/api/v1/product-copies/single/' + id, { name: 'Bản sao', rows: [{ sourceId: id, baseUnitId: input.baseUnitId, values: [] }] }],
  ] as const) {
    const response = await app.inject({ method: 'POST', url, headers: { cookie: owner.cookie, origin }, payload });
    expect(response.statusCode).toBe(422);
    expect(response.json().detail).toContain('categoryId');
  }
  const legacy = await db.insertInto('products').values({ sku: 'HH20-LEGACY', name: 'Chưa có nhóm' })
    .returning('id').executeTakeFirstOrThrow();
  expect((await save('PATCH', '/api/v1/products/' + legacy.id, { name: 'Đổi tên hàng cũ' })).statusCode).toBe(200);
  expect((await db.selectFrom('products').select('category_id').where('id', '=', legacy.id).executeTakeFirstOrThrow()).category_id).toBeNull();
  const invalidEdit = await save('PATCH', path, { name: 'Không lưu', locationIds: [randomUUID()] });
  expect(invalidEdit.json().code).toBe('INVALID_LOCATIONS');
  const item = async () => (await get('/api/v1/product-catalog?q=' + sku, owner.cookie)).json().items[0].skus[0];
  expect(await item()).toMatchObject({ name: input.name, categoryId: category.id, brandId: brand.id,
    locationIds: expect.arrayContaining([where.id,secondLocation.id]), weightGrams: 125, barcode: '0012345',
    suppliers: expect.arrayContaining([first,second]), onHand:0 });
  expect((await item()).locationIds).toHaveLength(2);
  expect((await item()).suppliers).toHaveLength(2);
  const viaParent=(await get('/api/v1/product-catalog?q='+sku+'&categoryId='+parent.id,owner.cookie)).json();
  expect(viaParent.totalSkus).toBe(1);
  expect(viaParent.items[0].skus).toHaveLength(1);
  expect(await db.selectFrom('stock_balances').select('product_id').where('product_id','=',id).execute()).toEqual([]);
  const restricted = await get('/api/v1/product-catalog?q=' + sku, editor.cookie);
  expect(restricted.json().items[0].skus[0]).not.toHaveProperty('suppliers');
  const denied = await app.inject({ method: 'PATCH', url: path, headers: { cookie: editor.cookie, origin }, payload: { supplierIds: [] } });
  expect(denied.statusCode).toBe(403);
  expect((await save('PATCH', path, { supplierIds: [randomUUID()] })).json().code).toBe('INVALID_SUPPLIER');
  expect((await item()).suppliers).toEqual(expect.arrayContaining([first,second]));
  expect((await save('PATCH', path, { supplierIds: [second!.id] })).statusCode).toBe(200);
  expect((await item()).suppliers).toEqual([second]);
  const removed = await save('PATCH', path, { locationIds: [] });
  expect(removed.statusCode, removed.body).toBe(200);
  expect(await item()).not.toHaveProperty('locationIds');
  expect((await item()).categoryId).toBe(category.id);
});

it('protects staged images and cleans failures without linking them', async () => {
  const put = vi.spyOn(storage, 'putImage').mockResolvedValue();
  const remove = vi.spyOn(storage, 'removeImage').mockResolvedValue();
  try {
    const upload = (actor: typeof owner, payload: Buffer) => app.inject({ method: 'POST',
      url: '/api/v1/product-image-uploads', headers: { origin, cookie: actor.cookie, 'content-type': 'application/octet-stream' }, payload });
    const reader = await account('STAFF', 'product.view');
    expect((await upload(reader, testPng())).statusCode).toBe(403);
    expect((await upload(owner, Buffer.from('not an image'))).json().code).toBe('IMAGE_TYPE');
    expect((await upload(owner, Buffer.alloc(2 * 1024 * 1024 + 1))).statusCode).toBe(413);
    const uploaded = await upload(owner, testPng(300 * 1024));
    expect(uploaded.statusCode, uploaded.body).toBe(201);
    const imageId = uploaded.json().id;
    expect(put).toHaveBeenCalledTimes(1);
    expect((await get('/api/v1/product-images/' + imageId, owner.cookie)).statusCode).toBe(404);

    const category = await add('categories', { name: 'Ảnh thử' });
    const unit = await app.inject({ method: 'POST', url: '/api/v1/units', headers: { origin, cookie: owner.cookie },
      payload: { name: 'Bộ ảnh' } });
    const writer = await account('STAFF', 'product.view', 'product.create');
    const save = (actor: typeof owner, sku: string, imageIds: string[]) => app.inject({ method: 'POST', url: '/api/v1/products',
      headers: { origin, cookie: actor.cookie }, payload: { name: sku, sku, categoryId: category.id, baseUnitId: unit.json().id, imageIds } });
    for (const [user, sku, ids] of [[writer, 'IMAGE-FOREIGN', [imageId]], [owner, 'IMAGE-INVALID', [imageId, randomUUID()]]] as const) {
      expect((await save(user, sku, [...ids])).json().code).toBe('INVALID_IMAGE_REFERENCE');
      expect(await db.selectFrom('products').select('id').where('sku', '=', sku).executeTakeFirst()).toBeUndefined();
    }
    const linked = await save(owner, 'ATTACH-IMAGE', [imageId]);
    expect(linked.statusCode, linked.body).toBe(201);
    const productPath = '/api/v1/products/' + linked.json().id;
    expect((await get(productPath + '/images', reader.cookie)).json()).toMatchObject([{ id: imageId, position: 0 }]);
    expect((await get(productPath + '/images')).statusCode).toBe(401);
    put.mockRejectedValueOnce(new Error('storage offline'));
    expect((await upload(owner, testPng())).statusCode).toBe(503);
    expect(await cleanProductImage(db, storage)).toBe(true);
    expect(remove).toHaveBeenCalledTimes(1);
    const unlink = await app.inject({ method: 'PATCH', url: productPath, headers: { origin, cookie: owner.cookie }, payload: { imageIds: [] } });
    expect(unlink.statusCode, unlink.body).toBe(200);
    expect((await get('/api/v1/product-images/' + imageId, owner.cookie)).statusCode).toBe(404);
    expect(await cleanProductImage(db, storage)).toBe(true);
    expect(await db.selectFrom('product_images').select('id').where('id', '=', imageId).executeTakeFirst()).toBeUndefined();
  } finally { put.mockRestore(); remove.mockRestore(); }
});

it('manages conversion units with separate sales controls and preserves receipt snapshots', async () => {
  const category = await add('categories', { name: 'Quy đổi thử' });
  const [base, box, alternate] = await Promise.all(['Chai test', 'Hộp test', 'Thùng test'].map(async name => {
    const response = await app.inject({ method: 'POST', url: '/api/v1/units', headers: { origin, cookie: owner.cookie }, payload: { name } });
    expect(response.statusCode).toBe(201);
    return response.json<{ id: string; name: string }>();
  }));
  const draftSku = {
    name: 'Son quy đổi thử', sku: 'CONVERSION-API', categoryId: category.id, baseUnitId: base!.id, salePriceVnd: 10000,
    unitSetup: { conversions: [{ unitId: box!.id, factor: 6, salePriceVnd: 55000, directSale: false }] },
  };
  const call = (method: 'POST' | 'PATCH', url: string, user: typeof owner, payload: object) =>
    app.inject({ method, url, headers: { origin, cookie: user.cookie }, payload });
  const created = await call('POST', '/api/v1/products', owner, draftSku);
  expect(created.statusCode, created.body).toBe(201);
  const { id } = created.json();
  const skuPath = '/api/v1/products/' + id;
  const buyer = await account('STAFF', 'purchase.view', 'purchase.create');
  const editorNoPrice = await account('STAFF', 'product.view', 'product.edit');
  expect((await get(skuPath + '/units', buyer.cookie)).statusCode).toBe(403);
  expect((await get(skuPath + '/units', editorNoPrice.cookie)).json()).toEqual([
    { unitId: base!.id, name: base!.name, factor: 1, used: false, directSale: true, active: true },
    { unitId: box!.id, name: box!.name, factor: 6, used: false, directSale: false, active: true },
  ]);
  expect((await get(skuPath + '/receiving-units', buyer.cookie)).json()).toEqual([
    { unitId: base!.id, name: base!.name, factor: 1 }, { unitId: box!.id, name: box!.name, factor: 6 },
  ]);
  expect((await call('PATCH', skuPath, editorNoPrice, { unitSetup: { conversions: [{ unitId: box!.id, salePriceVnd: 0 }] } })).statusCode).toBe(403);
  expect((await call('PATCH', skuPath, owner, { unitSetup: { conversions: [{ unitId: base!.id, factor: 2 }] } })).json().code).toBe('BASE_UNIT_IMMUTABLE');
  const patchFactor = (factor: number) => call('PATCH', skuPath, editorNoPrice, { unitSetup: { conversions: [{ unitId: box!.id, factor }] } });
  const receipt = () => call('POST', '/api/v1/purchase-receipts', owner, { supplier: 'NCC Quy đổi', lines: [
    { productId: id, unitId: box!.id, quantity: 2, unitPriceMinor: '3000' },
  ] });
  const stale = await receipt();
  expect(stale.statusCode).toBe(201);
  expect((await patchFactor(8)).statusCode).toBe(200);
  const finish = (receiptId: string) => call('POST', '/api/v1/purchase-receipts/' + receiptId + '/complete', owner, {});
  expect((await finish(stale.json().id)).json().code).toBe('UNIT_CHANGED');
  expect((await patchFactor(6)).statusCode).toBe(200);
  const pending = await receipt();
  expect(pending.statusCode).toBe(201);
  const receiptId = pending.json().id;
  const completed = await finish(receiptId);
  expect(completed.statusCode, completed.body).toBe(200);
  expect((await finish(receiptId)).statusCode).toBe(200);
  expect((await patchFactor(7)).json().code).toBe('UNIT_FACTOR_LOCKED');
  const product = await db.selectFrom('stock_balances').select('on_hand').where('product_id', '=', id).executeTakeFirstOrThrow();
  expect(product.on_hand).toBe(12);
  const updated = await call('PATCH', skuPath, owner, { unitSetup: { baseDirectSale: false, conversions: [
    { unitId: box!.id, active: false, salePriceVnd: 0 }, { unitId: alternate!.id, factor: 30 },
  ] } });
  expect(updated.statusCode, updated.body).toBe(200);
  const current = (await get(skuPath + '/units', owner.cookie)).json();
  expect(current).toContainEqual(expect.objectContaining({ unitId: box!.id, used: true, active: false, salePriceVnd: 0, factor: 6 }));
  expect((await get(skuPath + '/receiving-units', buyer.cookie)).json()).toEqual([
    { unitId: base!.id, name: base!.name, factor: 1 }, { unitId: alternate!.id, name: alternate!.name, factor: 30 },
  ]);
  expect((await receipt()).json().code).toBe('UNIT_INVALID');
  const unitUrl = '/api/v1/units/' + box!.id;
  const renamed = await call('PATCH', unitUrl, owner, { name: 'Hộp đổi tên test' });
  expect(renamed.statusCode, renamed.body).toBe(200);
  expect(renamed.json()).toMatchObject({ id: box!.id, name: 'Hộp đổi tên test', skuCount: 1 });
  expect((await get(skuPath + '/units', owner.cookie)).json()).toContainEqual(
    expect.objectContaining({ unitId: box!.id, name: 'Hộp đổi tên test', factor: 6, used: true, active: false }));
  expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id', '=', id).executeTakeFirst()).toEqual(product);
  const blocked = await app.inject({ method: 'DELETE', url: unitUrl, headers: { origin, cookie: owner.cookie } });
  expect(blocked.statusCode).toBe(409);
  expect(blocked.json().code).toBe('UNIT_IN_USE');
  const history = await get('/api/v1/purchase-receipts/' + receiptId, owner.cookie);
  expect(history.json()).toMatchObject({ lines: [{ unitName: box!.name, unitFactor: 6, quantity: 2, quantityBase: 12 }] });
  const filtered = await get('/api/v1/product-catalog?q=CONVERSION-API&directSale=no', owner.cookie);
  expect(filtered.json().totalSkus).toBe(1);
});

it('previews then atomically updates only approved shared fields on active sibling SKUs', async () => {
  const category = await add('categories', { name: 'Nhóm chung HH25' });
  const brand = await add('brands', { name: 'Thương hiệu chung HH25' });
  const group = await db.insertInto('product_groups').values({ name: 'Son cũ' }).returning('id').executeTakeFirstOrThrow();
  const type = await db.insertInto('product_attributes').values({ name: 'Màu HH25', normalized_name: 'màu hh25' })
    .returning('id').executeTakeFirstOrThrow();
  const [a,b,archived,separate] = await db.insertInto('products').values([
    { sku:'SHARED-A', name:'Son cũ — Đỏ', product_group_id:group.id, barcode:'SHARED001', sale_price_vnd:'250000', min_stock:3 },
    { sku:'SHARED-B', name:'Tên riêng cũ', product_group_id:group.id, barcode:'SHARED002', sale_price_vnd:'300000', min_stock:7 },
    { sku:'SHARED-OLD', name:'Son cũ — Cũ', product_group_id:group.id, active:false },
    { sku:'SHARED-SINGLE', name:'Son độc lập' },
  ]).returning(['id','sku']).execute();
  const id = a!.id;
  await db.insertInto('product_variant_values').values([
    { product_id:id, attribute_id:type.id, value:'Đỏ' },{ product_id:b!.id, attribute_id:type.id, value:'Hồng' },
  ]).execute();
  const path = '/api/v1/products/' + id + '/shared-edit';
  const reader = await account('STAFF','product.view');
  const preview = () => get(path, editor.cookie);
  const change = (payload: object, cookie = editor.cookie, from = origin) => app.inject({
    method:'PATCH',url:path,headers:{cookie,origin:from},payload,
  });
  expect((await get(path, reader.cookie)).statusCode).toBe(403);
  expect((await get('/api/v1/products/' + separate!.id + '/shared-edit', editor.cookie)).statusCode).toBe(404);
  const initial = (await preview()).json();
  expect(initial.skus.map((row: { id: string }) => row.id).sort()).toEqual([id,b!.id].sort());
  expect((await change({version:initial.version,confirmed:false,changes:{baseName:'Son mới'}})).statusCode).toBe(422);
  expect((await change({version:initial.version,confirmed:true,changes:{salePriceVnd:1}})).statusCode).toBe(422);
  expect((await change({version:initial.version,confirmed:true,changes:{baseName:'Son mới'}},reader.cookie)).statusCode).toBe(403);
  expect((await change({version:initial.version,confirmed:true,changes:{baseName:'Son mới'}},editor.cookie,'http://localhost:5174')).statusCode).toBe(403);
  await db.updateTable('products').set({ order_note:'Cập nhật trong lúc xem trước' }).where('id','=',b!.id).execute();
  expect((await change({version:initial.version,confirmed:true,changes:{baseName:'Không được lưu'}})).json().code).toBe('GROUP_EDIT_CHANGED');
  expect((await db.selectFrom('product_groups').select('name').where('id','=',group.id).executeTakeFirstOrThrow()).name).toBe('Son cũ');
  const fresh = (await preview()).json();
  expect((await change({version:fresh.version,confirmed:true,changes:{baseName:'a'.repeat(199),brandId:brand.id}})).json().code).toBe('GROUP_NAME_TOO_LONG');
  const done = await change({version:fresh.version,confirmed:true,changes:{baseName:'Son mới',categoryId:category.id,brandId:brand.id,
    description:'Mô tả chung',orderNote:'Ghi chú chung',invoiceNote:'In phiếu'}});
  expect(done.statusCode,done.body).toBe(200);
  expect(done.json()).toEqual({groupId:group.id,updatedSkus:2});
  const rows = await db.selectFrom('products').selectAll().where('id','in',[id,b!.id,archived!.id,separate!.id]).orderBy('sku').execute();
  expect(rows[0]).toMatchObject({sku:'SHARED-A',name:'Son mới — Đỏ',barcode:'SHARED001',sale_price_vnd:'250000',min_stock:3});
  expect(rows[1]).toMatchObject({sku:'SHARED-B',name:'Son mới — Hồng',barcode:'SHARED002',sale_price_vnd:'300000',min_stock:7});
  for(const row of rows.slice(0,2)) expect(row).toMatchObject({
    category_id:category.id,brand_id:brand.id,description:'Mô tả chung',order_note:'Ghi chú chung',invoice_note:'In phiếu',
  });
  expect(rows[2]).toMatchObject({sku:'SHARED-OLD',name:'Son cũ — Cũ',active:false,brand_id:null});
  expect(rows[3]).toMatchObject({sku:'SHARED-SINGLE',name:'Son độc lập',brand_id:null});
  expect((await change({version:fresh.version,confirmed:true,changes:{brandId:null}})).statusCode).toBe(409);
});

it('persists price-list values by SKU and selling unit, keeps common price, and rejects stale saves atomically',async()=>{
  const create = (method:'POST'|'PATCH',url:string,user:typeof owner,payload:object) =>
    app.inject({method,url,headers:{cookie:user.cookie,origin},payload});
  const listPath='/api/v1/price-lists';
  const reader=await account('STAFF','product.view','product.saleprice.view');
  expect((await create('POST',listPath,reader,{name:'Không được tạo',active:true})).statusCode).toBe(403);
  expect((await get(listPath,editor.cookie)).statusCode).toBe(403);
  expect((await create('POST',listPath,owner,{name:'Sai lịch',startsAt:'2030-01-02T10:00:00+07:00',
    endsAt:'2030-01-01T10:00:00+07:00'})).json().code).toBe('INVALID_PRICE_LIST_DATES');
  const active=await create('POST',listPath,owner,{name:'  Ưu   đãi thử  ',active:true});
  expect(active.statusCode).toBe(201);
  const list=active.json();
  expect(list.name).toBe('Ưu đãi thử');
  expect((await create('POST',listPath,owner,{name:'ưu đãi thử'})).statusCode).toBe(409);
  const inactive=await create('POST',listPath,owner,{name:'Chưa bật giá',active:false});
  expect(inactive.statusCode).toBe(201);
  expect((await get(listPath+'?activeOnly=true',reader.cookie)).json().map((x:{id:string})=>x.id)).toEqual([list.id]);

  const category=await add('categories',{name:'Giá phụ'});
  const [base,box]=await Promise.all(['Lọ giá phụ','Hộp giá phụ'].map(async name=>{
    const response=await create('POST','/api/v1/units',owner,{name});
    expect(response.statusCode).toBe(201);
    return response.json<{id:string}>();
  }));
  const draft={
    sku:'HH21-PRICE-A',name:'Serum bảng giá',categoryId:category.id,baseUnitId:base!.id,salePriceVnd:10000,
    unitSetup:{conversions:[{unitId:box!.id,factor:6,salePriceVnd:55000}]},
  };
  const expected=[
    {priceListId:list.id,unitId:base!.id,priceVnd:0,expectedPriceVnd:null},
    {priceListId:list.id,unitId:box!.id,priceVnd:49000,expectedPriceVnd:null},
  ];
  const created=await create('POST','/api/v1/products',owner,{...draft,specialPrices:expected});
  expect(created.statusCode,created.body).toBe(201);
  const id=created.json().id;
  const path='/api/v1/products/'+id;
  expect((await get(path+'/special-prices',editor.cookie)).statusCode).toBe(403);
  expect((await get(path+'/special-prices',reader.cookie)).json()).toEqual(expect.arrayContaining([
    {priceListId:list.id,unitId:base!.id,priceVnd:0},{priceListId:list.id,unitId:box!.id,priceVnd:49000},
  ]));
  expect((await get(path+'/units',owner.cookie)).json().map((row:{salePriceVnd:number})=>row.salePriceVnd)).toEqual([10000,55000]);
  const denied=await create('PATCH',path,editor,{specialPrices:[{...expected[0],priceVnd:9,expectedPriceVnd:0}]});
  expect(denied.statusCode).toBe(403);
  expect((await create('PATCH',path,owner,{name:'Không được ghi',specialPrices:[
    {...expected[0],priceVnd:12000,expectedPriceVnd:0},{...expected[1],priceVnd:50000,expectedPriceVnd:48000},
  ]})).json().code).toBe('PRICE_CHANGED');
  expect((await db.selectFrom('products').select('name').where('id','=',id).executeTakeFirstOrThrow()).name).toBe(draft.name);
  expect((await get(path+'/special-prices',reader.cookie)).json()).toContainEqual({priceListId:list.id,unitId:base!.id,priceVnd:0});
  const unavailable=await create('PATCH',path,owner,{specialPrices:[{...expected[0],priceListId:inactive.json().id}]});
  expect(unavailable.json().code).toBe('PRICE_LIST_UNAVAILABLE');
  expect((await create('PATCH',path,owner,{unitSetup:{conversions:[{unitId:box!.id,directSale:false}]},
    specialPrices:[{...expected[1],priceVnd:1,expectedPriceVnd:49000}]})).json().code).toBe('PRICE_UNIT_INVALID');
  expect((await get(path+'/units',owner.cookie)).json()[1].directSale).toBe(true);
  const [left,right]=await Promise.all([21000,22000].map(priceVnd=>create('PATCH',path,owner,{
    specialPrices:[{...expected[0],priceVnd,expectedPriceVnd:0}],
  })));
  expect([left!.statusCode,right!.statusCode].sort()).toEqual([200,409]);
  const winningPrice=left!.statusCode===200 ? 21000 : 22000;
  const editOther=await create('PATCH',path,owner,{name:'Serum chỉ đổi tên'});
  expect(editOther.statusCode).toBe(200);
  expect((await get(path+'/special-prices',reader.cookie)).json()).toContainEqual({
    priceListId:list.id,unitId:base!.id,priceVnd:winningPrice,
  });
  const blank=await create('POST','/api/v1/products',owner,{...draft,sku:'HH21-PRICE-B'});
  expect(blank.statusCode).toBe(201);
  expect((await get('/api/v1/products/'+blank.json().id+'/special-prices',reader.cookie)).json()).toEqual([]);
  const attr=await create('POST','/api/v1/product-attributes',owner,{name:'Màu thử bảng giá'});
  expect(attr.statusCode,attr.body).toBe(201);
  const attributeId=attr.json().id;
  const group=await create('POST','/api/v1/product-groups',owner,{ name:'Son bảng giá',categoryId:category.id,
    attributes:[{attributeId,values:['Đỏ','Hồng']}],
    variants:[
      {sku:'HH21-GROUP-DO',values:['Đỏ'],baseUnitId:base!.id,salePriceVnd:40000,specialPrices:[expected[0]]},
      {sku:'HH21-GROUP-HONG',values:['Hồng'],baseUnitId:base!.id,salePriceVnd:45000},
    ],
  });
  expect(group.statusCode,group.body).toBe(201);
  const variants=await db.selectFrom('products').select(['id','sku']).where('sku','in',['HH21-GROUP-DO','HH21-GROUP-HONG'])
    .orderBy('sku').execute();
  expect((await get('/api/v1/products/'+variants[0]!.id+'/special-prices',reader.cookie)).json())
    .toEqual([{priceListId:list.id,unitId:base!.id,priceVnd:0}]);
  expect((await get('/api/v1/products/'+variants[1]!.id+'/special-prices',reader.cookie)).json()).toEqual([]);
  const related=await create('POST','/api/v1/products/'+variants[0]!.id+'/related-skus',owner,{
    sku:'HH21-GROUP-CAM',baseUnitId:base!.id,categoryId:category.id,salePriceVnd:47000,
    values:[{attributeId,value:'Cam'}],specialPrices:[{...expected[0],priceVnd:42000}],
  });
  expect(related.statusCode,related.body).toBe(201);
  const relatedSku=await db.selectFrom('products').select('id').where('sku','=','HH21-GROUP-CAM').executeTakeFirstOrThrow();
  expect((await get('/api/v1/products/'+relatedSku.id+'/special-prices',reader.cookie)).json())
    .toEqual([{priceListId:list.id,unitId:base!.id,priceVnd:42000}]);
});

it('returns only the first attached image of each authorized SKU when the catalog requests it', async () => {
  const category=await add('categories',{name:'Cột hình ảnh'});
  const unit=await app.inject({method:'POST',url:'/api/v1/units',headers:{origin,cookie:owner.cookie},payload:{name:'Chai ảnh HH12'}});
  expect(unit.statusCode).toBe(201);
  const reader=await account('STAFF','product.view');
  const buyer=await account('STAFF','purchase.view','purchase.create');
  const put=vi.spyOn(storage,'putImage').mockResolvedValue();
  try {
    const ids:string[]=[];
    for(let i=0;i<3;i++){
      const response=await app.inject({method:'POST',url:'/api/v1/product-image-uploads',
        headers:{origin,cookie:owner.cookie,'content-type':'application/octet-stream'},payload:testPng()});
      expect(response.statusCode,response.body).toBe(201);
      ids.push(response.json().id);
    }
    const products=[];
    for(const [sku,imageIds] of [['HH12-PHOTO-A',ids.slice(0,2)],['HH12-PHOTO-B',[]]] as const){
      const result=await app.inject({method:'POST',url:'/api/v1/products',headers:{origin,cookie:owner.cookie},
        payload:{sku,name:sku,categoryId:category.id,baseUnitId:unit.json().id,imageIds}});
      expect(result.statusCode,result.body).toBe(201);
      products.push(result.json().id as string);
    }
    const url='/api/v1/product-catalog?q=HH12-PHOTO';
    const withImages=url+'&includePrimaryImage=true';
    const read=async(cookie:string,urlToRead=withImages)=>{
      const resp=await get(urlToRead,cookie);
      expect(resp.statusCode,resp.body).toBe(200);
      return resp.json().items.flatMap((group:{skus:{sku:string;primaryImageId?:string}[]})=>group.skus);
    };
    expect(await read(reader.cookie,url)).not.toEqual(expect.arrayContaining([expect.objectContaining({primaryImageId:expect.any(String)})]));
    const rows=await read(reader.cookie);
    expect(rows).toHaveLength(2);
    expect(rows.find((row:{sku:string})=>row.sku==='HH12-PHOTO-A')).toMatchObject({primaryImageId:ids[0]});
    expect(rows.find((row:{sku:string})=>row.sku==='HH12-PHOTO-B')).not.toHaveProperty('primaryImageId');
    expect(JSON.stringify(rows)).not.toContain(ids[1]);
    expect(JSON.stringify(rows)).not.toContain(ids[2]);
    expect(JSON.stringify(rows)).not.toContain('object_key');
    expect((await get(withImages,buyer.cookie)).statusCode).toBe(403);
    expect((await get(withImages)).statusCode).toBe(401);
    expect((await get('/api/v1/product-images/'+ids[0],buyer.cookie)).statusCode).toBe(403);
    expect((await get('/api/v1/product-images/'+ids[2],reader.cookie)).statusCode).toBe(404);
    const reorder=await app.inject({method:'PATCH',url:'/api/v1/products/'+products[0],headers:{origin,cookie:owner.cookie},
      payload:{imageIds:[ids[1],ids[0]]}});
    expect(reorder.statusCode,reorder.body).toBe(200);
    expect(await read(reader.cookie)).toContainEqual(expect.objectContaining({sku:'HH12-PHOTO-A',primaryImageId:ids[1]}));
    await db.updateTable('products').set({active:false}).where('id','=',products[0]!).execute();
    expect(await read(reader.cookie)).toHaveLength(1);
    expect((await get(withImages+'&businessStatus=inactive',reader.cookie)).statusCode).toBe(403);
    expect((await get('/api/v1/product-images/'+ids[1],reader.cookie)).statusCode).toBe(404);
    expect(await read(owner.cookie,withImages+'&businessStatus=inactive')).toContainEqual(
      expect.objectContaining({sku:'HH12-PHOTO-A',primaryImageId:ids[1]}));
  } finally { put.mockRestore(); }
});

it('AC32 accepts five images, zero price and equal thresholds, rejecting invalid changes atomically',async()=>{
  const put=vi.spyOn(storage,'putImage').mockResolvedValue();
  const write=(method:'POST'|'PATCH',url:string,payload:object)=>app.inject({method,url,headers:{cookie:owner.cookie,origin},payload});
  try{
    const category=await add('categories',{name:'Ràng buộc AC32'});
    const unit=await write('POST','/api/v1/units',{name:'Chai AC32'});
    const images:string[]=[];
    for(let i=0;i<6;i++){
      const response=await app.inject({method:'POST',url:'/api/v1/product-image-uploads',
        headers:{origin,cookie:owner.cookie,'content-type':'application/octet-stream'},payload:testPng(i)});
      expect(response.statusCode,response.body).toBe(201);
      images.push(response.json().id);
    }
    const input={name:'SKU AC32',categoryId:category.id,baseUnitId:unit.json().id,salePriceVnd:0,minStock:5,maxStock:5};
    const saved=await write('POST','/api/v1/products',{...input,imageIds:images.slice(0,5)});
    expect(saved.statusCode,saved.body).toBe(201);
    expect(saved.json()).toMatchObject({minStock:5,maxStock:5});
    const storedPrice=await db.selectFrom('products').select('sale_price_vnd').where('id','=',saved.json().id).executeTakeFirstOrThrow();
    expect(storedPrice.sale_price_vnd).toBe('0');
    const path='/api/v1/products/'+saved.json().id;
    for(const value of [{imageIds:images},{salePriceVnd:-1},{minStock:-1},{maxStock:-1},{minStock:5,maxStock:4}]){
      expect((await write('PATCH',path,{...value,name:'Không được lưu AC32'})).statusCode).toBe(422);
    }
    const after=(await get('/api/v1/product-catalog?q='+saved.json().sku,owner.cookie)).json().items[0].skus[0];
    expect(after).toMatchObject({name:input.name,salePrice:0,minStock:5,maxStock:5});
    expect((await get(path+'/images',owner.cookie)).json().map((row:{id:string})=>row.id)).toEqual(images.slice(0,5));
  }finally{put.mockRestore();}
});

it('HH38 changes one SKU or its entire group with rights, renewed confirmation, audit and valid receiving',async()=>{
  const category=await add('categories',{name:'Trạng thái HH38'});
  const writer=await account('STAFF','product.view','product.edit');
  const buyer=await account('STAFF','purchase.view','purchase.create');
  const reader=await account('STAFF','product.view');
  const write=(method:'POST'|'PATCH',url:string,user:typeof owner,payload:object,from=origin)=>
    app.inject({method,url,headers:{origin:from,cookie:user.cookie},payload});
  const unit=await write('POST','/api/v1/units',owner,{name:'Chai HH38'});
  const attr=await write('POST','/api/v1/product-attributes',owner,{name:'Màu HH38'});
  const baseUnitId=unit.json().id;
  const attributeId=attr.json().id;
  const group=await write('POST','/api/v1/product-groups',owner,{name:'Son HH38',categoryId:category.id,
    attributes:[{attributeId,values:['Đỏ','Hồng']}],variants:[
      {sku:'HH38-DO',values:['Đỏ'],baseUnitId,salePriceVnd:10000},
      {sku:'HH38-HONG',values:['Hồng'],baseUnitId,salePriceVnd:20000},
    ]});
  expect(group.statusCode,group.body).toBe(201);
  const rows=await db.selectFrom('products').select(['id','sku','product_group_id']).where('sku','in',['HH38-DO','HH38-HONG'])
    .orderBy('sku').execute();
  const [red,pink]=rows;
  const target='/api/v1/product-business-status/sku/'+red!.id;
  const whole='/api/v1/product-business-status/group/'+red!.product_group_id;
  const preview=async(url:string,user=owner,active=false)=>{
    const rsp=await get(url+'?active='+active,user.cookie);
    expect(rsp.statusCode,rsp.body).toBe(200);
    return rsp.json();
  };
  const change=(url:string,version:string,active:boolean,user=owner)=>
    write('PATCH',url,user,{version,active,confirmed:true});
  const receipt=()=> write('POST','/api/v1/purchase-receipts',owner,{supplier:'NCC HH38',lines:[
    {productId:red!.id,quantity:3,unitPriceMinor:'2500'},
  ]});
  const complete=(id:string)=>write('POST','/api/v1/purchase-receipts/'+id+'/complete',owner,{});
  const opened=await receipt();
  expect(opened.statusCode,opened.body).toBe(201);

  expect((await get(target+'?active=false',reader.cookie)).statusCode).toBe(403);
  expect((await get(target+'?active=false')).statusCode).toBe(401);
  const groupBefore=await preview(whole,writer);
  const one=await preview(target,writer);
  expect(one.skus.map((row:{sku:string})=>row.sku)).toEqual([red!.sku]);
  expect((await write('PATCH',target,writer,{version:one.version,active:false,confirmed:false})).statusCode).toBe(422);
  expect((await write('PATCH',target,writer,{version:one.version,active:false,confirmed:true},'http://localhost:5174')).statusCode).toBe(403);
  const concurrent=await Promise.all([change(target,one.version,false,writer),change(target,one.version,false,writer)]);
  expect(concurrent.map(r=>r.statusCode).sort()).toEqual([200,409]);
  expect((await change(whole,groupBefore.version,false,writer)).statusCode).toBe(409);
  expect((await get(whole+'?active=true',writer.cookie)).statusCode).toBe(403);
  expect((await get(target+'?active=false',writer.cookie)).statusCode).toBe(404);
  expect((await get('/api/v1/products?q=HH38-DO',owner.cookie)).json()).toEqual([]);
  expect((await get('/api/v1/product-catalog?q=HH38-DO',owner.cookie)).json().totalSkus).toBe(0);

  const picker='/api/v1/products?q=HH38-DO&usage=receiving';
  const visible=await get(picker,buyer.cookie);
  expect(visible.statusCode,visible.body).toBe(200);
  expect(visible.json()).toEqual([{id:red!.id,sku:red!.sku,name:'Son HH38 — Đỏ',baseUnit:{id:baseUnitId,name:'Chai HH38'},active:false}]);
  expect((await get(picker,reader.cookie)).statusCode).toBe(403);
  expect((await get('/api/v1/products/'+red!.id+'/receiving-units',buyer.cookie)).statusCode).toBe(200);
  const completed=await complete(opened.json().id);
  expect(completed.statusCode,completed.body).toBe(200);
  const second=await receipt();
  expect(second.statusCode,second.body).toBe(201);
  const snapshot=(await get('/api/v1/purchase-receipts/'+opened.json().id,owner.cookie)).json();
  const inventory=await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',red!.id).executeTakeFirstOrThrow();
  expect(inventory.on_hand).toBe(3);
  const next=await preview(whole,writer);
  expect(next.skus.map((row:{sku:string})=>row.sku)).toEqual([pink!.sku]);
  expect((await change(whole,next.version,false,writer)).json()).toEqual({updatedSkus:1});
  const reactivate=await preview(whole,owner,true);
  expect(reactivate.skus).toHaveLength(2);
  expect((await change(whole,reactivate.version,true,writer)).statusCode).toBe(403);
  expect((await change(whole,reactivate.version,true)).json()).toEqual({updatedSkus:2});
  expect((await get('/api/v1/product-catalog?q=HH38-',owner.cookie)).json().totalSkus).toBe(2);
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',red!.id).executeTakeFirstOrThrow()).on_hand).toBe(3);
  expect((await db.selectFrom('products').select('sale_price_vnd').where('id','=',red!.id).executeTakeFirstOrThrow()).sale_price_vnd).toBe('10000');
  expect((await get('/api/v1/purchase-receipts/'+opened.json().id,owner.cookie)).json()).toEqual(snapshot);
  const audits=await db.selectFrom('audit_logs').select(['entity_id','details']).where('action','=','product.business_status')
    .where('entity_id','in',[red!.id,pink!.id]).execute();
  expect(audits).toHaveLength(4);
  expect(audits).toContainEqual(expect.objectContaining({entity_id:red!.id,
    details:expect.objectContaining({before:true,after:false,scope:'sku'})}));
  expect(audits).toContainEqual(expect.objectContaining({entity_id:pink!.id,
    details:expect.objectContaining({before:false,after:true,scope:'group'})}));
});

it('HH39 constrains the selection to one catalog page, skips unchanged SKUs and rolls back every row on error',async()=>{
  const token='HH39-'+randomUUID().slice(0,8).toUpperCase();
  const ids=(await db.insertInto('products').values(Array.from({length:12},(_,i)=>({
    sku:token+'-'+i,name:token+' '+i,active:i!==1,
    created_at:new Date(Date.UTC(2026,0,1,0,0,i)),
  }))).returning(['id','sku','active']).execute()).sort((a,b)=>a.sku.localeCompare(b.sku));
  const by=(i:number)=>ids.find(row=>row.sku===token+'-'+i)!;
  const [outside,stopped,a,b]=[by(0),by(1),by(10),by(11)];
  const base='/api/v1/product-business-status/bulk';
  const low=await account('STAFF','product.view','product.edit');
  const reader=await account('STAFF','product.view');
  const getAll=async()=>db.selectFrom('products').select(['id','active']).where('sku','like',token+'-%').orderBy('id').execute();
  const send=(method:'POST'|'PATCH',url:string,payload:object,user=owner,from=origin)=>
    app.inject({method,url,headers:{origin:from,cookie:user.cookie},payload});
  const filter={q:token,page:'1',pageSize:'10',businessStatus:'all'};
  const input={active:false,ids:[a.id,b.id],pageQuery:filter};
  expect((await send('POST',base+'/preview',{...input,ids:[a.id,outside.id]})).statusCode).toBe(409);
  expect((await send('POST',base+'/preview',{...input,ids:[a.id,b.id],pageQuery:{...filter,page:'2'}})).statusCode).toBe(409);
  expect((await send('POST',base+'/preview',{...input,ids:[a.id,a.id]})).statusCode).toBe(422);
  expect((await send('POST',base+'/preview',{...input,ids:Array.from({length:101},()=>randomUUID())})).statusCode).toBe(422);
  expect((await send('POST',base+'/preview',input,reader)).statusCode).toBe(403);
  expect((await send('POST',base+'/preview',input,low)).statusCode).toBe(403);
  expect((await send('POST',base+'/preview',{...input,active:true,pageQuery:{...filter,businessStatus:'active'}},low)).statusCode).toBe(403);
  const review=await send('POST',base+'/preview',input);
  expect(review.statusCode,review.body).toBe(200);
  expect(review.json()).toMatchObject({updatedSkus:2,skippedSkus:0});
  const version=review.json().version;
  expect((await send('PATCH',base,{...input,version,confirmed:false})).statusCode).toBe(422);
  expect((await send('PATCH',base,{...input,version,confirmed:true},owner,'http://localhost:5174')).statusCode).toBe(403);
  expect((await send('PATCH',base,{...input,ids:[a.id],version,confirmed:true})).statusCode).toBe(409);

  const before=await getAll();
  await sql`alter table audit_logs add constraint hh39_test_audit_reject
    check (action <> 'product.business_status' or entity_id <> ${sql.lit(b.id)}::uuid)`.execute(db);
  try{
    expect((await send('PATCH',base,{...input,version,confirmed:true})).statusCode).toBe(500);
    expect(await getAll()).toEqual(before);
    expect(await db.selectFrom('audit_logs').select('id').where('action','=','product.business_status')
      .where('entity_id','in',[a.id,b.id]).execute()).toEqual([]);
  }finally{await sql`alter table audit_logs drop constraint hh39_test_audit_reject`.execute(db);}

  const concurrent=await Promise.all([1,2].map(()=>send('PATCH',base,{...input,version,confirmed:true})));
  expect(concurrent.map(row=>row.statusCode).sort()).toEqual([200,409]);
  expect(concurrent.find(row=>row.statusCode===200)?.json()).toEqual({updatedSkus:2,skippedSkus:0});
  const after=await getAll();
  expect(after).toEqual(before.map(row=>[a.id,b.id].includes(row.id)?{...row,active:false}:row));
  const mixed={active:true,ids:[a.id,b.id,stopped.id,outside.id],pageQuery:{...filter,pageSize:'20'}};
  const mixedReview=await send('POST',base+'/preview',mixed);
  expect(mixedReview.statusCode,mixedReview.body).toBe(200);
  expect(mixedReview.json()).toMatchObject({updatedSkus:3,skippedSkus:1});
  expect((await send('PATCH',base,{...mixed,version:mixedReview.json().version,confirmed:true})).json())
    .toEqual({updatedSkus:3,skippedSkus:1});
  expect((await getAll()).every(row=>row.active)).toBe(true);
  expect(await db.selectFrom('audit_logs').select('id').where('action','=','product.business_status')
    .where('entity_id','=',outside.id).execute()).toEqual([]);
  const changes=await db.selectFrom('audit_logs').select('details').where('action','=','product.business_status')
    .where('entity_id','in',[a.id,b.id,stopped.id]).execute();
  expect(changes).toHaveLength(5);
  expect(changes.every(row=>(row.details as {scope?:string}).scope==='bulk')).toBe(true);
});

it('HH40 exports all matching SKUs in saved column order, respects rights and audits each successful file',async()=>{
  const tag='HH40-'+randomUUID().slice(0,8).toUpperCase();
  await db.insertInto('products').values(Array.from({length:12},(_,i)=>({
    sku:tag+'-'+i,name:i===0?'=2+2 '+tag:tag+' '+i,barcode:i===0?'0000123':null,sale_price_vnd:String(i*100),
    created_at:new Date(Date.UTC(2026,0,1,18,0,i)),
  }))).execute();
  await db.insertInto('products').values({sku:tag+'-INACTIVE',name:'Stopped '+tag,active:false,sale_price_vnd:'99999'}).execute();
  const reader=await account('STAFF','product.view');
  const blocked=await account('STAFF','purchase.view','purchase.create');
  const prefs=(user:typeof owner)=>app.inject({method:'PUT',url:'/api/v1/product-list-columns',headers:{cookie:user.cookie,origin},
    payload:{columns:['name','salePrice','barcode','sku','createdAt']}});
  expect((await prefs(owner)).statusCode).toBe(200);
  expect((await prefs(reader)).statusCode).toBe(200);
  const exportPath='/api/v1/product-catalog/export';
  const base={format:'csv',filters:{q:tag,page:'2',pageSize:'10'}};
  const send=(payload:object,user=owner,source=origin)=>app.inject({method:'POST',url:exportPath,headers:{cookie:user.cookie,origin:source},payload});
  expect((await send(base,blocked)).statusCode).toBe(403);
  expect((await send(base,owner,'http://localhost:5174')).statusCode).toBe(403);
  expect((await send({...base,filters:{...base.filters,businessStatus:'all'}},reader)).statusCode).toBe(403);
  expect((await send({...base,filters:{q:'MISSING-'+tag}})).json().code).toBe('EXPORT_EMPTY');
  const csv=await send(base);
  expect(csv.statusCode,csv.body).toBe(200);
  expect(csv.headers['content-disposition']).toMatch(/attachment; filename="HangHoa_TongQuan_\d{8}-\d{4}\.csv"/);
  expect(csv.headers['cache-control']).toBe('no-store');
  expect(csv.body.startsWith('\ufeff"Tên hàng","Giá bán","Mã vạch","Mã hàng","Thời gian tạo"\r\n')).toBe(true);
  expect(csv.body.trimEnd().split('\r\n')).toHaveLength(13);
  expect(csv.body).toContain('"\'=2+2 '+tag+'",0,"0000123","'+tag+'-0","2026-01-02 01:00"');
  expect(csv.body).not.toContain('INACTIVE');
  const limited=await send(base,reader);
  expect(limited.statusCode,limited.body).toBe(200);
  expect(limited.body.startsWith('\ufeff"Tên hàng","Mã vạch","Mã hàng","Thời gian tạo"')).toBe(true);
  expect(limited.body).not.toContain('Giá bán');
  const xlsx=await send({...base,format:'xlsx'});
  expect(xlsx.statusCode).toBe(200);
  expect(xlsx.rawPayload.readUInt32LE(0)).toBe(0x04034b50);
  expect(xlsx.headers['content-type']).toContain('spreadsheetml.sheet');
  const audits=await db.selectFrom('audit_logs').select(['actor_id','details']).where('action','=','product.catalog_export').execute();
  expect(audits).toHaveLength(3);
  expect(audits).toContainEqual(expect.objectContaining({details:expect.objectContaining({format:'xlsx',rowCount:12,filters:expect.objectContaining({q:tag})})}));
});

it('HH40 rejects over 50,000 matching rows without producing a file or audit',async()=>{
  await sql`insert into products (sku,name) select 'HH40-LIMIT-' || i, 'HH40-LIMIT' from generate_series(1,50001) i`.execute(db);
  try{
    const auditBefore=await db.selectFrom('audit_logs').select('id').where('action','=','product.catalog_export').execute();
    const response=await app.inject({method:'POST',url:'/api/v1/product-catalog/export',headers:{origin,cookie:owner.cookie},
      payload:{format:'xlsx',filters:{q:'HH40-LIMIT'}}});
    expect(response.statusCode,response.body).toBe(422);
    expect(response.json().code).toBe('EXPORT_ROW_LIMIT');
    expect(response.headers).not.toHaveProperty('content-disposition');
    expect(await db.selectFrom('audit_logs').select('id').where('action','=','product.catalog_export').execute()).toHaveLength(auditBefore.length);
  }finally{await db.deleteFrom('products').where('sku','like','HH40-LIMIT-%').execute();}
});

it('HH37 guards deletion, rolls back invalid writes and cleans SKU metadata, images and an empty group',async()=>{
  const warehouse=await db.selectFrom('warehouses').select('id').where('active','=',true).executeTakeFirstOrThrow();
  const unit=await db.insertInto('units').values({name:'Chai xóa thử',normalized_name:'chai xóa thử'}).returning('id').executeTakeFirstOrThrow();
  const group=await db.insertInto('product_groups').values({name:'Nhóm xóa thử'}).returning('id').executeTakeFirstOrThrow();
  const [a,b]=await db.insertInto('products').values(['A','B'].map(letter=>({
    sku:'HH37-DELETE-'+letter,name:'SKU xóa '+letter,product_group_id:group.id,base_unit_id:unit.id,sale_price_vnd:'12000',
  }))).returning(['id','sku']).execute();
  const first=a!,last=b!;
  const staff=await account('STAFF','product.view','product.edit','product.inactive.view');
  const userId=(await db.selectFrom('users').select('id').where('role','=','ADMIN').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_favorites').values({user_id:userId,product_id:first.id}).execute();
  await db.insertInto('stock_balances').values({warehouse_id:warehouse.id,product_id:first.id,on_hand:0}).execute();
  const list=await db.insertInto('sale_price_lists').values({name:'Bảng xóa thử',starts_at:new Date('2026-12-01T00:00:00Z'),
    ends_at:new Date('2027-01-01T00:00:00Z'),created_by:userId}).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('sale_price_overrides').values({price_list_id:list.id,product_id:first.id,unit_id:unit.id,price_vnd:'10'}).execute();
  const photoId=randomUUID(),photoKey='product-images/'+photoId;
  await db.insertInto('product_images').values({id:photoId,product_id:first.id,uploaded_by:userId,position:0,ready:true,
    expires_at:null,object_key:photoKey,content_type:'image/png',byte_size:90}).execute();
  const base='/api/v1/products/';
  const check=(id:string)=>get(base+id+'/delete-check',owner.cookie);
  const del=(id:string,payload:object,user=owner,from=origin)=>app.inject({
    method:'DELETE',url:base+id,headers:{cookie:user.cookie,origin:from},payload,
  });
  const read=await check(first.id);
  expect(read.statusCode,read.body).toBe(200);
  expect(read.json()).toMatchObject({sku:first.sku,reasons:[],version:expect.any(String)});
  const input={confirmed:true,version:read.json().version,typedSku:first.sku};
  expect((await get(base+first.id+'/delete-check')).statusCode).toBe(401);
  expect((await get(base+first.id+'/delete-check',staff.cookie)).statusCode).toBe(403);
  expect((await del(first.id,input,staff)).statusCode).toBe(403);
  expect((await del(first.id,input,owner,'http://localhost:5174')).statusCode).toBe(403);
  expect((await del(first.id,{...input,confirmed:false})).statusCode).toBe(422);
  expect((await del(first.id,{...input,typedSku:last.sku})).json().code).toBe('PRODUCT_DELETE_SKU_MISMATCH');
  await db.updateTable('products').set({name:'Tên đổi sau xem trước'}).where('id','=',first.id).execute();
  expect((await del(first.id,input)).json().code).toBe('PRODUCT_DELETE_CHANGED');
  const fresh={...input,version:(await check(first.id)).json().version};

  await sql`create table hh37_extra_reference (product_id uuid primary key references products(id))`.execute(db);
  try{
    await sql`insert into hh37_extra_reference(product_id) values (${first.id}::uuid)`.execute(db);
    expect((await del(first.id,fresh)).json().code).toBe('PRODUCT_DELETE_REFERENCED');
    expect((await db.selectFrom('product_images').select('product_id').where('id','=',photoId).executeTakeFirstOrThrow()).product_id).toBe(first.id);
    for(const table of ['product_favorites','sale_price_overrides','stock_balances'] as const){
      expect(await db.selectFrom(table).select('product_id').where('product_id','=',first.id).execute()).toHaveLength(1);
    }
  }finally{await sql`drop table hh37_extra_reference`.execute(db);}

  const removed=await del(first.id,fresh);
  expect(removed.statusCode,removed.body).toBe(204);
  expect((await check(first.id)).statusCode).toBe(404);
  expect(await db.selectFrom('product_groups').select('id').where('id','=',group.id).execute()).toHaveLength(1);
  for(const table of ['product_favorites','sale_price_overrides','product_units','stock_balances'] as const){
    expect(await db.selectFrom(table).select('product_id').where('product_id','=',first.id).execute()).toEqual([]);
  }
  expect(await db.selectFrom('product_images').select(['product_id','ready','expires_at']).where('id','=',photoId).executeTakeFirst())
    .toMatchObject({product_id:null,ready:false,expires_at:expect.any(Date)});
  const remove=vi.spyOn(storage,'removeImage').mockResolvedValue();
  try{
    for(let i=0;i<20&&!remove.mock.calls.some(([key])=>key===photoKey);i++)if(!await cleanProductImage(db,storage))break;
    expect(remove).toHaveBeenCalledWith(photoKey);
    expect(await db.selectFrom('product_images').select('id').where('id','=',photoId).execute()).toEqual([]);
  }finally{remove.mockRestore();}
  const lastInput={confirmed:true,typedSku:last.sku,version:(await check(last.id)).json().version};
  const attempts=await Promise.all([del(last.id,lastInput),del(last.id,lastInput)]);
  expect(attempts.map(res=>res.statusCode).sort()).toEqual([204,404]);
  expect(await db.selectFrom('product_groups').select('id').where('id','=',group.id).execute()).toEqual([]);
  const audit=await db.selectFrom('audit_logs').select(['entity_id','details']).where('action','=','product.delete')
    .where('entity_id','in',[first.id,last.id]).execute();
  expect(audit).toHaveLength(2);
  expect(audit).toContainEqual(expect.objectContaining({entity_id:first.id,details:expect.objectContaining({
    skuSnapshot:expect.objectContaining({sku:first.sku,name:'Tên đổi sau xem trước',sale_price_vnd:'12000'}),imageIds:[photoId],deletedGroupId:null,
  })}));
  expect(audit).toContainEqual(expect.objectContaining({entity_id:last.id,details:expect.objectContaining({deletedGroupId:group.id})}));
});

it('HH37 blocks draft or completed references, zero-ending movement history and nonzero balances',async()=>{
  const warehouse=await db.selectFrom('warehouses').select('id').where('active','=',true).executeTakeFirstOrThrow();
  const unit=await db.insertInto('units').values({name:'Đơn vị điều kiện xóa',normalized_name:'đơn vị điều kiện xóa'}).returning('id').executeTakeFirstOrThrow();
  const [drafted,moved,stock]=await db.insertInto('products').values([
    {sku:'HH37-DRAFT',name:'Hàng có phiếu nháp',base_unit_id:unit.id},
    {sku:'HH37-MOVEMENT',name:'Hàng từng có biến động',base_unit_id:unit.id},
    {sku:'HH37-STOCK',name:'Hàng còn tồn',base_unit_id:unit.id},
  ]).returning(['id','sku']).execute();
  const draft=await app.inject({method:'POST',url:'/api/v1/purchase-receipts',headers:{cookie:owner.cookie,origin},
    payload:{supplier:'NCC HH37',lines:[{productId:drafted!.id,quantity:1,unitPriceMinor:'100'}]}});
  expect(draft.statusCode,draft.body).toBe(201);
  await db.insertInto('stock_balances').values([
    {warehouse_id:warehouse.id,product_id:moved!.id,on_hand:0,version:1},
    {warehouse_id:warehouse.id,product_id:stock!.id,on_hand:1},
  ]).execute();
  await db.insertInto('stock_movements').values({warehouse_id:warehouse.id,product_id:moved!.id,kind:'STOCKTAKE',
    document_type:'STOCKTAKE',document_id:randomUUID(),line_id:randomUUID(),balance_version:1,receipt_line_id:null,
    source_movement_id:null,delta:0,quantity_before:0,quantity_after:0,occurred_at:new Date()}).execute();
  for(const [row,reason] of [[drafted,'HAS_DOCUMENTS'],[moved,'HAS_MOVEMENTS'],[stock,'NONZERO_STOCK']] as const){
    const path='/api/v1/products/'+row!.id;
    expect((await get(path+'/delete-check',owner.cookie)).json()).toMatchObject({version:null,reasons:[reason]});
    const blocked=await app.inject({method:'DELETE',url:path,headers:{cookie:owner.cookie,origin},
      payload:{confirmed:true,typedSku:row!.sku,version:'0'.repeat(64)}});
    expect(blocked.statusCode,blocked.body).toBe(409);
    expect(blocked.json().detail).toContain('Ngừng kinh doanh');
    expect(await db.selectFrom('products').select('id').where('id','=',row!.id).execute()).toHaveLength(1);
  }
  const complete=await app.inject({method:'POST',url:'/api/v1/purchase-receipts/'+draft.json().id+'/complete',headers:{cookie:owner.cookie,origin}});
  expect(complete.statusCode,complete.body).toBe(200);
  expect((await get('/api/v1/products/'+drafted!.id+'/delete-check',owner.cookie)).json().reasons)
    .toEqual(expect.arrayContaining(['HAS_DOCUMENTS','HAS_MOVEMENTS','NONZERO_STOCK']));
});


it('SGO032 patches one variant over HTTP and exposes the updated value under the same catalog ID', async () => {
  const category = await add('categories', { name: 'SGO032 Danh mục' });
  const send = (method: 'POST' | 'PATCH', url: string, user: typeof owner, payload: object) =>
    app.inject({ method, url, headers: { origin, cookie: user.cookie }, payload });
  const unit = await send('POST', '/api/v1/units', owner, { name: 'SGO032 Tuýp' });
  expect(unit.statusCode).toBe(201);
  const attribute = await send('POST', '/api/v1/product-attributes', owner, { name: 'SGO032 Màu' });
  expect(attribute.statusCode).toBe(201);
  const attributeId: string = attribute.json().id;
  const created = await send('POST', '/api/v1/product-groups', owner, {
    name: 'SGO032 Son thử', categoryId: category.id,
    attributes: [{ attributeId, values: ['Đỏ', 'Cam'] }],
    variants: [
      { sku: 'SGO032-DO', values: ['Đỏ'], baseUnitId: unit.json().id, barcode: '00893032', salePriceVnd: 50000 },
      { sku: 'SGO032-CAM', values: ['Cam'], baseUnitId: unit.json().id, salePriceVnd: 60000 },
    ],
  });
  expect(created.statusCode, created.body).toBe(201);
  const { id } = await db.selectFrom('products').select('id').where('sku', '=', 'SGO032-DO').executeTakeFirstOrThrow();
  const url = '/api/v1/products/' + id;
  const payload = (value: string) => ({ variantValues: [{ attributeId, expectedValue: 'Đỏ', value }] });
  const viewer = await account('STAFF', 'product.view');
  expect((await send('PATCH', url, viewer, payload('Hồng'))).statusCode).toBe(403);
  const duplicate = await send('PATCH', url, editor, payload('CAM'));
  expect(duplicate.statusCode).toBe(409);
  expect(duplicate.json()).toMatchObject({ code: 'VARIANT_DUPLICATE' });
  const renamed = await send('PATCH', url, editor, payload('Hồng'));
  expect(renamed.statusCode, renamed.body).toBe(200);
  expect(renamed.json()).toMatchObject({ id, sku: 'SGO032-DO', barcode: '00893032', onHand: 0 });
  expect(renamed.json()).not.toHaveProperty('salePrice');
  const stale = await send('PATCH', url, editor, payload('Tím'));
  expect(stale.statusCode).toBe(409);
  expect(stale.json()).toMatchObject({ code: 'VARIANT_CHANGED' });
  const listing = await get('/api/v1/product-catalog?q=SGO032', owner.cookie);
  expect(listing.statusCode).toBe(200);
  expect(listing.json()).toMatchObject({ totalGroups: 1, totalSkus: 2, items: [{
    skus: expect.arrayContaining([
      expect.objectContaining({ id, sku: 'SGO032-DO', salePrice: 50000, attributes: [{ id: attributeId, name: 'SGO032 Màu', value: 'Hồng' }] }),
      expect.objectContaining({ sku: 'SGO032-CAM', salePrice: 60000, attributes: [{ id: attributeId, name: 'SGO032 Màu', value: 'Cam' }] }),
    ]),
  }] });
});


it('SGO037–066 preserves stock and receipt snapshots when catalog labels change or unused rows are deleted', async () => {
  const cat = await add('categories', { name: 'S37 Nhóm thử' });
  const unused = await add('categories', { name: 'S37 Nhóm chưa dùng' });
  const brand = await add('brands', { name: 'S37 Hãng thử' });
  const a = await add('locations', { name: 'S37 Kệ A' });
  const b = await add('locations', { name: 'S37 Kệ B' });
  const write = (method: 'POST' | 'PATCH', url: string, payload: object) =>
    app.inject({ method, url, headers: { cookie: owner.cookie, origin }, payload });
  const unit = await write('POST', '/api/v1/units', { name: 'S37 Hộp' });
  const pack = await write('POST', '/api/v1/units', { name: 'S39 Lốc' });
  expect(unit.statusCode).toBe(201);
  expect(pack.statusCode).toBe(201);
  const created = await write('POST', '/api/v1/products', { sku: 'SGO37-HH', name: 'Hàng thử SGO37',
    categoryId: cat.id, brandId: brand.id, locationIds: [a.id, b.id], baseUnitId: unit.json().id, salePriceVnd: 7000,
    unitSetup: { conversions: [{ unitId: pack.json().id, factor: 6, salePriceVnd: 39000 }] } });
  expect(created.statusCode, created.body).toBe(201);
  const id: string = created.json().id;
  const receipt = await write('POST', '/api/v1/purchase-receipts', { supplier: 'Nhà cung cấp thử S37',
    lines: [{ productId: id, quantity: 3, unitPriceMinor: '15000' }] });
  expect(receipt.statusCode, receipt.body).toBe(201);
  const receiptUrl = '/api/v1/purchase-receipts/' + receipt.json().id;
  const done = await write('POST', receiptUrl + '/complete', {});
  expect(done.statusCode, done.body).toBe(200);
  const snapshot = (await get(receiptUrl, owner.cookie)).json();
  const before = await db.selectFrom('stock_balances').selectAll().where('product_id', '=', id).execute();
  expect(before).toHaveLength(1);
  expect(before[0]).toMatchObject({ on_hand: 3 });
  const unitRows = () => db.selectFrom('product_units').selectAll().where('product_id', '=', id).orderBy('unit_id').execute();
  const unitsBefore = await unitRows();
  const movements = () => db.selectFrom('stock_movements').selectAll().where('product_id', '=', id).orderBy('id').execute();
  const movementsBefore = await movements();
  expect(unitsBefore).toHaveLength(2);
  expect(unitsBefore).toContainEqual(expect.objectContaining({ unit_id: pack.json().id, factor: 6, sale_price_vnd: '39000' }));
  expect((await mutation('PATCH', 'brands/' + brand.id, owner, { name: 'S37 Hãng đổi tên' })).statusCode).toBe(200);
  expect((await mutation('PATCH', 'locations/' + a.id, owner, { name: 'S37 Kệ đổi tên' })).statusCode).toBe(200);
  expect((await mutation('DELETE', 'categories/' + unused.id, owner)).statusCode).toBe(204);
  for (const [kind, row] of [['categories', cat], ['brands', brand], ['locations', a], ['locations', b]] as const) {
    expect((await mutation('DELETE', kind + '/' + row.id, owner)).json().code).toBe('CATALOG_IN_USE');
  }
  expect(await db.selectFrom('stock_balances').selectAll().where('product_id', '=', id).execute()).toEqual(before);
  expect((await get(receiptUrl, owner.cookie)).json()).toEqual(snapshot);
  const listing = (await get('/api/v1/product-catalog?q=SGO37-HH', owner.cookie)).json();
  expect(listing).toMatchObject({ items: [{ skus: [{ id, categoryId: cat.id, brandId: brand.id,
    brand: 'S37 Hãng đổi tên', locationIds: expect.arrayContaining([a.id, b.id]), salePrice: 7000, onHand: 3 }] }] });
  expect(await unitRows()).toEqual(unitsBefore);
  expect(await movements()).toEqual(movementsBefore);
});


it('SGO X02/X03/X07/X09 races normalized creates, blocks a cycle and records audits without changing historical stock', async () => {
  const parent = await add('categories', { name: 'S39 Nhóm cha' });
  const child = await add('categories', { name: 'S39 Nhóm con', parentId: parent.id });
  const warehouse = await db.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirstOrThrow();
  const product = await db.insertInto('products').values({ sku: 'S39-OPENING', name: 'SKU tồn âm thử', category_id: child.id })
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values({ product_id: product.id, warehouse_id: warehouse.id,
    on_hand: -3, avg_cost: '100000.000000' }).execute();
  const snapshot = () => db.selectFrom('stock_balances').selectAll().where('product_id', '=', product.id).executeTakeFirstOrThrow();
  const historical = await snapshot();
  const request = (name: string) => mutation('POST', 'brands', owner, { name });
  const both = await Promise.all([request('  S39 Hãng   thử  '), request('s39 HÃNG THỬ')]);
  expect(both.map(result => result.statusCode).sort()).toEqual([201, 409]);
  const failed = both.find(result => result.statusCode === 409)!;
  expect(failed.json()).toMatchObject({ code: 'CATALOG_DUPLICATE' });
  const brand = both.find(result => result.statusCode === 201)!.json<Row>();
  const tree = () => db.selectFrom('categories').selectAll().where('id', 'in', [parent.id, child.id]).orderBy('id').execute();
  const before = await tree();
  const cycle = await mutation('PATCH', 'categories/' + parent.id, owner, { name: parent.name, parentId: child.id });
  expect(cycle.json()).toMatchObject({ code: 'CATEGORY_CYCLE' });
  expect(await tree()).toEqual(before);
  expect((await mutation('DELETE', 'categories/' + child.id, owner)).json()).toMatchObject({ code: 'CATALOG_IN_USE' });
  expect(await tree()).toEqual(before);
  const rename = await mutation('PATCH', 'brands/' + brand.id, owner, { name: 'S39 Hãng mới' });
  expect(rename.json()).toMatchObject({ id: brand.id });
  expect((await mutation('DELETE', 'brands/' + brand.id, owner)).statusCode).toBe(204);
  const events = await db.selectFrom('audit_logs').select(['action', 'actor_id', 'created_at', 'details'])
    .where('entity_id', '=', brand.id).execute();
  expect(events).toEqual(expect.arrayContaining([
    expect.objectContaining({ action: 'brand.create', actor_id: owner.id, created_at: expect.any(Date),
      details: { before: null, after: { id: brand.id, name: brand.name } } }),
    expect.objectContaining({ action: 'brand.update', actor_id: owner.id, created_at: expect.any(Date),
      details: { before: { id: brand.id, name: brand.name }, after: { id: brand.id, name: 'S39 Hãng mới' } } }),
    expect.objectContaining({ action: 'brand.delete', actor_id: owner.id, created_at: expect.any(Date),
      details: { before: { id: brand.id, name: 'S39 Hãng mới' }, after: null } }),
  ]));
  expect(events).toHaveLength(3);
  expect((await get(settings + '/categories', owner.cookie)).statusCode).toBe(200);
  expect(await snapshot()).toEqual(historical);
  expect(await db.selectFrom('stock_movements').select('id').where('product_id', '=', product.id).execute()).toEqual([]);
});
