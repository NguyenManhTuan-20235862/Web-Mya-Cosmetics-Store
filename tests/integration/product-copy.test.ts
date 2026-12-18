import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { up as addProductUnits } from '../../apps/server/migrations/012-product-units.js';
import { up as addInventoryPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addProductVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as addInventoryLedger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as addMasterData } from '../../apps/server/migrations/011-catalog-master-data.js';
import { up as addInventoryCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { createProductCopy, productCopySchema, readProductCopy } from '../../apps/server/src/modules/catalog/product-copy.js';
import { createProductGroup, productGroupSchema } from '../../apps/server/src/modules/catalog/product-variants.js';
import { listProducts } from '../../apps/server/src/modules/catalog/service.js';
import { createDraft, completeReceipt } from '../../apps/server/src/modules/receiving/receipts.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'product_copy_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let actor: string;
let baseUnitId: string;
let otherUnitId: string;
let attributeId: string;
let secondAttributeId: string;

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
  await addBaseUnits(db);
  await db.transaction().execute(addProductGroups);
  await db.transaction().execute(addProductVariants);
  await addProductStockThresholds(db);
  await db.transaction().execute(addInventoryLedger);
  await db.transaction().execute(addInventoryCost);
  await db.transaction().execute(addMasterData);
  await db.transaction().execute(addProductUnits);
  await db.transaction().execute(addInventoryPosts);
  await db.transaction().execute(addStoreProfile);
  await db.transaction().execute(addStoreBranding);
  actor = (await db.insertInto('users').values({ issuer: 'test', subject: 'actor', display_name: 'Copy actor', role: 'STAFF' })
    .returning('id').executeTakeFirstOrThrow()).id;
  const units = await db.insertInto('units').values([
    { name: 'Thỏi', normalized_name: 'thỏi' }, { name: 'Hộp', normalized_name: 'hộp' },
  ]).returning('id').execute();
  [baseUnitId, otherUnitId] = units.map(row => row.id) as [string, string];
  const attributes = await db.insertInto('product_attributes').values([
    { name: 'Màu', normalized_name: 'màu' }, { name: 'Cỡ', normalized_name: 'cỡ' },
  ]).returning('id').execute();
  [attributeId, secondAttributeId] = attributes.map(row => row.id) as [string, string];
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function groupFixture(prefix: string) {
  const combinations = [['Cam', 'S'], ['Cam', 'M'], ['Đỏ', 'S'], ['Đỏ', 'M'], ['Đỏ', 'L'], ['Nâu', 'S']];
  const group = await createProductGroup(db, actor, productGroupSchema.parse({
    name: 'Nhóm gốc',
    attributes: [{ attributeId, values: ['Cam', 'Đỏ', 'Nâu'] }, { attributeId: secondAttributeId, values: ['S', 'M', 'L'] }],
    variants: combinations.map((values, index) => ({
      sku: prefix + index, baseUnitId, salePriceVnd: 1200, values,
      barcode: prefix + 'barcode' + index,
    })),
  }));
  return { group, ...(await readProductCopy(db, 'group', group.id)) };
}

const snapshot = async () => ({
  products: await db.selectFrom('products').selectAll().orderBy('id').execute(),
  groups: await db.selectFrom('product_groups').selectAll().orderBy('id').execute(),
  values: await db.selectFrom('product_variant_values').selectAll().orderBy('product_id').orderBy('attribute_id').execute(),
  audit: await db.selectFrom('audit_logs').selectAll().orderBy('id').execute(),
});

it('keeps stocked A1 and its receipt intact, copying selected data without stock or the barcode', async () => {
  const source = await db.insertInto('products').values({
    sku: 'A1', name: 'Son A1', barcode: 'stocked-source-barcode', base_unit_id: baseUnitId, min_stock: 2, max_stock: 12,
  }).returningAll().executeTakeFirstOrThrow();
  const draft = await createDraft(db, actor, { supplier: 'Test supplier', note: '',
    lines: [{ productId: source.id, quantity: 12, unitPriceMinor: '2000' }] });
  await completeReceipt(db, actor, draft.id);
  const history = () => db.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', draft.id).execute();
  const movements = () => db.selectFrom('stock_movements').selectAll().orderBy('id').execute();
  const originalHistory = await history();
  const originalMovements = await movements();
  const before = await snapshot();
  expect(await readProductCopy(db, 'single', source.id)).toEqual({
    name: 'Son A1', rows: [{ id: source.id, sku: 'A1', name: 'Son A1', baseUnitId, salePriceVnd: null, values: [] }],
  });
  expect(await snapshot()).toEqual(before);
  const { id } = await createProductCopy(db, actor, 'single', source.id, productCopySchema.parse({
    name: 'Son bản mới', rows: [{ sourceId: source.id, sku: 'A1-COPY', baseUnitId: otherUnitId, values: [] }],
  }));
  expect(id).not.toBe(source.id);
  expect(await db.selectFrom('products').selectAll().where('id', '=', source.id).executeTakeFirst()).toEqual(source);
  expect(await db.selectFrom('products').selectAll().where('id', '=', id).executeTakeFirst()).toMatchObject({
    name: 'Son bản mới', barcode: null, sale_price_vnd: null, product_group_id: null, base_unit_id: otherUnitId,
    min_stock: 5, max_stock: 999_999_999,
  });
  expect((await listProducts(db, 'A1')).map(({ sku, onHand }) => [sku, onHand])).toEqual([['A1-COPY', 0], ['A1', 12]]);
  const generated = await createProductCopy(db, actor, 'single', source.id, productCopySchema.parse({
    name: 'Son mã tự sinh', rows: [{ sourceId: source.id, baseUnitId: otherUnitId, values: [] }],
  }));
  expect(await db.selectFrom('products').select('sku').where('id', '=', generated.id).executeTakeFirst())
    .toEqual({ sku: expect.stringMatching(/^SP\d{6,}$/) });
  expect(await history()).toEqual(originalHistory);
  expect(await movements()).toEqual(originalMovements);
  expect(await db.selectFrom('audit_logs').select(['action', 'actor_id', 'details']).where('entity_id', '=', id).executeTakeFirst())
    .toEqual({ action: 'product.copy', actor_id: actor, details: { sourceKind: 'single', sourceId: source.id, skuCount: 1 } });
});

it('reads active group members and saves only five selected sparse combinations with edits', async () => {
  const { group, rows } = await groupFixture('SPARSE-');
  await db.updateTable('products').set({ active: false }).where('id', '=', rows[5]!.id).execute();
  const before = await snapshot();
  expect(await readProductCopy(db, 'group', group.id)).toEqual({ name: 'Nhóm gốc', rows: rows.slice(0, 5) });
  expect(await listProducts(db, 'SPARSE-0')).toHaveLength(1);
  expect(await snapshot()).toEqual(before);

  const selected = rows.slice(0, 5).map(({ id, values }, index) => ({
    sourceId: id, sku: 'SPARSE-COPY-' + index, baseUnitId: otherUnitId, salePriceVnd: index * 100,
    ...(index === 0 ? { name: 'Tên SKU chỉnh riêng' } : {}),
    barcode: index === 0 ? 'new-copy-barcode' : undefined,
    values: values.map(({ attributeId: axis, value }) => ({ attributeId: axis, value: index === 0 && axis === attributeId ? 'Hồng' : value })),
  }));
  const result = await createProductCopy(db, actor, 'group', group.id, productCopySchema.parse({ name: 'Nhóm mới', rows: selected }));
  const copied = await readProductCopy(db, 'group', result.id);
  expect(result.id).not.toBe(group.id);
  expect(copied.name).toBe('Nhóm mới');
  expect(copied.rows.map(({ id, sku, name, salePriceVnd, baseUnitId: unit, values }, index) => {
    expect(rows.some(row => row.id === id)).toBe(false);
    expect(name).toBe(selected[index]!.name ?? rows[index]!.name);
    return { sku, salePriceVnd, baseUnitId: unit, values: values.map(({ attributeId, value }) => ({ attributeId, value })) };
  })).toEqual(selected.map(({ sku, salePriceVnd, baseUnitId, values }) => ({ sku, salePriceVnd, baseUnitId, values })));
  expect((await db.selectFrom('products').select('barcode').where('product_group_id', '=', result.id).orderBy('sku').execute())
    .map(row => row.barcode)).toEqual(['new-copy-barcode', null, null, null, null]);
  expect(await readProductCopy(db, 'group', group.id)).toEqual({ name: 'Nhóm gốc', rows: rows.slice(0, 5) });
});

it('rejects invalid or stale sources and rolls back duplicate groups, products and values', async () => {
  const { group, rows } = await groupFixture('ROLLBACK-');
  const foreign = await groupFixture('FOREIGN-');
  const source = rows[0]!;
  const row = { sourceId: source.id, sku: 'ROLLBACK-NEW', baseUnitId, salePriceVnd: 0, values: source.values.map(({ attributeId, value }) => ({ attributeId, value })) };
  const duplicateVariant = { ...row, sourceId: rows[1]!.id, sku: 'ROLLBACK-NEW-2',
    values: row.values.map(({ attributeId, value }) => ({ attributeId, value: value.toUpperCase() })) };
  const before = await snapshot();
  for (const [payload, status, code] of [
    [[row, { ...duplicateVariant, sku: 'ROLLBACK-1' }], 409, 'SKU_DUPLICATE'],
    [[{ ...row, barcode: 'ROLLBACK-barcode1' }], 409, 'BARCODE_DUPLICATE'],
    [[row, duplicateVariant], 409, 'VARIANT_DUPLICATE'],
    [[{ ...row, sourceId: foreign.rows[0]!.id }], 422, 'INVALID_INPUT'],
    [[{ ...row, baseUnitId: randomUUID() }], 422, 'INVALID_INPUT'],
    [[{ ...row, salePriceVnd: undefined }], 422, 'INVALID_INPUT'],
    [[{ ...row, values: [{ attributeId: randomUUID(), value: 'Cam' }] }], 422, 'INVALID_INPUT'],
    [[row, { ...row, sku: 'ROLLBACK-NEW-3' }], 422, 'INVALID_INPUT'],
  ] as const) {
    await expect(createProductCopy(db, actor, 'group', group.id, productCopySchema.parse({ name: 'Không lưu', rows: payload })))
      .rejects.toMatchObject({ status, code });
    expect(await snapshot()).toEqual(before);
  }
  await db.updateTable('products').set({ active: false }).where('id', '=', source.id).execute();
  await expect(createProductCopy(db, actor, 'group', group.id, productCopySchema.parse({ name: 'Không lưu', rows: [row] })))
    .rejects.toMatchObject({ status: 422 });
  await expect(readProductCopy(db, 'single', source.id)).rejects.toMatchObject({ status: 404 });
  await expect(readProductCopy(db, 'group', randomUUID())).rejects.toMatchObject({ status: 404 });
  expect(productCopySchema.safeParse({ name: 'Không lưu', rows: [{ ...row, onHand: 12 }] }).success).toBe(false);
});
