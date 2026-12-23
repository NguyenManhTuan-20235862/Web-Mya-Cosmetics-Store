import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import { storeProfilePatch, updateStoreProfile } from '../../apps/server/src/modules/store-profile/store-profile.js';

const schema = 'profile71_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const path = '/api/v1/settings/store-profile';
const areas = path + '/administrative-areas';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: { id: string; cookie: string };
let staff: typeof admin;

async function session(role: 'ADMIN' | 'STAFF', userId?: string) {
  const id = userId ?? (await db.insertInto('users').values({
    issuer: 'profile-settings-test', subject: randomUUID(), role, display_name: 'Hồ sơ thử',
  }).returning('id').executeTakeFirstOrThrow()).id;
  const token = randomUUID();
  await db.insertInto('sessions').values({
    user_id: id, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 120_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) throw new Error('Requires an isolated loopback test DB');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const migration of Object.values(migrations)) {
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  admin = await session('ADMIN');
  staff = await session('STAFF');
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'fixture',
    S3_BUCKET: 'unused-profile-test', S3_REGION: 'us-east-1', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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

const read = (url = path, cookie = admin.cookie) => app.inject({ method: 'GET', url, headers: { cookie } });
const patch = (payload: object, cookie = admin.cookie, sender = origin) => app.inject({ method: 'PATCH', url: path, headers: { cookie, origin: sender }, payload });
const audit = () => db.selectFrom('audit_logs').select(['actor_id', 'details', 'created_at']).where('action', '=', 'store_profile.updated').orderBy('created_at').execute();

describe('store profile with isolated PostgreSQL', () => {
  it('seeds one default, denies Staff and anonymous sessions, and enforces Origin', async () => {
    expect((await read()).json()).toMatchObject({
      name: 'Mya Cosmetics', countryCode: 'VN', accessUrl: origin, version: 1,
      addressLine: null, provinceCode: null, wardCode: null, phone: null, logo: null,
    });
    expect(await db.selectFrom('store_profile').select('id').execute()).toHaveLength(1);
    for (const url of [path, areas]) {
      expect((await read(url, '')).statusCode).toBe(401);
      expect((await read(url, staff.cookie)).statusCode).toBe(403);
    }
    expect((await patch({ expectedVersion: 1, name: 'Khác' }, '')).statusCode).toBe(401);
    expect((await patch({ expectedVersion: 1, name: 'Khác' }, staff.cookie)).statusCode).toBe(403);
    expect((await patch({ expectedVersion: 1, name: 'Khác' }, admin.cookie, 'http://127.0.0.1:5174')).statusCode).toBe(403);
    expect(await audit()).toEqual([]);
  });

  it('reads the complete versioned catalog and checks geographic parentage and input', async () => {
    const all = (await read(areas)).json();
    expect(all.catalogVersion).toBe('vn-19-2025-2025-07-01');
    expect(all.items).toHaveLength(34);
    const regions = await Promise.all(all.items.map(async (province: { code: string }) => {
      const list = await read(areas + '?provinceCode=' + province.code);
      expect(list.statusCode).toBe(200);
      return list.json().items as { code: string; name: string }[];
    }));
    const locations = regions.flat();
    expect(locations).toHaveLength(3321);
    expect(new Set(locations.map(location => location.code)).size).toBe(3321);
    expect((await read(areas + '?provinceCode=01')).json().items)
      .toContainEqual({ code: '00004', name: 'Phường Ba Đình' });
    expect((await read(areas + '?provinceCode=79')).json().items)
      .toContainEqual({ code: '26740', name: 'Phường Sài Gòn' });
    expect((await read(areas + '?provinceCode=99')).statusCode).toBe(422);
    for (const data of [{ name: '   ' }, { name: 'a'.repeat(151) }, { name: 'Mya\u0000' },
      { phone: '1234' }, { addressLine: 'a'.repeat(501) }, { accessUrl: 'http://localhost:1111' }, { provinceCode: '99' },
      { provinceCode: '79', wardCode: '00004' }, { wardCode: '00004' }, {}]) {
      expect((await patch({ expectedVersion: 1, ...data })).statusCode).toBe(422);
    }
    expect(await audit()).toHaveLength(0);
  });

  it('normalizes contact fields, audits real changes, and clears a ward on province change', async () => {
    const first = await patch({ expectedVersion: 1, name: '  Mya cửa hàng  ', phone: '+84 901 234 567',
      addressLine: '  Đường thử  ', provinceCode: '01', wardCode: '00004' });
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json()).toMatchObject({ name: 'Mya cửa hàng', phone: '0901234567', addressLine: 'Đường thử', version: 2 });
    const noChange = await patch({ expectedVersion: 2, name: 'Mya cửa hàng', phone: '+84901234567' });
    expect(noChange.json()).toEqual(first.json());
    expect(await audit()).toMatchObject([{ actor_id: admin.id, created_at: expect.any(Date), details: {
      before: { name: 'Mya Cosmetics', phone: null, version: 1 },
      after: { name: 'Mya cửa hàng', wardCode: '00004', phone: '0901234567', version: 2 },
    } }]);
    const next = await patch({ expectedVersion: 2, provinceCode: '79', addressLine: null });
    expect(next.json()).toMatchObject({ provinceCode: '79', wardCode: null, addressLine: null, version: 3 });
    expect(await audit()).toHaveLength(2);
  });

  it('rejects stale concurrent edits from a second session without writing extra audit', async () => {
    const second = await session('ADMIN', admin.id);
    const version = (await read()).json().version;
    const result = await Promise.all([patch({ expectedVersion: version, name: 'Phiên một' }),
      patch({ expectedVersion: version, name: 'Phiên hai' }, second.cookie)]);
    expect(result.map(r => r.statusCode).sort()).toEqual([200, 409]);
    expect(result.find(r => r.statusCode === 409)?.json()).toMatchObject({ code: 'STORE_PROFILE_VERSION_CONFLICT' });
    const winning = result.find(r => r.statusCode === 200)?.json();
    expect((await read()).json()).toEqual(winning);
    expect(await audit()).toHaveLength(3);
  });

  it('rolls back profile writes if audit cannot be recorded and prevents destructive rollback', async () => {
    const before = (await read()).json();
    const saved = await audit();
    await expect(updateStoreProfile(db, randomUUID(), origin,
      storeProfilePatch.parse({ expectedVersion: before.version, name: 'Không được lưu' }))).rejects.toMatchObject({ code: '23503' });
    expect((await read()).json()).toEqual(before);
    expect(await audit()).toEqual(saved);
    await expect(db.transaction().execute(trx => migrations['038_store_profile'].down(trx as unknown as Parameters<typeof migrations['038_store_profile']['down']>[0])))
      .rejects.toThrow('Cannot remove populated store profile');
    expect((await sql`select count(*)::int as count from store_profile`.execute(db)).rows).toEqual([{ count: 1 }]);
  });
});
