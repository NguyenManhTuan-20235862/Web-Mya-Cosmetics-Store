import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import { postWorkspaceReceipt, previewWorkspaceReceipt } from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import { completeReceipt, readCompletedReceipt } from '../../apps/server/src/modules/receiving/receipts.js';
import { renderReceiptHtml } from '../../apps/server/src/modules/documents/receipt-pdf.js';

const namespace = 'receipt_post_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let actor: { id: string; viewOthers: boolean; editOthers: boolean; pay: boolean };
let warehouseId: string;
let supplierId: string;
let productId: string;
let baseId: string;
let packId: string;
let fundId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Run only with isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(namespace).execute();
  url.searchParams.set('options', '-c search_path=' + namespace);
  db = makeDb(url.href);
  for (const [key, migration] of Object.entries(migrations)) {
    if (key > '027_workspace_receipt_post') break;
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const user = await db.insertInto('users').values({ issuer: 'post-test', subject: randomUUID(), role: 'ADMIN', display_name: 'Admin thử' })
    .returning('id').executeTakeFirstOrThrow();
  actor = { id: user.id, viewOthers: true, editOthers: true, pay: true };
  warehouseId = (await db.insertInto('warehouses').values({ code: 'POST', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow()).id;
  supplierId = (await db.insertInto('suppliers').values({ name: 'NCC trên phiếu' }).returning('id').executeTakeFirstOrThrow()).id;
  baseId = (await db.insertInto('units').values({ name: 'Cái', normalized_name: 'cái' }).returning('id').executeTakeFirstOrThrow()).id;
  packId = (await db.insertInto('units').values({ name: 'Hộp', normalized_name: 'hộp' }).returning('id').executeTakeFirstOrThrow()).id;
  productId = (await db.insertInto('products').values({ sku: 'COST', name: 'Fixture', base_unit_id: baseId }).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({ product_id: productId, unit_id: packId, factor: 3, active: true }).execute();
  await db.transaction().execute(trx => postStock(trx, { kind: 'OPENING', warehouseId, documentId: randomUUID() },
    [{ lineId: randomUUID(), productId, quantityBase: -3, unitCost: '50' }]));
  fundId = (await sql<{ id: string }>`insert into cashbook_cash_accounts(warehouse_id,name) values (${warehouseId},'Quỹ thử') returning id`.execute(db)).rows[0]!.id;
  const sale = await sql<{ id: string }>`insert into sales_pos_invoices(warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,completed_at)
    values (${warehouseId},${fundId},${actor.id},${randomUUID()},'fixture','HD-FIXTURE',20,now()) returning id`.execute(db);
  await sql`insert into cashbook_cash_entries (account_id,code,amount_vnd,invoice_id,created_by,posted_at)
    values (${fundId}, 'PT-FIXTURE', 20, ${sale.rows[0]!.id}, ${actor.id}, now())`.execute(db);
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(namespace).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function draft(code: string, full = true) {
  const receipt = await db.insertInto('purchase_receipts').values({
    code, warehouse_id: warehouseId, supplier_id: supplierId, supplier_name: 'NCC trên phiếu', note: 'test',
    created_by: actor.id, status: 'DRAFT', completed_at: null, workspace: true, discount_type: 'AMOUNT', discount_value: full ? '2' : '0',
  }).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('purchase_receipt_lines').values(full ? [{
    receipt_id: receipt.id, product_id: productId, unit_id: baseId, unit_name: 'Cái', unit_factor: 1, position: 1,
    sku_snapshot: 'COST', name_snapshot: 'Fixture', quantity: 2, unit_price_minor: '3.250000', discount_type: 'PERCENT', discount_value: '10',
  }, {
    receipt_id: receipt.id, product_id: productId, unit_id: packId, unit_name: 'Hộp', unit_factor: 3, position: 2,
    sku_snapshot: 'COST', name_snapshot: 'Fixture', quantity: 1, unit_price_minor: '15.500000',
  }] : [{
    receipt_id: receipt.id, product_id: productId, unit_id: baseId, unit_name: 'Cái', unit_factor: 1,
    sku_snapshot: 'COST', name_snapshot: 'Fixture', quantity: 1, unit_price_minor: '50',
  }]).execute();
  return receipt.id;
}

it('posts exact mixed-unit value and physical cash/debt atomically, preserving replay, snapshot and source line IDs', async () => {
  const id = await draft('PN-WORKSPACE-TEST');
  await expect(completeReceipt(db, actor.id, id)).rejects.toMatchObject({ status: 409 });
  const preview = await previewWorkspaceReceipt(db, id, actor, 1);
  expect(preview).toMatchObject({ merchandiseVnd: '22', discountVnd: '2', payableVnd: '20', cashAccounts: [{ id: fundId }] });
  const request = { expectedVersion: 1, operationId: randomUUID(), paidVnd: '8', cashAccountId: fundId };
  const [posted, replay] = await Promise.all([postWorkspaceReceipt(db, id, actor, request), postWorkspaceReceipt(db, id, actor, request)]);
  expect(replay).toEqual(posted);
  await expect(postWorkspaceReceipt(db, id, actor, { ...request, paidVnd: '9' })).rejects.toMatchObject({ status: 409 });
  const balance = await db.selectFrom('stock_balances').select(['on_hand', 'avg_cost']).where('product_id', '=', productId).executeTakeFirstOrThrow();
  expect(balance).toEqual({ on_hand: 2, avg_cost: '4.000000' });
  expect(await db.selectFrom('stock_movements').select('receipt_line_id').where('document_id', '=', id).execute()).toHaveLength(2);
  const costs = await sql<{ cost: string; quantity_base: number }>`select cost,quantity_base from receipt_last_purchase_costs where receipt_id=${id}`.execute(db);
  expect(costs.rows).toEqual([{ cost: '4.000000', quantity_base: 5 }]);
  const debt = await sql<{ kind: string; amount_vnd: string; code: string | null }>`
    select d.kind,d.amount_vnd,c.code from supplier_receipt_debt_entries d left join cashbook_cash_entries c on c.id=d.cash_entry_id
    where d.receipt_id=${id} order by d.kind
  `.execute(db);
  expect(debt.rows[0]).toEqual({ kind: 'PAYABLE', amount_vnd: '20', code: null });
  expect(debt.rows[1]).toMatchObject({ kind: 'PAYMENT', amount_vnd: '-8', code: expect.stringMatching(/^PC/u) });
  const receipt = await readCompletedReceipt(db, id);
  expect(receipt).toMatchObject({ supplier: 'NCC trên phiếu', totalMinor: '20', lines: [
    { id: preview.lines[0]!.id, unitPriceMinor: '3.250000', lineTotalMinor: '5' },
    { id: preview.lines[1]!.id, unitPriceMinor: '15.500000', lineTotalMinor: '15' },
  ] });
  const doc = await db.selectFrom('documents').select('snapshot').where('receipt_id','=',id).executeTakeFirstOrThrow();
  expect(renderReceiptHtml(doc.snapshot)).toContain('3,25');
});

it('does not leave inventory, jobs or money on payment failure and blocks unauthorized payment', async () => {
  const id = await draft('PN-WORKSPACE-ROLLBACK', false);
  const request = { expectedVersion: 1, operationId: randomUUID(), paidVnd: '50', cashAccountId: fundId };
  await expect(postWorkspaceReceipt(db, id, { ...actor, pay: false }, request)).rejects.toMatchObject({ status: 403 });
  await expect(postWorkspaceReceipt(db, id, actor, request)).rejects.toMatchObject({ code: 'RECEIPT_CASH_INSUFFICIENT' });
  expect(await db.selectFrom('purchase_receipts').select('status').where('id', '=', id).executeTakeFirstOrThrow()).toEqual({ status: 'DRAFT' });
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', id).execute()).toEqual([]);
  expect(await db.selectFrom('documents').select('id').where('receipt_id', '=', id).execute()).toEqual([]);
  expect((await sql`select id from cashbook_cash_entries where purchase_receipt_id=${id}`.execute(db)).rows).toEqual([]);
  expect((await sql`select id from supplier_receipt_debt_entries where receipt_id=${id}`.execute(db)).rows).toEqual([]);
  await postWorkspaceReceipt(db, id, actor, { expectedVersion: 1, operationId: randomUUID() });
  expect((await sql`select kind,amount_vnd from supplier_receipt_debt_entries where receipt_id=${id}`.execute(db)).rows)
    .toEqual([{ kind: 'PAYABLE', amount_vnd: '50' }]);
  expect((await sql`select id from cashbook_cash_entries where purchase_receipt_id=${id}`.execute(db)).rows).toEqual([]);
});

it('keeps a posted free receipt distinguishable from a missing draft price and never emits zero-value debt or cash', async () => {
  const id = await draft('PN-WORKSPACE-FREE', false);
  await db.updateTable('purchase_receipt_lines').set({ unit_price_minor: null }).where('receipt_id', '=', id).execute();
  await expect(previewWorkspaceReceipt(db, id, actor, 1)).rejects.toMatchObject({ code: 'RECEIPT_PRICE_REQUIRED' });
  await db.updateTable('purchase_receipt_lines').set({ unit_price_minor: '0' }).where('receipt_id', '=', id).execute();
  expect(await previewWorkspaceReceipt(db, id, actor, 1)).toMatchObject({ payableVnd: '0' });
  await expect(postWorkspaceReceipt(db, id, actor, { expectedVersion: 2, operationId: randomUUID() })).rejects.toMatchObject({ code: 'RECEIPT_STALE' });
  await postWorkspaceReceipt(db, id, actor, { expectedVersion: 1, operationId: randomUUID() });
  expect((await sql`select kind from supplier_receipt_debt_entries where receipt_id=${id}`.execute(db)).rows).toEqual([]);
  expect((await sql`select id from cashbook_cash_entries where purchase_receipt_id=${id}`.execute(db)).rows).toEqual([]);
  const priced = await sql<{ cost: string }>`select cost from receipt_last_purchase_costs where receipt_id=${id}`.execute(db);
  expect(priced.rows).toEqual([{ cost: '0.000000' }]);
});
