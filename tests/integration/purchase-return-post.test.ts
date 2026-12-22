import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import type { Access } from '../../apps/server/src/modules/identity/permissions.js';
import { postWorkspaceReceipt } from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import { createPurchaseReturnDraft } from '../../apps/server/src/modules/receiving/purchase-return-draft.js';
import { postPurchaseReturn, previewPurchaseReturn } from '../../apps/server/src/modules/purchase-returns/return-post.js';
import { createStocktakeDraft } from '../../apps/server/src/modules/stocktake/drafts.js';
import { balanceStocktake, previewStocktake } from '../../apps/server/src/modules/stocktake/finalize.js';

const namespace = 'return_post_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let owner: Access & { id: string };
let other: Access & { id: string };
let warehouseId: string;
let supplierId: string;
let unitId: string;
let packId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Run only with isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(namespace).execute();
  url.searchParams.set('options', '-c search_path=' + namespace);
  db = makeDb(url.href);
  for (const migration of Object.values(migrations)) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const account = async (role: 'ADMIN' | 'STAFF') =>
    db.insertInto('users').values({ issuer: 'return-post', subject: randomUUID(), role, display_name: 'Kiểm thử' })
      .returning('id').executeTakeFirstOrThrow();
  owner = { ...await account('ADMIN'), role: 'ADMIN' };
  other = { ...await account('STAFF'), role: 'STAFF', permissions: ['purchase.view', 'purchase.return.view', 'purchase.return.complete'] };
  warehouseId = (await db.insertInto('warehouses').values({ code: 'POST', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow()).id;
  supplierId = (await db.insertInto('suppliers').values({ name: 'NCC trên phiếu' }).returning('id').executeTakeFirstOrThrow()).id;
  unitId = (await db.insertInto('units').values({ name: 'Cái', normalized_name: 'cái' }).returning('id').executeTakeFirstOrThrow()).id;
  packId = (await db.insertInto('units').values({ name: 'Hộp', normalized_name: 'hộp' }).returning('id').executeTakeFirstOrThrow()).id;
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(namespace).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function addSku() {
  const productId = (await db.insertInto('products').values({ sku: 'S' + randomUUID().slice(0, 8).toUpperCase(), name: 'Fixture', base_unit_id: unitId })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({ product_id: productId, unit_id: packId, factor: 2 }).execute();
  return productId;
}

async function source(productId: string, prices: { quantity: number; price: string; pack?: boolean }[],
  payment?: { paidVnd: string; cashAccountId: string }) {
  const receipt = await db.insertInto('purchase_receipts').values({
    code: 'PN-' + randomUUID(), warehouse_id: warehouseId, supplier_id: supplierId, supplier_name: 'NCC trên phiếu',
    note: '', created_by: owner.id, status: 'DRAFT', completed_at: null, workspace: true,
  }).returning('id').executeTakeFirstOrThrow();
  const lines = await db.insertInto('purchase_receipt_lines').values(prices.map((line, index) => ({
    receipt_id: receipt.id, product_id: productId, sku_snapshot: 'S', name_snapshot: 'Fixture',
    unit_id: line.pack ? packId : unitId, unit_name: line.pack ? 'Hộp' : 'Cái', unit_factor: line.pack ? 2 : 1,
    quantity: line.quantity, unit_price_minor: line.price, position: index + 1,
  }))).returning('id').execute();
  await postWorkspaceReceipt(db, receipt.id, { id: owner.id, viewOthers: true, editOthers: true, pay: true },
    { expectedVersion: 1, operationId: randomUUID(), ...payment });
  return { id: receipt.id, lines: lines.map(line => line.id) };
}

async function draft(receipt: Awaited<ReturnType<typeof source>>, amounts: number[]) {
  return createPurchaseReturnDraft(db, owner, { requestId: randomUUID(), receiptId: receipt.id, note: '',
    lines: amounts.map((quantity, index) => ({ receiptLineId: receipt.lines[index]!, quantity, note: '' })) });
}
const submit = (id: string, operationId = randomUUID()) => postPurchaseReturn(db, owner, id, { expectedVersion: 1, operationId });

it('posts the exact cumulative value, uses current stock cost, preserves source and retries once', async () => {
  const sku = await addSku();
  const original = await source(sku, [{ quantity: 3, price: '33333.333333' }]);
  const last = await source(sku, [{ quantity: 3, price: '40000' }]);
  const values: string[] = [];
  for (let i = 0; i < 3; i++) {
    const ret = await draft(original, [1]);
    const preview = await previewPurchaseReturn(db, owner, ret.id, ret.version);
    await expect(postPurchaseReturn(db, other, ret.id, { expectedVersion: 1, operationId: randomUUID() }))
      .rejects.toMatchObject({ status: 404 });
    const operation = randomUUID();
    const [posted, retry] = await Promise.all([submit(ret.id, operation), submit(ret.id, operation)]);
    expect(retry).toEqual(posted);
    expect(posted.totalMinor).toBe(preview.totalMinor);
    expect(preview.debtDeltaMinor).toBe((-BigInt(preview.totalMinor)).toString());
    const moves = await db.selectFrom('stock_movements').select(['delta', 'unit_cost', 'source_movement_id']).where('document_id', '=', ret.id).execute();
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ delta: -1, unit_cost: '36666.666667' });
    const origin = await db.selectFrom('stock_movements').select('id').where('receipt_line_id', '=', original.lines[0]!).executeTakeFirstOrThrow();
    expect(moves[0]?.source_movement_id).toBe(origin.id);
    const debt = await db.selectFrom('supplier_purchase_return_debt_entries').select(['amount_vnd', 'supplier_id', 'receipt_id'])
      .where('return_id', '=', ret.id).execute();
    expect(debt).toEqual([{ amount_vnd: preview.debtDeltaMinor, supplier_id: supplierId, receipt_id: original.id }]);
    values.push(posted.totalMinor);
  }
  expect(values).toEqual(['33333', '33334', '33333']);
  const balance = await db.selectFrom('stock_balances').select(['on_hand', 'avg_cost']).where('product_id', '=', sku).executeTakeFirstOrThrow();
  expect(balance).toEqual({ on_hand: 3, avg_cost: '36666.666667' });
  const cost = await sql<{ cost: string; receipt_id: string }>`select cost,receipt_id from receipt_last_purchase_costs where product_id=${sku}`.execute(db);
  expect(cost.rows).toEqual([{ cost: '40000.000000', receipt_id: last.id }]);
  expect((await sql`select id from cashbook_cash_entries`.execute(db)).rows).toEqual([]);
  expect((await db.selectFrom('purchase_receipts').select('status').where('id', '=', original.id).executeTakeFirstOrThrow()).status).toBe('COMPLETED');
});

it('allows only one of two drafts racing the same original quantity', async () => {
  const sku = await addSku();
  const original = await source(sku, [{ quantity: 3, price: '100' }]);
  const left = await draft(original, [2]);
  const right = await draft(original, [2]);
  const results = await Promise.allSettled([submit(left.id), submit(right.id)]);
  expect(results.map(result => result.status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(await db.selectFrom('purchase_returns').select('id').where('receipt_id', '=', original.id).where('status', '=', 'RETURNED').execute()).toHaveLength(1);
  expect(await db.selectFrom('supplier_purchase_return_debt_entries').select('return_id').where('receipt_id', '=', original.id).execute()).toHaveLength(1);
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id', '=', sku).executeTakeFirstOrThrow()).on_hand).toBe(1);
});

it('groups mixed units against on-hand and leaves draft unchanged when source accounting is incomplete', async () => {
  const sku = await addSku();
  const original = await source(sku, [{ quantity: 2, price: '5' }, { quantity: 2, price: '10', pack: true }]);
  const ret = await draft(original, [2, 1]);
  await db.transaction().execute(trx => postStock(trx, { kind: 'POS_SALE', warehouseId, documentId: randomUUID() },
    [{ lineId: randomUUID(), productId: sku, quantityBase: 3 }]));
  await expect(submit(ret.id)).rejects.toMatchObject({ code: 'STOCK_INSUFFICIENT' });
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', ret.id).execute()).toEqual([]);
  const warm = await source(sku, [{ quantity: 1, price: '5' }]);
  expect(warm.id).not.toBe(original.id);
  await db.deleteFrom('supplier_receipt_debt_entries').where('receipt_id', '=', original.id).execute();
  await expect(submit(ret.id)).rejects.toMatchObject({ code: 'PURCHASE_RETURN_RECONCILE' });
  expect((await db.selectFrom('purchase_returns').select('status').where('id', '=', ret.id).executeTakeFirstOrThrow()).status).toBe('DRAFT');
  expect(await db.selectFrom('supplier_purchase_return_debt_entries').select('return_id').where('return_id', '=', ret.id).execute()).toEqual([]);
});

it('posts return of genuinely free goods without a zero debt event', async () => {
  const sku = await addSku();
  const original = await source(sku, [{ quantity: 1, price: '0' }]);
  const ret = await draft(original, [1]);
  expect(await submit(ret.id)).toMatchObject({ totalMinor: '0', status: 'RETURNED' });
  expect(await db.selectFrom('supplier_purchase_return_debt_entries').select('return_id').where('return_id', '=', ret.id).execute()).toEqual([]);
});

it('rolls back stock and line values if a signed debt insert fails after stock posting', async () => {
  const sku = await addSku();
  const original = await source(sku, [{ quantity: 3, price: '4' }]);
  const ret = await draft(original, [1]);
  const before = await db.selectFrom('stock_balances').selectAll().where('product_id', '=', sku).executeTakeFirstOrThrow();
  await sql`
    create function reject_return_debt_fixture() returns trigger language plpgsql as $$
    begin raise exception 'fixture write denied'; end $$;
    create trigger reject_return_debt_fixture before insert on supplier_purchase_return_debt_entries
      for each row execute function reject_return_debt_fixture();
  `.execute(db);
  try {
    await expect(submit(ret.id)).rejects.toThrow(/fixture write denied/u);
    const balance = await db.selectFrom('stock_balances').selectAll().where('product_id', '=', sku).executeTakeFirstOrThrow();
    expect(balance).toEqual(before);
    expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', ret.id).execute()).toEqual([]);
    expect(await db.selectFrom('purchase_return_lines').select(['net_minor', 'stock_unit_cost'])
      .where('return_id', '=', ret.id).execute()).toEqual([{ net_minor: null, stock_unit_cost: null }]);
  } finally {
    await sql`drop trigger reject_return_debt_fixture on supplier_purchase_return_debt_entries;
      drop function reject_return_debt_fixture()`.execute(db);
  }
});


it('records the negative contribution for a fully paid original without inventing a cash refund', async () => {
  const sku = await addSku();
  const fund = await sql<{ id: string }>`insert into cashbook_cash_accounts(warehouse_id,name)
    values (${warehouseId},'Quỹ thử trả') returning id`.execute(db);
  const cashAccountId = fund.rows[0]!.id;
  const sale = await sql<{ id: string }>`insert into sales_pos_invoices(warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,completed_at)
    values (${warehouseId},${cashAccountId},${owner.id},${randomUUID()},'fixture','HD-RETURN-FIXTURE',100,now()) returning id`.execute(db);
  await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,invoice_id,created_by,posted_at)
    values (${cashAccountId},'PT-RETURN-FIXTURE',100,${sale.rows[0]!.id},${owner.id},now())`.execute(db);
  const original = await source(sku, [{ quantity: 2, price: '10' }], { cashAccountId, paidVnd: '20' });
  const ret = await draft(original, [2]);
  expect(await previewPurchaseReturn(db, owner, ret.id, 1)).toMatchObject({ totalMinor: '20', debtDeltaMinor: '-20' });
  expect(await submit(ret.id)).toMatchObject({ totalMinor: '20', status: 'RETURNED' });
  expect(await db.selectFrom('supplier_purchase_return_debt_entries').select('amount_vnd').where('return_id', '=', ret.id).execute())
    .toEqual([{ amount_vnd: '-20' }]);
  const cash = await sql<{ amount: string }>`select amount_vnd as amount from cashbook_cash_entries
    where account_id=${cashAccountId} order by amount_vnd`.execute(db);
  expect(cash.rows).toEqual([{ amount: '-20' },{ amount: '100' }]);
});

it('requires a recount when a supplier return posts after the stocktake count', async () => {
  const sku = await addSku();
  const original = await source(sku, [{ quantity: 5, price: '100' }]);
  const balance = await db.selectFrom('stock_balances').select('version').where('product_id', '=', sku).executeTakeFirstOrThrow();
  const count = await createStocktakeDraft(db, owner, {
    requestId: randomUUID(), note: '', lines: [{ productId: sku, version: balance.version, actual: 5 }],
  });
  const before = await previewStocktake(db, owner, count.id, { expectedVersion: count.version });
  expect(before).toMatchObject({ canBalance: true, netDelta: 0 });
  const returned = await draft(original, [2]);
  await submit(returned.id);
  const after = await previewStocktake(db, owner, count.id, { expectedVersion: count.version });
  expect(after).toMatchObject({ canBalance: false, lines: [{ productId: sku, currentOnHand: 3, actual: 5, issue: 'RECOUNT' }] });
  await expect(balanceStocktake(db, owner, count.id, {
    expectedVersion: count.version, operationId: randomUUID(), previewToken: before.previewToken!,
  })).rejects.toMatchObject({ code: 'STOCK_VERSION_CHANGED' });
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', count.id).execute()).toEqual([]);
  expect(await db.selectFrom('stocktakes').select('status').where('id', '=', count.id).executeTakeFirstOrThrow()).toEqual({ status: 'DRAFT' });
});

it('balances a historical negative opening to counted zero at the existing cost without concealing opening history', async () => {
  const sku = await addSku();
  const opening = randomUUID();
  await db.transaction().execute(trx => postStock(trx, { kind: 'OPENING', warehouseId, documentId: opening },
    [{ lineId: randomUUID(), productId: sku, quantityBase: -3, unitCost: '100' }]));
  const balance = await db.selectFrom('stock_balances').select(['version', 'on_hand', 'avg_cost'])
    .where('product_id', '=', sku).executeTakeFirstOrThrow();
  expect(balance).toMatchObject({ on_hand: -3, avg_cost: '100.000000' });
  const count = await createStocktakeDraft(db, owner, {
    requestId: randomUUID(), note: '', lines: [{ productId: sku, version: balance.version, actual: 0 }],
  });
  const preview = await previewStocktake(db, owner, count.id, { expectedVersion: count.version });
  expect(preview).toMatchObject({ canBalance: true, netDelta: 3, valueVnd: '300.000000' });
  const posted = await balanceStocktake(db, owner, count.id, {
    expectedVersion: count.version, operationId: randomUUID(), previewToken: preview.previewToken!,
  });
  expect(posted).toMatchObject({ status: 'BALANCED', valueVnd: '300.000000' });
  const history = await db.selectFrom('stock_movements').select(['kind', 'delta', 'document_id'])
    .where('product_id', '=', sku).orderBy('balance_version').execute();
  expect(history).toEqual([{ kind: 'OPENING', delta: -3, document_id: opening }, { kind: 'STOCKTAKE', delta: 3, document_id: count.id }]);
});


it('stage 149 reconciles receipt, partial supplier return and balanced stocktake with one cash posting', async () => {
  const productId = await addSku();
  const existing = await db.selectFrom('cashbook_cash_accounts').select('id').where('warehouse_id','=',warehouseId).executeTakeFirst();
  const cashAccountId = existing?.id ?? (await sql<{ id: string }>`insert into cashbook_cash_accounts(warehouse_id,name)
    values (${warehouseId},'Quỹ đối chiếu chặng 149') returning id`.execute(db)).rows[0]!.id;
  const funds = async () => (await sql<{ amount: string }>`select coalesce(sum(amount_vnd),0)::text as amount
    from cashbook_cash_entries where account_id=${cashAccountId}`.execute(db)).rows[0]!.amount;
  const initialFunds = BigInt(await funds());
  const sale = await sql<{ id: string }>`insert into sales_pos_invoices(warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,completed_at)
    values (${warehouseId},${cashAccountId},${owner.id},${randomUUID()},'fixture','HD-149-RECONCILE',1000,now()) returning id`.execute(db);
  await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,invoice_id,created_by,posted_at)
    values (${cashAccountId},'PT-149-RECONCILE',1000,${sale.rows[0]!.id},${owner.id},now())`.execute(db);
  const original = await source(productId, [{ quantity: 10, price: '10' }], { cashAccountId, paidVnd: '40' });
  const stock = () => db.selectFrom('stock_balances').select(['on_hand','avg_cost','version'])
    .where('product_id', '=', productId).executeTakeFirstOrThrow();
  const debt = async () => (await sql<{ amount: string }>`select coalesce(sum(amount_vnd),0)::text as amount from (
    select amount_vnd from supplier_receipt_debt_entries where receipt_id=${original.id}
    union all select amount_vnd from supplier_purchase_return_debt_entries where receipt_id=${original.id}
  ) movements`.execute(db)).rows[0]!.amount;
  expect(await stock()).toMatchObject({ on_hand: 10, avg_cost: '10.000000' });
  expect(await debt()).toBe('60');
  expect(await funds()).toBe((initialFunds + 960n).toString());

  const returned = await draft(original, [3]);
  const returnKey = randomUUID();
  const firstReturn = await submit(returned.id, returnKey);
  expect(firstReturn).toMatchObject({ status: 'RETURNED', totalMinor: '30' });
  expect(await submit(returned.id, returnKey)).toEqual(firstReturn);
  expect(await stock()).toMatchObject({ on_hand: 7, avg_cost: '10.000000' });
  expect(await debt()).toBe('30');
  expect(await funds()).toBe((initialFunds + 960n).toString());

  const current = await stock();
  const count = await createStocktakeDraft(db, owner, {
    requestId: randomUUID(), note: 'Đối chiếu sau trả hàng', lines: [{ productId, version: current.version, actual: 6 }],
  });
  const preview = await previewStocktake(db, owner, count.id, { expectedVersion: count.version });
  expect(preview).toMatchObject({ canBalance: true, netDelta: -1, valueVnd: '-10.000000' });
  const input = { expectedVersion: count.version, operationId: randomUUID(), previewToken: preview.previewToken! };
  const firstBalance = await balanceStocktake(db, owner, count.id, input);
  expect(firstBalance).toMatchObject({ status: 'BALANCED' });
  expect(await balanceStocktake(db, owner, count.id, input)).toEqual(firstBalance);
  expect(await stock()).toMatchObject({ on_hand: 6, avg_cost: '10.000000' });
  expect(await debt()).toBe('30');
  expect(await funds()).toBe((initialFunds + 960n).toString());
  const movements = await db.selectFrom('stock_movements').select(['kind','delta','quantity_before','quantity_after','unit_cost'])
    .where('product_id','=',productId).orderBy('balance_version').execute();
  expect(movements).toEqual([
    { kind: 'RECEIPT', delta: 10, quantity_before: 0, quantity_after: 10, unit_cost: '10.000000' },
    { kind: 'PURCHASE_RETURN', delta: -3, quantity_before: 10, quantity_after: 7, unit_cost: '10.000000' },
    { kind: 'STOCKTAKE', delta: -1, quantity_before: 7, quantity_after: 6, unit_cost: '10.000000' },
  ]);
  expect(await db.selectFrom('cashbook_cash_entries').select('id').where('purchase_receipt_id','=',original.id).execute()).toHaveLength(1);
  for (const [entity, action] of [[original.id,'receipt.complete'],[returned.id,'purchase_return.post'],[count.id,'stocktake.balance']] as const)
    expect(await db.selectFrom('audit_logs').select('id').where('entity_id','=',entity).where('action','=',action).execute()).toHaveLength(1);
});
