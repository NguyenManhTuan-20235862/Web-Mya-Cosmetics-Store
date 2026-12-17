import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addLedger } from '../../apps/server/migrations/009-inventory-ledger.js';
import { up as addCost } from '../../apps/server/migrations/010-inventory-cost.js';
import { up as addPosts } from '../../apps/server/migrations/013-inventory-posts.js';
import { postStock, withStockTransaction, type StockLine } from '../../apps/server/src/modules/inventory/post.js';
import { makeDb, sql, type StockMovementKind } from '../../apps/server/src/platform/db.js';

const schema = 'posting_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let warehouseId: string;
let actorId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const up of [initial, addPermissions, addLedger, addCost, addPosts]) {
    await db.transaction().execute(trx => up(trx as unknown as Parameters<typeof up>[0]));
  }
  warehouseId = (await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' })
    .returning('id').executeTakeFirstOrThrow()).id;
  actorId = (await db.insertInto('users').values({ issuer: 'test', subject: 'warehouse', display_name: 'Nhân viên thử', role: 'STAFF' })
    .returning('id').executeTakeFirstOrThrow()).id;
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function newSku() {
  const sku = 'SKU-' + randomUUID().toUpperCase();
  return (await db.insertInto('products').values({ sku, name: sku }).returning('id').executeTakeFirstOrThrow()).id;
}

const line = (productId: string, quantityBase: number) => ({ productId, quantityBase, lineId: randomUUID() });
const balance = (productId: string) => db.selectFrom('stock_balances').select(['on_hand', 'avg_cost', 'version'])
  .where('warehouse_id', '=', warehouseId).where('product_id', '=', productId).executeTakeFirst();
const movements = (productId: string) => db.selectFrom('stock_movements').selectAll().where('product_id', '=', productId)
  .orderBy('balance_version').execute();

function submit<K extends StockMovementKind>(
  kind: K, lines: readonly StockLine<NoInfer<K>>[], documentId: string = randomUUID(), key?: string,
) {
  const document = { kind, warehouseId, documentId };
  return withStockTransaction(db, trx => postStock(trx,
    key === undefined ? document : { ...document, request: { actorId, key } }, lines));
}

async function receipt(productId: string, quantity: number, unitPrice: string, factor = 1) {
  const { id: documentId } = await db.insertInto('purchase_receipts').values({
    code: randomUUID(), warehouse_id: warehouseId, supplier_name: 'NCC thử', note: '', created_by: actorId,
    status: 'DRAFT', completed_at: null,
  }).returning('id').executeTakeFirstOrThrow();
  const saved = await db.insertInto('purchase_receipt_lines').values({
    receipt_id: documentId, product_id: productId, sku_snapshot: 'SKU', name_snapshot: 'Test', quantity, unit_price_minor: unitPrice,
  }).returning('id').executeTakeFirstOrThrow();
  return { documentId, line: { lineId: saved.id, productId, quantityBase: quantity * factor,
    netAmountVnd: (BigInt(quantity) * BigInt(unitPrice)).toString() } };
}

async function receive(productId: string, quantity: number, unitPrice: string, factor = 1) {
  const draft = await receipt(productId, quantity, unitPrice, factor);
  return withStockTransaction(db, async trx => {
    await trx.selectFrom('purchase_receipts').select('id').where('id', '=', draft.documentId).forUpdate().executeTakeFirstOrThrow();
    return postStock(trx, { kind: 'RECEIPT', warehouseId, documentId: draft.documentId }, [draft.line]);
  });
}

it('SFB-01 permits one of two concurrent sales of the last two units', async () => {
  const [productId, sibling] = await Promise.all([newSku(), newSku()]);
  await submit('OPENING', [{ ...line(productId, 2), unitCost: '110000' }]);
  const result = await Promise.allSettled([
    submit('POS_SALE', [line(productId, 2)]),
    submit('POS_SALE', [line(productId, 2)]),
  ]);
  expect(result.filter(value => value.status === 'fulfilled')).toHaveLength(1);
  expect(result.find(value => value.status === 'rejected')).toMatchObject({ reason: { status: 409, code: 'STOCK_INSUFFICIENT' } });
  expect(await balance(productId)).toEqual({ on_hand: 0, avg_cost: '110000.000000', version: 2 });
  expect(await balance(sibling)).toBeUndefined();
  expect(await movements(productId)).toMatchObject([{ kind: 'OPENING', delta: 2 }, {
    kind: 'POS_SALE', delta: -2, quantity_before: 2, quantity_after: 0, unit_cost: '110000.000000',
  }]);
});

it('aggregates demand before writing and locks crossed multi-SKU documents in the same order', async () => {
  const [one, two] = await Promise.all([newSku(), newSku()]);
  await submit('OPENING', [{ ...line(one, 3), unitCost: '0' }, { ...line(two, 3), unitCost: '0' }]);
  await expect(submit('PICKUP', [line(one, 2), line(one, 2), line(two, 1)]))
    .rejects.toMatchObject({ code: 'STOCK_INSUFFICIENT' });
  expect(await balance(two)).toMatchObject({ on_hand: 3, version: 1 });
  await Promise.all([
    submit('PICKUP', [line(one, 1), line(two, 1)]),
    submit('PICKUP', [line(two, 1), line(one, 1)]),
  ]);
  expect(await balance(one)).toMatchObject({ on_hand: 1, version: 3 });
  expect(await balance(two)).toMatchObject({ on_hand: 1, version: 3 });
});

it('returns persisted results on concurrent duplicate requests and rejects conflicting document or request reuse', async () => {
  const id = await newSku();
  await submit('OPENING', [{ ...line(id, 5), unitCost: '2' }]);
  const documentId = randomUUID();
  const entries = [line(id, 1), line(id, 2)];
  const [original, duplicate] = await Promise.all([
    submit('PICKUP', entries, documentId, 'same-key'),
    submit('PICKUP', [...entries].reverse(), documentId, 'same-key'),
  ]);
  expect(duplicate).toEqual(original);
  expect(await submit('PICKUP', entries, documentId, 'changed-key')).toEqual(original);
  await expect(submit('PICKUP', [{ ...entries[0]!, quantityBase: 2 }, entries[1]!], documentId))
    .rejects.toMatchObject({ code: 'STOCK_POST_CONFLICT' });
  await expect(submit('PICKUP', [line(id, 1)], randomUUID(), 'changed-key'))
    .rejects.toMatchObject({ code: 'STOCK_REQUEST_CONFLICT' });
  expect(await balance(id)).toEqual({ on_hand: 2, avg_cost: '2.000000', version: 3 });
});

it('keeps unchanged counts idempotent and checks every counted version before any write', async () => {
  const [one, two] = await Promise.all([newSku(), newSku()]);
  await submit('OPENING', [{ ...line(one, 1), unitCost: '0' }]);
  const documentId = randomUUID();
  const counted = { ...line(one, 1), expectedVersion: 1 };
  const first = await submit('STOCKTAKE', [counted], documentId);
  expect(first).toMatchObject([{ movementId: null, balanceVersion: 1, avgCost: '0.000000' }]);
  await submit('POS_SALE', [line(one, 1)]);
  expect(await submit('STOCKTAKE', [counted], documentId)).toEqual(first);
  await expect(submit('STOCKTAKE', [
    { ...line(two, 2), expectedVersion: 0, unitCost: '3' }, { ...line(one, 0), expectedVersion: 1 },
  ])).rejects.toMatchObject({ code: 'STOCK_VERSION_CHANGED' });
  expect(await balance(two)).toBeUndefined();
  await expect(submit('STOCKTAKE', [{ ...line(two, 2), expectedVersion: 0 }]))
    .rejects.toMatchObject({ code: 'STOCK_COST_UNKNOWN' });
  const count = await submit('STOCKTAKE', [{ ...line(two, 2), expectedVersion: 0, unitCost: '3' }]);
  expect(count).toMatchObject([{ onHand: 2, avgCost: '3.000000' }]);
});

it('prices a purchased pack in base units, keeps signed opening stock and values WAC without early rounding', async () => {
  const [negative, pack, precise] = await Promise.all([newSku(), newSku(), newSku()]);
  await submit('OPENING', [{ ...line(negative, -8), unitCost: '100000' }]);
  await expect(submit('OPENING', [line(negative, 1)])).rejects.toMatchObject({ code: 'STOCK_OPENING_EXISTS' });
  await expect(submit('PICKUP', [line(negative, 1)])).rejects.toMatchObject({ code: 'STOCK_INSUFFICIENT' });
  expect(await receive(negative, 5, '120000')).toMatchObject([{ onHand: -3, avgCost: '120000.000000' }]);
  expect(await receive(negative, 4, '150000')).toMatchObject([{ onHand: 1, avgCost: '150000.000000' }]);
  expect(await receive(pack, 2, '40000', 4)).toMatchObject([{ onHand: 8, unitCost: '10000.000000', avgCost: '10000.000000' }]);
  await submit('OPENING', [{ ...line(precise, 1), unitCost: '0' }]);
  expect(await receive(precise, 1, '1', 3)).toMatchObject([{ onHand: 4, unitCost: '0.333333', avgCost: '0.250000' }]);
});

it('shares the source limit between sales returns and delivery returns and uses the original issue cost', async () => {
  const id = await newSku();
  await submit('OPENING', [{ ...line(id, 5), unitCost: '100' }]);
  const [pickup] = await submit('PICKUP', [line(id, 4)]);
  await receive(id, 1, '200');
  const sourceMovementId = pickup!.movementId!;
  const results = await Promise.allSettled([
    submit('SALES_RETURN', [{ ...line(id, 3), sourceMovementId }]),
    submit('DELIVERY_RETURN', [{ ...line(id, 3), sourceMovementId }]),
  ]);
  expect(results.find(value => value.status === 'fulfilled')).toMatchObject({
    value: [{ avgCost: '120.000000', unitCost: '100.000000', onHand: 5 }],
  });
  expect(results.find(value => value.status === 'rejected')).toMatchObject({ reason: { code: 'STOCK_RETURN_EXCEEDED' } });
  await submit('DELIVERY_RETURN', [{ ...line(id, 1), sourceMovementId }]);
  await expect(submit('SALES_RETURN', [{ ...line(id, 1), sourceMovementId }]))
    .rejects.toMatchObject({ code: 'STOCK_RETURN_EXCEEDED' });
  expect(await movements(id)).toHaveLength(5);
});

it('prices purchase returns at current WAC and enforces remaining receipt quantity', async () => {
  const id = await newSku();
  const [original] = await receive(id, 2, '100');
  await receive(id, 2, '200');
  const sourceMovementId = original!.movementId!;
  expect(await submit('PURCHASE_RETURN', [{ ...line(id, 2), sourceMovementId }]))
    .toMatchObject([{ onHand: 2, unitCost: '150.000000', avgCost: '150.000000' }]);
  await expect(submit('PURCHASE_RETURN', [{ ...line(id, 1), sourceMovementId }]))
    .rejects.toMatchObject({ code: 'STOCK_RETURN_EXCEEDED' });
});

it('rolls back every balance update, movement, and request claim when a later line fails', async () => {
  const ids = [await newSku(), await newSku()].sort();
  const draft = await receipt(ids[0]!, 1, '10');
  await expect(submit('RECEIPT', [draft.line, { ...line(ids[1]!, 1), netAmountVnd: '10' }], draft.documentId, 'recover'))
    .rejects.toMatchObject({ code: '23503' });
  expect(await balance(ids[0]!)).toBeUndefined();
  expect(await balance(ids[1]!)).toBeUndefined();
  expect(await movements(ids[0]!)).toEqual([]);
  expect(await submit('RECEIPT', [draft.line], draft.documentId, 'recover')).toMatchObject([{ onHand: 1 }]);
});

it('retries a PostgreSQL serialization failure within the same command and stops after three attempts', async () => {
  const id = await newSku();
  const document = { kind: 'OPENING' as const, warehouseId, documentId: randomUUID() };
  const entries = [{ ...line(id, 2), unitCost: '0' }];
  const retries: [string, number][] = [];
  let attempts = 0;
  await expect(withStockTransaction(db, async trx => {
    await postStock(trx, document, entries);
    if (++attempts < 3) {
      await sql`do $$ begin raise exception 'test retry' using errcode = '40001'; end $$`.execute(trx);
    }
  }, (code, attempt) => retries.push([code, attempt]))).resolves.toBeUndefined();
  expect(retries).toEqual([['40001', 1], ['40001', 2]]);
  expect(await movements(id)).toHaveLength(1);

  await expect(withStockTransaction(db, trx =>
    sql`do $$ begin raise exception 'test retry ceiling' using errcode = '40P01'; end $$`.execute(trx),
  )).rejects.toMatchObject({ code: '40P01' });
});
