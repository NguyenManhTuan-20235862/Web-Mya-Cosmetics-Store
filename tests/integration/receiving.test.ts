import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { createUnit } from '../../apps/server/src/modules/catalog/units.js';
import { createProduct } from '../../apps/server/src/modules/catalog/service.js';
import { createDraft, completeReceipt } from '../../apps/server/src/modules/receiving/receipts.js';

let db: ReturnType<typeof makeDb>;
let user: string;
let warehouse: string;
let baseUnitId: string;

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test';
  if (!new URL(url).pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  db = makeDb(url);
  await migrate(db);
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Test warehouse' }).onConflict(c => c.column('code').doNothing()).execute();
  warehouse = (await db.selectFrom('warehouses').select('id').where('code', '=', 'TEST').executeTakeFirstOrThrow()).id;
  user = (await db.insertInto('users').values({ issuer: 'test', subject: randomUUID(), display_name: 'Test actor', role: 'WAREHOUSE' })
    .returning('id').executeTakeFirstOrThrow()).id;
  baseUnitId = (await createUnit(db, user, 'Món ' + randomUUID())).id;
});
afterAll(async () => { await db?.destroy(); });

async function starter(quantity: number) {
  const product = await createProduct(db, user, { sku: 'TEST-' + randomUUID().slice(0, 12).toUpperCase(), name: 'Test SKU', baseUnitId });
  const draft = await createDraft(db, user, { supplier: 'Test supplier', note: '', lines: [{ productId: product.id, quantity, unitPriceMinor: '2000' }] });
  return { product, draft };
}

describe('PostgreSQL receiving transactions', () => {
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
    const balance = await db.selectFrom('stock_balances').select('on_hand').where('product_id', '=', product.id).executeTakeFirstOrThrow();
    expect(balance.on_hand).toBe(5);
  });

  it('rolls back document and receipt on a database constraint failure', async () => {
    const { product, draft } = await starter(1);
    await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: product.id, on_hand: 2147483647 }).execute();
    await expect(completeReceipt(db, user, draft.id)).rejects.toMatchObject({ code: '22003' });
    expect(await db.selectFrom('purchase_receipts').select('status').where('id', '=', draft.id).executeTakeFirst()).toEqual({ status: 'DRAFT' });
    expect(await db.selectFrom('documents').select('id').where('receipt_id', '=', draft.id).executeTakeFirst()).toBeUndefined();
    expect(await db.selectFrom('stock_movements').select('id').where('product_id', '=', product.id).execute()).toHaveLength(0);
  });
});
