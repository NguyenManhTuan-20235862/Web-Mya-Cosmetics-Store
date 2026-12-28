import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { testAccount, type Profile } from './accounts.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as baseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as productGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as variants } from '../../apps/server/migrations/005-product-variants.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'attributes_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const url = '/api/v1/product-attributes';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let storage: Storage;
let app: Awaited<ReturnType<typeof createApp>>;

async function session(role: Profile) {
  const { id } = await testAccount(db, role);
  const token = randomUUID();
  await db.insertInto('sessions').values({
    user_id: id, expires_at: new Date(Date.now() + 600_000),
    token_hash: createHash('sha256').update(token).digest('hex'),
  }).execute();
  return { id, headers: { origin, cookie: 'mya_session=' + token } };
}

beforeAll(async () => {
  const database = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!database.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(database.href);
  await root.schema.createSchema(schema).execute();
  database.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(database.href);
  await initial(db);
  await db.transaction().execute(addPermissions);
  await db.transaction().execute(baseUnits);
  await db.transaction().execute(productGroups);
  await db.transaction().execute(variants);

  const env: Config = {
    APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', DATABASE_URL: database.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-test-bucket', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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

it('allows warehouse reads and reserves mutations for admins on the configured origin', async () => {
  const fastify = app.getHttpAdapter().getInstance();
  const admin = await session('ADMIN');
  const warehouse = await session('EDITOR');
  const orders = await session('NONE');
  const payload = { name: 'Dung tích' };
  const itemUrl = url + '/' + randomUUID();

  expect((await fastify.inject({ method: 'GET', url })).statusCode).toBe(401);
  expect((await fastify.inject({ method: 'GET', url, headers: orders.headers })).statusCode).toBe(403);
  expect((await fastify.inject({ method: 'GET', url, headers: warehouse.headers })).statusCode).toBe(200);
  expect((await fastify.inject({ method: 'POST', url, headers: warehouse.headers, payload })).statusCode).toBe(403);
  expect((await fastify.inject({ method: 'PATCH', url: itemUrl, headers: warehouse.headers, payload })).statusCode).toBe(403);
  expect((await fastify.inject({ method: 'DELETE', url: itemUrl, headers: warehouse.headers })).statusCode).toBe(403);
  expect((await fastify.inject({
    method: 'POST', url, headers: { ...admin.headers, origin: 'http://localhost:5174' }, payload,
  })).json().code).toBe('ORIGIN_REJECTED');
  for (const name of ['', ' ', 'a\tb', 'a\u007fb', 'a'.repeat(101)]) {
    const invalid = await fastify.inject({ method: 'POST', url, headers: admin.headers, payload: { name } });
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json().code).toBe('INVALID_INPUT');
  }
  expect((await fastify.inject({ method: 'PATCH', url: url + '/bad-id', headers: admin.headers, payload })).statusCode).toBe(422);
  const missingRename = await fastify.inject({ method: 'PATCH', url: itemUrl, headers: admin.headers, payload });
  expect(missingRename.statusCode).toBe(404);
  expect(missingRename.json().code).toBe('ATTRIBUTE_NOT_FOUND');
  const missingDelete = await fastify.inject({ method: 'DELETE', url: itemUrl, headers: admin.headers });
  expect(missingDelete.statusCode).toBe(404);
  expect(missingDelete.json().code).toBe('ATTRIBUTE_NOT_FOUND');
});

it('normalizes competing names and audits only successful changes', async () => {
  const fastify = app.getHttpAdapter().getInstance();
  const { id: actor, headers } = await session('ADMIN');
  const create = (name: string) => fastify.inject({ method: 'POST', url, headers, payload: { name } });
  const contenders = await Promise.all([create('  Ma\u0300u   Sắc '), create('MÀU SẮC')]);
  expect(contenders.map(response => response.statusCode).sort()).toEqual([201, 409]);
  expect(contenders.find(response => response.statusCode === 409)?.json().code).toBe('ATTRIBUTE_DUPLICATE');
  const attribute = contenders.find(response => response.statusCode === 201)?.json() as { id: string; name: string };
  expect(['Màu Sắc', 'MÀU SẮC']).toContain(attribute.name);
  const itemUrl = url + '/' + attribute.id;
  expect((await create('Chất liệu')).statusCode).toBe(201);
  const rename = (name: string) => fastify.inject({ method: 'PATCH', url: itemUrl, headers, payload: { name } });
  const duplicate = await rename('CHẤT LIỆU');
  expect(duplicate.statusCode).toBe(409);
  expect(duplicate.json().code).toBe('ATTRIBUTE_DUPLICATE');
  expect((await rename(attribute.name)).json()).toEqual(attribute);
  expect((await rename('  Tông   màu ')).json()).toEqual({ id: attribute.id, name: 'Tông màu' });
  expect((await fastify.inject({ method: 'DELETE', url: itemUrl, headers })).statusCode).toBe(204);
  const list = await fastify.inject({ method: 'GET', url, headers });
  expect(list.json()).not.toContainEqual({ id: attribute.id, name: 'Tông màu' });
  expect(await db.selectFrom('audit_logs').select(['actor_id', 'action', 'details'])
    .where('entity_id', '=', attribute.id).orderBy('created_at').execute()).toEqual([
    { actor_id: actor, action: 'product_attribute.create', details: { after: attribute.name } },
    { actor_id: actor, action: 'product_attribute.rename', details: { before: attribute.name, after: 'Tông màu' } },
    { actor_id: actor, action: 'product_attribute.delete', details: { before: 'Tông màu' } },
  ]);
});

it('keeps SKU values intact across rename and rejects deletion of a referenced attribute', async () => {
  const fastify = app.getHttpAdapter().getInstance();
  const { id: actor, headers } = await session('ADMIN');
  const created = await fastify.inject({ method: 'POST', url, headers, payload: { name: 'Kích thước' } });
  expect(created.statusCode).toBe(201);
  const { id } = created.json();
  const itemUrl = url + '/' + id;
  const product = await db.insertInto('products').values({ sku: 'REFERENCED-ATTR', name: 'Hàng mẫu',
    barcode: '001300', sale_price_vnd: '19000' }).returning(['id', 'sku', 'barcode', 'sale_price_vnd']).executeTakeFirstOrThrow();
  const warehouse = await db.insertInto('warehouses').values({ code: 'ATTR', name: 'Kho thử thuộc tính' })
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse.id, product_id: product.id, on_hand: 8 }).execute();
  const value = { product_id: product.id, attribute_id: id, value: 'Lớn' };
  await db.insertInto('product_variant_values').values(value).execute();

  const renamed = await fastify.inject({ method: 'PATCH', url: itemUrl, headers, payload: { name: 'Cỡ' } });
  expect(renamed.statusCode).toBe(200);
  expect(renamed.json()).toEqual({ id, name: 'Cỡ' });
  const deleted = await fastify.inject({ method: 'DELETE', url: itemUrl, headers });
  expect(deleted.statusCode).toBe(409);
  expect(deleted.json().code).toBe('ATTRIBUTE_IN_USE');
  expect((await fastify.inject({ method: 'GET', url, headers })).json()).toContainEqual({ id, name: 'Cỡ' });
  expect(await db.selectFrom('product_variant_values').select(['product_id', 'attribute_id', 'value'])
    .where('product_id', '=', product.id).execute()).toEqual([value]);
  expect(await db.selectFrom('products').select(['id', 'sku', 'barcode', 'sale_price_vnd']).execute()).toEqual([product]);
  expect(await db.selectFrom('stock_balances').select(['product_id', 'on_hand']).execute())
    .toEqual([{ product_id: product.id, on_hand: 8 }]);
  expect(await db.selectFrom('audit_logs').select('id').where('actor_id', '=', actor)
    .where('entity_id', '=', id).where('action', '=', 'product_attribute.delete').execute()).toEqual([]);
});
