import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addProductVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addProductNotes } from '../../apps/server/migrations/006-product-notes.js';
import { up as addProductFavorites } from '../../apps/server/migrations/007-product-favorites.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as addCatalog } from '../../apps/server/migrations/011-catalog-master-data.js';
import { readProductNotes } from '../../apps/server/src/modules/catalog/product-notes.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import { listProducts } from '../../apps/server/src/modules/catalog/service.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'product_catalog_' + randomUUID().replaceAll('-', '');
const actorId = randomUUID();
const legacyId = randomUUID();
const groupId = randomUUID();
const stockedId = randomUUID();
const emptyId = randomUUID();
const archivedId = randomUUID();

let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await initial(db);
  await db.transaction().execute(addPermissions);
  await addBaseUnits(db);

  await db.insertInto('products').values({ id: legacyId, sku: 'CU-001', name: 'Hàng cũ' }).execute();
  const warehouse = await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' })
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse.id, product_id: legacyId, on_hand: 12 }).execute();

  await db.transaction().execute(addProductGroups);
  await db.insertInto('product_groups').values({ id: groupId, name: 'Son màu', created_at: new Date('2030-01-01T00:00:00Z') }).execute();
  await db.insertInto('products').values([
    { id: stockedId, sku: 'SON-01', name: 'Đỏ dài'.normalize('NFD'), product_group_id: groupId },
    { id: emptyId, sku: 'SON-02', name: 'Cam', product_group_id: groupId },
    { id: archivedId, sku: 'SON-03', name: 'Hồng', product_group_id: groupId, active: false },
    ...Array.from({ length: 20 }, (_, i) => ({ sku: 'DON-' + i, name: 'Hàng đơn ' + i })),
  ]).execute();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse.id, product_id: stockedId, on_hand: 3 }).execute();
  await db.transaction().execute(addProductVariants);
  await addProductNotes(db);
  await addProductFavorites(db);
  await addProductStockThresholds(db);
  await addCatalog(db);
  await db.insertInto('users').values({ id: actorId, issuer: 'test', subject: 'catalog', display_name: 'Catalog', role: 'ADMIN' }).execute();
  await db.updateTable('products').set({ barcode: '001RED' }).where('id', '=', stockedId).execute();
  await db.updateTable('products').set({ barcode: '01red%_\\tail' }).where('id', '=', emptyId).execute();
  await db.updateTable('products').set({ barcode: '009PINK' }).where('id', '=', archivedId).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

describe('product catalog parent pagination', () => {
  it('keeps old SKU identity and balances and retains the flat receipt picker', async () => {
    const legacy = { id: legacyId, name: 'Hàng cũ', sku: 'CU-001', onHand: 12, minStock: 5, maxStock: 999_999_999, baseUnit: null };
    expect(await listProducts(db, 'CU-001')).toEqual([legacy]);
    expect(await readProductNotes(db, legacyId, 'STAFF')).toEqual({ description: '', orderNote: '', invoiceNote: '' });
    const result = await listProductCatalog(db, productCatalogQuery.parse({ q: 'CU-001' }), { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] });
    expect(result.items).toEqual([{ id: legacyId, name: 'Hàng cũ', isGroup: false, skus: [{ ...legacy, starred: false, createdOn: expect.any(String) }] }]);
    expect(await listProducts(db, '001R')).toEqual([]);
    expect((await listProducts(db, 'SON')).map(sku => sku.sku).sort()).toEqual(['SON-01', 'SON-02']);
  });

  it('rejects invalid stock modes and bounds', () => {
    for (const query of [
      { stock: 'other' }, { stock: 'range' }, { stock: 'in', stockFrom: '0' }, { stockTo: '0' },
      { stock: 'range', stockFrom: '1', stockTo: '0' }, ...['', '1.5', '0x10', '1e3', ' 1', '2147483648', '-2147483649', ['1', '2']]
        .map(stockFrom => ({ stock: 'range', stockFrom })),
    ]) expect(productCatalogQuery.safeParse(query).success).toBe(false);
  });

  it.each([
    [' son-01 ', [stockedId]],
    [' 001R ', [stockedId]],
    ['01red', [emptyId]],
    ['001r', []],
    ['%_\\', [emptyId]],
    ['%', [emptyId]],
    ['_', [emptyId]],
    ['\\', [emptyId]],
    ['DO DAI', [stockedId]],
    ['ĐỎ DÀI', [stockedId]],
    ['ĐỎ DÀI'.normalize('NFD'), [stockedId]],
    ['SON MAU', [stockedId, emptyId]],
    ['HANG CU', [legacyId]],
    ['\u0301', []],
    ['009P', []],
  ] as const)('finds literal fragments for %j', async (q, ids) => {
    const result = await listProductCatalog(db, productCatalogQuery.parse({ q, page: '9' }), { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] });
    expect(result.page).toBe(1);
    expect(result.totalSkus).toBe(ids.length);
    expect(result.items.flatMap(item => item.skus.map(sku => sku.id)).sort()).toEqual([...ids].sort());
  });

  it('paginates parent rows, keeps children in the group, and orders deterministically', async () => {
    const first = await listProductCatalog(db, productCatalogQuery.parse({}), { id: actorId, role: 'ADMIN' });
    expect(first).toMatchObject({ page: 1, pageSize: 20, totalGroups: 22, totalSkus: 23 });
    expect(first.items).toHaveLength(20);
    expect(first.items[0]).toMatchObject({ id: groupId, name: 'Son màu', isGroup: true });
    expect(first.items[0]?.skus.map(sku => sku.id).sort()).toEqual([stockedId, emptyId].sort());
    const second = await listProductCatalog(db, productCatalogQuery.parse({ page: '2' }), { id: actorId, role: 'ADMIN' });
    expect(second.items).toHaveLength(2);
    expect([...first.items, ...second.items].map(row => row.id)).toHaveLength(22);
    expect(new Set([...first.items, ...second.items].map(row => row.id)).size).toBe(22);
    const clamped = await listProductCatalog(db, productCatalogQuery.parse({ page: '999', pageSize: '10' }), { id: actorId, role: 'ADMIN' });
    expect(clamped).toMatchObject({ page: 3, pageSize: 10, totalGroups: 22, totalSkus: 23 });
    expect(clamped.items).toHaveLength(2);
  });

  it('matches search and stock on the same SKU and only returns matching children', async () => {
    const matching = await listProductCatalog(db, productCatalogQuery.parse({ q: 'SON-02', stock: 'out' }), { id: actorId, role: 'ADMIN' });
    expect(matching).toMatchObject({ totalGroups: 1, totalSkus: 1 });
    expect(matching.items[0]).toMatchObject({ id: groupId, skus: [{ id: emptyId, onHand: 0 }] });
    const mismatched = await listProductCatalog(db, productCatalogQuery.parse({ q: '001R', stock: 'out', page: '8' }), { id: actorId, role: 'ADMIN' });
    expect(mismatched).toEqual({
      items: [], page: 1, pageSize: 20, totalGroups: 0, totalSkus: 0,
      stockSummary: { byUnit: [], unassignedSkuCount: 0 },
    });
    const byParent = await listProductCatalog(db, productCatalogQuery.parse({ q: 'son mau', stock: 'in' }), { id: actorId, role: 'ADMIN' });
    expect(byParent.items[0]).toMatchObject({ id: groupId, skus: [{ id: stockedId, onHand: 3 }] });
  });

  it('keeps the admin unassigned-unit queue exception when no business status is specified', async () => {
    const query = { q: '009P' };
    expect((await listProductCatalog(db, productCatalogQuery.parse(query), { id: actorId, role: 'ADMIN' })).totalSkus).toBe(0);
    const unassigned = productCatalogQuery.parse({ ...query, unitStatus: 'unassigned' });
    await expect(listProductCatalog(db, unassigned, { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] })).rejects.toMatchObject({ status: 403 });
    const admin = await listProductCatalog(db, unassigned, { id: actorId, role: 'ADMIN' });
    expect(admin.items[0]).toMatchObject({ id: groupId, skus: [{ id: archivedId, baseUnit: null, active: false }] });
  });

  it('returns saved barcode and a zero price for an edited standalone SKU', async () => {
    await db.updateTable('products').set({ barcode: '000STANDALONE', sale_price_vnd: '0' }).where('id', '=', legacyId).execute();
    const result = await listProductCatalog(db, productCatalogQuery.parse({ q: '00STANDALONE' }), { id: actorId, role: 'ADMIN' });
    expect(result.items).toEqual([{
      id: legacyId, name: 'Hàng cũ', isGroup: false, skus: [{
        id: legacyId, sku: 'CU-001', name: 'Hàng cũ', onHand: 12, minStock: 5, maxStock: 999_999_999, baseUnit: null, barcode: '000STANDALONE', salePrice: 0, starred: false, createdOn: expect.any(String),
      }],
    }]);
  });

  it('shows only the saved variant fields and resolves the current attribute name', async () => {
    const attribute = await db.insertInto('product_attributes').values({ name: 'Màu', normalized_name: 'màu' })
      .returning('id').executeTakeFirstOrThrow();
    const unit = await db.insertInto('units').values({ name: 'Thỏi', normalized_name: 'thỏi' })
      .returning('id').executeTakeFirstOrThrow();
    await db.updateTable('products').set({ variant_key: 'fixture', barcode: '001RED', sale_price_vnd: '175000', base_unit_id: unit.id })
      .where('id', '=', stockedId).execute();
    await db.insertInto('product_variant_values').values({ product_id: stockedId, attribute_id: attribute.id, value: 'Đỏ' }).execute();
    await db.updateTable('product_attributes').set({ name: 'Màu son', normalized_name: 'màu son' })
      .where('id', '=', attribute.id).execute();

    const result = await listProductCatalog(db, productCatalogQuery.parse({ q: 'SON-01' }), { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] });
    expect(result.items[0]?.skus).toMatchObject([{
      id: stockedId, onHand: 3, barcode: '001RED', salePrice: 175000,
      attributes: [{ id: attribute.id, name: 'Màu son', value: 'Đỏ' }],
    }]);
  });

  it('applies SKU stock thresholds and inclusive bounds before grouping and paging', async () => {
    const warehouse = await db.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirstOrThrow();
    const group = await db.insertInto('product_groups').values({ name: 'Ngưỡng tồn thử' }).returning('id').executeTakeFirstOrThrow();
    const products = await db.insertInto('products').values([
      { sku: 'THRESHOLD-AT-MIN', name: 'A', product_group_id: group.id, min_stock: 4, max_stock: 10 },
      { sku: 'THRESHOLD-AT-MAX', name: 'B', product_group_id: group.id, min_stock: 0, max_stock: 4 },
      { sku: 'THRESHOLD-ABOVE', name: 'C', product_group_id: group.id, min_stock: 0, max_stock: 3 },
      { sku: 'THRESHOLD-NO-BALANCE', name: 'D', product_group_id: group.id },
    ]).returning(['id', 'sku']).execute();
    await db.insertInto('stock_balances').values(products.slice(0, 3).map(product => ({
      warehouse_id: warehouse.id, product_id: product.id, on_hand: 4,
    }))).execute();

    const list = (stock: string, stockFrom?: string, stockTo?: string, codeName?: string) => listProductCatalog(db,
      productCatalogQuery.parse({ q: 'THRESHOLD-', stock, stockFrom, stockTo, codeName, page: '9', pageSize: '10' }),
      { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] });
    const skus = (page: Awaited<ReturnType<typeof list>>) => page.items.flatMap(item => item.skus.map(sku => sku.sku)).sort();
    const below = await list('below-min');
    expect(below).toMatchObject({ totalGroups: 1, totalSkus: 2, page: 1 });
    expect(skus(below)).toEqual(['THRESHOLD-AT-MIN', 'THRESHOLD-NO-BALANCE']);
    expect(skus(await list('low-stock'))).toEqual(['THRESHOLD-AT-MIN']);
    expect(skus(await list('above-max'))).toEqual(['THRESHOLD-ABOVE']);
    expect(skus(await list('above-max', undefined, undefined, 'THRESHOLD-AT-MAX'))).toEqual([]);
    expect(skus(await list('range', '4', '4'))).toEqual(['THRESHOLD-ABOVE', 'THRESHOLD-AT-MAX', 'THRESHOLD-AT-MIN']);
    expect(skus(await list('range', '4'))).toEqual(skus(await list('in')));
    expect(skus(await list('range', '-2147483648', '0'))).toEqual(skus(await list('out')));
    expect(skus(await list('range', undefined, '0'))).toEqual(['THRESHOLD-NO-BALANCE']);

    await db.updateTable('products').set({ active: false }).where('sku', '=', 'THRESHOLD-AT-MIN').execute();
    const stopped = await listProductCatalog(db,
      productCatalogQuery.parse({ q: 'THRESHOLD-', stock: 'low-stock', businessStatus: 'all' }),
      { id: actorId, role: 'ADMIN' });
    expect(stopped).toMatchObject({ totalGroups: 0, totalSkus: 0 });
  });

  it('summarizes eligible stock across pages and prices across matching children only', async () => {
    const warehouse = await db.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirstOrThrow();
    const [bottle, box] = await db.insertInto('units').values([
      { name: 'Chai', normalized_name: 'chai' },
      { name: 'Hộp', normalized_name: 'hộp' },
    ]).returning(['id', 'name']).execute();
    const group = await db.insertInto('product_groups').values({
      name: 'SUMMARY nhóm thử', created_at: new Date('2050-01-01T00:00:00Z'),
    }).returning('id').executeTakeFirstOrThrow();
    const [free, priced, unpriced, archived, last] = await db.insertInto('products').values([
      { sku: 'SUMMARY-FREE', name: 'A', product_group_id: group.id, sale_price_vnd: '0', base_unit_id: bottle!.id },
      { sku: 'SUMMARY-PRICED', name: 'B', product_group_id: group.id, sale_price_vnd: '9000', base_unit_id: box!.id },
      { sku: 'SUMMARY-UNPRICED', name: 'C', product_group_id: group.id },
      { sku: 'SUMMARY-ARCHIVED', name: 'D', product_group_id: group.id, sale_price_vnd: '12000', base_unit_id: bottle!.id, active: false },
      { sku: 'SUMMARY-LAST', name: 'E', base_unit_id: bottle!.id, created_at: new Date('2000-01-01T00:00:00Z') },
      ...Array.from({ length: 9 }, (_, i) => ({ sku: 'SUMMARY-STANDALONE-' + i, name: 'SKU riêng ' + i })),
    ]).returning('id').execute();
    await db.insertInto('stock_balances').values([
      { warehouse_id: warehouse.id, product_id: free!.id, on_hand: 3 },
      { warehouse_id: warehouse.id, product_id: unpriced!.id, on_hand: 12 },
      { warehouse_id: warehouse.id, product_id: archived!.id, on_hand: 7 },
      { warehouse_id: warehouse.id, product_id: last!.id, on_hand: 2_147_483_647 },
    ]).execute();
    await db.insertInto('product_favorites').values([
      { user_id: actorId, product_id: free!.id },
      { user_id: actorId, product_id: unpriced!.id },
    ]).execute();

    const find = (filters: Record<string, string> = {}) => listProductCatalog(db,
      productCatalogQuery.parse({ q: 'SUMMARY', pageSize: '10', ...filters }),
      { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] });
    const first = await find();
    const second = await find({ page: '2' });
    expect(first).toMatchObject({ totalGroups: 11, totalSkus: 13 });
    expect(first.items[0]).toMatchObject({
      id: group.id, priceSummary: { min: 0, max: 9000, unpricedSkuCount: 1 },
    });
    expect(second.items.map(item => item.id)).toEqual([last!.id]);
    expect(second.items[0]).not.toHaveProperty('priceSummary');
    expect(first.stockSummary).toEqual({
      byUnit: [{ ...bottle, onHand: '2147483650' }, { ...box, onHand: '0' }],
      unassignedSkuCount: 10,
    });
    expect(second.stockSummary).toEqual(first.stockSummary);

    const starred = await find({ q: 'SUMMARY nhóm thử', stock: 'in', starredOnly: 'true' });
    expect(starred.totalSkus).toBe(2);
    expect(starred.items[0]).toMatchObject({
      id: group.id, priceSummary: { min: 0, max: 0, unpricedSkuCount: 1 },
    });
    expect(starred.stockSummary).toEqual({ byUnit: [{ ...bottle, onHand: '3' }], unassignedSkuCount: 1 });
    expect((await find({ q: 'SUMMARY-UNPRICED' })).items[0]).toMatchObject({
      id: group.id, priceSummary: { min: null, max: null, unpricedSkuCount: 1 },
    });
    const outOfStock = await find({ q: 'SUMMARY nhóm thử', stock: 'out' });
    expect(outOfStock.items[0]).toMatchObject({
      id: group.id, skus: [{ id: priced!.id }], priceSummary: { min: 9000, max: 9000, unpricedSkuCount: 0 },
    });
    expect((await find({ q: 'SUMMARY nhóm thử', stock: 'out', starredOnly: 'true' })).stockSummary)
      .toEqual({ byUnit: [], unassignedSkuCount: 0 });
  });
});
