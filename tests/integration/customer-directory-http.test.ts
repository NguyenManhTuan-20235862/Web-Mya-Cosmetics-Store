import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { up, down } from '../../apps/server/migrations/042-customer-directory-read.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'customer81_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const base = '/api/v1/customers';
let db: ReturnType<typeof makeDb>;
let root: ReturnType<typeof makeDb>;
let storage: Storage;
let app: Awaited<ReturnType<typeof createApp>>;
let owner: Awaited<ReturnType<typeof account>>;
let target: string;
let stopped: string;
const phone = '0901234567';
const otherPhone = '0912345678';

async function account(role: 'ADMIN' | 'STAFF') {
  const { id } = await db.insertInto('users').values({ role, issuer: 'fixture', subject: randomUUID(), display_name: 'Người tạo thử' })
    .returning('id').executeTakeFirstOrThrow();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    user_id: id, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw Error('Only isolated local tests');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  const env: Config = {
    NODE_ENV: 'test', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: origin, OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'fixture',
    S3_REGION: 'us-east-1', S3_BUCKET: 'customer-fixture', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  owner = await account('ADMIN');
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
  const [one, two] = await db.insertInto('customers').values([
    { code: 'KH001', name: 'Đỗ Mỹ', primary_phone: phone, secondary_phone: otherPhone, created_by: owner.id,
      created_at: new Date('2026-12-19T17:00:00Z') },
    { code: 'KH002', name: 'Khách %_ riêng', active: false, created_by: owner.id,
      created_at: new Date('2026-12-19T16:59:59Z') },
  ]).returning('id').execute();
  target = one!.id; stopped = two!.id;
  await db.insertInto('customer_addresses').values([
    { customer_id: target, purpose: 'PROFILE', label: 'Hồ sơ', address_line: 'Địa chỉ riêng' },
    { customer_id: target, purpose: 'BILLING', label: 'Hóa đơn', address_line: 'Thông tin không xuất' },
    { customer_id: target, purpose: 'SHIPPING', label: 'Nhận hàng', address_line: 'Không xuất nơi giao',
      recipient: 'Người nhận', phone, province_code: '01', ward_code: '00004' },
  ]).execute();
  await db.insertInto('customers').values(Array.from({ length: 11 }, (_, i) => ({
    code: 'PAGE-' + i, name: 'Khách phân trang', created_by: owner.id, created_at: new Date('2025-01-01T00:00:00Z'),
  }))).execute();
}, 60000);

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const search = (payload: object, cookie?: string, from = origin) => app.inject({
  method: 'POST', url: base + '/search', headers: { origin: from, ...(cookie ? { cookie } : {}) }, payload,
});
const detail = (id: string, cookie?: string) => app.inject({
  method: 'GET', url: base + '/' + id, headers: cookie ? { cookie } : {},
});
const ids = (body: { items: Array<{ id: string }> }) => body.items.map(row => row.id);

it('finds Vietnamese names and codes, treats wildcard characters as literal, and applies date and status together', async () => {
  for (const q of ['do my', 'ĐỖ MỸ', 'KH001']) {
    const answer = await search({ q }, owner.cookie);
    expect(answer.statusCode).toBe(200);
    expect(ids(answer.json())).toEqual([target]);
    expect(answer.headers['cache-control']).toBe('no-store');
  }
  expect(ids((await search({ q: '%_' }, owner.cookie)).json())).toEqual([stopped]);
  expect(ids((await search({ createdTo: '2026-12-19', createdFrom: '2026-12-19', status: 'inactive' }, owner.cookie)).json())).toEqual([stopped]);
  expect(ids((await search({ createdTo: '2026-12-20', createdFrom: '2026-12-20', status: 'active' }, owner.cookie)).json())).toEqual([target]);
  expect((await search({ createdFrom: '2026-12-20', createdTo: '2026-12-19' }, owner.cookie)).statusCode).toBe(422);
  expect((await search({ pageSize: 101 }, owner.cookie)).statusCode).toBe(422);
  expect((await search({ debt: true }, owner.cookie)).statusCode).toBe(422);
  const page1 = (await search({ q: 'PAGE-', pageSize: 10 }, owner.cookie)).json();
  const page2 = (await search({ q: 'PAGE-', page: 2, pageSize: 10 }, owner.cookie)).json();
  expect(page1).toMatchObject({ total: 11, page: 1, pageSize: 10 });
  expect(ids(page1)).toHaveLength(10);
  expect(ids(page2)).toHaveLength(1);
  const combined = [...ids(page1), ...ids(page2)];
  expect(combined).toEqual([...new Set(combined)].sort().reverse());
});

it('denies ungranted Staff, hides contact from reads and predicates, and applies permission changes without login', async () => {
  const staff = await account('STAFF');
  expect((await search({})).statusCode).toBe(401);
  expect((await detail(target)).statusCode).toBe(401);
  expect((await search({}, owner.cookie, 'https://outside.invalid')).json().code).toBe('ORIGIN_REJECTED');
  expect((await search({}, staff.cookie)).statusCode).toBe(403);
  expect((await detail(target, staff.cookie)).statusCode).toBe(403);
  const permissions = '/api/v1/users/' + staff.id + '/permissions';
  async function grant(codes: string[]) {
    const before = (await app.inject({ method: 'GET', url: permissions, headers: { cookie: owner.cookie } })).json();
    return app.inject({ method: 'PUT', url: permissions, headers: { cookie: owner.cookie, origin },
      payload: { permissions: codes, version: before.version } });
  }
  await db.transaction().execute(trx => down(trx as unknown as Parameters<typeof down>[0]));
  await db.transaction().execute(trx => up(trx as unknown as Parameters<typeof up>[0]));
  expect((await grant(['customer.sensitive.view'])).json().code).toBe('PERMISSION_DEPENDENCY');
  expect((await grant(['customer.view'])).statusCode).toBe(200);
  await expect(db.transaction().execute(trx => down(trx as unknown as Parameters<typeof down>[0])))
    .rejects.toThrow('Cannot remove customer permissions while assigned');
  const basic = (await detail(target, staff.cookie)).json();
  expect(basic).toMatchObject({ id: target, code: 'KH001', creatorName: 'Người tạo thử' });
  for (const key of ['primaryPhone', 'secondaryPhone', 'profileAddress']) expect(basic).not.toHaveProperty(key);
  expect((await search({ q: phone }, staff.cookie)).json().total).toBe(0);
  expect((await search({ q: otherPhone }, staff.cookie)).json().total).toBe(0);
  expect((await search({ q: 'KH001' }, staff.cookie)).json().items[0]).not.toHaveProperty('primaryPhone');
  expect((await grant(['customer.view', 'customer.sensitive.view'])).statusCode).toBe(200);
  for (const q of [phone, otherPhone]) {
    expect((await search({ q }, staff.cookie)).json().items).toEqual([expect.objectContaining({ id: target, primaryPhone: phone })]);
  }
  const full = await detail(target, staff.cookie);
  expect(full.json()).toMatchObject({ primaryPhone: phone, secondaryPhone: otherPhone, profileAddress: 'Địa chỉ riêng' });
  expect(full.body).not.toMatch(/Thông tin không xuất|Không xuất nơi giao/);
  expect((await detail(randomUUID(), staff.cookie)).statusCode).toBe(404);
  expect((await detail('incorrect', staff.cookie)).statusCode).toBe(422);
  expect((await grant(['customer.view'])).statusCode).toBe(200);
  expect((await detail(target, staff.cookie)).json()).not.toHaveProperty('profileAddress');
  expect((await grant([])).statusCode).toBe(200);
  expect((await detail(target, staff.cookie)).statusCode).toBe(403);
});
