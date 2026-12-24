import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const url = new URL(process.env.TEST_DATABASE_URL!);
if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw Error('Isolated test database required');
const schema = 'originsettings_' + randomUUID().replaceAll('-', '');
const root = makeDb(url.href);
url.searchParams.set('options', '-csearch_path=' + schema);
const db = makeDb(url.href);
const origin = 'http://localhost:5173';
const cfg: Config = { NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
  OIDC_ISSUER: origin, OIDC_CLIENT_ID: 'fixture', OIDC_CLIENT_SECRET: 'fixture', S3_REGION: 'us-east-1',
  S3_BUCKET: 'origin-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1 };
let app: Awaited<ReturnType<typeof createApp>>, storage: Storage, admin: string, staff: string, warehouse: string, inactive: string;
const path = '/api/v1/settings/origin';

async function login(role: 'ADMIN' | 'STAFF') {
  const actor = await db.insertInto('users').values({ issuer: 'fixture', subject: randomUUID(), display_name: role, role })
    .returning('id').executeTakeFirstOrThrow();
  const token = randomUUID();
  await db.insertInto('sessions').values({ token_hash: createHash('sha256').update(token).digest('hex'),
    user_id: actor.id, expires_at: new Date(Date.now() + 600_000) }).execute();
  return 'mya_session=' + token;
}
beforeAll(async () => {
  await root.schema.createSchema(schema).execute();
  await migrate(db, schema);
  admin = await login('ADMIN'); staff = await login('STAFF');
  warehouse = (await db.insertInto('warehouses').values({ code: 'WEB-TEST', name: 'Web fixture', active: true }).returning('id').executeTakeFirstOrThrow()).id;
  inactive = (await db.insertInto('warehouses').values({ code: 'OLD-TEST', name: 'Obsolete fixture', active: false }).returning('id').executeTakeFirstOrThrow()).id;
  storage = new Storage(cfg);
  app = await createApp(cfg, db, storage); await app.init();
}, 90_000);
afterAll(async () => {
  await app?.close(); storage?.destroy(); await db.destroy();
  await root.schema.dropSchema(schema).cascade().ifExists().execute(); await root.destroy();
}, 30_000);

it('only Admin can configure an active web warehouse and cutoff; revision/audit change once, activation stays off', async () => {
  const get = (cookie?: string) => app.inject({ method: 'GET', url: path, headers: { ...(cookie ? { cookie } : {}) } });
  const set = (cookie: string, payload: object, from = origin) => app.inject({ method: 'PATCH', url: path, headers: { cookie, origin: from }, payload });
  const original = { expectedVersion: '1', warehouseId: warehouse, lowStockThreshold: 8 };
  expect((await get()).statusCode).toBe(401);
  expect((await get(staff)).statusCode).toBe(403);
  expect((await get(admin)).json()).toMatchObject({ warehouseId: null, lowStockThreshold: 5, version: '1', enabled: false, warehouseAvailable: false });
  expect((await set(staff, original)).statusCode).toBe(403);
  expect((await set(admin, original, 'https://invalid.example')).statusCode).toBe(403);
  expect((await set(admin, { ...original, warehouseId: inactive })).statusCode).toBe(422);
  expect((await set(admin, { ...original, enabled: true })).statusCode).toBe(422);
  const saved = await set(admin, original);
  expect(saved.statusCode).toBe(200);
  expect(saved.json()).toMatchObject({ warehouseId: warehouse, lowStockThreshold: 8, version: '2', enabled: false, warehouseAvailable: true });
  expect((await set(admin, original)).statusCode).toBe(409);
  expect((await set(admin, { ...original, expectedVersion: '2' })).json()).toMatchObject({ version: '2' });
  expect(await db.selectFrom('audit_logs').select('action').where('action', '=', 'origin.settings_updated').execute()).toHaveLength(1);
  expect((await db.selectFrom('origin_integration_settings').select('enabled').executeTakeFirstOrThrow()).enabled).toBe(false);
});
