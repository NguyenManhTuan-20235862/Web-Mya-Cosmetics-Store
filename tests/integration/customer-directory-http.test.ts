import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { up, down } from '../../apps/server/migrations/042-customer-directory-read.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'customer81_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const base = '/api/v1/customers';
let db: ReturnType<typeof makeDb>;
let root: ReturnType<typeof makeDb>;
let storage: Storage;
let config: Config;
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
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: origin, OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'fixture',
    S3_REGION: 'us-east-1', S3_BUCKET: 'customer-fixture', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  owner = await account('ADMIN');
  config = env;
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
it('creates transactional KH codes, retries by request, warns without leaking the matching customer, and preserves immutable identity', async () => {
  const send = (method: 'POST' | 'PATCH', url: string, payload: object, cookie = owner.cookie, from = origin) =>
    app.inject({ method, url, payload, headers: { cookie, origin: from } });
  const payload = { requestId: randomUUID(), name: 'Khách hồ sơ mới', primaryPhone: phone, gender: 'OTHER' };
  const staff = await account('STAFF');
  expect((await send('POST', base, payload, staff.cookie)).statusCode).toBe(403);
  expect((await send('POST', base, payload, owner.cookie, 'https://outside.invalid')).statusCode).toBe(403);
  const dup = await send('POST', base, payload);
  expect(dup.json().code).toBe('CUSTOMER_PHONE_SHARED');
  expect(dup.body).not.toContain(phone);
  expect(dup.body).not.toContain(target);
  const before = await db.selectFrom('document_counters').select('last_number').where('prefix', '=', 'KH').executeTakeFirstOrThrow();
  const accepted = { ...payload, allowSharedPhone: true };
  const pair = await Promise.all([send('POST', base, accepted), send('POST', base, accepted)]);
  expect(pair.map(res => res.statusCode)).toEqual([201, 201]);
  const first = pair[0]!.json();
  expect(pair[1]!.json().id).toBe(first.id);
  expect(first.code).toBe('KH' + (BigInt(before.last_number) + 1n).toString().padStart(6, '0'));
  expect((await send('POST', base, { ...accepted, name: 'Không ghi đè' })).json().code).toBe('CUSTOMER_REQUEST_CONFLICT');
  const update = { name: 'Đã sửa', expectedVersion: first.version, primaryPhone: null, email: 'sample@example.invalid' };
  const url = base + '/' + first.id;
  const changed = await send('PATCH', url, update);
  expect(changed.json()).toMatchObject({ id: first.id, code: first.code, createdAt: first.createdAt,
    creatorName: first.creatorName, version: first.version + 1, email: 'sample@example.invalid' });
  expect((await send('PATCH', url, update)).json().code).toBe('CUSTOMER_CHANGED');
  expect((await send('PATCH', url, { ...update, expectedVersion: first.version + 1, code: 'kh001' })).json().code).toBe('CUSTOMER_CODE_CONFLICT');
  const logs = JSON.stringify(await db.selectFrom('audit_logs').select('details').where('entity_id', '=', first.id).execute());
  expect(logs).not.toMatch(/0901234567|sample@example|Khách hồ sơ mới/);
});

it('isolates addresses by customer, preserves the only default under competing changes, and versions status', async () => {
  const route = base + '/' + target + '/addresses';
  const staff = await account('STAFF');
  const initial = (await getAddresses(route, owner.cookie)).json();
  expect(initial.items.map((item: { purpose: string }) => item.purpose)).not.toContain('BILLING');
  expect((await getAddresses(route, staff.cookie)).statusCode).toBe(403);
  const current = initial.items.find((item: { purpose: string }) => item.purpose === 'SHIPPING');
  const input = { purpose: 'SHIPPING', expectedVersion: initial.version, label: 'Địa chỉ thử khác', recipient: 'Người thử',
    phone: '0901234599', addressLine: 'Đường thử khác', provinceCode: '01', wardCode: '00004', active: true, isDefault: true };
  const save = (url: string, payload: object, cookie = owner.cookie) =>
    app.inject({ method: 'PUT', url, payload, headers: { cookie, origin } });
  const change = (payload: object, cookie = owner.cookie) =>
    app.inject({ method: 'PATCH', url: base + '/' + target + '/status', payload, headers: { cookie, origin } });
  expect((await save(route, input, staff.cookie)).statusCode).toBe(403);
  expect((await save(route, { ...input, provinceCode: '79' })).json().code).toBe('CUSTOMER_ADDRESS_AREA');
  const other = (await getAddresses(base + '/' + stopped + '/addresses', owner.cookie)).json();
  expect((await save(base + '/' + stopped + '/addresses', { ...input, addressId: current.id,
    expectedVersion: other.version })).json().code).toBe('CUSTOMER_ADDRESS_NOT_FOUND');
  const both = await Promise.all([save(route, input), save(route, { ...input, label: 'Địa chỉ cạnh tranh' })]);
  expect(both.map(response => response.statusCode).sort()).toEqual([200, 409]);
  const result = both.find(response => response.statusCode === 200)!.json();
  const saved = (await getAddresses(route, owner.cookie)).json();
  expect(saved.items.filter((item: { isDefault: boolean }) => item.isDefault).map((item: { id: string }) => item.id)).toEqual([result.id]);
  expect((await change({ active: false, expectedVersion: initial.version })).json().code).toBe('CUSTOMER_CHANGED');
  expect((await change({ active: false, expectedVersion: result.version }, staff.cookie)).statusCode).toBe(403);
  const disabled = (await change({ active: false, expectedVersion: result.version })).json();
  expect(disabled).toMatchObject({ id: target, active: false, version: result.version + 1 });
  expect((await detail(target, owner.cookie)).json().active).toBe(false);
  expect((await change({ active: true, expectedVersion: disabled.version })).json().active).toBe(true);
  const after = (await getAddresses(route, owner.cookie)).json();
  expect(after.items).toHaveLength(saved.items.length);
  const addressDisabled = await save(route, { ...input, active: false, isDefault: false, addressId: result.id, expectedVersion: after.version });
  expect(addressDisabled.statusCode).toBe(200);
  const inactive = (await getAddresses(route, owner.cookie)).json().items;
  expect(inactive.find((item: { id: string }) => item.id === result.id)).toMatchObject({ active: false, isDefault: false });
  expect(inactive.filter((item: { isDefault: boolean }) => item.isDefault)).toEqual([]);
});

const getAddresses = (url: string, cookie: string) => app.inject({ method: 'GET', url, headers: { cookie } });

it('requires address permission on both write paths and keeps ordinary profile edits available', async () => {
  const staff = await account('STAFF');
  const headers = { cookie: staff.cookie, origin };
  const { id: profileId } = await db.selectFrom('customers').select('id').where('code', '=', 'PAGE-0').executeTakeFirstOrThrow();
  const url = base + '/' + profileId;
  const permissionsUrl = '/api/v1/users/' + staff.id + '/permissions';
  const grant = async (permissions: string[]) => {
    const admin = { cookie: owner.cookie, origin };
    const { version } = (await app.inject({ method: 'GET', url: permissionsUrl, headers: admin })).json();
    const response = await app.inject({ method: 'PUT', url: permissionsUrl, headers: admin, payload: { permissions, version } });
    expect(response.statusCode).toBe(200);
  };
  const rights = ['customer.view', 'customer.sensitive.view', 'customer.edit'];
  await grant(rights);
  const old = (await detail(profileId, staff.cookie)).json();
  const profileAddress = { addressLine: 'Địa chỉ mới', provinceCode: '01', wardCode: '00004' };
  const update = (expectedVersion: number) => app.inject({ method: 'PATCH', url, headers,
    payload: { name: old.name, profileAddress, expectedVersion } });
  const denied = await app.inject({ method: 'PUT', url: url + '/addresses', headers,
    payload: { ...profileAddress, purpose: 'PROFILE', expectedVersion: old.version } });
  expect(denied.statusCode).toBe(403);
  expect((await update(old.version)).statusCode).toBe(403);
  expect((await detail(profileId, owner.cookie)).json()).toEqual(old);
  const edit = await app.inject({ method: 'PATCH', url, headers, payload: { name: old.name, notes: 'Ghi chú', expectedVersion: old.version } });
  expect(edit.statusCode).toBe(200);
  await grant([...rights, 'customer.address.edit']);
  const saved = await update(edit.json().version);
  expect(saved.statusCode).toBe(200);
  expect(saved.json().profileAddress).toBe(profileAddress.addressLine);
  await grant(rights);
  expect((await update(saved.json().version)).statusCode).toBe(403);
  await grant([]);
});

it('stores versioned Admin-only required fields, enforces them atomically, and exports only allowed columns', async () => {
  const settings = '/api/v1/settings/customers';
  const staff = await account('STAFF');
  const write = (url: string, payload: object, cookie = owner.cookie, method: 'POST' | 'PATCH' = 'POST') =>
    app.inject({ method, url, payload, headers: { cookie, origin } });
  const get = (url: string, cookie = owner.cookie) => app.inject({ method: 'GET', url, headers: { cookie } });
  const initial = (await get(settings)).json();
  expect(initial.required).toEqual([]);
  expect((await get(settings, staff.cookie)).statusCode).toBe(403);
  expect((await write(settings, { required: [], expectedVersion: initial.version }, staff.cookie, 'PATCH')).statusCode).toBe(403);
  const policy = { expectedVersion: initial.version, required: ['primaryPhone', 'birthDate', 'profileAddress', 'email', 'gender', 'facebook'] };
  const changed = (await write(settings, policy, owner.cookie, 'PATCH')).json();
  expect(changed.required).toHaveLength(6);
  expect(changed.version).toBeGreaterThan(initial.version);
  expect((await write(settings, policy, owner.cookie, 'PATCH')).json().code).toBe('CUSTOMER_POLICY_CHANGED');
  expect((await get('/api/v1/customer-form-policy')).json()).toEqual(changed);
  expect((await get('/api/v1/customer-form-policy', staff.cookie)).statusCode).toBe(403);
  expect((await detail(target, owner.cookie)).json().profileAddressReady).toBe(false);

  const required = { name: 'Hồ sơ theo chính sách', requestId: randomUUID(), email: 'fixture@example.invalid', gender: 'FEMALE',
    birthDate: '2002-02-28', facebook: 'Facebook thử', primaryPhone: '0922000099' };
  const count = async () => (await db.selectFrom('customers').select(eb => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow()).total;
  const before = await count();
  expect((await write(base, { requestId: randomUUID(), name: 'Thiếu trường' })).json().code).toBe('CUSTOMER_REQUIRED_FIELDS');
  const address = { addressLine: 'Địa chỉ theo chính sách', provinceCode: '01', wardCode: '00004' };
  expect((await write(base, { ...required, profileAddress: { ...address, provinceCode: '79' } })).json().code).toBe('CUSTOMER_ADDRESS_AREA');
  expect(await count()).toBe(before);
  const created = await write(base, { ...required, profileAddress: address });
  expect(created.statusCode).toBe(201);
  expect(created.json()).toMatchObject({ profileAddress: address.addressLine, profileAddressReady: true });
  const current = created.json();
  const renamed = await write(base + '/' + current.id, { name: 'Hồ sơ đổi tên', expectedVersion: current.version }, owner.cookie, 'PATCH');
  expect(renamed.statusCode).toBe(200);
  expect(renamed.json()).toMatchObject({ name: 'Hồ sơ đổi tên', email: required.email, primaryPhone: required.primaryPhone,
    profileAddress: address.addressLine, profileAddressReady: true });
  expect(renamed.json()).not.toHaveProperty('currentDebt');
  expect(renamed.json()).not.toHaveProperty('totalSales');
  const old = (await detail(target, owner.cookie)).json();
  expect((await write(base + '/' + target, { expectedVersion: old.version, name: 'Không tự sửa' }, owner.cookie, 'PATCH')).json().code)
    .toBe('CUSTOMER_REQUIRED_FIELDS');
  expect((await detail(target, owner.cookie)).json().version).toBe(old.version);

  const exportPath = base + '/export';
  const csv = { format: 'csv', scope: 'selected', ids: [created.json().id] };
  expect((await write(exportPath, csv, staff.cookie)).statusCode).toBe(403);
  const permissionsUrl = '/api/v1/users/' + staff.id + '/permissions';
  const { version } = (await get(permissionsUrl)).json();
  const grant = await app.inject({ method: 'PUT', url: permissionsUrl, payload: { version, permissions: ['customer.view','customer.export'] },
    headers: { origin, cookie: owner.cookie } });
  expect(grant.statusCode).toBe(200);
  const file = await write(exportPath, csv, staff.cookie);
  expect(file.statusCode).toBe(200);
  expect(file.headers['content-disposition']).toContain('KhachHang_');
  expect(file.body).toContain('Hồ sơ đổi tên');
  for (const value of [required.email, required.primaryPhone, address.addressLine, 'Công nợ']) expect(file.body).not.toContain(value);
  expect((await write(exportPath, { format: 'csv', scope: 'filtered', filters: { q: required.primaryPhone } }, staff.cookie)).json().code)
    .toBe('EXPORT_EMPTY');
  expect((await write(exportPath, { format: 'xlsx', scope: 'filtered', filters: { q: required.primaryPhone } })).rawPayload.subarray(0, 2).toString())
    .toBe('PK');
  expect((await write(exportPath, { ...csv, ids: [randomUUID()] })).statusCode).toBe(409);
  const latestGrant = (await get(permissionsUrl)).json();
  const revoked = await app.inject({ method: 'PUT', url: permissionsUrl,
    payload: { version: latestGrant.version, permissions: [] }, headers: { origin, cookie: owner.cookie } });
  expect(revoked.statusCode).toBe(200);
  expect((await write(settings, { required: [], expectedVersion: changed.version }, owner.cookie, 'PATCH')).statusCode).toBe(200);
});

const ids = (body: { items: Array<{ id: string }> }) => body.items.map(row => row.id);

it('filters by status and Vietnam calendar day across local midnight', async () => {
  // Scope both days to these fixtures, even when other tests create customers today.
  const baseRow = { name: 'Mốc ngày', created_by: owner.id };
  const [before, midnight, inactive] = await db.insertInto('customers').values([
    { ...baseRow, code: 'DATE-1', created_at: new Date('2026-12-19T23:59:59+07:00') },
    { ...baseRow, code: 'DATE-2', created_at: new Date('2026-12-20T00:00:00+07:00') },
    { ...baseRow, code: 'DATE-3', created_at: new Date('2026-12-20T00:00:01+07:00'), active: false },
  ]).returning('id').execute();
  const matches = async (day: string, status: 'active' | 'inactive') =>
    ids((await search({ q: 'DATE-', createdFrom: day, createdTo: day, status }, owner.cookie)).json());
  expect(await matches('2026-12-19', 'active')).toEqual([before!.id]);
  expect(await matches('2026-12-20', 'active')).toEqual([midnight!.id]);
  expect(await matches('2026-12-20', 'inactive')).toEqual([inactive!.id]);
  expect((await search({ createdFrom: '2026-12-20', createdTo: '2026-12-19' }, owner.cookie)).statusCode).toBe(422);
});

it('finds Vietnamese names and codes, treats wildcard characters as literal, and paginates results', async () => {
  for (const q of ['do my', 'ĐỖ MỸ', 'KH001']) {
    const answer = await search({ q }, owner.cookie);
    expect(answer.statusCode).toBe(200);
    expect(ids(answer.json())).toEqual([target]);
    expect(answer.headers['cache-control']).toBe('no-store');
  }
  expect(ids((await search({ q: '%_', status: 'inactive' }, owner.cookie)).json())).toEqual([stopped]);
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

it('CUS-AC001 defaults to newest 20 active customers and counts the entire matching set', async () => {
  const codePrefix = 'S152-LIST-';
  const created = await db.insertInto('customers').values(Array.from({ length: 26 }, (_, index) => ({
    code: codePrefix + String(index).padStart(2, '0'), name: 'Stage 152 customer fixture', created_by: owner.id,
    active: index < 25, created_at: new Date(Date.UTC(2025, 1, 1, 0, index)),
  }))).returning(['id', 'code']).execute();
  const first = await search({ q: codePrefix }, owner.cookie);
  expect(first.statusCode, first.body).toBe(200);
  expect(first.json()).toMatchObject({ page: 1, pageSize: 20, total: 25 });
  expect(first.json().items.map((row: { id: string }) => row.id)).toEqual(created.slice(5, 25).reverse().map(row => row.id));
  const second = await search({ q: codePrefix, page: 2 }, owner.cookie);
  expect(second.statusCode).toBe(200);
  expect(second.json().items.map((row: { id: string }) => row.id)).toEqual(created.slice(0, 5).reverse().map(row => row.id));
});

it('quick customer creation respects grants and phone normalization, and replays one successful write', async () => {
  const staff = await account('STAFF');
  const url = '/api/v1/users/' + staff.id + '/permissions';
  const admin = { cookie: owner.cookie, origin };
  const grant = async (permissions: string[]) => {
    const version = (await app.inject({ method: 'GET', url, headers: admin })).json().version;
    expect((await app.inject({ method: 'PUT', url, headers: admin, payload: { version, permissions } })).statusCode).toBe(200);
  };
  const rights = ['customer.view', 'customer.sensitive.view'];
  const payload = { requestId: randomUUID(), name: 'Khách mẫu nhanh', primaryPhone: '+84901234567' };
  const send = (body: object) => app.inject({ method: 'POST', url: base, headers: { cookie: staff.cookie, origin }, payload: body });
  await grant(rights);
  expect((await send(payload)).statusCode).toBe(403);
  await grant([...rights, 'customer.create']);
  const existing = await search({ q: payload.primaryPhone, status: 'active', page: 1, pageSize: 100 }, staff.cookie);
  expect(existing.statusCode).toBe(200);
  expect(existing.json().items.map((item: { id: string }) => item.id)).toContain(target);
  const before = await db.selectFrom('customers').select(eb => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow();
  expect((await send(payload)).json().code).toBe('CUSTOMER_PHONE_SHARED');
  const pair = await Promise.all([send({...payload, allowSharedPhone: true}), send({...payload, allowSharedPhone: true})]);
  expect(pair.map(row=>row.statusCode)).toEqual([201,201]);
  expect(pair[0]!.json().id).toBe(pair[1]!.json().id);
  const after = await db.selectFrom('customers').select(eb => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow();
  expect(BigInt(after.total)).toBe(BigInt(before.total)+1n);
  await grant(rights);
  expect((await send(payload)).statusCode).toBe(403);
  await grant(['customer.view']);
  expect((await search({ q: payload.primaryPhone, status: 'active', page: 1, pageSize: 100 }, staff.cookie)).json().items)
    .toEqual([]);
  await grant([]);
});

it('CUS-AC008/010 filters declared gender and active address existence once for list, total and export; denies sensitive predicates', async () => {
  const headers = { cookie: owner.cookie, origin };
  const create = async (name: string, fields: object = {}) => {
    const res = await app.inject({ method: 'POST', url: base, headers,
      payload: { requestId: randomUUID(), name: 'S170 filter ' + name, ...fields } });
    expect(res.statusCode, res.body).toBe(201);
    return res.json() as { id:string; code:string; version:number };
  };
  const male = await create('Nam', { gender:'MALE', profileAddress: { addressLine:'Mẫu Hà Nội', provinceCode:'01', wardCode:'00004' } });
  const unknown = await create('Chưa khai');
  const female = await create('Nữ', { gender:'FEMALE', profileAddress: { addressLine:'Mẫu miền Nam', provinceCode:'79', wardCode:'25747' } });
  const shipping = async (person: typeof male, provinceCode: string, wardCode: string, active: boolean) => {
    const version=(await detail(person.id, owner.cookie)).json().version;
    const res=await app.inject({method:'PUT', url:base+'/'+person.id+'/addresses', headers,
      payload:{purpose:'SHIPPING',expectedVersion:version,label:'Mẫu nhận hàng',recipient:'Người nhận mẫu',phone:'0900001700',addressLine:'Địa chỉ mẫu',provinceCode,wardCode,active,isDefault:false}});
    expect(res.statusCode,res.body).toBe(200);
  };
  // Same province twice, including two wards. Inactive shipping rows must not match.
  await shipping(male,'01','00008',true);
  await shipping(female,'01','00008',false);
  await shipping(unknown,'01','00008',true);
  const read = async (filters:object, cookie=owner.cookie) => {
    const response=await search({q:'S170 filter', ...filters},cookie);
    expect(response.statusCode,response.body).toBe(200);
    const data=response.json();
    return {total:data.total, ids:ids(data).sort()};
  };
  expect(await read({})).toEqual({total:3,ids:[male.id,unknown.id,female.id].sort()});
  expect(await read({gender:'MALE'})).toEqual({total:1,ids:[male.id]});
  expect(await read({gender:'FEMALE'})).toEqual({total:1,ids:[female.id]});
  expect(await read({provinceCode:'01'})).toEqual({total:2,ids:[male.id,unknown.id].sort()});
  expect(await read({provinceCode:'01',wardCode:'00004'})).toEqual({total:1,ids:[male.id]});
  expect(await read({provinceCode:'01',wardCode:'00008',gender:'MALE'})).toEqual({total:1,ids:[male.id]});
  expect(await read({provinceCode:'79'})).toEqual({total:1,ids:[female.id]});
  for(const invalid of [{gender:'UNKNOWN'},{provinceCode:'99'},{wardCode:'00004'},{provinceCode:'01',wardCode:'25747'}])
    expect((await search(invalid,owner.cookie)).statusCode).toBe(422);
  const exportBody={format:'csv',scope:'filtered',filters:{q:'S170 filter',provinceCode:'01'}};
  const exportRequest=(cookie:string,payload:object)=>app.inject({method:'POST',url:base+'/export',headers:{origin,cookie},payload});
  const exported=await exportRequest(owner.cookie,exportBody);
  expect(exported.statusCode,exported.body).toBe(200);
  expect(exported.body.split(male.code)).toHaveLength(2);
  expect(exported.body.split(unknown.code)).toHaveLength(2);
  expect(exported.body).not.toContain(female.code);
  expect((await exportRequest(owner.cookie,{format:'csv',scope:'selected',ids:[female.id],filters:{provinceCode:'01'}})).statusCode).toBe(409);

  const staff=await account('STAFF');
  const url='/api/v1/users/'+staff.id+'/permissions';
  const grant=async (permissions:string[])=>{
    const version=(await app.inject({method:'GET',url,headers})).json().version;
    expect((await app.inject({method:'PUT',url,headers,payload:{version,permissions}})).statusCode).toBe(200);
  };
  const rights=['customer.view','customer.export'];
  await grant(rights);
  for(const filters of [{gender:'MALE'},{provinceCode:'01'},{provinceCode:'01',wardCode:'00008'}]) {
    expect((await search(filters,staff.cookie)).statusCode).toBe(403);
    expect((await exportRequest(staff.cookie,{...exportBody,filters})).statusCode).toBe(403);
  }
  const areas='/api/v1/customer-administrative-areas?provinceCode=01';
  expect((await app.inject({method:'GET',url:areas,headers:{cookie:staff.cookie}})).statusCode).toBe(403);
  await grant([...rights,'customer.sensitive.view']);
  expect(await read({provinceCode:'01'},staff.cookie)).toEqual({total:2,ids:[male.id,unknown.id].sort()});
  expect((await app.inject({method:'GET',url:areas,headers:{cookie:staff.cookie}})).statusCode).toBe(200);
  await grant(rights);
  expect((await search({provinceCode:'01'},staff.cookie)).statusCode).toBe(403);
  expect((await exportRequest(staff.cookie,exportBody)).statusCode).toBe(403);
});

it('FR-AC-CUS-01/02/03/05: policy audit preserves ledgers and old customers, while legacy and guest sales still post exactly once', async () => {
  const sales = await createApp({...config,ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1'},db,storage);
  const headers={cookie:owner.cookie,origin};
  const call=(method:'GET'|'POST'|'PATCH',url:string,payload?:object)=>sales.inject({method,url,headers,...(payload&&{payload})});
  const write=async(method:'POST'|'PATCH',url:string,payload:object,status=200)=>{
    const res=await call(method,url,payload);expect(res.statusCode,res.body).toBe(status);return res.json();
  };
  const ledger=async()=>(await sql<{stock:string;movements:number;cash:string;vouchers:number;invoices:number;customerDebtMoves:number;supplierDebt:string;supplierDebtMoves:number;returns:number;deliveries:number}>`select
    (select coalesce(sum(on_hand),0)::text from stock_balances) stock,
    (select count(*)::int from stock_movements) movements,
    (select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries) cash,
    (select count(*)::int from cashbook_cash_entries) vouchers,
    (select count(*)::int from sales_pos_invoices) invoices,
    ((select count(*) from customer_debt_receipts)+(select count(*) from customer_debt_adjustments)+(select count(*) from customer_debt_opening_balances))::int "customerDebtMoves",
    (select coalesce(sum(amount_vnd),0)::text from supplier_debt_ledger) "supplierDebt",
    (select count(*)::int from supplier_debt_ledger) "supplierDebtMoves",
    (select count(*)::int from sales_pos_returns) returns,
    (select count(*)::int from delivery_invoices) deliveries`.execute(db)).rows[0]!;
  try {
    await sales.init();
    const legacy=await write('POST',base,{requestId:randomUUID(),name:'S170 khách chưa khai'},201);
    const warehouse=(await db.insertInto('warehouses').values({code:'S170CUS',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
    const unit=(await db.insertInto('units').values({name:'Thỏi mẫu 170',normalized_name:'thỏi mẫu 170'}).returning('id').executeTakeFirstOrThrow()).id;
    const product=(await db.insertInto('products').values({sku:'S170CUS',name:'Son mẫu 170',base_unit_id:unit,product_group_id:null,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
    await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:3,unitCost:'2000'}]));
    await write('POST','/api/v1/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu 170',note:''},201);

    const policyPath='/api/v1/settings/customers';
    const old=(await call('GET',policyPath)).json();
    expect(old.required).toEqual([]);
    const before=await ledger();
    const anonymous=await sales.inject({method:'PATCH',url:policyPath,payload:{expectedVersion:old.version,required:['primaryPhone']},headers:{origin}});
    expect(anonymous.statusCode).toBe(401);
    const staff=await account('STAFF');
    expect((await sales.inject({method:'PATCH',url:policyPath,payload:{expectedVersion:old.version,required:['primaryPhone']},headers:{origin,cookie:staff.cookie}})).statusCode).toBe(403);
    const changed=await write('PATCH',policyPath,{expectedVersion:old.version,required:['primaryPhone','profileAddress']});
    expect(changed.required).toEqual(['primaryPhone','profileAddress']);
    expect(await ledger()).toEqual(before);
    const audit=await db.selectFrom('audit_logs').selectAll().where('action','=','customer.policy_changed').orderBy('created_at','desc').executeTakeFirstOrThrow();
    expect(audit.actor_id).toBe(owner.id);
    expect(audit.created_at).toBeTruthy();
    const details=typeof audit.details==='string'?JSON.parse(audit.details):audit.details;
    expect(details).toMatchObject({before:[],after:['primaryPhone','profileAddress'],version:changed.version});
    // Supplier is a separate profile/ledger and is not subject to mandatory customer fields.
    const supplier=await write('POST','/api/v1/suppliers',{requestId:randomUUID(),name:'S170 khách chưa khai'},201);
    expect(supplier.id).not.toBe(legacy.id);
    expect((await call('GET','/api/v1/suppliers/'+supplier.id)).statusCode).toBe(200);
    expect((await detail(supplier.id,owner.cookie)).statusCode).toBe(404);
    expect(await ledger()).toEqual(before);
    const oldProfile=(await detail(legacy.id,owner.cookie)).json();
    expect(oldProfile.primaryPhone).toBeNull();
    expect(oldProfile.profileAddressReady).toBe(false);
    expect((await call('PATCH',base+'/'+legacy.id,{expectedVersion:legacy.version,name:'Không tự sửa'})).statusCode).toBe(422);
    // Invalid optional field and whitespace are not silently filled.
    for(const fields of [{name:'  '},{email:'not-an-email'},{primaryPhone:' ',name:'Mẫu không có số'}])
      expect((await call('POST',base,{requestId:randomUUID(),name:'Mẫu',...fields})).statusCode).toBe(422);
    const checkout=(customerId?:string)=>({requestId:randomUUID(),warehouseId:warehouse,...(customerId&&{customerId}),
      confirmed:true,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
    for(const input of [checkout(legacy.id),checkout()]){
      const first=await write('POST','/api/v1/pos/checkout',input);
      expect(await write('POST','/api/v1/pos/checkout',input)).toEqual(first);
    }
    const after=await ledger();
    expect(BigInt(after.stock)).toBe(BigInt(before.stock)-2n);
    expect(BigInt(after.cash)).toBe(BigInt(before.cash)+20000n);
    expect(after.movements-before.movements).toBe(2);
    expect(after.vouchers-before.vouchers).toBe(2);
    expect(after.invoices-before.invoices).toBe(2);
    expect(after.customerDebtMoves).toBe(before.customerDebtMoves);
    expect(after.supplierDebt).toBe(before.supplierDebt);
    expect(after.supplierDebtMoves).toBe(before.supplierDebtMoves);
    expect(after.returns).toBe(before.returns);
    expect(after.deliveries).toBe(before.deliveries);
    await write('PATCH',policyPath,{expectedVersion:changed.version,required:[]});
    expect(await ledger()).toEqual(after);
  }finally{await sales.close();}
});
