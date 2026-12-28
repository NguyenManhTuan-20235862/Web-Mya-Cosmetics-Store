import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'receipt45_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const endpoint = '/api/v1/purchase-receipts';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: { id: string; cookie: string };
let staff: typeof admin;
let other: typeof admin;
let supplierId: string;
let productId: string;
let baseId: string;
let boxId: string;

async function account(role: 'ADMIN' | 'STAFF', permissions: string[] = []) {
  const { id } = await db.insertInto('users').values({ issuer: 'receipt45', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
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
    if (key === '027_workspace_receipt_post') break;
  }
  for (const migration of [migrations['038_store_profile'], migrations['039_store_branding']]) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  admin = await account('ADMIN');
  staff = await account('STAFF', ['purchase.view','purchase.create']);
  other = await account('STAFF', ['purchase.view','purchase.create','purchase.view.others','purchase.edit.others']);
  supplierId = (await db.insertInto('suppliers').values({ name: 'NCC thử S45' }).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('warehouses').values({ code: 'S45', name: 'Kho thử S45' }).execute();
  baseId = (await db.insertInto('units').values({ name: 'Lẻ', normalized_name: 'lẻ' }).returning('id').executeTakeFirstOrThrow()).id;
  boxId = (await db.insertInto('units').values({ name: 'Hộp', normalized_name: 'hộp' }).returning('id').executeTakeFirstOrThrow()).id;
  productId = (await db.insertInto('products').values({ sku: 'S45-A', name: 'SKU thử S45', base_unit_id: baseId })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({ product_id: productId, unit_id: boxId, factor: 4, direct_sale: false }).execute();
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-receipt-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  // This intentionally partial schema still serves the current HTTP app, whose audit INSERT now captures client IP.
  await db.transaction().execute(trx => addAuditClientIp(trx as unknown as Parameters<typeof addAuditClientIp>[0]));
  await db.transaction().execute(trx => installCurrentHttpSecurity(trx as unknown as Parameters<typeof installCurrentHttpSecurity>[0]));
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

const write = (method: 'POST' | 'PATCH', url: string, payload: object, cookie = admin.cookie, requestOrigin = origin) =>
  app.inject({ method, url, headers: { cookie, origin: requestOrigin }, payload });


it('previews XLSX exact units including alias duplicates, rejects every partial result and makes no writes', async () => {
  const template = '/api/v1/receipt-import-template';
  const path = '/api/v1/receipt-import/preview';
  const denied = await account('STAFF', ['purchase.view']);
  expect((await app.inject({ method: 'GET', url: template })).statusCode).toBe(401);
  expect((await app.inject({ method: 'GET', url: template, headers: { cookie: denied.cookie } })).statusCode).toBe(403);
  const downloaded = await app.inject({ method: 'GET', url: template, headers: { cookie: staff.cookie } });
  expect(downloaded.statusCode).toBe(200);
  expect(downloaded.headers['content-disposition']).toBe('attachment; filename="NhapHang_Mau.xlsx"');
  expect(downloaded.rawPayload.readUInt32LE(0)).toBe(0x04034b50);
  const line = (row: number, code: string, price: string | null = null) => ({
    row, code, quantity: 2, unitPriceMinor: price, discountType: 'AMOUNT', discountValue: '0', note: 'Fixture',
  });
  const make = (lines: ReturnType<typeof line>[]) => ({ lines });
  const sample = await db.insertInto('products').values({ sku: '0001494', name: 'Dữ liệu thử', base_unit_id: baseId })
    .returning('id').executeTakeFirstOrThrow();
  const counts = async () => Promise.all([
    db.selectFrom('products').select(({ fn }) => fn.countAll().as('count')).executeTakeFirstOrThrow(),
    db.selectFrom('purchase_receipts').select(({ fn }) => fn.countAll().as('count')).executeTakeFirstOrThrow(),
    db.selectFrom('stock_movements').select(({ fn }) => fn.countAll().as('count')).executeTakeFirstOrThrow(),
    db.selectFrom('audit_logs').select(({ fn }) => fn.countAll().as('count')).executeTakeFirstOrThrow(),
  ]);
  const before = await counts();
  const payload = make([line(2, '0001494'), line(3, 'S45-A:' + boxId, '0')]);
  expect((await write('POST', path, payload, denied.cookie)).statusCode).toBe(403);
  expect((await write('POST', path, payload, staff.cookie, 'http://localhost:5174')).statusCode).toBe(403);
  const accepted = await write('POST', path, payload, staff.cookie);
  expect(accepted.statusCode, accepted.body).toBe(200);
  expect(accepted.json()).toMatchObject({ errors: [], items: [
    { productId: sample.id, sku: '0001494', unitId: baseId, unitPriceMinor: null, factor: 1, isBase: true },
    { productId, sku: 'S45-A', unitId: boxId, unitPriceMinor: '0', factor: 4, isBase: false },
  ] });
  for (const invalid of [
    line(3, '0001494:' + baseId), line(3, '000149'), line(3, '0001494:' + randomUUID()),
    { ...line(3, 'S45-A', '0'), discountValue: '1' },
    { ...line(3, 'S45-A'), discountType: 'PERCENT', discountValue: '101' },
  ]) {
    const response = await write('POST', path, make([line(2, '0001494'), invalid]), staff.cookie);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.json().items).toEqual([]);
    expect(response.json().errors).toEqual([expect.stringContaining('Dòng 3')]);
  }
  expect(await counts()).toEqual(before);
});

it('keeps null and zero distinct across units, retries safely, prevents stale saves and cancels without posting', async () => {
  const lines = [{ productId, quantity: 2, unitPriceMinor: null }, { productId, unitId: boxId, quantity: 3, unitPriceMinor: '0' }];
  const body = { requestId: randomUUID(), lines };
  const url = endpoint + '/workspace';
  const [response, replay] = await Promise.all([write('POST', url, body, staff.cookie), write('POST', url, body, staff.cookie)]);
  expect(response.statusCode, response.body).toBe(201);
  expect(replay.statusCode, replay.body).toBe(201);
  const posted = response.json();
  expect(replay.json()).toEqual(posted);
  expect(posted).toMatchObject({ status: 'DRAFT', version: 1 });
  expect((await write('POST', url, { ...body, note: 'Khác' }, staff.cookie)).statusCode).toBe(409);
  expect(await db.selectFrom('purchase_receipts').select(['supplier_id','supplier_name','receiver_id','workspace'])
    .where('id', '=', posted.id).executeTakeFirst()).toEqual({ supplier_id: null, supplier_name: null, receiver_id: staff.id, workspace: true });
  expect(await db.selectFrom('purchase_receipt_lines').select(['unit_id','quantity_base','unit_price_minor'])
    .where('receipt_id', '=', posted.id).orderBy('position').execute()).toEqual([
    { unit_id: baseId, quantity_base: 2, unit_price_minor: null }, { unit_id: boxId, quantity_base: 12, unit_price_minor: '0' },
  ]);
  const path = endpoint + '/' + posted.id;
  expect((await write('POST', path + '/complete', {})).json().code).toBe('RECEIPT_WORKSPACE_REQUIRED');
  expect((await write('PATCH', path + '/workspace', { expectedVersion: 1, supplierId, lines }, staff.cookie)).statusCode).toBe(403);
  const update = await write('PATCH', path + '/workspace', { expectedVersion: 1, supplierId, lines: [{ productId, quantity: 4, unitPriceMinor: '1.234567' }] });
  expect(update.statusCode, update.body).toBe(200);
  expect(update.json()).toEqual({ ...posted, version: 2 });
  expect((await write('PATCH', path + '/workspace', { expectedVersion: 1, lines })).statusCode).toBe(409);
  expect((await write('POST', path + '/cancel', { expectedVersion: 2, reason: 'Không tiếp tục' }, other.cookie)).statusCode).toBe(403);
  const cancelled = await write('POST', path + '/cancel', { expectedVersion: 2, reason: 'Không tiếp tục' }, staff.cookie);
  expect(cancelled.statusCode, cancelled.body).toBe(200);
  expect(cancelled.json()).toEqual({ ...posted, status: 'CANCELLED', version: 3 });
  expect((await write('POST', path + '/complete', {})).json().code).toBe('RECEIPT_NOT_DRAFT');
  expect((await write('POST', path + '/cancel', { expectedVersion: 3, reason: 'Lặp' })).statusCode).toBe(409);
  const unchanged = await sql<{ count: string }>`select count(*) count from stock_movements`.execute(db);
  expect(unchanged.rows[0]?.count).toBe('0');
  expect(await db.selectFrom('documents').select('id').execute()).toEqual([]);
  expect(await db.selectFrom('audit_logs').select('action').where('entity_id', '=', posted.id).orderBy('created_at').execute())
    .toEqual([{ action: 'receipt.workspace.create' }, { action: 'receipt.workspace.update' }, { action: 'receipt.cancel' }]);
});

it('rejects bad input and origin and edits only the note of completed legacy receipts', async () => {
  const url = endpoint + '/workspace';
  const line = { productId, quantity: 1, unitPriceMinor: '0' };
  const body = { requestId: randomUUID(), lines: [line] };
  expect((await write('POST', url, body, staff.cookie, 'http://localhost:5174')).statusCode).toBe(403);
  expect((await write('POST', url, { ...body, receiverId: admin.id }, staff.cookie)).statusCode).toBe(403);
  expect((await write('POST', url, { ...body, lines: [line,{...line, unitId: baseId}] })).json().code).toBe('RECEIPT_LINE_DUPLICATE');
  expect((await write('POST', url, { ...body, lines: [{ ...line, unitPriceMinor: '1.1234567' }] })).statusCode).toBe(422);
  const legacy = await write('POST', endpoint, { supplier: 'NCC cũ', note: 'Ghi chú cũ', lines: [line] });
  expect(legacy.statusCode, legacy.body).toBe(201);
  const receiptId = legacy.json().id;
  const path = endpoint + '/' + receiptId;
  const completed = await write('POST', path + '/complete', {});
  expect(completed.statusCode, completed.body).toBe(200);
  const changed = await write('PATCH', path + '/note', { expectedVersion: 1, note: 'Ghi chú mới' });
  expect(changed.statusCode, changed.body).toBe(200);
  expect(changed.json()).toMatchObject({ status: 'COMPLETED', version: 2 });
  expect((await write('PATCH', path + '/note', { expectedVersion: 1, note: 'Cũ' })).statusCode).toBe(409);
  expect((await write('POST', path + '/cancel', { expectedVersion: 2, reason: 'Không cho' })).statusCode).toBe(409);
  const snapshot = await app.inject({ method: 'GET', url: path, headers: { cookie: admin.cookie } });
  expect(snapshot.json()).toMatchObject({ note: 'Ghi chú cũ', totalMinor: '0' });
  expect(await db.selectFrom('purchase_receipts').select('note').where('id', '=', receiptId).executeTakeFirst()).toEqual({ note: 'Ghi chú mới' });
});


it('searches literal SKU/barcode or accent-insensitive titles and restricts prices and receiver choices', async () => {
  const { id: warehouseId } = await db.selectFrom('warehouses').select('id').where('active','=',true).executeTakeFirstOrThrow();
  const row = await db.insertInto('purchase_receipts').values({
    code: 'PN-REF-S45', status: 'COMPLETED', warehouse_id: warehouseId, supplier_name: 'NCC thử', note: '',
    created_by: admin.id, completed_at: new Date(),
  }).returning('id').executeTakeFirstOrThrow();
  await db.updateTable('products').set({ barcode: '00012345678' }).where('id','=',productId).execute();
  await db.insertInto('products').values({ sku: 'S45-STOP', name: 'SKU thử đã dừng', active: false }).execute();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouseId, product_id: productId, on_hand: 9, avg_cost: '1.234567' })
    .onConflict(conflict => conflict.columns(['warehouse_id','product_id']).doUpdateSet({ on_hand: 9, avg_cost: '1.234567' })).execute();
  await sql`insert into receipt_last_purchase_costs(warehouse_id, product_id, receipt_id, quantity_base, net_vnd, cost, posted_at)
    values (${warehouseId}::uuid,${productId}::uuid,${row.id}::uuid,9,11,1.234567,now())`.execute(db);
  const inactive = await account('STAFF');
  await db.updateTable('users').set({ active: false }).where('id','=',inactive.id).execute();
  const reader = await account('STAFF',['purchase.view']);
  const query = (path: string,cookie: string) => app.inject({ method: 'GET', url: path, headers: { cookie } });
  const products = '/api/v1/receipt-workspace-products';
  const receivers = '/api/v1/receipt-workspace-receivers';
  expect((await query(products,reader.cookie)).statusCode).toBe(403);
  const result = await query(products + '?q=sku%20thu',admin.cookie);
  expect(result.statusCode,result.body).toBe(200);
  expect(result.json()).toMatchObject([{ id: productId, sku: 'S45-A', barcode: '00012345678', active:true, units: [
    { id: baseId, factor: 1, referencePrice: '1.234567', onHand: 9 },
    { id: boxId, factor: 4, referencePrice: '4.938268', onHand: 2 },
  ] }, {sku:'S45-STOP',active:false,units:[{id:null,factor:1,referencePrice:null,onHand:0}]}]);
  const basic = await query(products + '?q=000123',staff.cookie);
  expect(basic.statusCode,basic.body).toBe(200);
  expect(basic.json()).toMatchObject([{ id: productId, units: [{ referencePrice: null }, { referencePrice: null }] }]);
  expect((await query(products + '?q=%25',admin.cookie)).json()).toEqual([]);
  expect((await query(receivers,staff.cookie)).statusCode).toBe(403);
  expect((await query(receivers,admin.cookie)).json().map((user: { id: string }) => user.id)).not.toContain(inactive.id);
});
