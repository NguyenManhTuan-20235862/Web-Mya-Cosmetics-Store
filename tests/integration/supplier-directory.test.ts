import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up, down } from '../../apps/server/migrations/024-supplier-directory.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'supplier40_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const endpoint = '/api/v1/suppliers';
const groups = '/api/v1/supplier-groups';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: string;
let staff: string;
let noAccess: string;
let legacyId: string;
let receiptId: string;
let productId: string;

async function account(role: 'ADMIN' | 'STAFF', canView = false) {
  const account = await db.insertInto('users').values({ issuer: 'supplier40', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
    .returning('id').executeTakeFirstOrThrow();
  if (canView) await db.insertInto('user_permissions').values([
    { user_id: account.id, permission_code: 'supplier.view' },
    { user_id: account.id, permission_code: 'product.view' },
  ]).execute();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    token_hash: createHash('sha256').update(token).digest('hex'), user_id: account.id, expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id: account.id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const [key, migration] of Object.entries(migrations)) {
    if (key === '024_supplier_directory') break;
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const owner = await account('ADMIN');
  admin = owner.cookie;
  staff = (await account('STAFF', true)).cookie;
  noAccess = (await account('STAFF')).cookie;
  legacyId = (await db.insertInto('suppliers').values({ name: 'NCC cũ chưa đối soát' }).returning('id').executeTakeFirstOrThrow()).id;
  const warehouse = await db.insertInto('warehouses').values({ code: 'S40', name: 'Kho thử S40' }).returning('id').executeTakeFirstOrThrow();
  productId = (await db.insertInto('products').values({ sku: 'S40-LINK', name: 'SKU đã liên kết' })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_suppliers').values({ product_id: productId, supplier_id: legacyId }).execute();
  receiptId = (await db.insertInto('purchase_receipts').values({
    code: 'PN-S40-LEGACY', status: 'DRAFT', warehouse_id: warehouse.id, supplier_id: legacyId,
    supplier_name: 'Tên NCC lưu trên phiếu', note: '', created_by: owner.id, completed_at: null,
  }).returning('id').executeTakeFirstOrThrow()).id;
  const ddl = async (migration: typeof up) => db.transaction().execute(trx => migration(trx as unknown as Parameters<typeof up>[0]));
  await ddl(up);
  await ddl(down);
  await ddl(up);
  await ddl(migrations['025_supplier_list_columns'].up);
  await ddl(migrations['115_supplier_profile_columns'].up);
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-supplier-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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
const get = (url: string, cookie?: string) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
const write = (method: 'POST' | 'PATCH', url: string, payload: object, cookie = admin, browserOrigin = origin) =>
  app.inject({ method, url, headers: { cookie, origin: browserOrigin }, payload });
const counter = async () => BigInt((await db.selectFrom('document_counters').select('last_number').where('prefix', '=', 'NCC').executeTakeFirstOrThrow()).last_number);

it('keeps legacy supplier, receipt snapshot and SKU links through up/down/up and a rename', async () => {
  expect((await get(endpoint + '/' + legacyId, admin)).json()).toMatchObject({ id: legacyId, code: null, createdAt: null, version: 1 });
  const updated = await write('PATCH', endpoint + '/' + legacyId, { expectedVersion: 1, name: 'NCC đổi tên hiện tại' });
  expect(updated.statusCode, updated.body).toBe(200);
  expect(updated.json()).toMatchObject({ id: legacyId, code: null, version: 2 });
  expect(await db.selectFrom('purchase_receipts').selectAll().where('id', '=', receiptId).executeTakeFirst()).toMatchObject({
    id: receiptId, supplier_id: legacyId, supplier_name: 'Tên NCC lưu trên phiếu',
  });
  expect(await db.selectFrom('product_suppliers').selectAll().where('supplier_id', '=', legacyId).executeTakeFirst()).toEqual({
    supplier_id: legacyId, product_id: productId,
  });
  expect((await get('/api/v1/product-suppliers?q=' + encodeURIComponent('NCC đổi tên'), staff)).json())
    .toEqual([{ id: legacyId, name: 'NCC đổi tên hiện tại' }]);
  expect(await counter()).toBe(0n);
});

it('authorizes read separately from writes and does not leak contact, notes, or credit data', async () => {
  expect((await get(endpoint)).statusCode).toBe(401);
  expect((await get(endpoint, noAccess)).statusCode).toBe(403);
  expect((await write('POST', endpoint, { name: 'Không được tạo', requestId: randomUUID() }, staff)).statusCode).toBe(403);
  expect((await write('POST', groups, { name: 'Không được tạo nhóm' }, staff)).statusCode).toBe(403);
  expect((await write('POST', endpoint, { name: 'Sai Origin', requestId: randomUUID() }, admin, 'http://localhost:5174')).statusCode).toBe(403);
  const created = await write('POST', endpoint, { name: 'NCC Riêng', requestId: randomUUID(),
    phone: '0001234509', taxCode: '000777', identityNumber: '000008899', notes: 'ghi chú riêng',
    companyName: 'Công ty thử', address: 'Địa chỉ thử', email: 'mya40@example.test' });
  expect(created.statusCode, created.body).toBe(201);
  const record = created.json();
  expect(record).toMatchObject({ code: 'NCC000001', phone: '0001234509', identityNumber: '000008899', taxCode: '000777' });
  const visible = (await get(endpoint + '/' + record.id, staff)).json();
  for (const key of ['phone', 'email', 'notes', 'identityNumber', 'taxCode', 'address', 'companyName', 'debt']) {
    expect(visible).not.toHaveProperty(key);
  }
  expect((await get(endpoint + '?q=0001234509', staff)).json()).toMatchObject({ total: 0, items: [] });
  expect((await get(endpoint + '?q=0001234509', admin)).json()).toMatchObject({ total: 1 });
  expect((await get(endpoint + '?notes=ghi', staff)).statusCode).toBe(403);
  expect((await get(endpoint + '?notes=ghi', admin)).json()).toMatchObject({ total: 1 });
  expect((await write('PATCH', endpoint + '/' + record.id, { expectedVersion: 1, name: 'Không được sửa' }, staff)).statusCode).toBe(403);
  const audit = await db.selectFrom('audit_logs').select('details').where('entity_id', '=', record.id).execute();
  expect(JSON.stringify(audit)).not.toMatch(/0001234509|000008899|000777|mya40@example|ghi chú riêng/);
});

it('allocates distinct permanent codes, rolls back duplicate names, and replays identical requests safely', async () => {
  const before = await counter();
  const requestId = randomUUID();
  const payload = { requestId, name: '  NCC   Lưu lặp ' };
  const replay = await Promise.all([write('POST', endpoint, payload), write('POST', endpoint, payload)]);
  expect(replay.map(result => result.statusCode)).toEqual([201, 201]);
  expect(replay[0]!.json()).toEqual(replay[1]!.json());
  expect(await counter()).toBe(before + 1n);
  expect((await write('POST', endpoint, { requestId, name: 'Nội dung khác' })).json().code).toBe('SUPPLIER_REQUEST_CONFLICT');

  const duplicate = await Promise.all([
    write('POST', endpoint, { requestId: randomUUID(), name: '  Hoa   sen ' }),
    write('POST', endpoint, { requestId: randomUUID(), name: 'HOA SEN' }),
  ]);
  expect(duplicate.map(result => result.statusCode).sort()).toEqual([201, 409]);
  expect(duplicate.find(result => result.statusCode === 409)?.json().code).toBe('SUPPLIER_DUPLICATE');
  expect(await counter()).toBe(before + 2n);
  const separate = await Promise.all(['S40 A', 'S40 B'].map(name => write('POST', endpoint, { requestId: randomUUID(), name })));
  expect(separate.map(result => result.statusCode)).toEqual([201, 201]);
  expect(separate.map(result => BigInt(result.json().code.slice(3))).sort((a, b) => Number(a - b))).toEqual([before + 3n, before + 4n]);
});

it('uses flat groups, validates data, keeps codes immutable and prevents stale writes', async () => {
  const group = await write('POST', groups, { name: '  Nhóm   thử ', notes: 'Ghi chú nhóm' });
  expect(group.statusCode, group.body).toBe(201);
  const groupId: string = group.json().id;
  expect((await write('POST', groups, { name: 'NHÓM THỬ' })).json().code).toBe('SUPPLIER_GROUP_DUPLICATE');
  expect((await get(groups, staff)).json()).toEqual([{ id: groupId, name: 'Nhóm thử' }]);

  const before = await counter();
  expect((await write('POST', endpoint, { requestId: randomUUID(), name: 'Nhóm sai', groupId: randomUUID() })).statusCode).toBe(422);
  expect((await write('POST', endpoint, { requestId: randomUUID(), name: 'Email sai', email: 'bad' })).statusCode).toBe(422);
  expect((await write('POST', endpoint, { requestId: randomUUID(), name: 'Ghi chú lỗi', notes: 'A\u0000B' })).statusCode).toBe(422);
  expect(await counter()).toBe(before);
  const created = await write('POST', endpoint, { name: 'NCC nhóm', groupId, requestId: randomUUID(), notes: 'Dòng 1\r\nDòng 2' });
  expect(created.statusCode, created.body).toBe(201);
  expect(created.json().notes).toBe('Dòng 1\nDòng 2');
  const { id, code } = created.json();
  const path = endpoint + '/' + id;
  expect((await write('PATCH', path, { expectedVersion: 1, code: 'NCC999999' })).statusCode).toBe(422);
  expect((await write('PATCH', path, { expectedVersion: 1, name: 'NCC nhóm' })).json().version).toBe(1);
  const changed = await write('PATCH', path, { expectedVersion: 1, name: 'NCC nhóm mới' });
  expect(changed.json()).toMatchObject({ id, code, groupId, version: 2 });
  expect((await write('PATCH', path, { expectedVersion: 1, name: 'Không ghi đè' })).json().code).toBe('SUPPLIER_CHANGED');
  await expect(sql`update suppliers set code='NCC999999' where id=${id}`.execute(db)).rejects.toMatchObject({ code: '23514' });
  expect((await get(endpoint + '?groupId=' + groupId + '&pageSize=10', admin)).json()).toMatchObject({ total: 1, items: [{ id }] });
  expect((await get(endpoint + '?groupId=' + groupId + '&page=2&pageSize=10', admin)).json()).toMatchObject({ total: 1, items: [] });
  expect((await get(endpoint + '?pageSize=15', admin)).statusCode).toBe(422);
});

it('will not roll back columns after operational profile data exists', async () => {
  await expect(db.transaction().execute(trx => down(trx as unknown as Parameters<typeof down>[0])))
    .rejects.toThrow('Supplier profile data exists');
  expect((await get(endpoint, admin)).statusCode).toBe(200);
});
