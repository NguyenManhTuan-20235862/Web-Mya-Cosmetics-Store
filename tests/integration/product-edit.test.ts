import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { up as addProductUnits } from '../../apps/server/migrations/012-product-units.js';
import { up as addInventoryPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as addStoreProfile } from '../../apps/server/migrations/038-store-profile.js';
import { up as addStoreBranding } from '../../apps/server/migrations/039-store-branding.js';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as addInventoryLedger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as addInventoryCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { updateProduct, updateProductSchema } from '../../apps/server/src/modules/catalog/service.js';
import { createProductGroup, productGroupSchema } from '../../apps/server/src/modules/catalog/product-variants.js';
import { completeReceipt, createDraft } from '../../apps/server/src/modules/receiving/receipts.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { parse } from '../../apps/server/src/platform/problem.js';

const schema = 'product_edit_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let actor: string;
let baseUnitId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await db.transaction().execute(async trx => {
    await initial(trx);
    await addCounters(trx);
    await addBaseUnits(trx);
    await addProductGroups(trx);
    await addVariants(trx);
    await addProductStockThresholds(trx);
    await addInventoryLedger(trx);
    await addInventoryCost(trx);
    await addProductUnits(trx);
    await addInventoryPosts(trx);
    await addStoreProfile(trx);
    await addStoreBranding(trx);
  });
  actor = (await db.insertInto('users').values({ issuer: 'integration', subject: 'product-edit', display_name: 'Admin', role: 'ADMIN' })
    .returning('id').executeTakeFirstOrThrow()).id;
  baseUnitId = (await db.insertInto('units').values({ name: 'Cây', normalized_name: 'cây' }).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

function edit(id: string, input: unknown, actorId = actor) {
  return updateProduct(db, actorId, id, parse(updateProductSchema, input));
}

function addProduct(sku: string, barcode: string | null = null, active = true) {
  return db.insertInto('products').values({ sku, name: sku, barcode, active, base_unit_id: baseUnitId })
    .returning('id').executeTakeFirstOrThrow();
}

function audits(id: string) {
  return db.selectFrom('audit_logs').select(['action', 'actor_id', 'details']).where('entity_id', '=', id).execute();
}

it('validates a strict patch with at least one editable field', () => {
  for (const input of [
    {}, { sku: undefined }, { sku: ' ' }, { sku: 'invalid sku' }, { sku: 'X'.repeat(65) }, { sku: null },
    { name: '  ' }, { name: 'X'.repeat(201) }, { name: '\tcontrol' }, { name: '\ud800' },
    { barcode: 'X'.repeat(65) }, { barcode: '\u0000' }, { barcode: '\udfff' },
    { salePriceVnd: -1 }, { salePriceVnd: 0.5 }, { salePriceVnd: 1_000_000_000_000 },
    { salePriceVnd: '1000' }, { salePriceVnd: null }, { name: 'Tên mới', onHand: 10 },
  ]) {
    expect(updateProductSchema.safeParse(input).success).toBe(false);
  }
});

it('normalizes only supplied fields, clears barcode and audits only actual changes', async () => {
  const { id } = await addProduct('NORMALIZE', 'Old');
  const original = { id, sku: 'NORMALIZE', name: 'NORMALIZE', onHand: 0, minStock: 5, maxStock: 999_999_999, baseUnit: { id: baseUnitId, name: 'Cây' }, barcode: 'Old' };
  expect(await edit(id, { name: '  NORMALIZE  ' })).toEqual(original);
  expect(await audits(id)).toEqual([]);

  const afterEdit = { ...original, sku: 'EDITED.01', name: 'Tên mới 💄', barcode: 'MaVaCh', salePrice: 999_999_999_999 };
  expect(await edit(id, { sku: ' edited.01 ', name: '  Tên mới 💄  ', barcode: ' MaVaCh ', salePriceVnd: 999_999_999_999 })).toEqual(afterEdit);
  expect(await audits(id)).toEqual([{ action: 'product.update', actor_id: actor, details: {
    before: { sku: 'NORMALIZE', name: 'NORMALIZE', barcode: 'Old', salePriceVnd: null },
    after: { sku: 'EDITED.01', name: 'Tên mới 💄', barcode: 'MaVaCh', salePriceVnd: 999_999_999_999 },
  } }]);
  expect(await edit(id, { sku: '  edited.01  ', barcode: ' MaVaCh ', salePriceVnd: 999_999_999_999 })).toEqual(afterEdit);
  expect(await audits(id)).toHaveLength(1);
  expect(await edit(id, { barcode: '  ', salePriceVnd: 0 })).toEqual({ ...afterEdit, barcode: null, salePrice: 0 });
  expect(await edit(id, { barcode: null })).toEqual({ ...afterEdit, barcode: null, salePrice: 0 });
  expect(await audits(id)).toHaveLength(2);
});

it('rolls back conflicts and treats differently cased barcodes as distinct', async () => {
  await addProduct('TAKEN', 'Case-Sensitive', false);
  const { id } = await addProduct('CONFLICT');
  await expect(edit(id, { sku: ' taken ', name: 'should roll back' })).rejects.toMatchObject({ status: 409, code: 'SKU_DUPLICATE' });
  await expect(edit(id, { barcode: ' Case-Sensitive ', name: 'should roll back' })).rejects.toMatchObject({ status: 409, code: 'BARCODE_DUPLICATE' });
  expect(await db.selectFrom('products').select(['sku', 'name', 'barcode']).where('id', '=', id).executeTakeFirst()).toEqual({
    sku: 'CONFLICT', name: 'CONFLICT', barcode: null,
  });
  expect(await audits(id)).toEqual([]);
  expect(await edit(id, { barcode: 'case-sensitive' })).toMatchObject({ barcode: 'case-sensitive' });
});

it('rolls back the SKU update if the audit cannot be written', async () => {
  const { id } = await addProduct('AUDIT-FAILURE');
  await expect(edit(id, { sku: 'AUDIT-CHANGED' }, randomUUID())).rejects.toMatchObject({ code: '23503' });
  expect(await db.selectFrom('products').select('sku').where('id', '=', id).executeTakeFirstOrThrow())
    .toEqual({ sku: 'AUDIT-FAILURE' });
  expect(await audits(id)).toEqual([]);
});

it('serializes disjoint edits and commits one of two competing unique edits', async () => {
  const { id } = await addProduct('CONCURRENT');
  await Promise.all([edit(id, { name: 'Song song' }), edit(id, { salePriceVnd: 1000 })]);
  expect(await edit(id, { name: 'Song song' })).toMatchObject({ name: 'Song song', salePrice: 1000 });
  expect(await audits(id)).toEqual(expect.arrayContaining([
    { action: 'product.update', actor_id: actor, details: { before: { name: 'CONCURRENT' }, after: { name: 'Song song' } } },
    { action: 'product.update', actor_id: actor, details: { before: { salePriceVnd: null }, after: { salePriceVnd: 1000 } } },
  ]));
  expect(await audits(id)).toHaveLength(2);

  const left = await addProduct('RACE-A');
  const right = await addProduct('RACE-B');
  const results = await Promise.allSettled([edit(left.id, { barcode: 'race' }), edit(right.id, { barcode: 'race' })]);
  expect(results).toEqual(expect.arrayContaining([
    expect.objectContaining({ status: 'fulfilled' }),
    expect.objectContaining({ status: 'rejected', reason: expect.objectContaining({ status: 409, code: 'BARCODE_DUPLICATE' }) }),
  ]));
  expect([...await audits(left.id), ...await audits(right.id)]).toHaveLength(1);
});

it('validates partial threshold edits against the latest locked row', async () => {
  const { id } = await addProduct('THRESHOLD-RACE');
  const results = await Promise.allSettled([edit(id, { minStock: 8 }), edit(id, { maxStock: 7 })]);
  expect(results).toEqual(expect.arrayContaining([
    expect.objectContaining({ status: 'fulfilled' }),
    expect.objectContaining({ status: 'rejected', reason: expect.objectContaining({ status: 422, code: 'INVALID_INPUT' }) }),
  ]));
  const product = await db.selectFrom('products').select(['min_stock', 'max_stock']).where('id', '=', id).executeTakeFirstOrThrow();
  expect(product.min_stock).toBeLessThanOrEqual(product.max_stock);
  expect(await audits(id)).toHaveLength(1);
});

it('rejects missing and inactive SKUs without audit mutations', async () => {
  const { id } = await addProduct('INACTIVE', null, false);
  for (const targetId of [id, randomUUID()]) {
    await expect(edit(targetId, { name: 'Tên mới' })).rejects.toMatchObject({ status: 404, code: 'PRODUCT_NOT_FOUND' });
    expect(await audits(targetId)).toEqual([]);
  }
});

it('preserves the group, sibling, stock and receipt snapshots after editing a grouped SKU', async () => {
  const attribute = await db.insertInto('product_attributes').values({ name: 'Màu', normalized_name: 'màu' })
    .returning('id').executeTakeFirstOrThrow();
  const group = await createProductGroup(db, actor, parse(productGroupSchema, {
    name: 'Son',
    attributes: [{ attributeId: attribute.id, values: ['Đỏ', 'Cam'] }],
    variants: [
      { sku: 'SON-DO', baseUnitId, barcode: '00893001', salePriceVnd: 20000, values: ['Đỏ'] },
      { sku: 'SON-CAM', baseUnitId, salePriceVnd: 20000, values: ['Cam'] },
    ],
  }));
  const product = await db.selectFrom('products').selectAll().where('sku', '=', 'SON-DO').executeTakeFirstOrThrow();
  const draft = await createDraft(db, actor, {
    supplier: 'Kho thử', note: '', lines: [{ productId: product.id, quantity: 3, unitPriceMinor: '10000' }],
  });
  const receipt = await completeReceipt(db, actor, draft.id);
  const persistedHistory = async () => ({
    group: await db.selectFrom('product_groups').selectAll().where('id', '=', group.id).executeTakeFirstOrThrow(),
    sibling: await db.selectFrom('products').selectAll().where('sku', '=', 'SON-CAM').executeTakeFirstOrThrow(),
    attrs: await db.selectFrom('product_variant_values').selectAll().where('product_id', '=', product.id).execute(),
    balance: await db.selectFrom('stock_balances').selectAll().where('product_id', '=', product.id).executeTakeFirstOrThrow(),
    movement: await db.selectFrom('stock_movements').selectAll().where('product_id', '=', product.id).executeTakeFirstOrThrow(),
    line: await db.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', receipt.id).executeTakeFirstOrThrow(),
    document: await db.selectFrom('documents').select('snapshot').where('id', '=', receipt.documentId).executeTakeFirstOrThrow(),
  });
  const before = await persistedHistory();
  expect(before.line).toMatchObject({ sku_snapshot: 'SON-DO', name_snapshot: 'Son — Đỏ', product_id: product.id });
  expect(before.movement).toMatchObject({ delta: 3, receipt_line_id: before.line.id });
  expect(before.document.snapshot).toMatchObject({ lines: [{ sku: 'SON-DO', name: 'Son — Đỏ', unitPriceMinor: '10000' }] });

  expect(await edit(product.id, { sku: 'SON-01', name: 'Son mới', salePriceVnd: 25000 })).toMatchObject({
    id: product.id, sku: 'SON-01', name: 'Son mới', salePrice: 25000, onHand: 3,
  });
  expect(await persistedHistory()).toEqual(before);
  const after = await db.selectFrom('products').selectAll().where('id', '=', product.id).executeTakeFirstOrThrow();
  expect(after).toMatchObject({ product_group_id: group.id, variant_key: product.variant_key, base_unit_id: baseUnitId });

  const changeColor = (expectedValue: string, value: string) =>
    ({ variantValues: [{ attributeId: attribute.id, expectedValue, value }] });
  await expect(edit(product.id, { ...changeColor('Đỏ', '  CAM  '), name: 'Không được lưu' }))
    .rejects.toMatchObject({ status: 409, code: 'VARIANT_DUPLICATE' });
  expect(await persistedHistory()).toEqual(before);
  expect(await db.selectFrom('products').selectAll().where('id', '=', product.id).executeTakeFirstOrThrow()).toEqual(after);

  const { variant_key: oldKey, ...unchanged } = after;
  const patched = await edit(product.id, changeColor('Đỏ', '  Hồng  '));
  expect(patched).toMatchObject({ id: product.id, sku: 'SON-01', name: 'Son mới', barcode: '00893001', salePrice: 25000, onHand: 3 });
  const { variant_key: newKey, ...actual } = await db.selectFrom('products').selectAll()
    .where('id', '=', product.id).executeTakeFirstOrThrow();
  expect(newKey).not.toBe(oldKey);
  expect(actual).toEqual(unchanged);
  expect(await persistedHistory()).toEqual({
    ...before, attrs: [{ product_id: product.id, attribute_id: attribute.id, value: 'Hồng' }],
  });
  const siblingValue = before.sibling.id;
  expect(await db.selectFrom('product_variant_values').select('value')
    .where('product_id', '=', siblingValue).execute()).toEqual([{ value: 'Cam' }]);
  const entries = await audits(product.id);
  expect(entries.filter(entry => entry.action === 'product.variant_values_update')).toHaveLength(1);
  await expect(edit(product.id, changeColor('Đỏ', 'Tím'))).rejects.toMatchObject({ status: 409, code: 'VARIANT_CHANGED' });
  await expect(edit(product.id, { variantValues: [{ attributeId: randomUUID(), expectedValue: 'Hồng', value: 'Tím' }] }))
    .rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' });
  expect(await audits(product.id)).toEqual(entries);
});

it('rejects variant changes on a standalone SKU and invalid variant patches', async () => {
  const { id } = await addProduct('STANDALONE-ATTRIBUTE');
  const attributeId = randomUUID();
  const row = { attributeId, expectedValue: 'Đỏ', value: 'Cam' };
  await expect(edit(id, { variantValues: [row] })).rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' });
  for (const variantValues of [[], [row, row], [{ ...row, value: ' ' }], [{ ...row, value: 'X'.repeat(101) }]]) {
    expect(updateProductSchema.safeParse({ variantValues }).success).toBe(false);
  }
  expect(await audits(id)).toEqual([]);
});
