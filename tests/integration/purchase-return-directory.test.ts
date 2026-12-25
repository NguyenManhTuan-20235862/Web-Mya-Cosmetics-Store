import { inflateRawSync } from 'node:zlib';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { completeReceipt } from '../../apps/server/src/modules/receiving/receipts.js';
import { postWorkspaceReceipt } from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'return_directory49_' + randomUUID().replaceAll('-', '');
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
let viewer: typeof admin;
let supplierId: string;
let productId: string;
let unitId: string;
let warehouseId: string;

async function account(role: 'ADMIN' | 'STAFF', permissions: string[] = []) {
  const { id } = await db.insertInto('users').values({ issuer: 'return49', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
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
  for (const migration of Object.values(migrations)) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  admin = await account('ADMIN');
  staff = await account('STAFF', ['purchase.view','purchase.return.view','purchase.return.create']);
  bystander = await account('STAFF', ['purchase.view','purchase.view.others','purchase.return.view','purchase.return.create']);
  denied = await account('STAFF', ['purchase.view']);
  viewer = await account('STAFF', ['purchase.view','purchase.return.view']);
  supplierId = (await db.insertInto('suppliers').values({ name: 'NCC trên phiếu nhập', code: 'NCC000049' }).returning('id').executeTakeFirstOrThrow()).id;
  warehouseId = (await db.insertInto('warehouses').values({ code: 'RET50', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow()).id;
  unitId = (await db.insertInto('units').values({ name:'Cái', normalized_name:'cái' }).returning('id').executeTakeFirstOrThrow()).id;
  productId = (await db.insertInto('products').values({ sku: 'RET50-A', name: 'SKU thử trả hàng', base_unit_id:unitId }).returning('id').executeTakeFirstOrThrow()).id;
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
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
    note: '', discount_type: 'AMOUNT', discount_value: '2', status: 'DRAFT', created_by: owner.id, completed_at: null, workspace: mode !== 'legacy',
  }).returning('id').executeTakeFirstOrThrow();
  const line = await db.insertInto('purchase_receipt_lines').values({
    receipt_id: row.id, product_id: productId, quantity: 3, sku_snapshot: 'RET50-A', name_snapshot: 'Phấn dưỡng', unit_price_minor: '17', unit_id:unitId, unit_name:'Cái',
  }).returning('id').executeTakeFirstOrThrow();
  if (mode === 'posted') await postWorkspaceReceipt(db,row.id,{ id: owner.id, viewOthers: false, editOthers: false, pay: false },{
    expectedVersion: 1, operationId: randomUUID(),
  });
  return { receiptId: row.id, receiptLineId: line.id };
}

const sources = '/api/v1/purchase-return-sources';
const get = (url: string, cookie = admin.cookie) => app.inject({ method: 'GET', url, headers: { cookie } });

it('scopes posted originals and reconstructs exact net provenance and remaining units from real receipts', async () => {
  const owned = await source(staff);
  const foreign = await source(admin);
  const unposted = await source(admin, 'draft');
  const legacy = await source(admin, 'legacy');
  await completeReceipt(db, admin.id, legacy.receiptId);
  expect((await get(sources, denied.cookie)).statusCode).toBe(403);
  expect((await get(sources + '/' + foreign.receiptId, staff.cookie)).statusCode).toBe(404);
  expect((await get(sources + '/' + unposted.receiptId)).statusCode).toBe(404);
  expect((await get(sources + '/' + legacy.receiptId)).statusCode).toBe(404);
  expect((await get(sources + '/' + foreign.receiptId, bystander.cookie)).statusCode).toBe(200);
  const list = await get(sources + '?q=ten%20nguon%20cu&pageSize=10', staff.cookie);
  expect(list.statusCode,list.body).toBe(200);
  expect(list.json()).toMatchObject({ total: 1, items: [{ id: owned.receiptId, supplier: 'Tên nguồn cũ' }] });
  expect((await get(sources + '/' + owned.receiptId, staff.cookie)).json()).toMatchObject({
    id: owned.receiptId, supplierId, warehouseId, lines: [{ id: owned.receiptLineId, productId, quantity: 3,
      unitId, unitFactor: 1, quantityBase: 3, remainingQuantity: 3, remainingQuantityBase: 3, netMinor: '49', unitPriceMinor: '16.333333' }],
  });
  await db.updateTable('purchase_receipts').set({ assigned_to: viewer.id }).where('id','=',owned.receiptId).execute();
  expect((await get(sources + '/' + owned.receiptId, viewer.cookie)).json()).toMatchObject({lines:[{netMinor:null,unitPriceMinor:null}]});
  await db.updateTable('documents').set({snapshot: '{}'}).where('receipt_id','=',foreign.receiptId).execute();
  expect((await get(sources + '/' + foreign.receiptId)).statusCode).toBe(409);
  expect((await get(sources)).json().items.map((item: { id: string }) => item.id)).not.toContain(foreign.receiptId);
});

it('searches snapshots, filters by starred and Vietnamese posted date, and reads supplier history only for authorized returned receipts', async () => {
  const original = await source(staff);
  const create = await write('POST', route, { receiptId: original.receiptId, requestId: randomUUID(), note: 'Ghi chú lịch sử',
    lines:[{receiptLineId:original.receiptLineId,quantity:1,note:'Hàng cần đối soát'}] }, staff.cookie);
  expect(create.statusCode,create.body).toBe(201);
  const receipt = create.json();
  const draft = await write('POST', route, { receiptId: original.receiptId, requestId: randomUUID(), note: 'Nháp cần giữ',
    lines:[{receiptLineId:original.receiptLineId,quantity:1}] }, staff.cookie);
  expect(draft.statusCode,draft.body).toBe(201);
  await db.insertInto('purchase_return_favorites').values({ user_id:staff.id, return_id:receipt.id }).execute();
  await db.updateTable('purchase_return_lines').set({ net_minor:'16', stock_unit_cost:'16' }).where('return_id','=',receipt.id).execute();
  await db.updateTable('purchase_returns').set({ status:'RETURNED', completed_at:new Date('2026-12-17T17:00:00.000Z'),
    posting_operation_id:randomUUID(), posting_hash:'test-fixture', posted_by:staff.id, total_minor:'16',
    stock_cost_vnd:'16', purchase_difference_vnd:'0',
  }).where('id','=',receipt.id).execute();
  // A second creator with a real draft, distinct from the staff member's two returns.
  const foreignSource = await source(admin);
  const foreignDraft = await write('POST',route,{receiptId:foreignSource.receiptId,requestId:randomUUID(),note:'168.1',lines:[{receiptLineId:foreignSource.receiptLineId,quantity:1}]});
  expect(foreignDraft.statusCode,foreignDraft.body).toBe(201);
  const multi = '?status=RETURNED&status=DRAFT&creatorId='+admin.id+'&creatorId='+staff.id;
  const filtered = await get(route+multi);
  expect(filtered.statusCode,filtered.body).toBe(200);
  expect(filtered.json()).toMatchObject({total:3,completedTotalMinor:'16'});
  expect((await get(route+multi,staff.cookie)).json()).toMatchObject({total:2,completedTotalMinor:null});
  expect((await get(route+multi+'&receiverId='+staff.id+'&receiverId='+admin.id)).json()).toMatchObject({total:1,completedTotalMinor:'16'});
  const exportMulti=await write('POST',route+'/export',{format:'csv',scope:'filtered',filters:{status:['DRAFT','RETURNED'],creatorId:[staff.id,admin.id]}});
  expect(exportMulti.statusCode,exportMulti.body).toBe(200);
  for(const item of filtered.json().items)expect(exportMulti.body).toContain(item.code);
  const query = '?status=RETURNED&from=2026-12-18&to=2026-12-18&product=phan%20duong&supplier=ten%20nguon&lineNote=doi%20soat&note=lich%20su';
  const list = await get(route+query);
  expect(list.statusCode,list.body).toBe(200);
  expect(list.json()).toMatchObject({ total: 1, completedTotalMinor:'16', items:[{ id:receipt.id, itemCount:1,
    quantityTotal:1,totalMinor:'16',returnedById:staff.id,receiptId:original.receiptId,starred:false }] });
  expect((await get(route+query+'&starred=1',staff.cookie)).json()).toMatchObject({ total:1, completedTotalMinor:null,
    items:[{ id:receipt.id,starred:true,totalMinor:null,supplierCode:null }] });
  expect((await get(route+'/'+receipt.id,viewer.cookie)).statusCode).toBe(404);
  expect((await get(route+'/'+receipt.id,bystander.cookie)).json()).toMatchObject({ status:'RETURNED',canEditNote:false,
    lines:[{productId:null,netMinor:null}] });
  await db.updateTable('products').set({ sku: 'RET50-RENAMED', barcode: '0000049' }).where('id','=',productId).execute();
  expect((await get(route+'/'+receipt.id)).json()).toMatchObject({ status:'RETURNED',canEdit:false,canComplete:false,canEditNote:true,
    lines:[{ receiptLineId:original.receiptLineId,sku:'RET50-A',currentSku:'RET50-RENAMED',quantity:1,netMinor:'16' }] });
  expect((await get(sources+'/'+original.receiptId)).json()).toMatchObject({lines:[{sku:'RET50-A',barcode:'0000049'}]});
  const history = '/api/v1/suppliers/'+supplierId+'/purchase-returns';
  expect((await get(history,staff.cookie)).statusCode).toBe(403);
  expect((await get(history)).json()).toMatchObject({ total:1,items:[{id:receipt.id}] });
  expect((await get(sources+'/'+original.receiptId)).json()).toMatchObject({
    lines:[{ quantity:3,returnedQuantityBase:1,remainingQuantityBase:2,remainingQuantity:2,netMinor:'49' }],
  });
});

it('downloads the one-source template without creating a return and rejects out-of-scope callers', async () => {
  const original = await source(staff);
  const foreign = await source(admin);
  const template = (receiptId: string) => sources + '/' + receiptId + '/template';
  const before = await db.selectFrom('purchase_returns').select(eb => eb.fn.countAll<string>().as('count')).executeTakeFirstOrThrow();
  expect((await get(template(original.receiptId), viewer.cookie)).statusCode).toBe(403);
  expect((await get(template(foreign.receiptId), staff.cookie)).statusCode).toBe(404);

  const result = await get(template(original.receiptId), staff.cookie);
  expect(result.statusCode).toBe(200);
  expect(result.headers['content-disposition']).toBe('attachment; filename="TraHangNhap_Mau.xlsx"');
  expect(result.headers['content-type']).toContain('spreadsheetml');
  const zip = result.rawPayload;
  let sheet = '';
  for (let offset = 0; zip.readUInt32LE(offset) === 0x04034b50;) {
    const name = zip.subarray(offset + 30, offset + 30 + zip.readUInt16LE(offset + 26)).toString('ascii');
    const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28);
    const end = start + zip.readUInt32LE(offset + 18);
    if (name === 'xl/worksheets/sheet1.xml') { sheet = inflateRawSync(zip.subarray(start, end)).toString('utf8'); break; }
    offset = end;
  }
  for (const value of ['ID dòng nhập gốc','Số lượng trả','Ghi chú',original.receiptLineId]) expect(sheet).toContain(value);
  expect(sheet).not.toContain(foreign.receiptLineId);
  expect(await db.selectFrom('purchase_returns').select(eb => eb.fn.countAll<string>().as('count')).executeTakeFirstOrThrow()).toEqual(before);
});

it('does not register purchase settings or deferred purchase-cost APIs', () => {
  const http = app.getHttpAdapter().getInstance();
  for (const url of ['/api/v1/settings/purchase', '/api/v1/purchase-import-costs']) {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(http.hasRoute({ method, url }), method + ' ' + url).toBe(false);
    }
  }
});
