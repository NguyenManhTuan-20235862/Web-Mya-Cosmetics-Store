import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { up as addProductUnits } from '../../apps/server/migrations/012-product-units.js';
import { up as addInventoryPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { backfillSuppliers, up } from '../../apps/server/migrations/011-catalog-master-data.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { up as units } from '../../apps/server/migrations/002-product-base-units.js';
import { up as groups } from '../../apps/server/migrations/003-product-groups.js';
import { up as variants } from '../../apps/server/migrations/005-product-variants.js';
import { up as notes } from '../../apps/server/migrations/006-product-notes.js';
import { up as stars } from '../../apps/server/migrations/007-product-favorites.js';
import { up as thresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as ledger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as cost } from '../../apps/server/migrations/010-inventory-cost.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import { completeReceipt, createDraft } from '../../apps/server/src/modules/receiving/receipts.js';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as initial } from '../../apps/server/migrations/001-initial.js';

const schema = 'master_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: typeof root;
let warehouse: string;
let actor: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const step of [initial, addCounters, units, groups, variants, notes, stars, thresholds, ledger, cost, up, addProductUnits, addInventoryPosts, addStoreProfile, addStoreBranding]) {
    await db.transaction().execute(step);
  }
  warehouse = (await db.insertInto('warehouses').values({ code: 'T', name: 'Kho' }).returning('id').executeTakeFirstOrThrow()).id;
  actor = (await db.insertInto('users').values({ issuer: 'test', subject: 'test', role: 'ADMIN', display_name: 'Test' })
    .returning('id').executeTakeFirstOrThrow()).id;
});
afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const category = async (name: string, parent_id: string | null = null) =>
  (await db.insertInto('categories').values({ name, parent_id }).returning('id').executeTakeFirstOrThrow()).id;

it('normalizes sibling names, restricts deletion and serializes conflicting moves', async () => {
  const a = await category('Mỹ phẩm');
  const b = await category('Dưỡng');
  await expect(category('  MỸ   phẩm ')).rejects.toMatchObject({ code: '23505' });
  const c = await category('Con', a);
  await category('Con', b);
  await expect(category('con', a)).rejects.toMatchObject({ code: '23505' });
  await expect(db.deleteFrom('categories').where('id', '=', a).execute()).rejects.toMatchObject({ code: '23001' });
  const move = (id: string, parent_id: string) => db.updateTable('categories').set({ parent_id }).where('id', '=', id).execute();
  await expect(move(a, c)).rejects.toMatchObject({ code: '23514' });
  const results = await Promise.allSettled([move(a, b), move(b, a)]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.find(r => r.status === 'rejected')).toMatchObject({ reason: { code: '23514' } });
});

it('counts matching descendants once, filters a single SKU and only links suppliers at completion', async () => {
  const parent = await category('Trang điểm');
  const child = await category('Son', parent);
  const brand = (await db.insertInto('brands').values({ name: 'B' }).returning('id').executeTakeFirstOrThrow()).id;
  const group = (await db.insertInto('product_groups').values({ name: 'Son A' }).returning('id').executeTakeFirstOrThrow()).id;
  const a = randomUUID(), b = randomUUID();
  await db.insertInto('products').values([
    { id: a, sku: 'A1', name: 'Đỏ', product_group_id: group, category_id: child, brand_id: brand },
    { id: b, sku: 'A2', name: 'Cam', product_group_id: group, category_id: parent, brand_id: null },
  ]).execute();
  await expect(db.updateTable('products').set({ weight_grams: -1 }).where('id', '=', a).execute()).rejects.toMatchObject({ code: '23514' });
  await expect(db.deleteFrom('categories').where('id', '=', child).execute()).rejects.toMatchObject({ code: '23001' });
  const color = randomUUID(), size = randomUUID();
  await db.insertInto('product_attributes').values([{ id: color, name: 'Màu', normalized_name: 'màu' },
    { id: size, name: 'Size', normalized_name: 'size' }]).execute();
  await db.insertInto('product_variant_values').values([
    { product_id: a, attribute_id: color, value: 'Đỏ' }, { product_id: b, attribute_id: color, value: 'Cam' },
    { product_id: a, attribute_id: size, value: 'S' }, { product_id: b, attribute_id: size, value: 'L' },
  ]).execute();
  const locations = await db.insertInto('locations').values(['K1','K2'].map(name => ({ name, warehouse_id: warehouse })))
    .returning('id').execute();
  await db.insertInto('product_locations').values(locations.map(l => ({ product_id: a, location_id: l.id }))).execute();
  const draft = await createDraft(db, actor, { supplier: 'NCC A', note: '', lines: [{ productId: a, quantity: 12, unitPriceMinor: '1000' }] });
  expect(await db.selectFrom('product_suppliers').selectAll().execute()).toEqual([]);
  await completeReceipt(db, actor, draft.id);
  await completeReceipt(db, actor, draft.id);
  const links = await db.selectFrom('product_suppliers').selectAll().execute();
  expect(links).toEqual([{ product_id: a, supplier_id: expect.any(String) }]);
  const list = (query: object) => listProductCatalog(db, productCatalogQuery.parse({ includeFilters: 'true', ...query }),
    { id: actor, role: 'ADMIN' });
  const page = await list({ categoryId: [parent, child], brandId: brand, supplierId: links[0]!.supplier_id,
    locationId: locations.map(l => l.id), attributeValue: [color + ':Đỏ', color + ':Cam', size + ':S'] });
  expect(page.totalSkus).toBe(1);
  expect(page.items[0]?.skus).toMatchObject([{ sku: 'A1', onHand: 12, category: 'Son', brand: 'B', locations: ['K1','K2'] }]);
  expect(page.filterOptions).toEqual(expect.arrayContaining([expect.objectContaining({ id: parent, count: 1 }),
    expect.objectContaining({ id: child, count: 1, parentId: parent })]));
  expect((await list({ categoryId: child })).filterOptions).toContainEqual(expect.objectContaining({ id: parent, count: 2 }));
  expect((await list({ categoryId: parent })).totalSkus).toBe(2);
  expect((await list({ attributeValue: [color + ':Đỏ', size + ':L'] })).totalSkus).toBe(0);
  expect((await list({ brandId: brand, attributeValue: color + ':Cam' })).totalSkus).toBe(0);
});

it('backfills unambiguous receipts once, preserving snapshots and skipping drafts for SKU links', async () => {
  const legacy = schema + '_old';
  await root.schema.createSchema(legacy).execute();
  try {
    await db.transaction().execute(async trx => {
      const old = trx.withSchema(legacy);
      // Legacy migrations use unqualified SQL, so isolate their entire transaction.
      await sql`select set_config('search_path', ${legacy}, true)`.execute(trx);
      await initial(trx);
      const wh = (await old.insertInto('warehouses').values({ code: 'T', name: 'Kho' }).returning('id').executeTakeFirstOrThrow()).id;
      const user = (await old.insertInto('users').values({ issuer: 'test', subject: 't', role: 'ADMIN', display_name: 'T' })
        .returning('id').executeTakeFirstOrThrow()).id;
      const sku = (await old.insertInto('products').values({ sku: 'A', name: 'A' }).returning('id').executeTakeFirstOrThrow()).id;
      const names = ['NCC A','NCC A','NCC B','ncc  b','  ','Nháp'];
      for (const [i, supplier_name] of names.entries()) {
        const receipt = await old.insertInto('purchase_receipts').values({ code: String(i), warehouse_id: wh,
          status: i === 5 ? 'DRAFT' : 'COMPLETED', completed_at: i === 5 ? null : new Date(), supplier_name, note: '', created_by: user })
          .returning('id').executeTakeFirstOrThrow();
        await old.insertInto('purchase_receipt_lines').values({ receipt_id: receipt.id, product_id: sku, quantity: 1,
          unit_price_minor: '10', name_snapshot: 'A', sku_snapshot: 'A' }).execute();
      }
      await up(trx);
      await backfillSuppliers(trx);
      const result = await old.selectFrom('purchase_receipts').select(['supplier_name','supplier_id']).orderBy('code').execute();
      expect(result.map(r => r.supplier_name)).toEqual(names);
      expect(result.map(r => Boolean(r.supplier_id))).toEqual([true,true,false,false,false,true]);
      expect(await old.selectFrom('product_suppliers').selectAll().execute()).toEqual([{ product_id: sku, supplier_id: result[0]!.supplier_id }]);
    });
  } finally {
    await root.schema.dropSchema(legacy).ifExists().cascade().execute();
  }
});
