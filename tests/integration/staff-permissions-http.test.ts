import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'staff_matrix_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const catalog = '/api/v1/product-catalog';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let owner: Awaited<ReturnType<typeof createAccount>>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw Error('Only isolated local tests');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake,sales,reports', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: origin, OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'not-a-credential',
    S3_REGION: 'us-east-1', S3_BUCKET: 'staff-permissions-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  owner = await createAccount('ADMIN');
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

async function createAccount(role: 'ADMIN' | 'STAFF' = 'STAFF') {
  const { id } = await db.insertInto('users').values({
    role, issuer: 'fixture', subject: randomUUID(), display_name: role,
  }).returning('id').executeTakeFirstOrThrow();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    user_id: id, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

const path = (id: string) => '/api/v1/users/' + id + '/permissions';
const get = (url: string, cookie?: string) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
const put = (url: string, cookie: string, payload: object, from = origin) =>
  app.inject({ method: 'PUT', url, headers: { origin: from, cookie }, payload });

it('grants and revokes catalog access immediately in the existing Staff session and audits only deltas', async () => {
  const staff = await createAccount();
  const url = path(staff.id);
  expect((await get(catalog, staff.cookie)).statusCode).toBe(403);
  const initial = (await get(url, owner.cookie)).json();
  expect(initial).toMatchObject({ permissions: [], userId: staff.id, unmanagedPermissions: 0 });
  expect(initial.groups.flatMap((group: { permissions: Array<{ code: string }> }) =>
    group.permissions.map(permission => permission.code))).not.toContain('settings.products.manage');
  const granted = await put(url, owner.cookie, { version: initial.version, permissions: ['product.view'] });
  expect(granted.statusCode).toBe(200);
  expect((await get('/api/v1/session', staff.cookie)).json().permissions).toEqual(['product.view']);
  expect((await get(catalog, staff.cookie)).statusCode).toBe(200);
  expect((await get('/api/v1/products/' + randomUUID() + '/stock-balance-cost', staff.cookie)).statusCode).toBe(403);
  const grantedVersion = granted.json().version;
  expect(grantedVersion).not.toBe(initial.version);
  expect((await put(url, owner.cookie, { version: grantedVersion, permissions: ['product.view'] })).statusCode).toBe(200);
  expect((await put(url, owner.cookie, { version: grantedVersion, permissions: [] })).statusCode).toBe(200);
  expect((await get(catalog, staff.cookie)).statusCode).toBe(403);
  expect((await get('/api/v1/session', staff.cookie)).json().permissions).toEqual([]);
  expect((await get(catalog, owner.cookie)).statusCode).toBe(200);
  expect(await db.selectFrom('audit_logs').select(['actor_id', 'action', 'details']).where('entity_id', '=', staff.id).execute())
    .toEqual(expect.arrayContaining([
      { actor_id: owner.id, action: 'staff.permissions_updated', details: { added: ['product.view'], removed: [] } },
      { actor_id: owner.id, action: 'staff.permissions_updated', details: { added: [], removed: ['product.view'] } },
    ]));
  expect(await db.selectFrom('audit_logs').select('id').where('entity_id', '=', staff.id).execute()).toHaveLength(2);
});

it('protects the owner, validates the grant surface and does not overwrite a newer edit', async () => {
  const staff = await createAccount();
  const url = path(staff.id);
  const { version } = (await get(url, owner.cookie)).json();
  const input = { version, permissions: ['product.view'] };
  expect((await get(url)).statusCode).toBe(401);
  expect((await get(url, staff.cookie)).statusCode).toBe(403);
  expect((await put(url, staff.cookie, input)).statusCode).toBe(403);
  expect((await put(url, owner.cookie, input, 'https://untrusted.invalid')).json().code).toBe('ORIGIN_REJECTED');
  expect((await get(path(randomUUID()), owner.cookie)).statusCode).toBe(404);
  expect((await put(path(owner.id), owner.cookie, input)).json().code).toBe('OWNER_PROTECTED');
  expect((await put(url, owner.cookie, { ...input, role: 'ADMIN' })).statusCode).toBe(422);
  for (const permissions of [['settings.products.manage'], ['product.view', 'product.view'], ['purchase.edit.others', 'purchase.view']]) {
    expect((await put(url, owner.cookie, { version, permissions })).statusCode).toBe(422);
  }
  const competing = await Promise.all([put(url, owner.cookie, input),
    put(url, owner.cookie, { version, permissions: ['supplier.view'] })]);
  expect(competing.map(result => result.statusCode).sort()).toEqual([200, 409]);
  expect(await db.selectFrom('audit_logs').select('id').where('entity_id', '=', staff.id).execute()).toHaveLength(1);
});

it('grants only supported trial booking actions and revokes read access in the existing session', async () => {
  const staff = await createAccount();
  const url = path(staff.id);
  const endpoint = '/api/v1/bookings';
  const initial = (await get(url, owner.cookie)).json();
  expect(initial.groups.find((group: { key: string }) => group.key === 'bookings').permissions)
    .toEqual(expect.arrayContaining([expect.objectContaining({ code: 'booking.edit' })]));
  expect((await get(endpoint, staff.cookie)).statusCode).toBe(403);
  expect((await put(url, owner.cookie, { version: initial.version, permissions: ['booking.view'] })).json().code).toBe('PERMISSION_DEPENDENCY');
  const granted = ['product.view', 'product.saleprice.view', 'booking.view', 'booking.create', 'booking.edit', 'booking.cancel'];
  expect((await put(url, owner.cookie, { version: initial.version, permissions: [...granted, 'booking.cancel.others'] })).statusCode).toBe(422);
  const authorized = await put(url, owner.cookie, { version: initial.version, permissions: granted });
  expect(authorized.statusCode).toBe(200);
  expect((await get(endpoint, staff.cookie)).statusCode).toBe(200);
  expect((await put(url, owner.cookie, { version: authorized.json().version, permissions: [] })).statusCode).toBe(200);
  expect((await get(endpoint, staff.cookie)).statusCode).toBe(403);
});

it('checks customer and shipping permissions on booking writes and redacts snapshots after revocation', async () => {
  const staff = await createAccount();
  const endpoint = '/api/v1/bookings';
  const headers = { origin, cookie: staff.cookie };
  const grant = async (...extra: string[]) => {
    const url = path(staff.id);
    const { version } = (await get(url, owner.cookie)).json();
    const permissions = ['product.view', 'product.saleprice.view', 'booking.view', 'booking.create', ...extra];
    expect((await put(url, owner.cookie, { version, permissions })).statusCode).toBe(200);
  };
  const { id: customerId } = await db.insertInto('customers').values({
    code: 'KH87', name: 'Khách thử', primary_phone: '0900000087', created_by: owner.id,
  }).returning('id').executeTakeFirstOrThrow();
  const { id: shippingAddressId } = await db.insertInto('customer_addresses').values({
    customer_id: customerId, purpose: 'SHIPPING', label: 'Nhà', recipient: 'An', phone: '0900000088',
    address_line: 'Địa chỉ thử', province_code: '01', ward_code: '00004',
  }).returning('id').executeTakeFirstOrThrow();
  const { id: unitId } = await db.insertInto('units').values({ name: 'ĐVT 87', normalized_name: 'dvt 87' })
    .returning('id').executeTakeFirstOrThrow();
  const { id: productId } = await db.insertInto('products').values({
    product_group_id: null, sku: 'ORDER87', name: 'Hàng thử', base_unit_id: unitId, sale_price_vnd: '10000',
  }).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('product_units').values({ product_id: productId, unit_id: unitId, factor: 1,
    direct_sale: true, sale_price_vnd: '10000' }).onConflict(c => c.columns(['product_id', 'unit_id']).doNothing()).execute();
  const draft = { requestId: randomUUID(), customerId, lines: [{ productId, quantity: 1 }] };
  const create = (payload: object) => app.inject({ method: 'POST', url: endpoint, headers, payload });
  const list = async () => (await get(endpoint, staff.cookie)).json().items;
  await grant();
  expect((await create(draft)).statusCode).toBe(403);
  await grant('customer.view');
  expect((await create({ ...draft, shippingAddressId })).statusCode).toBe(403);
  expect(await list()).toEqual([]);
  await grant('customer.view', 'customer.sensitive.view');
  const created = await create({ ...draft, shippingAddressId });
  expect(created.statusCode).toBe(201);
  const open = () => app.inject({ method: 'POST', url: endpoint + '/' + created.json().id + '/open', headers });
  expect((await list())[0].customer).toMatchObject({ id: customerId, primaryPhone: '0900000087',
    shippingAddress: { id: shippingAddressId, addressLine: 'Địa chỉ thử' } });
  await grant('customer.view');
  expect((await list())[0].customer).toEqual({ id: customerId, code: 'KH87', name: 'Khách thử' });
  expect((await open()).statusCode).toBe(403);
  await grant();
  expect((await list())[0]).not.toHaveProperty('customer');
  expect((await get(endpoint + '?q=KH87', staff.cookie)).json().items).toEqual([]);
  await grant('customer.view', 'customer.sensitive.view');
  expect((await open()).statusCode).toBe(200);
});

it('separates own and assigned receipts from others, independently of the right to edit', async () => {
  const staff = await createAccount();
  const other = await createAccount();
  const url = path(staff.id);
  const receipts = '/api/v1/purchase-receipts';
  const warehouse = await db.insertInto('warehouses').values({ code: 'SCOPE', name: 'Scope' }).returning('id').executeTakeFirstOrThrow();
  const receipt = (code: string, created_by: string, assigned_to: string | null) => ({
    code, created_by, assigned_to, warehouse_id: warehouse.id, status: 'DRAFT' as const, workspace: true,
    supplier_name: null, note: '', completed_at: null,
  });
  const [own, assigned, distant] = await db.insertInto('purchase_receipts')
    .values([receipt('SCOPE1', staff.id, null), receipt('SCOPE2', other.id, staff.id), receipt('SCOPE3', other.id, null)])
    .returning('id').execute();
  const otherDraft = distant!.id;
  const initial = (await get(url, owner.cookie)).json();
  const mine = await put(url, owner.cookie, { version: initial.version, permissions: ['purchase.view', 'purchase.complete'] });
  expect(mine.statusCode).toBe(200);
  for (const id of [own!.id, assigned!.id]) expect((await get(receipts + '/' + id + '/workspace', staff.cookie)).statusCode).toBe(200);
  expect((await get(receipts + '/' + distant!.id + '/workspace', staff.cookie)).statusCode).toBe(404);
  const wider = await put(url, owner.cookie, {
    version: mine.json().version, permissions: ['purchase.view', 'purchase.complete', 'purchase.view.others'],
  });
  expect(wider.statusCode).toBe(200);
  expect((await get(receipts + '/' + distant!.id + '/workspace', staff.cookie)).statusCode).toBe(200);
  expect((await get(receipts, staff.cookie)).json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: otherDraft, canComplete: false }),
  ]));
  const editScope = await put(url, owner.cookie, { version: wider.json().version,
    permissions: ['purchase.view', 'purchase.complete', 'purchase.view.others', 'purchase.edit.others'] });
  expect(editScope.statusCode).toBe(200);
  expect((await get(receipts, staff.cookie)).json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: otherDraft, canComplete: true }),
  ]));
  expect((await put(url, owner.cookie, { version: editScope.json().version, permissions: ['purchase.view'] })).statusCode).toBe(200);
  expect((await get(receipts + '/' + distant!.id + '/workspace', staff.cookie)).statusCode).toBe(404);
});
