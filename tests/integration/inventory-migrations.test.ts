import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addInventoryLedger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as addInventoryCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';

let db: ReturnType<typeof makeDb>;
let root: ReturnType<typeof makeDb>;
let schema: string;
let warehouse: string;
let actor: string;

beforeEach(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  schema = 'inventory_' + randomUUID().replaceAll('-', '');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await db.transaction().execute(initial);
  warehouse = (await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' })
    .returning('id').executeTakeFirstOrThrow()).id;
  actor = (await db.insertInto('users').values({ issuer: 'test', subject: 'test', display_name: 'Test', role: 'ADMIN' })
    .returning('id').executeTakeFirstOrThrow()).id;
});

afterEach(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const occurredAt = new Date('2026-01-02T03:40:00Z');

async function legacySku(sku: string, entries: ReadonlyArray<readonly [number, string]>) {
  const product = await db.insertInto('products').values({ sku, name: sku }).returning('id').executeTakeFirstOrThrow();
  const movements = [];
  let balance = 0;
  for (const [index, [quantity, price]] of entries.entries()) {
    const receipt = await db.insertInto('purchase_receipts').values({ code: sku + '-' + index, warehouse_id: warehouse,
      supplier_name: 'NCC cũ', note: '', created_by: actor, status: 'COMPLETED', completed_at: occurredAt })
      .returning('id').executeTakeFirstOrThrow();
    const line = await db.insertInto('purchase_receipt_lines').values({ receipt_id: receipt.id, product_id: product.id,
      sku_snapshot: sku, name_snapshot: sku, quantity, unit_price_minor: price }).returning('id').executeTakeFirstOrThrow();
    const movementId = randomUUID();
    await sql`insert into stock_movements (id, warehouse_id, product_id, receipt_line_id, kind, delta,
      quantity_before, quantity_after, occurred_at)
      values (${movementId}, ${warehouse}, ${product.id}, ${line.id}, 'RECEIPT', ${quantity}, ${balance},
        ${balance + quantity}, ${occurredAt})`.execute(db);
    movements.push({ id: movementId, receiptId: receipt.id, lineId: line.id, quantity });
    balance += quantity;
  }
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: product.id, on_hand: balance,
    version: entries.length }).execute();
  return { id: product.id, movements };
}

it('replays three SKU histories and preserves receipt identity, quantities and tied timestamps', async () => {
  const normal = await legacySku('NORMAL', [[10, '100000'], [5, '130000']]);
  const free = await legacySku('FREE', [[3, '0']]);
  const fractional = await legacySku('FRACTIONAL', [[2, '0'], [1, '1'], [1, '0']]);
  await db.transaction().execute(async trx => {
    await addInventoryLedger(trx);
    await addInventoryCost(trx);
  });

  for (const [sku, quantity, costs] of [
    [normal, 15, ['100000.000000', '110000.000000']],
    [free, 3, ['0.000000']],
    [fractional, 4, ['0.000000', '0.333333', '0.250000']],
  ] as const) {
    const movements = await db.selectFrom('stock_movements')
      .select(['id', 'receipt_line_id', 'document_id', 'line_id', 'document_type', 'balance_version',
        'delta', 'quantity_before', 'quantity_after', 'avg_cost_after', 'occurred_at'])
      .where('product_id', '=', sku.id).orderBy('balance_version').execute();
    let before = 0;
    expect(movements).toEqual(sku.movements.map(({ id, receiptId, lineId, quantity: delta }, index) => {
      const after = before + delta;
      const expected = { id, receipt_line_id: lineId, document_id: receiptId, line_id: lineId,
        document_type: 'PURCHASE_RECEIPT', balance_version: index + 1, delta, quantity_before: before,
        quantity_after: after, avg_cost_after: costs[index], occurred_at: occurredAt };
      before = after;
      return expected;
    }));
    expect(await db.selectFrom('stock_balances').select(['on_hand', 'version', 'avg_cost'])
      .where('product_id', '=', sku.id).executeTakeFirst()).toEqual({
      on_hand: quantity, version: costs.length, avg_cost: costs.at(-1),
    });
  }
});

it('rejects a broken quantity history and keeps the old schema and data for recovery', async () => {
  const sku = await legacySku('BROKEN', [[10, '100000'], [5, '130000']]);
  await db.updateTable('stock_balances').set({ on_hand: 14 }).where('product_id', '=', sku.id).execute();
  await expect(db.transaction().execute(addInventoryLedger)).rejects.toThrow('inconsistent balance or movement chain');

  const oldBalance = await sql<{ on_hand: number; version: number; reserved: number }>`
    select on_hand, version, reserved from stock_balances where product_id = ${sku.id}
  `.execute(db);
  expect(oldBalance.rows).toEqual([{ on_hand: 14, version: 2, reserved: 0 }]);
  await expect(db.selectFrom('stock_movements').select('balance_version').execute()).rejects.toMatchObject({ code: '42703' });
});
