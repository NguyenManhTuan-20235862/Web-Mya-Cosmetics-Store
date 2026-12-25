import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stocktake_' + randomUUID().replaceAll('-', '');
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
    const row = await db.insertInto('users').values({ subject: name, issuer: 'stocktake-test',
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

it('saves null vs zero, snapshots version and permissions, and leaves inventory untouched on retry', async () => {
  const unit = await db.insertInto('units').values({ name: 'Thỏi', normalized_name: 'thỏi' }).returning('id').executeTakeFirstOrThrow();
  const seeded = await db.insertInto('products').values([
    { sku: 'KHO-A', name: 'Son thử', product_group_id: null, base_unit_id: unit.id },
    { sku: 'KHO-B', name: 'Son đã ngừng', product_group_id: null, base_unit_id: unit.id, active: false },
  ]).returning('id').execute();
  const [a,b] = seeded as [{id: string},{id: string}];
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse, product_id: b.id, on_hand: -2, version: 4 }).execute();
  const old = await db.selectFrom('stock_balances').selectAll().execute();
  const request = { requestId: randomUUID(), note: 'Đếm kho', lines: [
    { productId: a.id, version: 0, actual: null }, { productId: b.id, version: 4, actual: 0 },
  ] };
  expect((await get('/api/v1/stocktake-products?q=KHO', 'reader')).statusCode).toBe(403);
  const options = await get('/api/v1/stocktake-products?q=KHO');
  expect(options.json()).toMatchObject([{ sku: 'KHO-A', onHand: 0, version: 0 },{ sku: 'KHO-B', onHand: -2, version: 4, active: false }]);
  expect((await get('/api/v1/stocktake-products?q=%25')).json()).toEqual([]);
  expect((await post(request, 'reader')).statusCode).toBe(403);
  expect((await post(request, 'creator', 'http://localhost:9999')).statusCode).toBe(403);
  expect((await post({...request, lines: []})).statusCode).toBe(422);
  expect((await post({...request, lines: [request.lines[0], request.lines[0]]})).statusCode).toBe(422);
  expect((await post({...request, lines: [{ ...request.lines[1], version: 3 }]})).json().code).toBe('STOCKTAKE_VERSION_CHANGED');
  const [first, retry] = await Promise.all([post(request), post(request)]);
  expect(first.statusCode).toBe(201);
  expect(retry.json()).toEqual(first.json());
  const saved = first.json();
  expect(saved).toMatchObject({ code: 'KK000001', status: 'DRAFT', note: 'Đếm kho', lines: [
    { sku: 'KHO-A', onHand: 0, unit: 'Thỏi', actual: null }, { sku: 'KHO-B', onHand: -2, actual: 0 },
  ] });
  expect((await post({...request, note: 'Khác'})).statusCode).toBe(409);
  expect((await get(path + '/' + saved.id, 'other')).statusCode).toBe(404);
  expect((await get(path, 'other')).json()).toMatchObject({items:[],hasMore:false,total:0,page:1,pageSize:20});
  expect((await get(path, 'denied')).statusCode).toBe(403);
  await db.updateTable('stocktakes').set({assigned_to: user.reader!}).where('id', '=', saved.id).execute();
  expect((await get(path + '/' + saved.id, 'reader')).statusCode).toBe(200);
  expect((await get(path, 'admin')).json().items).toHaveLength(1);
  expect((await get('/api/v1/products/' + a.id + '/delete-check', 'admin')).json()).toMatchObject({ reasons: ['HAS_DOCUMENTS'] });
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual(old);
  expect(await db.selectFrom('stock_movements').selectAll().execute()).toEqual([]);
  expect(await db.selectFrom('audit_logs').select('action').where('action', '=', 'stocktake.draft').execute()).toHaveLength(1);
});


it('balances a counted draft once, rejects missing costs and stale unchanged lines, and cancels drafts without posting', async () => {
  const unit = await db.insertInto('units').values({ name: 'Chai kiểm', normalized_name: 'chai kiểm' }).returning('id').executeTakeFirstOrThrow();
  const [a,b] = await db.insertInto('products').values(['ST-COUNT-A','ST-COUNT-B'].map(sku => ({
    sku, name: sku, product_group_id: null, base_unit_id: unit.id,
  }))).returning('id').execute() as [{id: string},{id: string}];
  const draft = async (actualA: number | null, versionA: number, versionB: number) => {
    const response = await post({ requestId: randomUUID(), note: '', lines: [
      { productId: a.id, actual: actualA, version: versionA }, { productId: b.id, actual: 0, version: versionB },
    ] });
    expect(response.statusCode).toBe(201);
    return response.json().id as string;
  };
  const finalize = (id: string, action: string, payload: object, actor = 'admin', from = origin) =>
    app.inject({ method: 'POST', url: path + '/' + id + '/' + action, headers: {
      origin: from, cookie: cookie[actor]!, 'content-type': 'application/json',
    }, payload: JSON.stringify(payload) });

  const proof = { expectedVersion: 1, operationId: randomUUID(), previewToken: '0'.repeat(64) };
  const uncounted = await draft(null, 0, 0);
  expect((await finalize(uncounted, 'balance', proof)).json().code).toBe('STOCKTAKE_UNCOUNTED');
  expect((await finalize(uncounted, 'cancel', { reason: ' ' })).statusCode).toBe(422);
  expect((await finalize(uncounted, 'cancel', { reason: 'Đếm lại' })).json().status).toBe('CANCELLED');
  expect((await finalize(uncounted, 'balance', proof)).statusCode).toBe(409);
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', uncounted).execute()).toHaveLength(0);

  const id = await draft(5, 0, 0);
  expect((await finalize(id, 'balance', {}, 'creator')).statusCode).toBe(403);
  expect((await finalize(id, 'balance', {}, 'admin', 'http://localhost:5555')).statusCode).toBe(403);
  expect((await finalize(id, 'balance', proof)).json().code).toBe('STOCK_COST_UNKNOWN');
  expect((await get(path + '/' + id)).json().status).toBe('DRAFT');
  const input = { expectedVersion: 1, initialCosts: [{ productId: a.id, unitCost: '0' }] };
  const preview = await finalize(id, 'balance-preview', input);
  expect(preview.json().canBalance).toBe(true);
  const payload = { ...input, operationId: randomUUID(), previewToken: preview.json().previewToken };
  for (const missing of ['expectedVersion', 'operationId', 'previewToken']) {
    expect((await finalize(id, 'balance', { ...payload, [missing]: undefined })).statusCode).toBe(422);
  }
  expect((await finalize(id, 'balance', { initialCosts: input.initialCosts })).statusCode).toBe(422);
  expect((await finalize(id, 'balance', { ...payload, previewToken: proof.previewToken })).json().code)
    .toBe('STOCKTAKE_PREVIEW_CHANGED');
  expect((await get(path + '/' + id)).json().status).toBe('DRAFT');
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', id).execute()).toHaveLength(0);
  const results = await Promise.all([finalize(id, 'balance', payload), finalize(id, 'balance', payload)]);
  expect(results.map(response => [response.statusCode, response.json().status])).toEqual([[200,'BALANCED'],[200,'BALANCED']]);
  expect(await db.selectFrom('stock_movements').select(['kind', 'delta', 'unit_cost']).where('document_id', '=', id).execute())
    .toEqual([{ kind: 'STOCKTAKE', delta: 5, unit_cost: '0.000000' }]);
  expect(await db.selectFrom('audit_logs').select('id').where('action', '=', 'stocktake.balance').where('entity_id', '=', id).execute()).toHaveLength(1);
  expect((await finalize(id, 'cancel', { reason: 'Không được đảo' })).statusCode).toBe(409);
  await db.insertInto('user_permissions').values(['other','creator'].flatMap(profile =>
    ['product.view','product.ledger.view'].map(permission_code => ({ user_id: user[profile]!, permission_code })))).execute();
  const ledgerPath = '/api/v1/products/' + a.id + '/stock-ledger';
  const own = (await get(ledgerPath, 'creator')).json()[0];
  const hidden = (await get(ledgerPath, 'other')).json()[0];
  expect(own).toMatchObject({ kind: 'STOCKTAKE', stocktake: { id } });
  expect(hidden).toMatchObject({ kind: 'STOCKTAKE', delta: 5 });
  expect(hidden).not.toHaveProperty('stocktake');
  expect(hidden).not.toHaveProperty('unitCost');
  const stale = await draft(4, 1, 0);
  await db.updateTable('stock_balances').set({ version: 1 }).where('product_id', '=', b.id).execute();
  expect((await finalize(stale, 'balance', proof)).json().code).toBe('STOCK_VERSION_CHANGED');
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', stale).execute()).toHaveLength(0);
  expect((await get(path + '/' + stale)).json().status).toBe('DRAFT');
});
it('168.3 group descendants, sale-price grant and Admin-only draft estimate leave stock unchanged', async()=>{
  const unit=await db.insertInto('units').values({name:'Bộ 168',normalized_name:'bộ 168'}).returning('id').executeTakeFirstOrThrow();
  const parent=await db.insertInto('categories').values({name:'Nhóm 168'}).returning('id').executeTakeFirstOrThrow();
  const child=await db.insertInto('categories').values({name:'Nhóm con 168',parent_id:parent.id}).returning('id').executeTakeFirstOrThrow();
  const unrelated=await db.insertInto('categories').values({name:'Nhóm ngoài 168'}).returning('id').executeTakeFirstOrThrow();
  const [known,unknown]=await db.insertInto('products').values([
    {sku:'ST168-KNOWN',name:'Hàng rõ vốn',base_unit_id:unit.id,category_id:child.id,sale_price_vnd:'150000'},
    {sku:'ST168-UNKNOWN',name:'Hàng chưa có vốn',base_unit_id:unit.id,category_id:parent.id,sale_price_vnd:'250000'},
    {sku:'ST168-OUTSIDE',name:'Hàng ngoài nhóm',base_unit_id:unit.id,category_id:unrelated.id,sale_price_vnd:'350000'},
  ]).returning('id').execute();
  await db.insertInto('stock_balances').values({warehouse_id:warehouse,product_id:known!.id,on_hand:10,version:1,avg_cost:'100000.250000'}).execute();
  const before=await db.selectFrom('stock_balances').selectAll().execute();
  const ledger=await db.selectFrom('stock_movements').selectAll().execute();
  const search='/api/v1/stocktake-products?categoryId='+parent.id;
  const adminSearch=await get(search,'admin');
  expect(adminSearch.statusCode,adminSearch.body).toBe(200);
  expect(adminSearch.json()).toMatchObject([{sku:'ST168-KNOWN',salePriceVnd:'150000',unitCost:'100000.250000'},{sku:'ST168-UNKNOWN',salePriceVnd:'250000',unitCost:null}]);
  const staffSearch=await get(search);
  expect(staffSearch.json()).toHaveLength(2);
  for(const line of staffSearch.json()){expect(line).not.toHaveProperty('unitCost');expect(line).not.toHaveProperty('salePriceVnd');}
  await db.insertInto('user_permissions').values({user_id:user.creator!,permission_code:'product.saleprice.view'}).execute();
  const permitted=await get(search+'&q=ST168-KNOWN');
  expect(permitted.json()).toMatchObject([{sku:'ST168-KNOWN',salePriceVnd:'150000'}]);
  expect(permitted.json()[0]).not.toHaveProperty('unitCost');
  const draft=await post({requestId:randomUUID(),note:'168.3',lines:[{productId:known!.id,version:1,actual:12}]});
  expect(draft.statusCode,draft.body).toBe(201);
  expect(draft.json()).not.toHaveProperty('estimateValueVnd');expect(draft.json().lines[0]).not.toHaveProperty('unitCost');
  expect((await get(path+'/'+draft.json().id,'admin')).json()).toMatchObject({estimateValueVnd:'200000.500000',lines:[{unitCost:'100000.250000'}]});
  const unknownDraft=await post({requestId:randomUUID(),note:'168.3 missing',lines:[{productId:known!.id,version:1,actual:12},{productId:unknown!.id,version:0,actual:1}]});
  expect(unknownDraft.statusCode,unknownDraft.body).toBe(201);
  expect((await get(path+'/'+unknownDraft.json().id,'admin')).json()).toMatchObject({estimateValueVnd:null,lines:[{unitCost:'100000.250000'},{unitCost:null}]});
  const copyPath=path+'/'+draft.json().id+'/copy-candidate';
  expect((await get(copyPath,'admin')).json()).toMatchObject({lines:[{unitCost:'100000.250000',actual:null}]});
  expect((await get(copyPath)).json().lines[0]).not.toHaveProperty('unitCost');
  for(const actor of ['admin','creator']){
    const preview=await app.inject({method:'POST',url:'/api/v1/stocktake-import/preview',headers:{cookie:cookie[actor]!,origin},payload:{lines:[{sku:'ST168-KNOWN',actual:12}]}});
    expect(preview.statusCode,preview.body).toBe(200);
    if(actor==='admin')expect(preview.json().items[0]).toMatchObject({unitCost:'100000.250000'});
    else expect(preview.json().items[0]).not.toHaveProperty('unitCost');
  }
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual(before);
  expect(await db.selectFrom('stock_movements').selectAll().execute()).toEqual(ledger);
  // Stock that moves after saving is stale, which is not the same as having no cost.
  const lines=async(id:string,actor:string)=>(await get(path+'/'+id,actor)).json().lines;
  expect(await lines(unknownDraft.json().id,'admin')).toMatchObject([{basisChanged:false},{basisChanged:false,unitCost:null}]);
  await db.updateTable('stock_balances').set({on_hand:9,version:2}).where('product_id','=',known!.id).execute();
  expect(await lines(unknownDraft.json().id,'admin')).toMatchObject([{basisChanged:true,unitCost:null},{basisChanged:false,unitCost:null}]);
  expect((await lines(unknownDraft.json().id,'creator'))[0]).not.toHaveProperty('basisChanged');
});

it('pages a large product group without skipping or repeating SKUs',async()=>{
  const unit=await db.selectFrom('units').select('id').executeTakeFirstOrThrow();
  const group=await db.insertInto('categories').values({name:'Nhóm lớn 168'}).returning('id').executeTakeFirstOrThrow();
  const skus=Array.from({length:45},(_,i)=>'ST168-P'+String(i).padStart(2,'0'));
  await db.insertInto('products').values(skus.map(sku=>({sku,name:'Hàng '+sku,base_unit_id:unit.id,category_id:group.id}))).execute();
  const url='/api/v1/stocktake-products?categoryId='+group.id;
  const page=async(n:number)=>(await get(url+'&page='+n)).json().map((row:{sku:string})=>row.sku);
  expect(await page(1)).toHaveLength(30);
  expect([...await page(1),...await page(2)]).toEqual(skus);
  expect(await page(3)).toEqual([]);
  expect((await get(url+'&page=0')).statusCode).toBe(422);
});
