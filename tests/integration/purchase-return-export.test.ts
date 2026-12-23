import { zipEntry } from '../xlsx-zip-fixture.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'return53_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: string;
let staff: string;
let noAccess: string;
let other: string;
let ownId: string;
let hiddenId: string;

async function account(role: 'ADMIN' | 'STAFF', canView = false) {
  const account = await db.insertInto('users').values({ issuer: 'return53', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
    .returning('id').executeTakeFirstOrThrow();
  if (canView) await db.insertInto('user_permissions').values([
    { user_id: account.id, permission_code: 'purchase.view' },
    { user_id: account.id, permission_code: 'purchase.return.view' },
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
  for (const migration of Object.values(migrations)) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const owner = await account('ADMIN');
  admin = owner.cookie;
  const member = await account('STAFF', true);
  staff = member.cookie;
  other = (await account('STAFF', true)).cookie;
  noAccess = (await account('STAFF')).cookie;
  const warehouse = await db.insertInto('warehouses').values({ code: 'S48', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow();
  const supplier = await db.insertInto('suppliers').values({ name: 'NCC kiểm 53' }).returning('id').executeTakeFirstOrThrow();
  const sources = await db.insertInto('purchase_receipts').values([member.id, owner.id].map((creator, index) => ({
    code: 'SRC53-' + index, supplier_name: 'NCC kiểm 53', supplier_id: supplier.id, note: '', created_by: creator,
    warehouse_id: warehouse.id, completed_at: new Date('2026-12-16T15:00:00Z'), status: 'COMPLETED' as const,
  }))).returning(['id','code','created_by']).execute();
  const fixtures = await db.insertInto('purchase_returns').values(sources.map(source => ({
    code: source.created_by === member.id ? '00000100' : 'THN530002', receipt_id: source.id, receipt_code: source.code,
    supplier_id: supplier.id, supplier_name: 'NCC kiểm 53', warehouse_id: warehouse.id, created_by: source.created_by,
    note: source.created_by === member.id ? '=1+1' : 'Ghi chú thứ hai', create_request_id: randomUUID(), create_request_hash: 'fixture',
  }))).returning(['id','code']).execute();
  ownId = fixtures.find(row => row.code === '00000100')!.id;
  hiddenId = fixtures.find(row => row.code === 'THN530002')!.id;
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-supplier-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
}, 60_000);

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const prefs = '/api/v1/purchase-return-list-columns';
const files = '/api/v1/purchase-returns/export';
const get = (url: string, cookie: string) => app.inject({ method: 'GET', url, headers: { cookie } });
const req = (method: 'POST' | 'PUT', url: string, payload: object, cookie: string, from = origin) =>
  app.inject({ method, url, headers: { cookie, origin: from }, payload });
const columns = (keys: string[], cookie = admin) => req('PUT', prefs, { columns: keys }, cookie);
const star = (id: string, starred: boolean, cookie: string) => req('PUT', '/api/v1/purchase-returns/' + id + '/favorite', { starred }, cookie);
const download = (data: object, cookie = admin) => req('POST', files, data, cookie);

it('stores receipt columns per account, rejects hidden money fields, and restores defaults', async () => {
  const defaults = ['code','completedAt','supplier','status'];
  expect((await get(prefs, admin)).json()).toEqual({ columns: defaults });
  expect((await columns(['code','note'], staff)).json()).toEqual({ columns: ['code','note'] });
  expect((await get(prefs, other)).json()).toEqual({ columns: defaults.filter(column => column !== 'totalMinor') });
  expect((await get(prefs, noAccess)).statusCode).toBe(403);
  expect((await columns(['totalMinor'], staff)).statusCode).toBe(403);
  expect((await columns(['code','code'])).statusCode).toBe(422);
  expect((await columns([], staff)).json()).toEqual({ columns: defaults.filter(column => column !== 'totalMinor') });
});

it('isolates stars across accounts and checks the actual receipt visibility', async () => {
  expect((await star(ownId, true, staff)).json()).toEqual({ starred: true });
  expect((await star(ownId, true, staff)).json()).toEqual({ starred: true });
  expect((await star(hiddenId, true, staff)).statusCode).toBe(404);
  expect((await star(ownId, true, other)).statusCode).toBe(404);
  expect((await star(ownId, true, noAccess)).statusCode).toBe(403);
  expect((await star(hiddenId, true, admin)).json()).toEqual({ starred: true });
  const scope = '/api/v1/purchase-returns?starred=1&page=1';
  expect((await get(scope, staff)).json().items.map((item: { id: string }) => item.id)).toEqual([ownId]);
  expect((await get(scope, admin)).json().items.map((item: { id: string }) => item.id)).toEqual([hiddenId]);
  expect((await get(scope, other)).json().items).toEqual([]);
  const row = await db.selectFrom('purchase_return_favorites').select('return_id').execute();
  expect(row.map(favorite => favorite.return_id).sort()).toEqual([ownId, hiddenId].sort());
  expect((await star(ownId, false, staff)).json()).toEqual({ starred: false });
  expect((await star(ownId, false, staff)).json()).toEqual({ starred: false });
});

it('exports exact selected IDs and filtered stars, protects sensitive content and avoids write effects', async () => {
  expect((await columns(['code','note'])).statusCode).toBe(200);
  expect((await star(hiddenId, true, admin)).statusCode).toBe(200);
  const selected = { scope: 'selected', format: 'csv', ids: [ownId] };
  const response = await download(selected);
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers['content-disposition']).toMatch(/attachment; filename="TraHangNhap_DanhSach_.*\.csv"/);
  expect(response.body).toContain('"00000100","\'=1+1"');
  expect(response.body).not.toContain('THN530002');
  expect((await download(selected, staff)).statusCode).toBe(403);
  expect((await req('POST', files, selected, admin, 'http://localhost:5174')).statusCode).toBe(403);
  expect((await download({ ...selected, ids: [ownId, randomUUID()] })).statusCode).toBe(409);
  const filtered = await download({ scope: 'filtered', format: 'csv', filters: { starred: '1', note: 'Ghi chú thứ hai' } });
  expect(filtered.statusCode).toBe(200);
  expect(filtered.body).toContain('THN530002');
  expect(filtered.body).not.toContain('00000100');
  const xlsx = await download({ ...selected, format: 'xlsx' });
  expect(xlsx.statusCode).toBe(200);
  expect(xlsx.rawPayload.subarray(0, 2).toString()).toBe('PK');
  const logs = await db.selectFrom('audit_logs').select('details').where('action','=', 'purchase_return.directory_export').execute();
  expect(logs).toHaveLength(3);
  expect(JSON.stringify(logs)).not.toContain('Ghi chú thứ hai');
  expect(JSON.stringify(logs)).not.toContain(ownId);
  expect(await db.selectFrom('purchase_returns').select('status').execute()).toEqual([{ status: 'DRAFT' }, { status: 'DRAFT' }]);
});

it('exports exact completed return value, leaving drafts blank', async () => {
  const source = await db.selectFrom('purchase_returns').select(['warehouse_id','created_by','receipt_id','receipt_code','supplier_id','supplier_name'])
    .where('id','=', ownId).executeTakeFirstOrThrow();
  const completed = await db.insertInto('purchase_returns').values({ ...source, code: 'THN53-AMOUNT', create_request_id: randomUUID(),
    create_request_hash: 'fixture', completed_at: new Date('2026-12-16T17:00:00Z'), status: 'RETURNED', note: '',
    posting_operation_id: randomUUID(), posting_hash: 'fixture', posted_by: source.created_by, total_minor: '1000000000000001',
    stock_cost_vnd: '900000000000001', purchase_difference_vnd: '100000000000000',
  }).returning('id').executeTakeFirstOrThrow();
  expect((await columns(['code','totalMinor','completedAt'])).statusCode).toBe(200);
  const csv = await download({ scope: 'selected', format: 'csv', ids: [completed.id, ownId] });
  expect(csv.statusCode).toBe(200);
  expect(csv.body).toContain('"THN53-AMOUNT","1000000000000001","2026-12-17 00:00"');
  expect(csv.body).toContain('"00000100",,\r\n');
  const file = await download({ scope: 'selected', format: 'xlsx', ids: [completed.id, ownId] });
  expect(file.statusCode, file.body).toBe(200);
  const sheet = zipEntry(file.rawPayload, 'xl/worksheets/sheet1.xml');
  expect(sheet).toMatch(/<c r="B\d+" t="inlineStr"><is><t xml:space="preserve">1000000000000001<\/t>/);
  expect(sheet).toMatch(/<c r="B\d+"\/>/);
});
