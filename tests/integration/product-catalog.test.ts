import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addProductVariants } from '../../apps/server/migrations/005-product-variants.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import { listProducts } from '../../apps/server/src/modules/catalog/service.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'product_catalog_' + randomUUID().replaceAll('-', '');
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
    const legacy = { id: legacyId, name: 'Hàng cũ', sku: 'CU-001', onHand: 12, baseUnit: null };
    expect(await listProducts(db, 'CU-001')).toEqual([legacy]);
    const result = await listProductCatalog(db, productCatalogQuery.parse({ q: 'CU-001' }), 'WAREHOUSE');
    expect(result.items).toEqual([{ id: legacyId, name: 'Hàng cũ', isGroup: false, skus: [legacy] }]);
    expect(await listProducts(db, '001R')).toEqual([]);
    expect((await listProducts(db, 'SON')).map(sku => sku.sku).sort()).toEqual(['SON-01', 'SON-02']);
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
    const result = await listProductCatalog(db, productCatalogQuery.parse({ q, page: '9' }), 'WAREHOUSE');
    expect(result.page).toBe(1);
    expect(result.totalSkus).toBe(ids.length);
    expect(result.items.flatMap(item => item.skus.map(sku => sku.id)).sort()).toEqual([...ids].sort());
  });

  it('paginates parent rows, keeps children in the group, and orders deterministically', async () => {
    const first = await listProductCatalog(db, productCatalogQuery.parse({}), 'ADMIN');
    expect(first).toMatchObject({ page: 1, pageSize: 20, totalGroups: 22, totalSkus: 23 });
    expect(first.items).toHaveLength(20);
    expect(first.items[0]).toMatchObject({ id: groupId, name: 'Son màu', isGroup: true });
    expect(first.items[0]?.skus.map(sku => sku.id).sort()).toEqual([stockedId, emptyId].sort());
    const second = await listProductCatalog(db, productCatalogQuery.parse({ page: '2' }), 'ADMIN');
    expect(second.items).toHaveLength(2);
    expect([...first.items, ...second.items].map(row => row.id)).toHaveLength(22);
    expect(new Set([...first.items, ...second.items].map(row => row.id)).size).toBe(22);
    const clamped = await listProductCatalog(db, productCatalogQuery.parse({ page: '999', pageSize: '10' }), 'ADMIN');
    expect(clamped).toMatchObject({ page: 3, pageSize: 10, totalGroups: 22, totalSkus: 23 });
    expect(clamped.items).toHaveLength(2);
  });

  it('matches search and stock on the same SKU and only returns matching children', async () => {
    const matching = await listProductCatalog(db, productCatalogQuery.parse({ q: 'SON-02', stock: 'out' }), 'ADMIN');
    expect(matching).toMatchObject({ totalGroups: 1, totalSkus: 1 });
    expect(matching.items[0]).toMatchObject({ id: groupId, skus: [{ id: emptyId, onHand: 0 }] });
    const mismatched = await listProductCatalog(db, productCatalogQuery.parse({ q: '001R', stock: 'out', page: '8' }), 'ADMIN');
    expect(mismatched).toEqual({ items: [], page: 1, pageSize: 20, totalGroups: 0, totalSkus: 0 });
    const byParent = await listProductCatalog(db, productCatalogQuery.parse({ q: 'son mau', stock: 'in' }), 'ADMIN');
    expect(byParent.items[0]).toMatchObject({ id: groupId, skus: [{ id: stockedId, onHand: 3 }] });
  });

  it('lets only the admin unassigned-unit queue see inactive products', async () => {
    const query = { q: '009P' };
    expect((await listProductCatalog(db, productCatalogQuery.parse(query), 'ADMIN')).totalSkus).toBe(0);
    const unassigned = productCatalogQuery.parse({ ...query, unitStatus: 'unassigned' });
    expect((await listProductCatalog(db, unassigned, 'WAREHOUSE')).totalSkus).toBe(0);
    const admin = await listProductCatalog(db, unassigned, 'ADMIN');
    expect(admin.items[0]).toMatchObject({ id: groupId, skus: [{ id: archivedId, baseUnit: null, active: false }] });
  });

  it('returns saved barcode and a zero price for an edited standalone SKU', async () => {
    await db.updateTable('products').set({ barcode: '000STANDALONE', sale_price_vnd: '0' }).where('id', '=', legacyId).execute();
    const result = await listProductCatalog(db, productCatalogQuery.parse({ q: '00STANDALONE' }), 'ADMIN');
    expect(result.items).toEqual([{
      id: legacyId, name: 'Hàng cũ', isGroup: false, skus: [{
        id: legacyId, sku: 'CU-001', name: 'Hàng cũ', onHand: 12, baseUnit: null, barcode: '000STANDALONE', salePrice: 0,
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

    const result = await listProductCatalog(db, productCatalogQuery.parse({ q: 'SON-01' }), 'WAREHOUSE');
    expect(result.items[0]?.skus).toMatchObject([{
      id: stockedId, onHand: 3, barcode: '001RED', salePrice: 175000,
      attributes: [{ id: attribute.id, name: 'Màu son', value: 'Đỏ' }],
    }]);
  });
});
