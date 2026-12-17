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
import {
  productNotesUpdateSchema,
  readProductNotes,
  updateProductNotes,
} from '../../apps/server/src/modules/catalog/product-notes.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'product_notes_' + randomUUID().replaceAll('-', '');
const emptyNotes = { description: '', orderNote: '', invoiceNote: '' };
const groupId = randomUUID();
const firstId = randomUUID();
const siblingId = randomUUID();
const editableId = randomUUID();
const inactiveId = randomUUID();
const inactiveAssignedId = randomUUID();
const actorId = randomUUID();
const start = '2026-12-09T17:00:00.000Z';
const end = '2026-12-10T16:59:59.999Z';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const up of [initial, addPermissions, addBaseUnits, addProductGroups, addProductVariants, addProductNotes, addProductFavorites, addProductStockThresholds, addCatalog]) {
    await db.transaction().execute(up);
  }

  await db.insertInto('users').values({
    id: actorId, issuer: 'test', subject: 'editor', display_name: 'Editor', role: 'STAFF',
  }).execute();
  const unit = await db.insertInto('units').values({ name: 'Thỏi', normalized_name: 'thỏi' })
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('product_groups').values({ id: groupId, name: 'Son Đỏ' }).execute();
  await db.insertInto('products').values([
    { id: firstId, sku: 'SON-01', name: 'Đỏ nhạt', product_group_id: groupId, barcode: '98765',
      description: 'Màu đặc biệt %_\\'.normalize('NFD'), created_at: new Date(start) },
    { id: siblingId, sku: 'SON-02', name: 'Đỏ đậm', product_group_id: groupId,
      order_note: 'Đặt gấp', invoice_note: 'Chỉ hóa đơn', created_at: new Date(end) },
    { id: editableId, sku: 'SON-03', name: 'Hồng', product_group_id: groupId, created_at: new Date('2026-12-10T17:00:00.000Z') },
    { sku: 'SON-00', name: 'Cam', product_group_id: groupId, created_at: new Date('2026-12-09T16:59:59.999Z') },
    { id: inactiveId, sku: 'ARCHIVED', name: 'Chưa gán đơn vị', active: false },
    { id: inactiveAssignedId, sku: 'ARCHIVED-2', name: 'Đã gán đơn vị', active: false, base_unit_id: unit.id },
  ]).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

describe('product notes', () => {
  it('reads defaults and uses the catalog visibility rule for inactive SKUs', async () => {
    expect(await readProductNotes(db, editableId, 'STAFF')).toEqual(emptyNotes);
    expect(await readProductNotes(db, inactiveId, 'ADMIN')).toEqual(emptyNotes);
    await expect(readProductNotes(db, inactiveId, 'STAFF')).rejects.toMatchObject({ status: 404 });
    expect(await readProductNotes(db, inactiveAssignedId, 'ADMIN')).toEqual(emptyNotes);
    await expect(readProductNotes(db, inactiveAssignedId, 'STAFF')).rejects.toMatchObject({ status: 404 });
    await expect(readProductNotes(db, randomUUID(), 'ADMIN')).rejects.toMatchObject({ status: 404 });
    await expect(updateProductNotes(db, actorId, inactiveId, { orderNote: 'test' }))
      .rejects.toMatchObject({ status: 404 });
  });

  it('preserves plain text and siblings, clears explicit blanks, and audits only changes after retry', async () => {
    const text = '<b>Đỏ</b>\n\tĐặt gấp';
    const input = productNotesUpdateSchema.parse({
      description: '  ' + text.normalize('NFD').replace('\n', '\r\n') + '  ',
      orderNote: 'Hàng mới',
    });
    const sibling = await readProductNotes(db, siblingId, 'STAFF');
    const expected = { ...emptyNotes, description: text, orderNote: 'Hàng mới' };
    expect(await updateProductNotes(db, actorId, editableId, input)).toEqual(expected);
    expect(await updateProductNotes(db, actorId, editableId, input)).toEqual(expected);
    const clear = productNotesUpdateSchema.parse({ description: ' \n\t ' });
    await updateProductNotes(db, actorId, editableId, clear);
    expect(await readProductNotes(db, editableId, 'STAFF')).toEqual({ ...expected, description: '' });
    expect(await readProductNotes(db, siblingId, 'STAFF')).toEqual(sibling);
    const logs = await db.selectFrom('audit_logs').select(['action', 'actor_id', 'details'])
      .where('entity_id', '=', editableId).execute();
    expect(logs).toEqual(expect.arrayContaining([
      { action: 'product.notes_update', actor_id: actorId, details: { fields: ['description', 'orderNote'] } },
      { action: 'product.notes_update', actor_id: actorId, details: { fields: ['description'] } },
    ]));
    expect(logs).toHaveLength(2);
  });

  it('serializes concurrent edits to different fields and rolls back if auditing fails', async () => {
    const { id } = await db.insertInto('products').values({ sku: 'LOCK-01', name: 'Ghi chú' })
      .returning('id').executeTakeFirstOrThrow();
    await Promise.all([
      updateProductNotes(db, actorId, id, { description: 'Mô tả mới' }),
      updateProductNotes(db, actorId, id, { orderNote: 'Ghi chú mới' }),
    ]);
    await expect(updateProductNotes(db, randomUUID(), id, { invoiceNote: 'Không ghi' }))
      .rejects.toMatchObject({ code: '23503' });
    expect(await readProductNotes(db, id, 'STAFF'))
      .toEqual({ description: 'Mô tả mới', orderNote: 'Ghi chú mới', invoiceNote: '' });
  });

  it('rejects empty patches, unknown fields, controls, malformed Unicode and overlong notes', () => {
    for (const input of [
      {}, { description: 'ok', unknown: true }, { invoiceNote: '\0' },
      { invoiceNote: '\r' }, { description: '\ud800' }, { orderNote: '😀'.repeat(4001) },
    ]) expect(productNotesUpdateSchema.safeParse(input).success).toBe(false);
    expect(productNotesUpdateSchema.safeParse({ orderNote: '😀'.repeat(4000) }).success).toBe(true);
  });
});

const find = (query: Record<string, string>) => listProductCatalog(db, productCatalogQuery.parse(query), { id: actorId, role: 'STAFF', permissions: ['product.view', 'product.saleprice.view'] });
const skuIds = async (query: Record<string, string>) =>
  (await find(query)).items.flatMap(item => item.skus.map(sku => sku.id));

describe('advanced catalog filters', () => {
  it('folds accents, treats wildcard characters literally, and applies all criteria to the same SKU', async () => {
    expect(await skuIds({ codeName: ' SON DO ', notes: 'Mau dac biet %_\\' })).toEqual([firstId]);
    expect(await skuIds({ codeName: 'son-01', notes: 'dat gap' })).toEqual([]);
    expect(await skuIds({ codeName: 'son-02', notes: 'dat gap' })).toEqual([siblingId]);
    expect(await skuIds({ notes: 'chi hoa don' })).toEqual([]);
    expect(await skuIds({ codeName: '98765' })).toEqual([]);
    expect(await skuIds({ q: '98765', codeName: 'son do', notes: 'dac biet' })).toEqual([firstId]);
    expect(await skuIds({ q: '98765', codeName: 'son do', notes: 'dat gap' })).toEqual([]);
    expect(await skuIds({ notes: '\u0301' })).toEqual([]);
  });

  it('filters an inclusive Vietnam calendar day prior to grouping and pagination', async () => {
    const dateRange = { createdFrom: '2026-12-10', createdTo: '2026-12-10' };
    const result = await find({ ...dateRange, codeName: 'son do', page: '9' });
    expect(result).toMatchObject({ page: 1, totalGroups: 1, totalSkus: 2 });
    const skus = result.items[0]!.skus;
    expect(skus.map(sku => [sku.id, new Date(sku.createdOn).toISOString()])).toEqual([
      [siblingId, end], [firstId, start],
    ]);
    expect(await skuIds({ ...dateRange, codeName: 'son-02', notes: 'dat gap' })).toEqual([siblingId]);
    expect(await skuIds({ ...dateRange, q: 'son-03' })).toEqual([]);
  });

  it('rejects impossible days, reversed ranges and excessive lengths', () => {
    for (const input of [
      { createdFrom: '2026-02-29' }, { createdTo: '0000-01-01' }, { createdTo: '2026-12-1' },
      { createdFrom: '2026-12-11', createdTo: '2026-12-10' }, { codeName: 'a'.repeat(101) }, { notes: '\0' },
    ]) expect(productCatalogQuery.safeParse(input).success).toBe(false);
  });
});
