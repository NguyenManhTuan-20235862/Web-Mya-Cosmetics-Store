import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { postWorkspaceReceipt } from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'purchase_ret50_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const route = '/api/v1/purchase-returns';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: { id: string; cookie: string };
let staff: typeof admin;
let bystander: typeof admin;
let denied: typeof admin;
let supplierId: string;
let productId: string;
let unitId: string;
let warehouseId: string;

async function account(role: 'ADMIN' | 'STAFF', permissions: string[] = []) {
  const { id } = await db.insertInto('users').values({ issuer: 'return50', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
    .returning('id').executeTakeFirstOrThrow();
  if (permissions.length) await db.insertInto('user_permissions').values(permissions.map(permission_code => ({ user_id: id, permission_code }))).execute();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    token_hash: createHash('sha256').update(token).digest('hex'), user_id: id, expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const [key, migration] of Object.entries(migrations)) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
    if (key === '029_purchase_returns') break;
  }
  admin = await account('ADMIN');
  staff = await account('STAFF', ['purchase.view','purchase.return.view','purchase.return.create']);
  bystander = await account('STAFF', ['purchase.view','purchase.view.others','purchase.return.view','purchase.return.create']);
  denied = await account('STAFF', ['purchase.view']);
  supplierId = (await db.insertInto('suppliers').values({ name: 'NCC trên phiếu nhập' }).returning('id').executeTakeFirstOrThrow()).id;
  warehouseId = (await db.insertInto('warehouses').values({ code: 'RET50', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow()).id;
  unitId = (await db.insertInto('units').values({ name:'Cái', normalized_name:'cái' }).returning('id').executeTakeFirstOrThrow()).id;
  productId = (await db.insertInto('products').values({ sku: 'RET50-A', name: 'SKU thử trả hàng', base_unit_id:unitId }).returning('id').executeTakeFirstOrThrow()).id;
  const env: Config = {
    NODE_ENV: 'test', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-return-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
});

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const write = (method: 'POST' | 'PATCH', url: string, payload: object, cookie = admin.cookie, browserOrigin = origin) =>
  app.inject({ method, url, headers: { cookie, origin: browserOrigin }, payload });

async function source(owner: typeof admin, mode: 'posted' | 'draft' | 'legacy' = 'posted') {
  const row = await db.insertInto('purchase_receipts').values({
    code: 'PN-' + randomUUID(), warehouse_id: warehouseId, supplier_id: supplierId, supplier_name: 'Tên nguồn cũ',
    note: '', status: 'DRAFT', created_by: owner.id, completed_at: null, workspace: mode !== 'legacy',
  }).returning('id').executeTakeFirstOrThrow();
  const line = await db.insertInto('purchase_receipt_lines').values({
    receipt_id: row.id, product_id: productId, quantity: 3, sku_snapshot: 'RET50-A', name_snapshot: 'SKU thử trả hàng', unit_price_minor: '17', unit_id:unitId, unit_name:'Cái',
  }).returning('id').executeTakeFirstOrThrow();
  if (mode === 'posted') await postWorkspaceReceipt(db,row.id,{ id: owner.id, viewOthers: false, editOthers: false, pay: false },{
    expectedVersion: 1, operationId: randomUUID(),
  });
  return { receiptId: row.id, receiptLineId: line.id };
}

it('uses only valid source lines, authorizes owner, safely retries, and changes no stock or debt on draft/update/cancel', async () => {
  const { receiptId, receiptLineId } = await source(staff);
  const sourceMovement = await db.selectFrom('stock_movements').select('id').where('receipt_line_id', '=', receiptLineId).executeTakeFirstOrThrow();
  const otherReceipt = await source(admin);
  // Draft may be saved despite temporarily exhausted stock; it does not reserve or change the balance.
  await db.updateTable('stock_balances').set({ on_hand:0 }).where('warehouse_id','=',warehouseId).where('product_id','=',productId).execute();
  const before = await db.selectFrom('stock_balances').selectAll().execute();
  const body = { receiptId, requestId: randomUUID(), lines: [{ receiptLineId, quantity: 2, note: 'Ghi chú dòng' }] };
  expect((await write('POST',route,body,denied.cookie)).statusCode).toBe(403);
  expect((await write('POST',route,body,staff.cookie,'http://localhost:5174')).statusCode).toBe(403);
  expect((await write('POST',route,{...body,receiptId:otherReceipt.receiptId},staff.cookie)).statusCode).toBe(404);
  expect((await write('POST',route,{...body,lines:[{ receiptLineId: otherReceipt.receiptLineId, quantity: 1 }]})).statusCode).toBe(422);
  expect((await write('POST',route,{...body,lines:[{ receiptLineId, quantity: 4 }]})).statusCode).toBe(409);
  const [made,replay] = await Promise.all([write('POST',route,body,staff.cookie), write('POST',route,body,staff.cookie)]);
  expect(made.statusCode,made.body).toBe(201);
  const draft = made.json();
  expect(replay.json()).toEqual(draft);
  expect(draft).toMatchObject({ code: expect.stringMatching(/^THN[0-9]{6,}$/), status: 'DRAFT', version: 1 });
  expect(await db.selectFrom('purchase_return_lines').selectAll().where('return_id','=',draft.id).executeTakeFirst()).toMatchObject({
    receipt_id: receiptId, receipt_line_id: receiptLineId, source_movement_id: sourceMovement.id,
    product_id: productId, quantity: 2, quantity_base:2, note:'Ghi chú dòng', net_minor:null,
  });
  const path = route + '/' + draft.id;
  expect((await write('POST',route,{...body,note:'Khác'},staff.cookie)).statusCode).toBe(409);
  const update = { expectedVersion: 1, lines: [{ receiptLineId, quantity: 1 }] };
  expect((await write('PATCH',path,update,bystander.cookie)).statusCode).toBe(404);
  expect((await write('PATCH',path,{ ...update, receiptId: otherReceipt.receiptId },staff.cookie)).statusCode).toBe(422);
  expect((await write('PATCH',path,update,staff.cookie)).json()).toMatchObject({ code:draft.code,version:2 });
  expect((await write('PATCH',path,update,staff.cookie)).statusCode).toBe(409);
  expect((await write('POST',path+'/cancel',{expectedVersion:2,reason:'   '},staff.cookie)).statusCode).toBe(422);
  const cancelled = await write('POST',path+'/cancel',{expectedVersion:2,reason:'Hủy phiếu tạm cho thử nghiệm'},staff.cookie);
  expect(cancelled.statusCode,cancelled.body).toBe(200);
  expect(cancelled.json()).toMatchObject({ status:'CANCELLED',version:3,code:draft.code });
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual(before);
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',draft.id).execute()).toEqual([]);
  expect(await db.selectFrom('purchase_returns').select('total_minor').where('id','=',draft.id).executeTakeFirst()).toEqual({total_minor:null});
  expect(await db.selectFrom('audit_logs').select('action').where('entity_id','=',draft.id).orderBy('created_at').execute()).toEqual([
    {action:'purchase_return.draft.create'},{action:'purchase_return.draft.update'},{action:'purchase_return.cancel'},
  ]);
  await expect(db.updateTable('purchase_returns').set({receipt_code:'Đã thay'}).where('id','=',draft.id).execute()).rejects.toMatchObject({code:'23514'});
});

it('fails closed for unposted or legacy sources without trustworthy workspace data', async () => {
  for (const mode of ['draft','legacy'] as const) {
    const { receiptId, receiptLineId } = await source(admin, mode);
    const response = await write('POST',route,{receiptId,requestId:randomUUID(),lines:[{receiptLineId,quantity:1}]});
    expect([404,409,422],response.body).toContain(response.statusCode);
  }
});
