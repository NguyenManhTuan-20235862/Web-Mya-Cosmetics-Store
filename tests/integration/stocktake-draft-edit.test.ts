import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stocktake55_' + randomUUID().replaceAll('-', '');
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
    const row = await db.insertInto('users').values({ subject: name, issuer: 'stocktake-edit-test',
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
const post = (payload: unknown, name = 'creator', from = origin) => app.inject({ method: 'POST', url: path,
  headers: { origin: from, cookie: cookie[name]!, 'content-type': 'application/json' }, payload: JSON.stringify(payload) });

it('reopens a draft, preserves count null vs zero, guards versions and leaves inventory unchanged', async () => {
  const unit = await db.insertInto('units').values({ name: 'Cái', normalized_name: 'cái' }).returning('id').executeTakeFirstOrThrow();
  const [a,b] = await db.insertInto('products').values([
    { sku:'IC55-A',name:'Đồ đếm ngày',base_unit_id:unit.id,barcode:'000550123' },
    { sku:'IC55-B',name:'Ngừng bán',base_unit_id:unit.id,active:false },
  ]).returning('id').execute() as [{id:string},{id:string}];
  const draftLines = [{ productId:a.id,version:0,actual:null },{ productId:b.id,version:0,actual:0 }];
  const created = await post({ requestId:randomUUID(), note:'Bản đầu',lines:draftLines });
  expect(created.statusCode,created.body).toBe(201);
  const id = created.json().id;
  const edit = (payload: object, account = 'creator', from = origin, suffix = '') => app.inject({ method:'PATCH', url:path+'/'+id+suffix,
    headers:{origin:from,cookie:cookie[account]!},payload });
  expect((await get('/api/v1/stocktake-products?q=do%20dem')).json()).toMatchObject([{id:a.id,sku:'IC55-A'}]);
  expect((await get('/api/v1/stocktake-products?q=000550123')).json()).toMatchObject([{id:a.id,sku:'IC55-A'}]);
  expect((await get('/api/v1/stocktake-products?q=550123')).json()).toEqual([]);
  const editedLines = [{ productId:a.id,version:0,actual:0 },{ productId:b.id,version:0,actual:null }];
  expect((await edit({expectedVersion:1,note:'Bản hai',lines:editedLines}, 'other')).statusCode).toBe(404);
  expect((await edit({expectedVersion:1,note:'Bản hai',lines:editedLines}, 'reader')).statusCode).toBe(403);
  expect((await edit({expectedVersion:1,note:'Bản hai',lines:editedLines},'creator','http://localhost:5174')).statusCode).toBe(403);
  const saved = await edit({expectedVersion:1,note:'Bản hai',lines:editedLines});
  expect(saved.statusCode,saved.body).toBe(200);
  expect(saved.json()).toMatchObject({ id,code:created.json().code,version:2,lines:[{actual:0},{actual:null}] });
  expect((await edit({expectedVersion:1,note:'Stale',lines:editedLines})).json().code).toBe('STOCKTAKE_DRAFT_CHANGED');

  // New current stock is a fixture for the concurrent-change case, not work done by the draft.
  await db.insertInto('stock_balances').values({warehouse_id:warehouse,product_id:a.id,on_hand:4,version:7}).execute();
  expect((await edit({expectedVersion:2,note:'Stale stock',lines:editedLines})).json().code).toBe('STOCKTAKE_VERSION_CHANGED');
  expect((await edit({expectedVersion:2,note:'Still old count',lines:[{productId:a.id,version:7,actual:0},editedLines[1]]})).json().code)
    .toBe('STOCKTAKE_RECOUNT_REQUIRED');
  const refreshed = await edit({expectedVersion:2,note:'Đếm lại',lines:[{productId:a.id,version:7,actual:null},editedLines[1]]});
  expect(refreshed.statusCode,refreshed.body).toBe(200);
  expect(refreshed.json()).toMatchObject({version:3,lines:[{version:7,onHand:4,actual:null},{version:0,actual:null}]});
  const counted = await edit({expectedVersion:3,note:'Đã đếm lại',lines:[{productId:a.id,version:7,actual:4},editedLines[1]]});
  expect(counted.statusCode,counted.body).toBe(200);
  const note = await edit({expectedVersion:4,note:'Ghi chú mà không lưu lại dòng'},'creator',origin,'/note');
  expect(note.statusCode,note.body).toBe(200);
  expect(note.json()).toMatchObject({version:5,lines:[{actual:4},{actual:null}]});
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',id).execute()).toEqual([]);
  expect(await db.selectFrom('audit_logs').select('action').where('entity_id','=',id).orderBy('created_at').execute()).toEqual([
    {action:'stocktake.draft'},{action:'stocktake.draft.edit'},{action:'stocktake.draft.edit'},{action:'stocktake.draft.edit'},{action:'stocktake.note'},
  ]);

  const count = await db.selectFrom('stocktakes').select('id').execute();
  const copy = await get(path+'/'+id+'/copy-candidate');
  expect(copy.statusCode,copy.body).toBe(200);
  expect(copy.json()).toMatchObject({lines:[{id:a.id,onHand:4,version:7,actual:null},{id:b.id,active:false,actual:null}],omittedSkus:[]});
  expect((await get(path+'/'+id+'/copy-candidate','other')).statusCode).toBe(404);
  expect(await db.selectFrom('stocktakes').select('id').execute()).toEqual(count);
  await db.updateTable('stocktakes').set({status:'CANCELLED'}).where('id','=',id).execute();
  expect((await get(path+'/'+id+'/copy-candidate')).statusCode).toBe(200);
  expect((await edit({expectedVersion:5,note:'Không sửa phiếu hủy'},'creator',origin,'/note')).statusCode).toBe(409);
});
