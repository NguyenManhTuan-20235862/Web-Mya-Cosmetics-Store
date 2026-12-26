import { readPriceMatrixColumns } from '../../apps/server/src/modules/pricing/price-matrix.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import { completeReceipt, createDraft, readCompletedReceipt } from '../../apps/server/src/modules/receiving/receipts.js';
import { postWorkspaceReceipt } from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import { down as rollbackFormula } from '../../apps/server/migrations/069-price-list-formula.js';

const schema = 'pricing_workspace_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
import { readWebStockAvailability } from '../../apps/server/src/modules/catalog/web-stock-availability.js';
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
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: origin, OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'not-a-credential',
    S3_REGION: 'us-east-1', S3_BUCKET: 'pricing-workspace-test', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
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

const url = (listId: string, productId?: string, unitId?: string) => '/api/v1/price-lists/' + listId + '/items'
  + (productId ? '/' + productId + '/' + unitId : '');
const get = (path: string, cookie?: string) => app.inject({ method: 'GET', url: path, headers: cookie ? { cookie } : {} });
const write = (method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, cookie: string, payload: object, from = origin) =>
  app.inject({ method, url: path, headers: { cookie, origin: from }, payload });

let listId: string;
let draftListId: string;
let single: string;
let bundle: string;
let sku: string;
let warehouse: string;

beforeAll(async () => {
  const unit = async (name: string) => (await db.insertInto('units').values({ name, normalized_name: name.toLowerCase() })
    .returning('id').executeTakeFirstOrThrow()).id;
  single = await unit('Chai');
  bundle = await unit('Hộp');
  warehouse = (await db.insertInto('warehouses').values({ code: 'PRICE', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow()).id;
  sku = (await db.insertInto('products').values({ sku: 'PRICE-A', name: 'Serum', base_unit_id: single, sale_price_vnd: '15000' })
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.updateTable('product_units').set({ direct_sale: true }).where('product_id', '=', sku).where('unit_id', '=', single).execute();
  await db.insertInto('product_units').values({ product_id: sku, unit_id: bundle, factor: 3, direct_sale: true, sale_price_vnd: null }).execute();
  listId = (await write('POST', '/api/v1/price-lists', owner.cookie, { name: 'Thử giá phụ', active: true })).json().id;
  draftListId = (await write('POST', '/api/v1/price-lists', owner.cookie, { name: 'Chưa áp dụng', active: false })).json().id;
});

it('lists scoped rows, denies Staff and rejects writes from a different Origin', async () => {
  const staff = await createAccount('STAFF');
  await db.insertInto('user_permissions').values(['product.view','product.saleprice.view','price.edit'].map(permission_code =>
    ({ user_id: staff.id, permission_code }))).execute();
  const path = url(listId);
  expect((await get(path)).statusCode).toBe(401);
  expect((await get(path, staff.cookie)).statusCode).toBe(403);
  expect((await write('PUT', url(listId, sku, single), staff.cookie, { action: 'add', expectedCommonPriceVnd: 15000 })).statusCode).toBe(403);
  expect((await write('PUT', url(listId, sku, single), owner.cookie, { action: 'add', expectedCommonPriceVnd: 15000 },
    'https://untrusted.invalid')).json().code).toBe('ORIGIN_REJECTED');
  expect((await get(url(randomUUID()), owner.cookie)).statusCode).toBe(404);
  expect((await get(path + '?q=%25&membership=candidate', owner.cookie)).json()).toMatchObject({ items: [] });
  const result = (await get(path + '?q=serum&membership=candidate', owner.cookie)).json();
  expect(result).toMatchObject({ page: 1, hasNext: false, items: expect.arrayContaining([
    expect.objectContaining({ unitId: single, commonPriceVnd: 15000, specialPriceVnd: null }),
    expect.objectContaining({ unitId: bundle, commonPriceVnd: null, specialPriceVnd: null }),
  ]) });
});

it('adds one member from common price and saves zero without changing the Store web projection', async () => {
  const path = url(listId, sku, single);
  const add = { action: 'add', expectedCommonPriceVnd: 15000 };
  const getWeb = async () => (await readWebStockAvailability(db, warehouse, ['PRICE-A'])).get('PRICE-A');
  const receipt = await createDraft(db, owner.id, {
    supplier: 'NCC thử', note: '', lines: [{ productId: sku, quantity: 3, unitPriceMinor: '9000' }],
  });
  await completeReceipt(db, owner.id, receipt.id);
  const readHistory = async () => ({
    document: await readCompletedReceipt(db, receipt.id),
    lines: await db.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', receipt.id).execute(),
    balance: await db.selectFrom('stock_balances').selectAll().where('product_id', '=', sku)
      .where('warehouse_id', '=', warehouse).executeTakeFirstOrThrow(),
    movements: await db.selectFrom('stock_movements').selectAll().where('product_id', '=', sku).execute(),
  });
  const before = await readHistory();
  expect(before.balance).toMatchObject({ on_hand: 3, avg_cost: '9000.000000' });
  expect(before.movements).toHaveLength(1);
  expect(await getWeb()).toEqual({ sku: 'PRICE-A', availableBase: '3', salePriceVnd: '15000' });
  expect((await write('PUT', url(listId, sku, bundle), owner.cookie, add)).json().code).toBe('PRICE_SOURCE_MISSING');
  expect((await write('PUT', url(draftListId, sku, single), owner.cookie, add)).json().code).toBe('PRICE_LIST_UNAVAILABLE');
  expect((await write('PUT', path, owner.cookie, { ...add, expectedCommonPriceVnd: 14000 })).statusCode).toBe(409);
  const competing = await Promise.all([write('PUT', path, owner.cookie, add), write('PUT', path, owner.cookie, add)]);
  expect(competing.map(r => r.statusCode).sort()).toEqual([200, 409]);
  expect((await get(url(listId) + '?membership=member', owner.cookie)).json().items).toMatchObject([
    { unitId: single, commonPriceVnd: 15000, specialPriceVnd: 15000 },
  ]);
  const modification = await write('PUT', path, owner.cookie, { action: 'edit', expectedPriceVnd: 15000, priceVnd: 0 });
  expect(modification.statusCode).toBe(200);
  expect(modification.json()).toEqual({ priceVnd: 0 });
  expect((await write('PUT', path, owner.cookie, { action: 'edit', expectedPriceVnd: 15000, priceVnd: 123 })).statusCode).toBe(409);
  expect((await write('PUT', path, owner.cookie, { action: 'edit', expectedPriceVnd: 0, priceVnd: -1 })).statusCode).toBe(422);
  expect(await readHistory()).toEqual(before);
  expect(await getWeb()).toEqual({ sku: 'PRICE-A', availableBase: '3', salePriceVnd: '15000' });
  const base = await write('PATCH', '/api/v1/products/' + sku, owner.cookie, { salePriceVnd: 17000 });
  expect(base.statusCode).toBe(200);
  expect(await getWeb()).toEqual({ sku: 'PRICE-A', availableBase: '3', salePriceVnd: '17000' });
  expect((await get(url(listId) + '?membership=member', owner.cookie)).json().items).toMatchObject([
    { commonPriceVnd: 17000, specialPriceVnd: 0 },
  ]);
  const records = await db.selectFrom('audit_logs').select(['actor_id','details']).where('entity_id', '=', sku)
    .where('action', '=', 'product.special_prices').orderBy('created_at').execute();
  expect(records).toEqual([
    { actor_id: owner.id, details: [{ priceListId: listId, unitId: single, before: null, after: 15000 }] },
    { actor_id: owner.id, details: [{ priceListId: listId, unitId: single, before: 15000, after: 0 }] },
  ]);
  expect(await readHistory()).toEqual(before);
  expect(await db.selectFrom('purchase_receipts').select('id').execute()).toEqual([{ id: receipt.id }]);
});

const operationPath = (id: string, action: 'preview' | 'apply') => '/api/v1/price-lists/' + id + '/operations/' + action;
const one = (productId: string, unitId: string) => ({ kind: 'one', productId, unitId });
const all = (q: string, membership = 'all') => ({ kind: 'all', q, membership });
const calc = (source: string, mode: string, value: string, direction = 'INCREASE') => ({ source, direction, mode, value });

async function preview(id: string, operation: object) {
  const response = await write('POST', operationPath(id, 'preview'), owner.cookie, operation);
  expect(response.statusCode,response.body).toBe(200);
  return response.json();
}
async function apply(id: string, operation: object, token: string) {
  return write('POST', operationPath(id,'apply'), owner.cookie, { operation, token });
}
async function memberPrices(id: string) {
  return db.selectFrom('sale_price_overrides').select(['product_id','unit_id','price_vnd']).where('price_list_id','=',id)
    .orderBy('product_id').orderBy('unit_id').execute();
}

it('creates an empty formula list, adds only missing rows, scales cost and preserves snapshots',async()=>{
  const formula=calc('COST','PERCENT','25');
  const created=await write('POST','/api/v1/price-lists',owner.cookie,{name:'Công thức vốn',active:true,formula});
  expect(created.statusCode,created.body).toBe(201);
  const id=created.json().id;
  expect(created.json().formula).toEqual(formula);
  expect(await memberPrices(id)).toEqual([]);
  const staff=await createAccount('STAFF');
  await db.insertInto('user_permissions').values(['product.view','product.saleprice.view','price.edit'].map(permission_code=>({user_id:staff.id,permission_code}))).execute();
  const operation={action:'add',target:one(sku,bundle)};
  expect((await write('POST',operationPath(id,'preview'),staff.cookie,operation)).statusCode).toBe(403);
  expect((await write('POST',operationPath(id,'apply'),staff.cookie,{operation,token:'0'.repeat(64)})).statusCode).toBe(403);
  const visible=(await get('/api/v1/price-lists',staff.cookie)).json();
  expect(visible.find((row:{id:string})=>row.id===id)).not.toHaveProperty('formula');
  expect((await write('PUT',url(id,sku,single),owner.cookie,{action:'add',expectedCommonPriceVnd:17000})).json().code).toBe('PRICE_FORMULA_REQUIRED');
  const first=await preview(id,operation);
  expect(first).toMatchObject({count:1,rows:[{unitId:bundle,beforePriceVnd:null,afterPriceVnd:33750,factor:3,sourcePrice:'9000.000000'}]});
  expect(await memberPrices(id)).toEqual([]);
  expect((await apply(id,operation,first.token)).json()).toEqual({count:1,changed:1});
  expect((await apply(id,operation,first.token)).statusCode).toBe(409);
  const addRest={action:'add',target:all('Serum')};
  const rest=await preview(id,addRest);
  expect(rest).toMatchObject({count:1,rows:[{unitId:single,afterPriceVnd:11250}]});
  expect((await apply(id,addRest,rest.token)).statusCode).toBe(200);
  expect(await memberPrices(id)).toEqual(expect.arrayContaining([
    {product_id:sku,unit_id:single,price_vnd:'11250'},{product_id:sku,unit_id:bundle,price_vnd:'33750'}
  ]));
  const balanceBefore=await db.selectFrom('stock_balances').selectAll().where('product_id','=',sku).execute();
  const movementsBefore=await db.selectFrom('stock_movements').selectAll().where('product_id','=',sku).execute();
  const historyBefore=await db.selectFrom('purchase_receipt_lines').selectAll().where('product_id','=',sku).execute();
  // The legacy completed receipt supplies the last net base-unit purchase cost.
  const last={action:'formula',target:one(sku,bundle),formula:calc('LAST_RECEIPT','VND','100')};
  const lastPrice=await preview(id,last);
  expect(lastPrice.rows[0]).toMatchObject({afterPriceVnd:27100,factor:3,sourcePrice:'9000.000000'});
  expect((await apply(id,last,lastPrice.token)).statusCode).toBe(200);
  const current={action:'formula',target:one(sku,bundle),formula:calc('CURRENT','PERCENT','10','DECREASE')};
  const currentPrice=await preview(id,current);
  expect(currentPrice.rows[0]).toMatchObject({afterPriceVnd:24390,factor:1});
  expect((await apply(id,current,currentPrice.token)).statusCode).toBe(200);
  expect(await db.selectFrom('stock_balances').selectAll().where('product_id','=',sku).execute()).toEqual(balanceBefore);
  expect(await db.selectFrom('stock_movements').selectAll().where('product_id','=',sku).execute()).toEqual(movementsBefore);
  expect(await db.selectFrom('purchase_receipt_lines').selectAll().where('product_id','=',sku).execute()).toEqual(historyBefore);
  const before=await memberPrices(id);
  // A source price change does not dynamically adjust any persisted member.
  await db.updateTable('products').set({sale_price_vnd:'19000'}).where('id','=',sku).execute();
  expect(await memberPrices(id)).toEqual(before);
  expect((await write('DELETE',url(id,sku,single),owner.cookie,{})).statusCode).toBe(404);
});

it('applies every filtered page atomically, detects stale preview, and never adds unrelated or existing members',async()=>{
  const sample=await db.insertInto('products').values(Array.from({length:28},(_,i)=>({
    sku:'BULK-FORMULA-'+i.toString().padStart(2,'0'),name:'Bulk sample '+i,base_unit_id:single,
    sale_price_vnd:i===27?null:String(100+i),
  }))).returning(['id','sku']).execute();
  const outside=await db.insertInto('products').values({sku:'UNFILTERED',name:'Outside',base_unit_id:single,sale_price_vnd:'100'})
    .returning('id').executeTakeFirstOrThrow();
  const formula=calc('COMMON','VND','10');
  const res=await write('POST','/api/v1/price-lists',owner.cookie,{name:'Nhiều trang',active:true,formula});
  expect(res.statusCode,res.body).toBe(201);
  const id=res.json().id;
  const initial={action:'add',target:one(sample[0]!.id,single)};
  const initialPrice=await preview(id,initial);
  expect((await apply(id,initial,initialPrice.token)).statusCode).toBe(200);
  const operation={action:'add',target:all('BULK-FORMULA','candidate')};
  const old=await memberPrices(id);
  const refused=await write('POST',operationPath(id,'preview'),owner.cookie,operation);
  expect(refused.statusCode,refused.body).toBe(422);
  expect(refused.json().code).toBe('PRICE_SOURCE_MISSING');
  expect(await memberPrices(id)).toEqual(old);
  await db.updateTable('products').set({sale_price_vnd:'0'}).where('id','=',sample[27]!.id).execute();
  const pending=await preview(id,operation);
  expect(pending.count).toBe(27);
  expect(pending.rows).toHaveLength(25);
  await db.updateTable('products').set({sale_price_vnd:'999'}).where('id','=',sample[27]!.id).execute();
  expect((await apply(id,operation,pending.token)).json().code).toBe('PRICE_PREVIEW_STALE');
  expect(await memberPrices(id)).toEqual(old);
  const fresh=await preview(id,operation);
  expect((await apply(id,operation,fresh.token)).json()).toEqual({count:27,changed:27});
  const saved=await memberPrices(id);
  expect(saved).toHaveLength(28);
  expect(saved).toContainEqual(old[0]);
  expect(saved.some(row=>row.product_id===outside.id)).toBe(false);
  expect(saved).toContainEqual({product_id:sample[27]!.id,unit_id:single,price_vnd:'1009'});
  const bulk={action:'formula',target:all('BULK-FORMULA','member'),formula:calc('COMMON','VND','100')};
  const ready=await preview(id,bulk);
  expect(ready.count).toBe(28);
  const auditBefore=await db.selectFrom('audit_logs').select('id').where('action','=','product.special_prices').execute();
  // Failure on a later row during one apply proves the entire batch (including audit) rolls back.
  await sql`create function block_formula_test() returns trigger language plpgsql as $$
    begin if new.price_vnd=1099 then raise exception 'synthetic test failure'; end if; return new; end $$;
    create trigger block_formula_test before insert or update on sale_price_overrides for each row execute function block_formula_test()`.execute(db);
  try {
    expect((await apply(id,bulk,ready.token)).statusCode).toBe(500);
    expect(await memberPrices(id)).toEqual(saved);
    expect(await db.selectFrom('audit_logs').select('id').where('action','=','product.special_prices').execute()).toEqual(auditBefore);
  } finally { await sql`drop trigger block_formula_test on sale_price_overrides; drop function block_formula_test()`.execute(db); }
  const successful=await preview(id,bulk);
  expect((await apply(id,bulk,successful.token)).statusCode).toBe(200);
  expect(await memberPrices(id)).toHaveLength(28);
});

it('reads the latest posted workspace net purchase cost (not WAC), keeps saved prices, and guards formula migration rollback',async()=>{
  const list=await db.selectFrom('sale_price_lists').select('id').where('name','=','Công thức vốn').executeTakeFirstOrThrow();
  const saved=await memberPrices(list.id);
  const supplier=await db.insertInto('suppliers').values({name:'NCC nguồn công thức'}).returning('id').executeTakeFirstOrThrow();
  const receipt=await db.insertInto('purchase_receipts').values({
    code:'PRICE-MODERN',warehouse_id:warehouse,supplier_id:supplier.id,supplier_name:'NCC nguồn công thức',note:'',
    created_by:owner.id,status:'DRAFT',completed_at:null,workspace:true,discount_type:'AMOUNT',discount_value:'1000',
  }).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('purchase_receipt_lines').values({
    receipt_id:receipt.id,product_id:sku,unit_id:single,unit_name:'Chai',unit_factor:1,position:1,
    sku_snapshot:'PRICE-A',name_snapshot:'Serum',quantity:2,unit_price_minor:'10000',discount_type:'PERCENT',discount_value:'10',
  }).execute();
  await postWorkspaceReceipt(db,receipt.id,{id:owner.id,viewOthers:true,editOthers:true,pay:true},{expectedVersion:1,operationId:randomUUID()});
  expect(await db.selectFrom('receipt_last_purchase_costs').select(['receipt_id','cost']).where('product_id','=',sku).executeTakeFirst())
    .toEqual({receipt_id:receipt.id,cost:'8500.000000'});
  expect(await db.selectFrom('stock_balances').select('avg_cost').where('product_id','=',sku).executeTakeFirst()).toEqual({avg_cost:'8800.000000'});
  expect(await memberPrices(list.id)).toEqual(saved);
  const last=await preview(list.id,{action:'formula',target:one(sku,bundle),formula:calc('LAST_RECEIPT','VND','0')});
  const wac=await preview(list.id,{action:'formula',target:one(sku,bundle),formula:calc('COST','VND','0')});
  expect(last.rows[0]).toMatchObject({afterPriceVnd:25500,sourcePrice:'8500.000000',factor:3});
  expect(wac.rows[0]).toMatchObject({afterPriceVnd:26400,sourcePrice:'8800.000000',factor:3});
  expect(await memberPrices(list.id)).toEqual(saved);
  await expect(db.transaction().execute(trx=>rollbackFormula(trx as unknown as Parameters<typeof rollbackFormula>[0]))).rejects.toThrow('Refusing to discard configured price formulas');
});

it('uses an existing price table as creation-only source and snapshots its value',async()=>{
  const source=await db.selectFrom('sale_price_lists').select('id').where('name','=','Công thức vốn').executeTakeFirstOrThrow();
  const formula={...calc('OTHER_LIST','VND','100'),listId:source.id};
  const created=await write('POST','/api/v1/price-lists',owner.cookie,{name:'Bảng từ bảng khác',active:true,formula});
  expect(created.statusCode,created.body).toBe(201);
  const id=created.json().id;
  expect(await memberPrices(id)).toEqual([]);
  const operation={action:'add',target:one(sku,bundle)};
  const price=await preview(id,operation);
  expect(price.rows[0]).toMatchObject({sourcePrice:'24390',afterPriceVnd:24490,factor:1});
  expect((await apply(id,operation,price.token)).statusCode).toBe(200);
  await db.updateTable('sale_price_overrides').set({price_vnd:'1000'}).where('price_list_id','=',source.id)
    .where('product_id','=',sku).where('unit_id','=',bundle).execute();
  expect(await memberPrices(id)).toEqual([{product_id:sku,unit_id:bundle,price_vnd:'24490'}]);
  const otherAsManual={action:'formula',target:one(sku,bundle),formula};
  expect((await write('POST',operationPath(id,'preview'),owner.cookie,otherAsManual)).statusCode).toBe(422);
});


it('AC-PRICE-13 and AC-PRICE-23 starts ordinary lists empty and keeps unsupported list mutations closed',async()=>{
  const created=await write('POST','/api/v1/price-lists',owner.cookie,{name:'Empty ordinary AC-13 fixture',active:true});
  expect(created.statusCode,created.body).toBe(201);
  const id=created.json().id;
  expect(await memberPrices(id)).toEqual([]);
  expect((await get(url(id)+'?membership=member',owner.cookie)).json()).toMatchObject({items:[]});
  // D54: list-management mutation routes are deferred; configured membership and price operations remain supported.
  for(const method of ['PATCH','DELETE'] as const){
    const result=await write(method,'/api/v1/price-lists/'+id,owner.cookie,{name:'Unauthorized mutation'});
    expect(result.statusCode).toBe(404);
  }
  expect(await memberPrices(id)).toEqual([]);
  expect((await get('/api/v1/price-lists',owner.cookie)).json()).toEqual(expect.arrayContaining([expect.objectContaining({id,name:'Empty ordinary AC-13 fixture'})]));
});

it('170.5 exact unit price matrix filters descendants and stock, compares common price to real costs, preserves lists and scoped column settings',async()=>{
  const path='/api/v1/price-list-matrix';
  const pref=path+'/columns';
  const staff=await createAccount('STAFF');
  await db.insertInto('user_permissions').values(['product.view','product.saleprice.view','price.edit'].map(permission_code=>({user_id:staff.id,permission_code}))).execute();
  expect((await get(path)).statusCode).toBe(401);
  expect((await get(path+'?source=COST&comparison=EQ',staff.cookie)).statusCode).toBe(403);
  expect((await get(path+'?source=LAST_RECEIPT&comparison=GT',staff.cookie)).statusCode).toBe(403);
  expect((await get(pref,staff.cookie)).statusCode).toBe(403);
  expect((await write('PUT',pref,staff.cookie,{columns:['stock']})).statusCode).toBe(403);
  expect((await write('PUT',pref,owner.cookie,{columns:['stock']},'https://other.invalid')).statusCode).toBe(403);
  expect((await get(pref,owner.cookie)).json()).toEqual({columns:['sku','name','unit']});
  expect((await write('PUT',pref,owner.cookie,{columns:['sku','stock']})).json()).toEqual({columns:['sku','stock']});
  expect((await get(pref,owner.cookie)).json()).toEqual({columns:['sku','stock']});
  expect(await readPriceMatrixColumns(db,staff.id)).toEqual({columns:['sku','name','unit']});
  expect((await write('PUT',pref,owner.cookie,{columns:['stock','stock']})).statusCode).toBe(422);
  // Thiếu cả SKU lẫn Tên hàng thì không biết đang sửa giá hàng nào.
  expect((await write('PUT',pref,owner.cookie,{columns:['unit','stock']})).statusCode).toBe(422);
  expect((await get(pref,owner.cookie)).json()).toEqual({columns:['sku','stock']});
  await db.updateTable('price_list_column_preferences').set({visible_columns:['stock']}).where('user_id','=',owner.id).execute();
  expect((await get(pref,owner.cookie)).json()).toEqual({columns:['sku','name','unit']});

  const category=async(name:string,parent_id:string|null=null)=>(await db.insertInto('categories').values({name,parent_id}).returning('id').executeTakeFirstOrThrow()).id;
  const parent=await category('Matrix parent');
  const child=await category('Matrix child',parent);
  const other=await category('Matrix other');
  const newSku=async(code:string,id:string,price:string|null,minimum:number,maximum:number)=>{
    const p=await db.insertInto('products').values({sku:code,name:code,base_unit_id:single,sale_price_vnd:price,category_id:id,min_stock:minimum,max_stock:maximum})
      .returning('id').executeTakeFirstOrThrow();
    await db.updateTable('product_units').set({direct_sale:true}).where('product_id','=',p.id).where('unit_id','=',single).execute();
    return p.id;
  };
  const product=await newSku('MATRIX-A',child,'12000',4,10);
  await db.insertInto('product_units').values({product_id:product,unit_id:bundle,factor:3,direct_sale:true,sale_price_vnd:'30000'}).execute();
  const empty=await newSku('MATRIX-B',parent,'0',0,2);
  const high=await newSku('MATRIX-C',other,'10000',0,1);
  await newSku('MATRIX-D',other,null,0,2);
  const receipt=await createDraft(db,owner.id,{supplier:'NCC matrix fixture',note:'',lines:[
    {productId:product,quantity:3,unitPriceMinor:'10000'},{productId:high,quantity:2,unitPriceMinor:'12000'},
  ]});
  await completeReceipt(db,owner.id,receipt.id);
  const a=(await write('POST','/api/v1/price-lists',owner.cookie,{name:'Matrix A',active:true})).json().id as string;
  const b=(await write('POST','/api/v1/price-lists',owner.cookie,{name:'Matrix B',active:true})).json().id as string;
  for(const id of [a,b])expect((await write('PUT',url(id,product,single),owner.cookie,{action:'add',expectedCommonPriceVnd:12000})).statusCode).toBe(200);
  expect((await write('PUT',url(a,product,bundle),owner.cookie,{action:'add',expectedCommonPriceVnd:30000})).statusCode).toBe(200);
  const base=path+'?q=MATRIX&listId='+a+'&listId='+b;
  const filters='&categoryId='+parent+'&categoryId='+child+'&stock=below-min';
  const filtered=await get(base+filters,owner.cookie);
  expect(filtered.statusCode,filtered.body).toBe(200);
  expect(filtered.json()).toMatchObject({page:1,pageSize:20,total:3,items:expect.arrayContaining([
    {productId:product,unitId:single,sku:'MATRIX-A',name:'MATRIX-A',active:true,unitName:'Chai',commonPriceVnd:12000,stock:3,prices:expect.arrayContaining([{listId:a,priceVnd:12000},{listId:b,priceVnd:12000}])},
    {productId:product,unitId:bundle,sku:'MATRIX-A',name:'MATRIX-A',active:true,unitName:'Hộp',commonPriceVnd:30000,stock:3,prices:[{listId:a,priceVnd:30000}]},
    {productId:empty,unitId:single,sku:'MATRIX-B',name:'MATRIX-B',active:true,unitName:'Chai',commonPriceVnd:0,stock:0,prices:[]},
  ])});
  const matrix=async(query:string)=>{const result=await get(base+query,owner.cookie);expect(result.statusCode,result.body).toBe(200);return result.json() as {total:number;items:{productId:string;unitId:string;commonPriceVnd:number|null;prices:{listId:string;priceVnd:number}[]}[]}};
  expect((await matrix('&stock=above-max')).items.map(x=>x.productId)).toEqual([high]);
  expect((await matrix('&stock=in')).total).toBe(3);
  expect((await matrix('&stock=out')).total).toBe(2);
  expect((await matrix('&categoryId='+parent+'&categoryId='+other)).total).toBe(5);
  for(const source of ['COST','LAST_RECEIPT']){
    const totals={LT:1,LTE:2,EQ:1,GTE:2,GT:1};
    for(const [op,total] of Object.entries(totals))expect((await matrix('&source='+source+'&comparison='+op)).total).toBe(total);
  }
  expect((await matrix('&pageSize=10&page=2')).total).toBe(5);
  expect((await matrix('&pageSize=10&page=2')).items).toEqual([]);
  expect((await get(base+'&pageSize=25',owner.cookie)).statusCode).toBe(422);
  expect((await get(base+'&source=COST',owner.cookie)).statusCode).toBe(422);
  const edit={action:'edit',expectedPriceVnd:12000,priceVnd:14000};
  expect((await write('PUT',url(a,product,single),owner.cookie,edit)).statusCode).toBe(200);
  expect((await write('PUT',url(a,product,single),owner.cookie,{...edit,priceVnd:15000})).statusCode).toBe(409);
  const changed=(await matrix(filters)).items.find(x=>x.productId===product&&x.unitId===single)!;
  expect(changed.commonPriceVnd).toBe(12000);
  expect(changed.prices).toEqual(expect.arrayContaining([{listId:a,priceVnd:14000},{listId:b,priceVnd:12000}]));
  expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirst()).toEqual({on_hand:3});
},60000);
