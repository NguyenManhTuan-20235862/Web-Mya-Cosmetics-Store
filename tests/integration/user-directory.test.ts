import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stage60_' + randomUUID().replaceAll('-', '');
const path = '/api/v1/users';
const actor: Record<string, string> = {};
const cookies: Record<string, string> = {};
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let storage: Storage;
let app: Awaited<ReturnType<typeof createApp>>;
let employeeId: string;

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error('Use a dedicated TEST_DATABASE_URL');
  const url = new URL(process.env.TEST_DATABASE_URL);
  if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw new Error('Use a local _test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  for (const [key, label, active] of [
    ['owner', 'Chủ shop thử', true], ['staff', 'ĐỖ HẢI % THỬ', true],
    ['former', 'Tài khoản cũ', false], ['legacy', 'Chưa liên kết', true],
  ] as const) {
    const row = await db.insertInto('users').values({ issuer: 'fixture-private-issuer', subject: 'fixture-private-' + key,
      display_name: label, active, role: key === 'owner' ? 'ADMIN' : 'STAFF' }).returning('id').executeTakeFirstOrThrow();
    actor[key] = row.id;
    const token = randomUUID();
    cookies[key] = 'mya_session=' + token;
    await db.insertInto('sessions').values({ token_hash: createHash('sha256').update(token).digest('hex'),
      user_id: row.id, expires_at: new Date(Date.now() + 300000) }).execute();
  }
  employeeId = (await db.insertInto('employees').values({ user_id: actor.staff!, display_name: 'Hồ sơ Hồng', active: false })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('employees').values({ user_id: null, display_name: 'Chưa được cấp tài khoản' }).execute();
  await db.insertInto('user_permissions').values({ user_id: actor.staff!, permission_code: 'product.view' }).execute();
  const config: Config = { NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: 'http://localhost:5197', API_HOST: '127.0.0.1', PORT: 3016,
    DATABASE_URL: url.href, OIDC_ISSUER: 'http://127.0.0.1:58080/realms/test', OIDC_CLIENT_ID: 'fixture',
    OIDC_CLIENT_SECRET: 'fixture-only', S3_REGION: 'us-east-1', S3_BUCKET: 'fixture-users', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1 };
  storage = new Storage(config);
  app = await createApp(config, db, storage);
  await app.init();
}, 30000);
afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});
const get = (url: string, key: string | null = 'owner') =>
  app.inject({ method: 'GET', url, headers: key ? { cookie: cookies[key]! } : {} });

it('requires the owner for protected reads, including direct detail requests', async () => {
  for (const url of [path, path + '/' + actor.staff, path + '/' + randomUUID()]) {
    expect((await get(url, null)).statusCode).toBe(401);
    expect((await get(url, 'staff')).statusCode).toBe(403);
    expect((await get(url, 'former')).statusCode).toBe(401);
  }
  const absent = await get(path + '/' + randomUUID());
  expect(absent.statusCode).toBe(404);
  expect(absent.json()).toMatchObject({ code: 'USER_ACCOUNT_NOT_FOUND' });
  expect((await get(path + '/available-employees', 'staff')).statusCode).toBe(403);
  expect((await get(path + '/available-employees')).json()).toEqual([
    { id: expect.any(String), displayName: 'Chưa được cấp tài khoản', code: null },
  ]);
});

it('guards every management operation before validation and fails closed without a provider', async () => {
  const origin = 'http://localhost:5197';
  for (const [method, suffix] of [['POST', ''], ['PATCH', '/' + actor.staff],
    ['POST', '/' + actor.staff + '/status'], ['POST', '/' + actor.staff + '/reset-password']] as const) {
    const write = (key: string, from: string, payload: object = {}) => app.inject({
      method, url: path + suffix, headers: { origin: from, cookie: cookies[key]! }, payload,
    });
    expect((await write('staff', origin)).statusCode).toBe(403);
    expect((await write('owner', 'http://localhost:9999')).statusCode).toBe(403);
    expect((await write('owner', origin)).statusCode).toBe(422);
    if (suffix === '') {
      const input = { username: 'test-noprovider', displayName: 'No provider', password: randomUUID() };
      expect((await write('owner', origin, { ...input, role: 'ADMIN' })).statusCode).toBe(422);
      const result = await write('owner', origin, input);
      expect(result.statusCode).toBe(503);
      expect(result.body).not.toContain(input.password);
      expect(await db.selectFrom('employees').select('id').where('display_name', '=', input.displayName).execute()).toEqual([]);
    }
  }
});

it('uses local relations and expected fields, respects actual status and never invents identity details', async () => {
  const active = await get(path);
  expect(active.statusCode, active.body).toBe(200);
  expect(active.headers['cache-control']).toBe('no-store');
  expect(active.json()).toMatchObject({ page: 1, pageSize: 20, total: 3, hasMore: false,
    items: expect.arrayContaining([{ id: actor.owner, displayName: 'Chủ shop thử', role: 'ADMIN', active: true,
      isSelf: true, username: null, phone: null, email: null, employee: null, birthDate:null,address:null,notes:null,region:null,ward:null }]) });
  expect(active.body).not.toContain('Chưa được cấp tài khoản');
  expect(active.body).not.toContain('fixture-private');
  const detail = (await get(path + '/' + actor.staff)).json();
  expect(detail).toEqual({ id: actor.staff, displayName: 'ĐỖ HẢI % THỬ', active: true, role: 'STAFF',
    isSelf: false, username: null, phone: null, email: null, employee: { id: employeeId, displayName: 'Hồ sơ Hồng', active: false, version: 1 } });
  expect((await get(path + '?status=inactive&role=STAFF')).json()).toMatchObject({ total: 1, items: [{ id: actor.former, active: false }] });
  expect((await get(path + '?status=all')).json().total).toBe(4);
});

it('folds Vietnamese names, treats wildcard characters literally, and validates filters', async () => {
  for (const q of ['do hai', 'Đỗ Hải', 'ho so hong', '%']) {
    expect((await get(path + '?q=' + encodeURIComponent(q))).json()).toMatchObject({ total: 1, items: [{ id: actor.staff }] });
  }
  for (const suffix of ['?role=OWNER', '?status=blocked', '?page=0', '?page=1.5', '?pageSize=11', '?fake=true', '?q=' + 'x'.repeat(101), '/not-an-id']) {
    expect((await get(path + suffix)).statusCode, suffix).toBe(422);
  }
});

it('keeps stable page boundaries for duplicate display names and remains read-only', async () => {
  const rows = Array.from({ length: 13 }, (_, index) =>
    ({ issuer: 'fixture-page', subject: 'tie-' + index, display_name: 'Cùng tên', role: 'STAFF' as const }));
  const ids = (await db.insertInto('users').values(rows).returning('id').execute()).map(row => row.id).sort();
  const beforeAudit = await db.selectFrom('audit_logs').select('id').execute();
  const first = (await get(path + '?q=cung%20ten&pageSize=10')).json();
  const second = (await get(path + '?q=cung%20ten&pageSize=10&page=2')).json();
  expect(first).toMatchObject({ total: 13, page: 1, hasMore: true });
  expect(second).toMatchObject({ total: 13, page: 2, hasMore: false });
  expect([...first.items, ...second.items].map((row: { id: string }) => row.id)).toEqual(ids);
  expect(await db.selectFrom('audit_logs').select('id').execute()).toEqual(beforeAudit);
});

it('171.6 BE-30: persists owner columns by account; rejects zero, duplicates, invalid keys and Staff writes', async () => {
  const prefs = '/api/v1/user-list-columns';
  const defaults = ['displayName','username','phone','role','status'];
  expect((await get(prefs)).json()).toEqual({columns:defaults});
  expect((await get(prefs,null)).statusCode).toBe(401);
  expect((await get(prefs,'staff')).statusCode).toBe(403);
  // Store supports exactly one Admin. A separate account's stored preference
  // (e.g. historical role) must never be read or overwritten by the owner.
  await db.insertInto('user_list_column_preferences').values({user_id:actor.staff!,visible_columns:['status']}).execute();
  const token=randomUUID();
  cookies.alt='mya_session='+token;
  await db.insertInto('sessions').values({token_hash:createHash('sha256').update(token).digest('hex'),user_id:actor.owner!,expires_at:new Date(Date.now()+300000)}).execute();
  const put=(payload:object,key='owner',origin='http://localhost:5197')=>app.inject({method:'PUT',url:prefs,headers:{cookie:cookies[key]!,origin},payload});
  expect((await put({columns:['email']},'staff')).statusCode).toBe(403);
  expect((await put({columns:['email']},'owner','https://untrusted.invalid')).statusCode).toBe(403);
  for(const columns of [[],['email','email'],['fake'],['email',null]])expect((await put({columns})).statusCode).toBe(422);
  const custom=['email','birthDate','address','region','ward','notes'];
  expect((await put({columns:custom})).json()).toEqual({columns:custom});
  expect((await get(prefs)).json()).toEqual({columns:custom});
  expect((await get(prefs,'alt')).json()).toEqual({columns:custom});
  expect((await put({columns:['email'],userId:actor.staff})).statusCode).toBe(422);
  expect((await db.selectFrom('user_list_column_preferences').select('visible_columns').where('user_id','=',actor.staff!).executeTakeFirstOrThrow()).visible_columns).toEqual(['status']);
  expect((await put({columns:null})).json()).toEqual({columns:defaults});
  expect((await get(prefs,'alt')).json()).toEqual({columns:defaults});
  expect((await db.selectFrom('user_list_column_preferences').select('visible_columns').where('user_id','=',actor.staff!).executeTakeFirstOrThrow()).visible_columns).toEqual(['status']);
  await expect(db.updateTable('user_list_column_preferences').set({visible_columns:[]}).where('user_id','=',actor.staff!).execute()).rejects.toMatchObject({code:'23514'});
});
it('171.6 BE-30: additional columns use linked employee profile and never invent region or ward', async () => {
  await db.updateTable('employees').set({email:'test@example.invalid',birth_date:'1998-08-25',address:'Địa chỉ mẫu chứa tên địa phương',notes:'Ghi chú mẫu'}).where('id','=',employeeId).execute();
  const staff=(await get(path+'?q=do%20hai')).json().items[0];
  expect(staff).toMatchObject({id:actor.staff,email:'test@example.invalid',birthDate:'1998-08-25',address:'Địa chỉ mẫu chứa tên địa phương',notes:'Ghi chú mẫu',region:null,ward:null});
  const legacy=(await get(path+'?q=chua%20lien%20ket')).json().items[0];
  expect(legacy).toMatchObject({id:actor.legacy,email:null,birthDate:null,address:null,notes:null,region:null,ward:null});
});
