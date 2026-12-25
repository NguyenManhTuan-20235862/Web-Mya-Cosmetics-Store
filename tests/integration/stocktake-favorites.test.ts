import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stocktake_fav_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const path = '/api/v1/stocktakes';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let warehouse: string;
const cookie: Record<string, string> = {};
const user: Record<string, string> = {};

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Use a dedicated test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  warehouse = (await db.insertInto('warehouses').values({ code: 'ST', name: 'Kho kiểm thử' }).returning('id').executeTakeFirstOrThrow()).id;
  for (const name of ['admin', 'creator', 'other', 'reader', 'denied']) {
    const row = await db.insertInto('users').values({ subject: name, issuer: 'stocktake-fav-test',
      display_name: name, role: name === 'admin' ? 'ADMIN' : 'STAFF' }).returning('id').executeTakeFirstOrThrow();
    user[name] = row.id;
    const cap = name === 'creator' || name === 'other' ? ['stocktake.view', 'stocktake.create'] : name === 'reader' ? ['stocktake.view'] : [];
    if (cap.length) await db.insertInto('user_permissions').values(cap.map(permission_code => ({ user_id: row.id, permission_code }))).execute();
    const token = randomUUID();
    cookie[name] = 'mya_session=' + token;
    await db.insertInto('sessions').values({ token_hash: createHash('sha256').update(token).digest('hex'), user_id: row.id,
      expires_at: new Date(Date.now() + 300000) }).execute();
  }
  const env: Config = { NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost:58080/realms/test', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test-only',
    S3_REGION: 'us-east-1', S3_BUCKET: 'test-stocktake', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1 };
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
const get = (url: string, name = 'creator') => app.inject({ method: 'GET', url, headers: { cookie: cookie[name]! } });
const favorite = (id: string, starred: boolean, name = 'creator', from = origin) =>
  app.inject({ method:'PUT', url:path+'/'+id+'/favorite', payload:{starred}, headers:{cookie:cookie[name]!,origin:from} });
const favoritePath = '/api/v1/stocktake-favorites';

it('keeps marks per account, respects assignment and origin, and does not mutate the stocktake', async () => {
  await db.insertInto('stocktakes').values({
    code:'KK-FAV-ONE',warehouse_id:warehouse,created_by:user.creator!,assigned_to:user.reader!,note:'',request_id:randomUUID(),input_hash:'fixture',
  }).execute();
  const document = await db.selectFrom('stocktakes').selectAll().where('code','=','KK-FAV-ONE').executeTakeFirstOrThrow();
  const { id } = document;
  expect((await favorite(id,true,'other')).statusCode).toBe(404);
  expect((await favorite(id,true,'denied')).statusCode).toBe(403);
  expect((await favorite(id,true,'creator','http://localhost:5174')).statusCode).toBe(403);
  expect((await favorite(id,true)).json()).toEqual({id,starred:true});
  expect((await favorite(id,true)).json()).toEqual({id,starred:true});
  expect((await get(favoritePath)).json()).toEqual({ids:[id]});
  expect((await get(favoritePath,'reader')).json()).toEqual({ids:[]});
  expect((await get(path+'?starred=1')).json()).toMatchObject({total:1,items:[{id}]});
  expect((await get(path+'?starred=1','reader')).json()).toMatchObject({total:0,items:[]});
  expect((await favorite(id,true,'admin')).statusCode).toBe(200);
  const csv=await app.inject({method:'POST',url:path+'/export',headers:{cookie:cookie.admin!,origin},payload:{scope:'filtered',format:'csv',filters:{starred:'1'}}});
  expect(csv.statusCode,csv.body).toBe(200);
  expect(csv.body).toContain('KK-FAV-ONE');
  expect((await favorite(id,true,'reader')).json()).toEqual({id,starred:true});
  expect((await favorite(id,false)).json()).toEqual({id,starred:false});
  expect((await get(favoritePath)).json()).toEqual({ids:[]});
  expect((await get(path+'?starred=1')).json()).toMatchObject({total:0,items:[]});
  expect((await get(favoritePath,'reader')).json()).toEqual({ids:[id]});
  expect(await db.selectFrom('stocktakes').selectAll().where('id','=',id).executeTakeFirst()).toEqual(document);
  await db.updateTable('stocktakes').set({assigned_to:null}).where('id','=',id).execute();
  expect((await get(favoritePath,'reader')).json()).toEqual({ids:[]});
  expect((await get(favoritePath,'denied')).statusCode).toBe(403);
  expect(await db.selectFrom('stock_movements').select('id').execute()).toEqual([]);
});

it('explicitly refuses an additional mark at the cap rather than silently dropping older ones', async () => {
  await sql`insert into stocktakes(code,warehouse_id,created_by,note,request_id,input_hash)
    select 'KK-CAP-'||n,${warehouse}::uuid,${user.other!}::uuid,'',gen_random_uuid(),'fixture'
    from generate_series(1,5001) as n`.execute(db);
  await sql`insert into stocktake_favorites(user_id,stocktake_id)
    select ${user.other!}::uuid,id from stocktakes where created_by=${user.other!}::uuid and code<>'KK-CAP-5001'`.execute(db);
  const { id } = await db.selectFrom('stocktakes').select('id').where('code','=','KK-CAP-5001').executeTakeFirstOrThrow();
  expect((await get(favoritePath,'other')).json().ids).toHaveLength(5000);
  const blocked = await favorite(id,true,'other');
  expect(blocked.statusCode,blocked.body).toBe(409);
  expect(blocked.json().code).toBe('STOCKTAKE_FAVORITE_LIMIT');
  expect((await get(favoritePath,'other')).json().ids).not.toContain(id);
});
