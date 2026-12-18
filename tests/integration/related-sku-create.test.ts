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
import { up as addInventoryCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { createRelatedSku, relatedSkuSchema } from '../../apps/server/src/modules/catalog/product-variants.js';
import { listRelatedSkus } from '../../apps/server/src/modules/catalog/service.js';
import { createDraft, completeReceipt } from '../../apps/server/src/modules/receiving/receipts.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'related_create_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let actor: string;
let baseUnitId: string;
let attributeId: string;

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
  await db.transaction().execute(addProductUnits);
  await db.transaction().execute(addInventoryPosts);
  await db.transaction().execute(addStoreProfile);
  await db.transaction().execute(addStoreBranding);
  actor = (await db.insertInto('users').values({ issuer: 'test', subject: 'actor', display_name: 'Test actor', role: 'STAFF' })
    .returning('id').executeTakeFirstOrThrow()).id;
  baseUnitId = (await db.insertInto('units').values({ name: 'Thỏi', normalized_name: 'thỏi' })
    .returning('id').executeTakeFirstOrThrow()).id;
  attributeId = (await db.insertInto('product_attributes').values({ name: 'Màu', normalized_name: 'màu' })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function source(overrides: { active?: boolean; base_unit_id?: string | null; sale_price_vnd?: string | null;
  min_stock?: number; max_stock?: number } = {}) {
  const sku = 'A1-' + randomUUID();
  return db.insertInto('products').values({
    sku: sku.toUpperCase(), name: 'Son A1', barcode: sku, product_group_id: null,
    base_unit_id: baseUnitId, sale_price_vnd: '0', ...overrides,
  }).returningAll().executeTakeFirstOrThrow();
}

function payload(sku: string, value = 'Cam') {
  return { sku, baseUnitId, salePriceVnd: 1000, values: [{ attributeId, value }] };
}

function conversion(value = 'Đỏ') {
  return { groupName: 'Son màu', sourceValues: [{ attributeId, value }], confirmsSource: true };
}

it('requires strict input and explicit conversion confirmation', () => {
  const valid = payload('A2');
  expect(relatedSkuSchema.safeParse({ ...valid, onHand: 12 }).success).toBe(false);
  expect(relatedSkuSchema.safeParse({ ...valid, conversion: { ...conversion(), confirmsSource: false } }).success).toBe(false);
  expect(relatedSkuSchema.safeParse({ ...valid, values: [{ attributeId, value: '  ' }] }).success).toBe(false);
  expect(relatedSkuSchema.safeParse({ ...valid, values: [...valid.values, ...valid.values] }).success).toBe(false);
});

it('assigns an automatic SKU when creating a related item with a blank code', async () => {
  const anchor = await source();
  const result = await createRelatedSku(db, actor, anchor.id, relatedSkuSchema.parse({
    ...payload(' '), conversion: conversion(),
  }));
  expect(await db.selectFrom('products').select('sku').where('id', '=', result.productId).executeTakeFirst())
    .toEqual({ sku: result.sku });
  expect(result.sku).toMatch(/^SP\d{6,}$/);
});

it('converts A1 in place, keeps its completed receipt and stock, and starts A2 at zero', async () => {
  const anchor = await source({ min_stock: 3, max_stock: 15 });
  const draft = await createDraft(db, actor, { supplier: 'Test supplier', note: '',
    lines: [{ productId: anchor.id, quantity: 12, unitPriceMinor: '2000' }] });
  await completeReceipt(db, actor, draft.id);
  const getHistory = () => db.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', draft.id).executeTakeFirstOrThrow();
  const history = await getHistory();
  const result = await createRelatedSku(db, actor, anchor.id, relatedSkuSchema.parse({
    ...payload('A2-HISTORY', '  Cam  Đậm '), barcode: '  ', conversion: conversion(),
  }));
  const products = await db.selectFrom('products').selectAll().where('product_group_id', '=', result.groupId).orderBy('sku').execute();
  expect(products).toEqual([
    { ...anchor, product_group_id: result.groupId, variant_key: expect.any(String) },
    expect.objectContaining({ id: result.productId, name: 'Son màu — Cam Đậm', barcode: null, sale_price_vnd: '1000',
      min_stock: 5, max_stock: 999_999_999 }),
  ]);
  expect(await getHistory()).toEqual(history);
  expect(await db.selectFrom('stock_movements').select(['product_id', 'delta']).where('receipt_line_id', '=', history.id).execute())
    .toEqual([{ product_id: anchor.id, delta: 12 }]);
  expect((await listRelatedSkus(db, anchor.id, 'ADMIN')).map(({ id, onHand }) => [id, onHand]))
    .toEqual([[anchor.id, 12], [result.productId, 0]]);
  expect(await db.selectFrom('audit_logs').select(['actor_id', 'action', 'entity_id']).where('entity_id', 'in', [anchor.id, result.productId]).execute())
    .toEqual(expect.arrayContaining([
      { actor_id: actor, action: 'product.convert_to_group', entity_id: anchor.id },
      { actor_id: actor, action: 'product.related_sku_create', entity_id: result.productId },
    ]));
});

it('adds siblings with the anchor attribute set and rejects duplicate canonical combinations', async () => {
  const anchor = await source();
  const setup = await createRelatedSku(db, actor, anchor.id, relatedSkuSchema.parse({ ...payload('A2-APPEND'), conversion: conversion() }));
  const created = await createRelatedSku(db, actor, setup.productId, relatedSkuSchema.parse(payload('A3-APPEND', 'Nâu')));
  expect(created.groupId).toBe(setup.groupId);
  await expect(createRelatedSku(db, actor, anchor.id, relatedSkuSchema.parse(payload('A4-APPEND', ' NA\u0302U '))))
    .rejects.toMatchObject({ status: 409, code: 'VARIANT_DUPLICATE' });
  await expect(createRelatedSku(db, actor, anchor.id, relatedSkuSchema.parse({
    ...payload('A4-APPEND'), values: [{ attributeId: randomUUID(), value: 'Đỏ' }],
  }))).rejects.toMatchObject({ status: 422 });
});

it('rejects unavailable anchors and disallows conversion without complete source data', async () => {
  const archive = await source({ active: false });
  const incomplete = await source({ sale_price_vnd: null });
  const standalone = await source();
  const input = relatedSkuSchema.parse({ ...payload('A2-MISSING'), conversion: conversion() });
  for (const id of [randomUUID(), archive.id]) {
    await expect(createRelatedSku(db, actor, id, input)).rejects.toMatchObject({ status: 404, code: 'PRODUCT_NOT_FOUND' });
  }
  await expect(createRelatedSku(db, actor, incomplete.id, input)).rejects.toMatchObject({ status: 422 });
  await expect(createRelatedSku(db, actor, standalone.id, relatedSkuSchema.parse(payload('A2-MISSING')))).rejects.toMatchObject({ status: 422 });
});

it('rolls back duplicate SKU or barcode conversions', async () => {
  const anchor = await source();
  for (const [fields, code] of [
    [{ sku: anchor.sku }, 'SKU_DUPLICATE'],
    [{ barcode: anchor.barcode }, 'BARCODE_DUPLICATE'],
  ] as const) {
    const input = relatedSkuSchema.parse({ ...payload('A2-ROLLBACK'), ...fields, conversion: conversion() });
    await expect(createRelatedSku(db, actor, anchor.id, input)).rejects.toMatchObject({ status: 409, code });
    expect(await db.selectFrom('products').selectAll().where('id', '=', anchor.id).executeTakeFirst()).toEqual(anchor);
    expect(await db.selectFrom('product_variant_values').select('value').where('product_id', '=', anchor.id).execute()).toEqual([]);
    expect(await db.selectFrom('audit_logs').select('id').where('entity_id', '=', anchor.id).execute()).toEqual([]);
  }
});

it('serializes concurrent conversion of the same anchor', async () => {
  const anchor = await source();
  const first = relatedSkuSchema.parse({ ...payload('A2-CONCURRENT'), conversion: conversion() });
  const second = relatedSkuSchema.parse({ ...payload('A3-CONCURRENT', 'Nâu'), conversion: conversion() });
  const results = await Promise.allSettled([createRelatedSku(db, actor, anchor.id, first), createRelatedSku(db, actor, anchor.id, second)]);
  expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
  expect(results.find(({ status }) => status === 'rejected')).toMatchObject({
    reason: { status: 409, code: 'PRODUCT_ALREADY_GROUPED' },
  });
  await expect(createRelatedSku(db, actor, anchor.id, first)).rejects.toMatchObject({
    status: 409, code: 'PRODUCT_ALREADY_GROUPED',
  });
  expect(await listRelatedSkus(db, anchor.id, 'ADMIN')).toHaveLength(2);
});
