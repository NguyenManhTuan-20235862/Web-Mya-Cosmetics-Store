import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { createUnit, listUnits } from '../../apps/server/src/modules/catalog/units.js';
import { createProduct } from '../../apps/server/src/modules/catalog/service.js';
import { createDraft, completeReceipt, draftSchema, readCompletedReceipt } from '../../apps/server/src/modules/receiving/receipts.js';
import { renderReceiptHtml } from '../../apps/server/src/modules/documents/receipt-pdf.js';

const schema = 'receiving_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let user: string;
let warehouse: string;
let baseUnitId: string;

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test';
  if (!new URL(url).pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  const isolated = new URL(url);
  root = makeDb(url);
  await root.schema.createSchema(schema).execute();
  isolated.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(isolated.href);
  await migrate(db, schema);
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Test warehouse' }).onConflict(c => c.column('code').doNothing()).execute();
  warehouse = (await db.selectFrom('warehouses').select('id').where('code', '=', 'TEST').executeTakeFirstOrThrow()).id;
  user = (await db.insertInto('users').values({ issuer: 'test', subject: randomUUID(), display_name: 'Test actor', role: 'STAFF' })
    .returning('id').executeTakeFirstOrThrow()).id;
  baseUnitId = (await createUnit(db, user, 'Món ' + randomUUID())).id;
});
afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function starter(quantity: number) {
  const product = await createProduct(db, user, { sku: 'TEST-' + randomUUID().slice(0, 12).toUpperCase(), name: 'Test SKU', baseUnitId });
  const draft = await createDraft(db, user, { supplier: 'Test supplier', note: '', lines: [{ productId: product.id, quantity, unitPriceMinor: '2000' }] });
  return { product, draft };
}

describe('PostgreSQL receiving transactions', () => {
  it('receives packs in base units, locks the factor and preserves the printed unit after a rename', async () => {
    const { product } = await starter(1);
    const pack = await createUnit(db, user, 'Hộp <6> ' + randomUUID());
    const key = { product_id: product.id, unit_id: pack.id };
    const change = (factor: number) => db.updateTable('product_units').set({ factor })
      .where('product_id', '=', product.id).where('unit_id', '=', pack.id).execute();
    await expect(db.insertInto('product_units').values({ ...key, factor: 1 }).execute()).rejects.toMatchObject({ code: '23514' });
    await db.insertInto('product_units').values({ ...key, factor: 5, direct_sale: false }).execute();
    expect((await listUnits(db)).find(u => u.id === pack.id)?.skuCount).toBe(1);
    const line = { productId: product.id.toUpperCase(), unitId: pack.id.toUpperCase(), quantity: 2, unitPriceMinor: '60000' };
    const command = draftSchema.parse({ supplier: 'NCC', lines: [line] });
    expect(draftSchema.safeParse({ ...command, lines: [line, ...command.lines] }).success).toBe(false);
    const stale = await createDraft(db, user, command);
    await change(6);
    await expect(completeReceipt(db, user, stale.id)).rejects.toMatchObject({ status: 409, code: 'UNIT_CHANGED' });
    const draft = await createDraft(db, user, command);
    const result = await completeReceipt(db, user, draft.id);
    await completeReceipt(db, user, draft.id);
    await expect(change(7)).rejects.toMatchObject({ code: '23514' });
    expect(await db.selectFrom('stock_balances').select(['on_hand', 'avg_cost', 'version'])
      .where('product_id', '=', product.id).executeTakeFirst()).toEqual({ on_hand: 12, avg_cost: '10000.000000', version: 1 });
    await db.updateTable('units').set({ name: 'Tên đã đổi' }).where('id', '=', pack.id).execute();
    const receipt = await readCompletedReceipt(db, draft.id);
    expect(receipt.lines[0]).toMatchObject({ quantity: 2, unitFactor: 6, quantityBase: 12, unitName: pack.name, lineTotalMinor: '120000' });
    const doc = await db.selectFrom('documents').select('snapshot').where('id', '=', result.documentId).executeTakeFirstOrThrow();
    expect(renderReceiptHtml(doc.snapshot)).toContain('2 Hộp &lt;6&gt;');
  });

  it('rejects a foreign, disabled or overflowing unit and keeps the base price in sync', async () => {
    const { product } = await starter(1);
    const box = await createUnit(db, user, 'Thùng ' + randomUUID());
    const draft = () => createDraft(db, user, { supplier: 'NCC', note: '',
      lines: [{ productId: product.id, unitId: box.id, quantity: 1000000, unitPriceMinor: '1' }] });
    await expect(draft()).rejects.toMatchObject({ code: 'UNIT_INVALID' });
    await db.insertInto('product_units').values({ product_id: product.id, unit_id: box.id, factor: 2148, active: false }).execute();
    await expect(draft()).rejects.toMatchObject({ code: 'UNIT_INVALID' });
    await db.updateTable('product_units').set({ active: true }).where('unit_id', '=', box.id).execute();
    await expect(draft()).rejects.toMatchObject({ code: 'QUANTITY_OVERFLOW' });
    await db.updateTable('products').set({ sale_price_vnd: '0' }).where('id', '=', product.id).execute();
    expect(await db.selectFrom('product_units').select(['sale_price_vnd', 'factor', 'direct_sale'])
      .where('product_id', '=', product.id).where('unit_id', '=', baseUnitId).executeTakeFirst())
      .toEqual({ sale_price_vnd: '0', factor: 1, direct_sale: true });
  });

  it('does not mutate on draft, then concurrent completion only adds inventory and a document once', async () => {
    const { product, draft } = await starter(10);
    expect(await db.selectFrom('stock_balances').selectAll().where('product_id', '=', product.id).executeTakeFirst()).toBeUndefined();
    const result = await Promise.all([completeReceipt(db, user, draft.id), completeReceipt(db, user, draft.id)]);
    expect(result[0].documentId).toBe(result[1].documentId);
    const balance = await db.selectFrom('stock_balances').selectAll().where('product_id', '=', product.id).executeTakeFirstOrThrow();
    expect(balance.on_hand).toBe(10);
    const movements = await db.selectFrom('stock_movements').select('delta').where('product_id', '=', product.id).execute();
    expect(movements).toEqual([{ delta: 10 }]);
    expect(await db.selectFrom('jobs').select('status').where('document_id', '=', result[0].documentId).execute()).toEqual([{ status: 'PENDING' }]);
  });

  it('serializes increments from two distinct receipts for the same SKU', async () => {
    const { product, draft } = await starter(1);
    const second = await createDraft(db, user, { supplier: 'Other test supplier', note: '',
      lines: [{ productId: product.id, quantity: 4, unitPriceMinor: '0' }] });
    await Promise.all([completeReceipt(db, user, draft.id), completeReceipt(db, user, second.id)]);
    const balance = await db.selectFrom('stock_balances').select(['on_hand', 'avg_cost', 'version'])
      .where('product_id', '=', product.id).executeTakeFirstOrThrow();
    expect(balance).toEqual({ on_hand: 5, avg_cost: '400.000000', version: 2 });
    const movements = await db.selectFrom('stock_movements').select(['balance_version', 'quantity_before', 'quantity_after', 'document_id'])
      .where('product_id', '=', product.id).orderBy('balance_version').execute();
    expect(movements.map(row => row.balance_version)).toEqual([1, 2]);
    expect(movements[1]!.quantity_before).toBe(movements[0]!.quantity_after);
    expect(movements.map(row => row.document_id)).toEqual(expect.arrayContaining([draft.id, second.id]));
  });

  it('rolls back earlier inventory writes when a later line overflows', async () => {
    const one = await starter(1);
    const two = await starter(1);
    const [first, last] = [one.product.id, two.product.id].sort();
    const draft = await createDraft(db, user, { supplier: 'Test supplier', note: '',
      lines: [first!, last!].map(productId => ({ productId, quantity: 1, unitPriceMinor: '2000' })) });
    await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: last!, on_hand: 2147483647 }).execute();
    await expect(completeReceipt(db, user, draft.id)).rejects.toMatchObject({ status: 409, code: 'STOCK_RANGE_EXCEEDED' });
    expect(await db.selectFrom('purchase_receipts').select('status').where('id', '=', draft.id).executeTakeFirst()).toEqual({ status: 'DRAFT' });
    expect(await db.selectFrom('documents').select('id').where('receipt_id', '=', draft.id).executeTakeFirst()).toBeUndefined();
    expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id', '=', first!).executeTakeFirst()).toBeUndefined();
    expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', draft.id).execute()).toHaveLength(0);
  });

  it.each([
    { onHand: -3, incoming: 10, expected: 7 },
    { onHand: -8, incoming: 5, expected: -3 },
  ])('uses the incoming cost when replenishing historical stock of $onHand', async ({ onHand, incoming, expected }) => {
    const { product, draft } = await starter(incoming);
    await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: product.id,
      on_hand: onHand, avg_cost: '100000' }).execute();
    await completeReceipt(db, user, draft.id);
    expect(await db.selectFrom('stock_balances').select(['on_hand', 'avg_cost'])
      .where('product_id', '=', product.id).executeTakeFirst()).toEqual({ on_hand: expected, avg_cost: '2000.000000' });
  });

  it('keeps a receipt in draft when positive stock has no known cost', async () => {
    const { product, draft } = await starter(1);
    await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: product.id, on_hand: 2 }).execute();
    await expect(completeReceipt(db, user, draft.id)).rejects.toMatchObject({ status: 409, code: 'STOCK_COST_UNKNOWN' });
    expect(await db.selectFrom('purchase_receipts').select('status').where('id', '=', draft.id).executeTakeFirst()).toEqual({ status: 'DRAFT' });
  });
});
