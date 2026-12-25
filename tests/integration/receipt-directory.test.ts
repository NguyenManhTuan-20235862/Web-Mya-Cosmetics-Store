import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { up as preferences } from '../../apps/server/migrations/028-receipt-list-preferences.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'receipt44_' + randomUUID().replaceAll('-', '');
const endpoint = '/api/v1/purchase-receipts/directory';
const detail = (id: string) => '/api/v1/purchase-receipts/' + id + '/workspace';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: Awaited<ReturnType<typeof user>>;
let staff: Awaited<ReturnType<typeof user>>;
let unauthorised: Awaited<ReturnType<typeof user>>;
let posted: string;
let other: string;
let draft: string;

async function user(name: string, role: 'ADMIN' | 'STAFF', permissions: string[]) {
  const { id } = await db.insertInto('users').values({ issuer: 'fixture44', subject: randomUUID(), role, display_name: name })
    .returning('id').executeTakeFirstOrThrow();
  if (permissions.length) await db.insertInto('user_permissions').values(permissions.map(permission => ({
    user_id: id, permission_code: permission,
  }))).execute();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    token_hash: createHash('sha256').update(token).digest('hex'), user_id: id, expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Requires an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  const tables = await db.introspection.getTables();
  if (!tables.some(table => table.schema === schema && table.name === 'receipt_favorites')) {
    await db.transaction().execute(trx => preferences(trx as unknown as Parameters<typeof preferences>[0]));
  }
  admin = await user('Quản trị viên', 'ADMIN', []);
  staff = await user('Nhân viên', 'STAFF', ['purchase.view', 'purchase.create']);
  unauthorised = await user('Ngoài kho', 'STAFF', []);
  const supplier = await db.insertInto('suppliers').values({ name: 'Tên hiện tại', code: 'NCC009999' }).returning('id').executeTakeFirstOrThrow();
  const warehouse = await db.insertInto('warehouses').values({ code: 'S44', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow();
  const product = await db.insertInto('products').values({ sku: 'S44-1', name: 'Tên mới' }).returning('id').executeTakeFirstOrThrow();
  const base = { warehouse_id: warehouse.id, supplier_id: supplier.id, supplier_name: 'Nhãn cũ', note: 'Đã kiểm đếm',
    created_at: new Date('2026-12-18T00:00:00Z'), completed_at: null };
  posted = (await db.insertInto('purchase_receipts').values({ ...base, code: 'Z44-A', status: 'COMPLETED',
    created_by: admin.id, assigned_to: staff.id, receiver_id: staff.id, completed_at: new Date('2026-12-17T17:00:00Z'),
  }).returning('id').executeTakeFirstOrThrow()).id;
  other = (await db.insertInto('purchase_receipts').values({ ...base, code: 'Z44-B', status: 'COMPLETED',
    created_by: admin.id, completed_at: new Date('2026-12-17T16:59:59Z'),
  }).returning('id').executeTakeFirstOrThrow()).id;
  draft = (await db.insertInto('purchase_receipts').values({ ...base, code: 'Z44-D', status: 'DRAFT',
    supplier_name: null, supplier_id: null, workspace: true, created_by: staff.id,
  }).returning('id').executeTakeFirstOrThrow()).id;
  const line = { product_id: product.id, sku_snapshot: 'S44-1', name_snapshot: 'Phấn dưỡng', quantity: 2, note: 'Dòng riêng' };
  await db.insertInto('purchase_receipt_lines').values([
    { ...line, receipt_id: posted, unit_price_minor: '1000' },
    { ...line, receipt_id: draft, unit_price_minor: null },
  ]).execute();
  const snapshot = { supplier: 'Nhãn cũ', totalMinor: '2100',
    lines: [{ sku: 'S44-1', lineTotalMinor: '2100' }] };
  await db.insertInto('documents').values([posted, other].map(receipt => ({
    receipt_id: receipt, snapshot: JSON.stringify({ ...snapshot, totalMinor: receipt === posted ? '2100' : '4000' }),
    status: 'PENDING', object_key: null, sha256: null,
  }))).execute();
  await db.insertInto('receipt_favorites').values({ user_id: staff.id, receipt_id: posted }).execute();
  const env: Config = { NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: 'http://localhost:5173', API_HOST: '127.0.0.1', PORT: 3000,
    DATABASE_URL: url.href, OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-receipt-directory', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1 };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
});

afterAll(async () => {
  await app?.close(); storage?.destroy(); await db?.destroy();
  if (root) { await root.schema.dropSchema(schema).ifExists().cascade().execute(); await root.destroy(); }
});
const get = (url: string, who: { cookie: string }) => app.inject({ method: 'GET', url, headers: { cookie: who.cookie } });

it('filters by posted date in Vietnamese local time, accents, SKU snapshot, notes, supplier and stable pagination', async () => {
  const filtered = await get(endpoint + '?from=2026-12-18&to=2026-12-18&product=phan%20duong&lineNote=dong%20rieng&supplier=nhan%20cu&note=kiem%20dem', admin);
  expect(filtered.statusCode, filtered.body).toBe(200);
  expect(filtered.json()).toMatchObject({ total: 1, completedTotalMinor: '2100', items: [
    { id: posted, receiverId: staff.id, supplier: 'Nhãn cũ', supplierCode: 'NCC009999', itemCount: 1, totalMinor: '2100' },
  ] });
  const first = (await get(endpoint + '?pageSize=10', admin)).json();
  expect(first).toMatchObject({ total: 3, completedTotalMinor: '6100', page: 1, pageSize: 10 });
  expect(first.people.creators).toHaveLength(2);
  expect((await get(endpoint + '?page=2&pageSize=10', admin)).json()).toMatchObject({ total: 3, items: [] });
  expect((await get(endpoint + '?from=2026-12-18&to=2026-12-17', admin)).statusCode).toBe(422);
});

it('168.1 combines receipt status and creator lists, keeps totals/export and staff scope', async () => {
  const filters = { status: ['DRAFT','COMPLETED'], creatorId: [admin.id,staff.id] };
  const query = '?' + new URLSearchParams(filters.status.map(value=>['status',value]).concat(filters.creatorId.map(value=>['creatorId',value])));
  const result = await get(endpoint+query, admin);
  expect(result.statusCode,result.body).toBe(200);
  expect(result.json()).toMatchObject({total:3,completedTotalMinor:'6100'});
  expect(result.json().items.map((row:{id:string})=>row.id).sort()).toEqual([posted,other,draft].sort());
  expect((await get(endpoint+query,staff)).json()).toMatchObject({total:2,completedTotalMinor:null});
  expect((await get(endpoint+query+'&receiverId='+staff.id+'&receiverId='+admin.id,admin)).json()).toMatchObject({total:1,completedTotalMinor:'2100',items:[{id:posted}]});
  await db.updateTable('users').set({active:false}).where('id','=',staff.id).execute();
  expect((await get(endpoint,admin)).json().people.creators).toContainEqual({id:staff.id,name:'Nhân viên',active:false});
  await db.updateTable('users').set({active:true}).where('id','=',staff.id).execute();
  const file=await app.inject({method:'POST',url:'/api/v1/purchase-receipts/export',headers:{cookie:admin.cookie,origin:'http://localhost:5173'},payload:{format:'csv',scope:'filtered',filters}});
  expect(file.statusCode,file.body).toBe(200);
  for(const code of ['Z44-A','Z44-B','Z44-D'])expect(file.body).toContain(code);
  const empty=await app.inject({method:'POST',url:'/api/v1/purchase-receipts/export',headers:{cookie:admin.cookie,origin:'http://localhost:5173'},payload:{format:'csv',scope:'filtered',filters:{status:[],creatorId:[]}}});
  expect(empty.statusCode,empty.body).toBe(200);
  for(const code of ['Z44-A','Z44-B','Z44-D'])expect(empty.body).toContain(code);
});

it('scopes receipts/metadata and stars to the viewer and hides cost and out-of-scope records', async () => {
  expect((await get(endpoint, unauthorised)).statusCode).toBe(403);
  expect((await get(detail(other), staff)).statusCode).toBe(404);
  expect((await get(endpoint + '?starred=1', admin)).json()).toMatchObject({ total: 0, items: [] });
  expect((await get(endpoint + '?starred=1', staff)).json()).toMatchObject({
    total: 1, completedTotalMinor: null, items: [{ id: posted, starred: true, totalMinor: null, supplierCode: null, supplierId: null }],
  });
  expect((await get(detail(posted), staff)).json()).toMatchObject({ canEdit: false, canEditNote: true, lines: [{
    productActive: true, productId: null, name: 'Phấn dưỡng', unitPriceMinor: null, lineTotalMinor: null,
  }] });
  expect((await get(detail(draft), staff)).json()).toMatchObject({ canEdit: true, canEditNote: false, canCancel: true, supplier: null, lines: [{ unitPriceMinor: null }] });
  expect((await get(detail(posted), admin)).json()).toMatchObject({ lines: [{ unitPriceMinor: '1000', lineTotalMinor: '2100' }] });
});

it('breaks sorting ties by id, and reads a cancelled receipt without inventing its receiver', async () => {
  const warehouse = await db.selectFrom('warehouses').select('id').executeTakeFirstOrThrow();
  const records = Array.from({ length: 13 }, (_, index) => ({
    id: randomUUID(), code: 'TIE44-' + index, warehouse_id: warehouse.id, status: 'CANCELLED' as const,
    cancel_reason: 'Nhập nhầm', supplier_name: 'Tên cũ', note: '', created_by: admin.id,
    created_at: new Date('2026-12-19T00:00:00Z'), completed_at: null,
  }));
  await db.insertInto('purchase_receipts').values(records).execute();
  const url = endpoint + '?q=TIE44-&status=CANCELLED&pageSize=10';
  const first = (await get(url, admin)).json();
  const second = (await get(url + '&page=2', admin)).json();
  const ordered = records.map(row => row.id).sort().reverse();
  expect(first.items.map((item: { id: string }) => item.id)).toEqual(ordered.slice(0, 10));
  expect(second.items.map((item: { id: string }) => item.id)).toEqual(ordered.slice(10));
  expect((await get(detail(ordered[0]!), admin)).json()).toMatchObject({ status: 'CANCELLED', cancelReason: 'Nhập nhầm',
    canEdit: false, canComplete: false, canCancel: false, receiverName: null, receiverId: null,
  });
});

it('leaves a subtotal unknown when a completed snapshot has no amount rather than showing a partial value', async () => {
  await db.updateTable('documents').set({ snapshot: '{}' }).where('receipt_id', '=', other).execute();
  const result = await get(endpoint + '?status=COMPLETED', admin);
  expect(result.statusCode, result.body).toBe(200);
  expect(result.json()).toMatchObject({ total: 2, completedTotalMinor: null });
  expect((await get(endpoint + '?status=COMPLETED&q=Z44-A', admin)).json()).toMatchObject({ completedTotalMinor: '2100' });
});

it('does not offer edits that would discard an existing linked supplier hidden by RBAC', async () => {
  const receipt = await db.selectFrom('purchase_receipts').select('supplier_id').where('id', '=', posted).executeTakeFirstOrThrow();
  await db.updateTable('purchase_receipts').set({ supplier_id: receipt.supplier_id, supplier_name: 'Nhãn cũ' }).where('id', '=', draft).execute();
  expect((await get(detail(draft), staff)).json()).toMatchObject({ canEdit: false, supplierId: null, supplier: 'Nhãn cũ' });
  expect((await get(detail(draft), admin)).json()).toMatchObject({ canEdit: true, supplierId: receipt.supplier_id, supplier: 'Nhãn cũ' });
});
