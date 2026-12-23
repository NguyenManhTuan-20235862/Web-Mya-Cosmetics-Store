import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'supplier43_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const endpoint = '/api/v1/suppliers';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: string;
let staff: string;
let noAccess: string;

async function account(role: 'ADMIN' | 'STAFF', canView = false) {
  const account = await db.insertInto('users').values({ issuer: 'supplier43', subject: randomUUID(), role, display_name: 'Tài khoản thử' })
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
  for (const migration of Object.values(migrations)) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const owner = await account('ADMIN');
  admin = owner.cookie;
  staff = (await account('STAFF', true)).cookie;
  noAccess = (await account('STAFF')).cookie;
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-supplier-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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
const get = (url: string, cookie?: string) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
const write = (method: 'POST' | 'PATCH', url: string, payload: object, cookie = admin, browserOrigin = origin) =>
  app.inject({ method, url, headers: { cookie, origin: browserOrigin }, payload });

const prefs = '/api/v1/supplier-list-columns';
const files = '/api/v1/suppliers/export';
const download = (payload: object, cookie = admin, from = origin) => app.inject({ method: 'POST', url: files,
  headers: { cookie, origin: from }, payload });
const save = (columns: string[], cookie = admin, from = origin) => app.inject({ method: 'PUT', url: prefs,
  headers: { cookie, origin: from }, payload: { columns } });

it('isolates column preferences across accounts and enforces roles, origin and reset', async () => {
  const defaults = ['code', 'name', 'groupName', 'phone', 'createdAt'];
  const other = (await account('STAFF', true)).cookie;
  expect((await get(prefs, admin)).json()).toEqual({ columns: defaults });
  expect((await save(['name', 'taxCode'])).json()).toEqual({ columns: ['name', 'taxCode'] });
  expect((await get(prefs, admin)).json()).toEqual({ columns: ['name', 'taxCode'] });
  expect((await get(prefs, other)).json()).toEqual({ columns: ['code', 'name', 'groupName', 'createdAt'] });
  expect((await get(prefs, noAccess)).statusCode).toBe(403);
  expect((await save(['phone'], staff)).statusCode).toBe(403);
  expect((await save(['name'], staff)).json()).toEqual({ columns: ['name'] });
  expect((await get(prefs, other)).json()).toEqual({ columns: ['code', 'name', 'groupName', 'createdAt'] });
  expect((await get(prefs, staff)).json()).toEqual({ columns: ['name'] });
  expect((await save(['name', 'name'])).statusCode).toBe(422);
  expect((await save(['debt'])).statusCode).toBe(422);
  expect((await save([], admin, 'http://localhost:5174')).statusCode).toBe(403);
  expect((await save([])).json()).toEqual({ columns: defaults });
});

it('exports exact selections and filters with safe text, no Staff export and no sensitive audit values', async () => {
  const selection = await write('POST', endpoint, { name: 'Chọn NCC', phone: '0000123', taxCode: '0000077', notes: '=1+1', requestId: randomUUID() });
  expect(selection.statusCode).toBe(201);
  const id = selection.json().id;
  expect((await write('POST', endpoint, { name: 'Lọc NCC', notes: 'Bí mật truy vấn', requestId: randomUUID() })).statusCode).toBe(201);
  expect((await save(['name', 'phone', 'taxCode', 'notes'])).statusCode).toBe(200);

  const data = { format: 'csv', scope: 'selected', ids: [id] };
  const csv = await download(data);
  expect(csv.statusCode).toBe(200);
  expect(csv.headers['content-disposition']).toMatch(/attachment; filename="NhaCungCap_.*\.csv"/);
  expect(csv.body).toContain('"Tên nhà cung cấp","Điện thoại","Mã số thuế","Ghi chú"');
  expect(csv.body).toContain('"Chọn NCC","0000123","0000077","\'=1+1"');
  expect(csv.body).not.toContain('Lọc NCC');
  const xlsx = await download({ ...data, format: 'xlsx' });
  expect(xlsx.statusCode).toBe(200);
  expect(xlsx.headers['content-type']).toContain('spreadsheetml');
  expect(xlsx.rawPayload.subarray(0, 2).toString()).toBe('PK');
  expect((await download(data, staff)).statusCode).toBe(403);
  expect((await download(data, admin, 'http://localhost:5174')).statusCode).toBe(403);
  expect((await download({ ...data, ids: [] })).statusCode).toBe(422);
  expect((await download({ ...data, ids: [id, id] })).statusCode).toBe(422);
  expect((await download({ ...data, ids: [id, randomUUID()] })).statusCode).toBe(409);

  const filtered = await download({ scope: 'filtered', format: 'csv', filters: { notes: 'Bí mật truy vấn' } });
  expect(filtered.statusCode).toBe(200);
  expect(filtered.body).toContain('Lọc NCC');
  expect(filtered.body).not.toContain('Chọn NCC');
  const logs = await db.selectFrom('audit_logs').select('details').where('action', '=', 'supplier.directory_export').execute();
  expect(logs).toHaveLength(3);
  expect(logs.some(row => JSON.stringify(row.details).includes('"scope":"filtered"'))).toBe(true);
  expect(JSON.stringify(logs)).not.toContain('Bí mật truy vấn');
  expect(JSON.stringify(logs)).not.toContain(id);
  expect((await download({ ...data, scope: 'filtered' })).statusCode).toBe(422);
  expect((await download({ scope: 'filtered', format: 'csv', filters: { q: 'không có' } })).statusCode).toBe(422);
});

it('refuses filtered exports over the row cap without creating an audit event', async () => {
  await sql`insert into suppliers (name) select 'EXPORT43-CAP-' || n from generate_series(1, 50001) as n`.execute(db);
  const count = () => db.selectFrom('audit_logs').where('action', '=', 'supplier.directory_export')
    .select(eb => eb.fn.countAll<string>().as('count')).executeTakeFirstOrThrow();
  const before = await count();
  const file = await download({ format: 'csv', scope: 'filtered', filters: { q: 'EXPORT43-CAP-' } });
  expect(file.statusCode).toBe(422);
  expect(file.json().code).toBe('EXPORT_ROW_LIMIT');
  expect(file.headers['content-disposition']).toBeUndefined();
  expect(await count()).toEqual(before);
});
