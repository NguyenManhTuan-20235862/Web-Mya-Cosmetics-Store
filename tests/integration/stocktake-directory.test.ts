import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stocktake_directory54_' + randomUUID().replaceAll('-', '');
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
    const row = await db.insertInto('users').values({ subject: name, issuer: 'stocktake-directory-test',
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

it('keeps row scope, date boundaries, exact totals and current parent/child group filters without changing historical lines', async () => {
  const unit = await db.insertInto('units').values({ name:'Chai', normalized_name:'chai' }).returning('id').executeTakeFirstOrThrow();
  const top = await db.insertInto('categories').values({ name:'Dưỡng da' }).returning('id').executeTakeFirstOrThrow();
  const child = await db.insertInto('categories').values({ name:'Dưỡng đêm', parent_id:top.id }).returning('id').executeTakeFirstOrThrow();
  const otherGroup = await db.insertInto('categories').values({ name:'Son' }).returning('id').executeTakeFirstOrThrow();
  const [one, two] = await db.insertInto('products').values([
    { sku:'REAL-A', name:'Tên hiện tại', category_id:child.id, base_unit_id:unit.id },
    { sku:'REAL-B', name:'Giá trị hiện tại', category_id:otherGroup.id, base_unit_id:unit.id },
  ]).returning('id').execute() as [{id:string},{id:string}];
  const created = new Date('2026-12-17T17:00:00.000Z');
  const make = async (code: string, person: string, item: string, timestamp: Date, actual: number | null, qty: number) => {
    const row = await db.insertInto('stocktakes').values({ warehouse_id:warehouse, code, created_by:user[person]!,
      request_id:randomUUID(), input_hash:'fixture', created_at:timestamp, note:'Ghi chú thử' }).returning('id').executeTakeFirstOrThrow();
    await db.insertInto('stocktake_lines').values({ stocktake_id:row.id, product_id:item, sku_snapshot:'SKU-TRUOC',
      name_snapshot:'Kem dưỡng đêm', unit_id:unit.id, unit_snapshot:'Chai', balance_version:0, position:0, active_snapshot:true,
      quantity_before:qty, actual_quantity:actual }).execute();
    return row.id;
  };
  const visible = await make('KK-DUONG', 'creator',one.id,created,0,-2);
  const hidden = await make('KK-OTHER', 'other',one.id,created,1,2);
  const previous = await make('KK-NGAY-TRUOC','creator',two.id,new Date('2026-12-17T16:59:59.999Z'),null,3);
  expect((await get(path + '?categoryId=' + top.id,'denied')).statusCode).toBe(403);
  expect((await get(path + '?from=2026-12-18&to=2026-12-17')).statusCode).toBe(422);
  expect((await get(path + '?pageSize=37')).statusCode).toBe(422);
  const basic = await get(path+'?q=duong&product=kem%20duong&categoryId='+top.id+'&from=2026-12-18&to=2026-12-18&pageSize=10');
  expect(basic.statusCode,basic.body).toBe(200);
  expect(basic.json()).toMatchObject({ total:1,page:1,pageSize:10,hasMore:false,
    people:{creators:[{id:user.creator,name:'creator',active:true}]},
    items:[{ id:visible,countedCount:1,differenceCount:1,netDelta:2,canEdit:true,canCancel:true,canBalance:false }],
  });
  expect(basic.json().categories).toEqual(expect.arrayContaining([{ id:child.id,name:'Dưỡng đêm',parentId:top.id }]));
  expect((await get(path+'?creatorId='+user.other)).json()).toMatchObject({total:0,items:[]});
  expect((await get(path + '/' + hidden)).statusCode).toBe(404);
  expect((await get(path+'?categoryId='+top.id,'admin')).json().items).toHaveLength(2);

  const before = (await get(path+'/'+visible)).json();
  expect(before).toMatchObject({ code:'KK-DUONG',lines:[{ sku:'SKU-TRUOC',name:'Kem dưỡng đêm',onHand:-2,actual:0,difference:2,currentSku:null }] });
  expect(before).not.toHaveProperty('finalSnapshot');
  expect((await get(path+'/'+previous)).json()).toMatchObject({ countedCount:0, differenceCount:0,netDelta:null,lines:[{actual:null,difference:null}] });

  await db.updateTable('products').set({ category_id:otherGroup.id,sku:'MA-MOI' }).where('id','=',one.id).execute();
  expect((await get(path+'?categoryId='+top.id,'admin')).json()).toMatchObject({total:0,items:[]});
  expect((await get(path+'?categoryId='+otherGroup.id,'admin')).json()).toMatchObject({total:3});
  expect((await get(path+'/'+visible,'admin')).json()).toMatchObject({lineCount:1,countedCount:1,netDelta:2,
    lines:[{sku:'SKU-TRUOC',currentSku:'MA-MOI'}]});
  const cancelled = await app.inject({method:'POST',url:path+'/'+hidden+'/cancel',headers:{cookie:cookie.admin!,origin},payload:{reason:'Fixture 168.1'}});
  expect(cancelled.statusCode,cancelled.body).toBe(200);
  const multi = '?status=DRAFT&status=CANCELLED&creatorId='+user.creator+'&creatorId='+user.other;
  const combined = await get(path+multi,'admin');
  expect(combined.statusCode, combined.body).toBe(200);
  expect(combined.json()).toMatchObject({total:3});
  expect(combined.json().items.map((item:{status:string})=>item.status)).toContain('CANCELLED');
  expect((await get(path+multi)).json()).toMatchObject({total:2});
  const exported=await app.inject({method:'POST',url:path+'/export',headers:{cookie:cookie.admin!,origin},payload:{format:'csv',scope:'filtered',filters:{status:['DRAFT','CANCELLED'],creatorId:[user.creator,user.other]}}});
  expect(exported.statusCode,exported.body).toBe(200);
  for(const item of combined.json().items)expect(exported.body).toContain(item.code);


});

it('uses id as a tie-break across pages, and keeps assignment visible without granting balance', async () => {
  const at = new Date('2026-12-16T00:00:00.000Z');
  const rows = Array.from({length:13},(_,i)=> ({id:randomUUID(),code:'TIE-KK-'+i,
    warehouse_id:warehouse, created_by:user.other!, assigned_to:user.reader!, request_id:randomUUID(), input_hash:'fixture',
    created_at:at, note:'', status:'DRAFT' as const,
  }));
  await db.insertInto('stocktakes').values(rows).execute();
  const sorted = rows.map(row=>row.id).sort().reverse();
  const first = (await get(path+'?q=TIE-KK-&pageSize=10','reader')).json();
  const last = (await get(path+'?q=TIE-KK-&page=2&pageSize=10','reader')).json();
  expect(first).toMatchObject({total:13,page:1,hasMore:true});
  expect(last).toMatchObject({total:13,page:2,hasMore:false});
  expect(first.items.map((row:{id:string})=>row.id)).toEqual(sorted.slice(0,10));
  expect(last.items.map((row:{id:string})=>row.id)).toEqual(sorted.slice(10));
  expect((await get(path+'/'+sorted[0],'reader')).json()).toMatchObject({canBalance:false,canCancel:false,canEdit:false,canCopy:false});
});
