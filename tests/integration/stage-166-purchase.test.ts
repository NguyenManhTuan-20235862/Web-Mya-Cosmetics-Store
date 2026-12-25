import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {createManualVoucher} from '../../apps/server/src/modules/cashbook/workflow.js';

const schema='stage166_purchase_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
const receipt='/purchase-receipts',returns='/purchase-returns';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,storage:Storage,app:Awaited<ReturnType<typeof createApp>>;
let admin:Awaited<ReturnType<typeof account>>,staff:Awaited<ReturnType<typeof account>>,warehouse:string,base:string,pack:string,supplier:string,cash:string;
async function account(role:'ADMIN'|'STAFF',permissions:string[]=[]){
  const {id}=await db.insertInto('users').values({issuer:'stage166',subject:randomUUID(),role,display_name:'Stage166 fixture'}).returning('id').executeTakeFirstOrThrow();
  if(permissions.length)await db.insertInto('user_permissions').values(permissions.map(permission_code=>({user_id:id,permission_code}))).execute();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return {id,cookie:'mya_session='+token};
}
type Line={productId:string;quantity:number;unitPriceMinor:string;unitId?:string;discountType?:'AMOUNT'|'PERCENT';discountValue?:string};
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object,actor=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie:actor.cookie,origin},...(payload?{payload}:{})});
async function json(method:'GET'|'POST'|'PATCH',path:string,payload?:object,status=200,actor=admin){
  const r=await call(method,path,payload,actor);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
const create=(lines:Line[],extras:object={},actor=admin)=>json('POST',receipt+'/workspace',{requestId:randomUUID(),supplierId:supplier,lines,...extras},201,actor);
const preview=(id:string,version=1)=>json('POST',receipt+'/'+id+'/preview',{expectedVersion:version});
const post=(id:string,paid?:string,version=1)=>json('POST',receipt+'/'+id+'/post',{expectedVersion:version,operationId:randomUUID(),...(paid!==undefined?{paidVnd:paid,...(paid!=='0'?{cashAccountId:cash}:{})}:{})});
const balance=(productId:string)=>db.selectFrom('stock_balances').select(['on_hand','avg_cost']).where('product_id','=',productId).executeTakeFirst();
const newSupplier=async(name:string)=>(await db.insertInto('suppliers').values({name}).returning('id').executeTakeFirstOrThrow()).id;
async function sku(label:string,factor=12){
  const {id}=await db.insertInto('products').values({sku:'166-'+label,name:'Synthetic '+label,base_unit_id:base,sale_price_vnd:'23000'}).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('product_units').values({product_id:id,unit_id:pack,factor,direct_sale:true,sale_price_vnd:'140000'}).execute();
  return id;
}
async function opening(productId:string,quantityBase:number,unitCost?:string){
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId,quantityBase,...(unitCost===undefined?{}:{unitCost})}]));
}
const debt=async(id:string)=>(await sql<{kind:string;amount_vnd:string}>`select kind,amount_vnd from supplier_receipt_debt_entries where receipt_id=${id} order by kind`.execute(db)).rows;
const sourceLines=(id:string)=>db.selectFrom('purchase_receipt_lines').select(['id','unit_factor','quantity_base']).where('receipt_id','=',id).orderBy('position').execute();
const returnDraft=(receiptId:string,receiptLineId:string,quantity:number,actor=admin)=>json('POST',returns,{requestId:randomUUID(),receiptId,lines:[{receiptLineId,quantity}]},201,actor);
const returnPost=(id:string,actor=admin)=>json('POST',returns+'/'+id+'/post',{expectedVersion:1,operationId:randomUUID()},200,actor);

beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  admin=await account('ADMIN');staff=await account('STAFF',['purchase.view','purchase.view.others','purchase.return.view','supplier.view']);
  warehouse=(await db.insertInto('warehouses').values({code:'STAGE166',name:'Synthetic warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
  base=(await db.insertInto('units').values({name:'Cai166',normalized_name:'cai166'}).returning('id').executeTakeFirstOrThrow()).id;
  pack=(await db.insertInto('units').values({name:'Thung166',normalized_name:'thung166'}).returning('id').executeTakeFirstOrThrow()).id;
  supplier=await newSupplier('Fixture main supplier');
  cash=(await sql<{id:string}>`insert into cashbook_cash_accounts(warehouse_id,name) values (${warehouse},'Stage166 fund') returning id`.execute(db)).rows[0]!.id;
  await createManualVoucher(db,admin.id,{requestId:randomUUID(),confirmed:true,amountVnd:'3000000',note:'Synthetic fund',accountId:cash,direction:'receipt',counterparty:'Synthetic'});
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage166-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
},90000);
afterAll(async()=>{vi.useRealTimers();await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

it('AC-IMP2-10/13/14/15/18: exact receipt examples, cost reset, missing cost and signed payment ledger',async()=>{
  const a=await sku('A'),b=await sku('B'),c=await sku('C'),negative=await sku('NEG'),unknown=await sku('UNKNOWN');
  await opening(a,20,'75000');await opening(negative,-3,'100000');await opening(unknown,5);
  const first=await create([{productId:a,quantity:10,unitPriceMinor:'100000',discountValue:'100000'},{productId:b,quantity:5,unitPriceMinor:'200000'}],{discountValue:'190000'});
  expect(await preview(first.id)).toMatchObject({merchandiseVnd:'1900000',discountVnd:'190000',payableVnd:'1710000',lines:[{netVnd:'810000'},{netVnd:'900000'}]});
  await post(first.id,'600000');
  expect(await balance(a)).toEqual({on_hand:30,avg_cost:'77000.000000'});
  expect(await balance(b)).toEqual({on_hand:5,avg_cost:'180000.000000'});
  expect(await debt(first.id)).toEqual([{kind:'PAYABLE',amount_vnd:'1710000'},{kind:'PAYMENT',amount_vnd:'-600000'}]);
  expect((await sql<{amount_vnd:string}>`select amount_vnd from cashbook_cash_entries where purchase_receipt_id=${first.id}`.execute(db)).rows).toEqual([{amount_vnd:'-600000'}]);
  const next=await create([{productId:c,unitId:pack,quantity:1,unitPriceMinor:'120000'},{productId:c,quantity:3,unitPriceMinor:'12000'}]);
  expect(await preview(next.id)).toMatchObject({payableVnd:'156000'});
  await post(next.id,'0');expect(await balance(c)).toEqual({on_hand:15,avg_cost:'10400.000000'});
  expect((await sourceLines(next.id)).map(x=>[x.unit_factor,x.quantity_base])).toEqual([[12,12],[1,3]]);
  expect((await sql<{cost:string;quantity_base:number}>`select cost,quantity_base from receipt_last_purchase_costs where receipt_id=${next.id}`.execute(db)).rows).toEqual([{cost:'10400.000000',quantity_base:15}]);
  expect(await debt(next.id)).toEqual([{kind:'PAYABLE',amount_vnd:'156000'}]);
  const neg=await create([{productId:negative,quantity:2,unitPriceMinor:'120000'}]);await post(neg.id);
  expect(await balance(negative)).toEqual({on_hand:-1,avg_cost:'120000.000000'});
  const zero=await create([{productId:negative,quantity:1,unitPriceMinor:'130000'}]);await post(zero.id);
  expect(await balance(negative)).toEqual({on_hand:0,avg_cost:'130000.000000'});
  const replenish=await create([{productId:negative,quantity:1,unitPriceMinor:'140000'}]);await post(replenish.id);
  expect(await balance(negative)).toEqual({on_hand:1,avg_cost:'140000.000000'});
  const invalid=await create([{productId:c,quantity:1,unitPriceMinor:'1'},{productId:unknown,quantity:1,unitPriceMinor:'1'}]);
  const before=await balance(c);
  expect((await call('POST',receipt+'/'+invalid.id+'/post',{operationId:randomUUID(),expectedVersion:1})).json().code).toBe('STOCK_COST_UNKNOWN');
  expect(await balance(c)).toEqual(before);expect(await balance(unknown)).toEqual({on_hand:5,avg_cost:null});expect(await debt(invalid.id)).toEqual([]);
  expect((await db.selectFrom('stock_movements').select('id').where('document_id','=',invalid.id).execute()).length).toBe(0);
  const over=await create([{productId:c,quantity:1,unitPriceMinor:'100'}]);
  expect((await call('POST',receipt+'/'+over.id+'/post',{expectedVersion:1,operationId:randomUUID(),paidVnd:'101',cashAccountId:cash})).json().code).toBe('RECEIPT_PAYMENT_EXCEEDS_PAYABLE');
  expect(await debt(over.id)).toEqual([]);await post(over.id,'100');
  expect(await debt(over.id)).toEqual([{kind:'PAYABLE',amount_vnd:'100'},{kind:'PAYMENT',amount_vnd:'-100'}]);
});

it('AC-IMP2-06/17/23/27: rejects invalid quantity, stale unit factor and dates, locks completed receipt and totals only posted',async()=>{
  const p=await sku('GUARD',3);
  const line={productId:p,unitId:pack,quantity:1,unitPriceMinor:'100'};
  const draftBody={requestId:randomUUID(),supplierId:supplier,lines:[line]};
  for(const quantity of [0,-1,1.5])expect((await call('POST',receipt+'/workspace',{...draftBody,lines:[{...line,quantity}]})).statusCode).toBe(422);
  expect((await call('POST',receipt+'/workspace',{...draftBody,receivedAt:'2999-01-01'})).statusCode).toBe(422);
  const doc=await create([line]);
  await db.updateTable('product_units').set({factor:4}).where('product_id','=',p).where('unit_id','=',pack).execute();
  expect((await call('POST',receipt+'/'+doc.id+'/post',{expectedVersion:1,operationId:randomUUID()})).json().code).toBe('UNIT_CHANGED');
  expect(await debt(doc.id)).toEqual([]);
  const changed=await json('PATCH',receipt+'/'+doc.id+'/workspace',{expectedVersion:1,supplierId:supplier,lines:[line]});
  expect((await sourceLines(doc.id))[0]).toMatchObject({unit_factor:4,quantity_base:4});
  const from=Date.now();
  for(const completedAt of ['1999-01-01','2999-01-01'])expect((await call('POST',receipt+'/'+doc.id+'/post',{expectedVersion:changed.version,operationId:randomUUID(),completedAt})).statusCode).toBe(422);
  await post(doc.id,undefined,changed.version);
  const head=await db.selectFrom('purchase_receipts').select(['version','completed_at']).where('id','=',doc.id).executeTakeFirstOrThrow();
  expect(head.completed_at!.getTime()).toBeGreaterThanOrEqual(from);
  expect(head.completed_at!.getTime()).toBeLessThanOrEqual(Date.now());
  expect((await call('PATCH',receipt+'/'+doc.id+'/workspace',{expectedVersion:head.version,supplierId:supplier,lines:[{...line,unitPriceMinor:'1'}]})).statusCode).toBe(409);
  expect((await call('PATCH',receipt+'/'+doc.id+'/note',{expectedVersion:head.version,note:'Staff denial'},staff)).statusCode).toBe(403);
  await json('PATCH',receipt+'/'+doc.id+'/note',{expectedVersion:head.version,note:'Synthetic note'});
  expect((await db.selectFrom('audit_logs').select('action').where('entity_id','=',doc.id).execute()).map(x=>x.action)).toContain('receipt.note');
  const detail=await json('GET',receipt+'/'+doc.id+'/workspace',undefined,200,staff);
  expect(detail.lines[0]).toMatchObject({unitPriceMinor:null,lineTotalMinor:null});

  const d=await create([line]);const x=await create([line]);await json('POST',receipt+'/'+x.id+'/cancel',{expectedVersion:1,reason:'Synthetic cancellation'});
  expect(d.code).not.toBe(x.code);
  expect((await call('PATCH',receipt+'/'+d.id+'/workspace',{expectedVersion:1,supplierId:supplier,lines:[line],code:'Forged'})).statusCode).toBe(422);
  expect((await call('POST',receipt+'/'+doc.id+'/cancel',{expectedVersion:head.version+1,reason:'Posted cancellation'})).statusCode).toBe(409);
  expect((await call('PATCH',receipt+'/'+x.id+'/workspace',{expectedVersion:2,supplierId:supplier,lines:[line]})).statusCode).toBe(409);
  for(const unposted of [d,x])expect((await call('GET','/purchase-return-sources/'+unposted.id)).statusCode).toBe(404);

  const list=await json('GET',receipt+'/directory?product=166-GUARD');
  expect(list).toMatchObject({total:3,completedTotalMinor:'100'});
  expect(list.items.map((i:{id:string;status:string})=>[i.id,i.status])).toEqual(expect.arrayContaining([[doc.id,'COMPLETED'],[d.id,'DRAFT'],[x.id,'CANCELLED']]));
  expect(await debt(d.id)).toEqual([]);expect(await debt(x.id)).toEqual([]);
});

it('AC-IMP2-07/09/20/28: no inferred prices, no missing supplier or permission bypass',async()=>{
  const p=await sku('PRICE');
  const picker='/receipt-workspace-products?q=166-PRICE';
  expect(await json('GET',picker)).toMatchObject([{id:p,units:[{referencePrice:null},{referencePrice:null}]}]);
  const line={productId:p,quantity:2,unitPriceMinor:'100'};
  const noSupplier=await create([line],{supplierId:null});
  expect((await call('POST',receipt+'/'+noSupplier.id+'/post',{expectedVersion:1,operationId:randomUUID()})).json().code).toBe('RECEIPT_SUPPLIER_REQUIRED');
  const blank=await json('POST',receipt+'/workspace',{supplierId:supplier,requestId:randomUUID(),lines:[{...line,unitPriceMinor:null}]},201);
  expect((await call('POST',receipt+'/'+blank.id+'/post',{expectedVersion:1,operationId:randomUUID()})).json().code).toBe('RECEIPT_PRICE_REQUIRED');
  const discounted=await create([{...line,discountType:'PERCENT',discountValue:'10'}]);
  expect(await preview(discounted.id)).toMatchObject({payableVnd:'180'});
  const tooMuch=await create([{...line,discountValue:'201'}]);
  expect((await call('POST',receipt+'/'+tooMuch.id+'/post',{expectedVersion:1,operationId:randomUUID()})).json().code).toBe('RECEIPT_DISCOUNT_RANGE');
  expect((await call('POST',receipt+'/'+discounted.id+'/post',{expectedVersion:1,operationId:randomUUID()},staff)).statusCode).toBe(403);
  for(const id of [noSupplier.id,blank.id,tooMuch.id,discounted.id])expect(await debt(id)).toEqual([]);
  expect(await balance(p)).toBeUndefined();
  const free=await create([{...line,unitPriceMinor:'0'}]);await post(free.id);
  expect(await json('GET',picker)).toMatchObject([{id:p,units:[{referencePrice:'0'},{referencePrice:'0'}]}]);
  expect(await debt(free.id)).toEqual([]);expect(await balance(p)).toEqual({on_hand:2,avg_cost:'0.000000'});
  const warehouseStaff=await account('STAFF',['purchase.view','purchase.create','purchase.complete','supplier.view']);
  const staffDraft=await create([line],{},warehouseStaff);
  expect(await json('GET',picker,undefined,200,warehouseStaff)).toMatchObject([{id:p,units:[{referencePrice:null},{referencePrice:null}]}]);
  expect((await call('POST',receipt+'/'+staffDraft.id+'/post',{expectedVersion:1,operationId:randomUUID(),paidVnd:'1',cashAccountId:cash},warehouseStaff)).statusCode).toBe(403);
  expect(await debt(staffDraft.id)).toEqual([]);expect(await balance(p)).toEqual({on_hand:2,avg_cost:'0.000000'});
});

it('SUP-AC03/39/40/41 and RET-AC23: independent purchase/return periods, full-filter totals and no sales revenue',async()=>{
  const one=await newSupplier('166-period-one'),two=await newSupplier('166-period-two'),p=await sku('PERIOD'),q=await sku('SECOND');
  const old=new Date(Date.now()-3*86400000);
  const day=(at:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
  let doc:string;
  vi.useFakeTimers({toFake:['Date']});
  try{
    vi.setSystemTime(old);
    const first=await create([{productId:p,quantity:5,unitPriceMinor:'20'}],{supplierId:one});
    await post(first.id,'100');doc=first.id;
  }finally{vi.useRealTimers();}
  const second=await create([{productId:q,quantity:1,unitPriceMinor:'50'}],{supplierId:two});await post(second.id);
  await create([{productId:p,quantity:1,unitPriceMinor:'999'}],{supplierId:one});
  const [source]=await sourceLines(doc!);
  const r=await returnDraft(doc!,source!.id,1);await returnPost(r.id);
  const getPeriod=(from?:string,to?:string,page=1)=>json('GET','/supplier-finance?q=166-period&pageSize=1&page='+page+(from?'&from='+from:'')+(to?'&to='+to:''));
  const oldResult=await getPeriod(day(old),day(old));
  expect(oldResult.totals).toMatchObject({grossVnd:'100',netVnd:'100',debtVnd:'30'});
  const recent=await getPeriod(day(new Date()),day(new Date()));
  expect(recent.totals).toMatchObject({grossVnd:'50',netVnd:'30',debtVnd:'30'});
  const all=await getPeriod(),page2=await getPeriod(undefined,undefined,2);
  expect(all.totals).toMatchObject({grossVnd:'150',netVnd:'130',debtVnd:'30'});expect(page2.totals).toEqual(all.totals);
  expect((await getPeriod(day(old),day(new Date()))).totals).toEqual(all.totals);
  expect([...all.items,...page2.items]).toEqual(expect.arrayContaining([{id:one,grossVnd:'100',netVnd:'80',debtVnd:'-20'},{id:two,grossVnd:'50',netVnd:'50',debtVnd:'50'}]));
  const before=(await json('GET','/dashboard/revenue?period=TODAY&group=day')).totalVnd;
  expect(before).toBe('0');
  const refunded=await json('POST','/suppliers/'+one+'/debt',{requestId:randomUUID(),kind:'REFUND',amountVnd:'20',expectedDebtVnd:'-20',accountId:cash,purchaseReturnId:r.id,reason:'Synthetic refund',confirmed:true});
  expect((await sql`select id,code,amount_vnd,entry_kind from cashbook_cash_entries where supplier_debt_operation_id=${refunded.id}`.execute(db)).rows)
    .toEqual([{id:refunded.cashEntryId,code:expect.stringMatching(/^PT/u),amount_vnd:'20',entry_kind:'SUPPLIER_REFUND'}]);
  expect((await json('GET','/dashboard/revenue?period=TODAY&group=day')).totalVnd).toBe(before);
  expect((await getPeriod()).totals).toEqual({grossVnd:'150',netVnd:'130',debtVnd:'50'});
  expect((await call('GET','/supplier-finance',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/suppliers/'+one+'/debt',{requestId:randomUUID(),kind:'REFUND'},staff)).statusCode).toBe(403);
});

it('RET-AC13/15/19/26/32: inactive SKU return snapshot, immutable price, no cost disclosure or unauthorized money',async()=>{
  const p=await sku('RET',6);
  const list=(await db.insertInto('sale_price_lists').values({name:'166 synthetic list',active:true,starts_at:new Date(Date.now()-86400000),ends_at:new Date(Date.now()+86400000),created_by:admin.id}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('sale_price_overrides').values([{price_list_id:list,product_id:p,unit_id:base,price_vnd:'70000'},{price_list_id:list,product_id:p,unit_id:pack,price_vnd:'420000'}]).execute();
  const prices=async()=>({product:await db.selectFrom('products').select('sale_price_vnd').where('id','=',p).executeTakeFirstOrThrow(),units:await db.selectFrom('product_units').select(['unit_id','sale_price_vnd']).where('product_id','=',p).orderBy('unit_id').execute(),overrides:await db.selectFrom('sale_price_overrides').selectAll().where('product_id','=',p).orderBy('unit_id').execute()});
  const original=await create([{productId:p,unitId:pack,quantity:2,unitPriceMinor:'60000',discountValue:'20000'}]);await post(original.id);
  const last=await create([{productId:p,quantity:1,unitPriceMinor:'1000'}]);await post(last.id);
  const [source]=await sourceLines(original.id);
  expect(await json('GET','/purchase-return-sources/'+original.id)).toMatchObject({lines:[{id:source!.id,active:true}]});
  await db.updateTable('products').set({active:false}).where('id','=',p).execute();
  const before=await prices();
  const route='/purchase-return-sources/'+original.id;
  expect(await json('GET',route)).toMatchObject({lines:[{id:source!.id,active:false,unitFactor:6,remainingQuantity:2,netMinor:'100000',unitPriceMinor:'50000.000000',originalUnitPriceMinor:'60000'}]});
  expect(await json('GET',route,undefined,200,staff)).toMatchObject({lines:[{id:source!.id,active:false,netMinor:null,unitPriceMinor:null,originalUnitPriceMinor:null,primaryImageId:null}]});
  const malformed={requestId:randomUUID(),receiptId:original.id,lines:[{receiptLineId:source!.id,quantity:1,unitPriceMinor:'1'}]};
  expect((await call('POST',returns,malformed)).statusCode).toBe(422);
  const ret=await returnDraft(original.id,source!.id,1);expect(await json('POST',returns+'/'+ret.id+'/preview',{expectedVersion:1})).toMatchObject({totalMinor:'50000',lines:[{quantityBase:6,netMinor:'50000'}]});
  expect((await call('POST',returns+'/'+ret.id+'/post',{operationId:randomUUID(),expectedVersion:1},staff)).statusCode).toBe(403);
  const posted=await returnPost(ret.id);expect(posted).toMatchObject({totalMinor:'50000'});
  const stock=await balance(p);expect(stock?.on_hand).toBe(7);
  expect(await prices()).toEqual(before);
  expect((await sql`select receipt_id from receipt_last_purchase_costs where product_id=${p}`.execute(db)).rows).toEqual([{receipt_id:last.id}]);
  expect((await call('PATCH',returns+'/'+ret.id,{expectedVersion:posted.version,lines:[{receiptLineId:source!.id,quantity:2}]})).statusCode).toBe(409);
  expect((await call('POST',returns+'/'+ret.id+'/cancel',{expectedVersion:posted.version,reason:'Invalid cancel'})).statusCode).toBe(409);
  expect((await call('PATCH',returns+'/'+ret.id+'/note',{expectedVersion:posted.version,note:'Forbidden'},staff)).statusCode).toBe(403);
  await json('PATCH',returns+'/'+ret.id+'/note',{expectedVersion:posted.version,note:'Synthetic note'});
  expect((await db.selectFrom('audit_logs').select('action').where('entity_id','=',ret.id).execute()).map(x=>x.action)).toContain('purchase_return.note');
  const staffDetail=await json('GET',returns+'/'+ret.id,undefined,200,staff);
  expect(staffDetail.lines[0]).toMatchObject({netMinor:null});expect(staffDetail).not.toHaveProperty('stockCostVnd');
  const cancelled=await returnDraft(original.id,source!.id,1);await json('POST',returns+'/'+cancelled.id+'/cancel',{expectedVersion:1,reason:'Synthetic cancel'});
  expect(await balance(p)).toEqual(stock);
  const second=await returnDraft(original.id,source!.id,1);await returnPost(second.id);
  expect(await balance(p)).toMatchObject({on_hand:1});
  expect((await call('POST',returns,{requestId:randomUUID(),receiptId:original.id,lines:[{receiptLineId:source!.id,quantity:1}]})).json().code).toBe('PURCHASE_RETURN_EXCEEDS_SOURCE');
  expect(await prices()).toEqual(before);
});
it('SUP-AC04: inclusive signed purchase and current debt ranges agree across pages, totals and exports',async()=>{
  const one=await newSupplier('167-range-negative'),two=await newSupplier('167-range-positive');
  const zeros=await Promise.all(Array.from({length:10},(_,i)=>newSupplier('167-range-zero-'+i)));
  const a=await sku('167-OLD'),b=await sku('167-NEW');
  const old=new Date(Date.now()-3*86400000);
  const day=(at:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
  let receiptId:string;
  vi.useFakeTimers({toFake:['Date']});
  try{
    vi.setSystemTime(old);
    const first=await create([{productId:a,quantity:5,unitPriceMinor:'20'}],{supplierId:one});
    await post(first.id,'100');receiptId=first.id;
  }finally{vi.useRealTimers();}
  const second=await create([{productId:b,quantity:1,unitPriceMinor:'50'}],{supplierId:two});await post(second.id);
  const [source]=await sourceLines(receiptId!);
  const returned=await returnDraft(receiptId!,source!.id,1);await returnPost(returned.id);
  // Unposted sums must not be included.
  await create([{productId:a,quantity:1,unitPriceMinor:'999'}],{supplierId:one});
  const period='q=167-range';
  const both=period+'&grossMinVnd=0&grossMaxVnd=100&debtMinVnd=-20&debtMaxVnd=50';
  const list=async(q:string,p=1)=>json('GET','/suppliers?'+q+'&pageSize=10&page='+p);
  const finance=async(q:string,p=1)=>json('GET','/supplier-finance?'+q+'&pageSize=10&page='+p);
  const lp=await list(both),l2=await list(both,2),f=await finance(both),f2=await finance(both,2);
  expect(lp.total).toBe(12);expect(l2.total).toBe(12);
  expect(lp.items.map((x:{id:string})=>x.id)).toEqual(f.items.map((x:{id:string})=>x.id));
  expect(l2.items.map((x:{id:string})=>x.id)).toEqual(f2.items.map((x:{id:string})=>x.id));
  const ids=[...lp.items,...l2.items].map(x=>x.id);expect(new Set(ids)).toEqual(new Set([one,two,...zeros]));
  expect(f.totals).toEqual({grossVnd:'150',netVnd:'130',debtVnd:'30'});expect(f2.totals).toEqual(f.totals);
  for(const key of ['grossVnd','netVnd','debtVnd'])expect([...f.items,...f2.items].reduce((sum,x)=>sum+BigInt(x[key]),0n).toString()).toBe(f.totals[key]);
  const exact=period+'&grossMinVnd=100&grossMaxVnd=100&debtMinVnd=-20&debtMaxVnd=-20';
  expect((await list(exact)).items.map((x:{id:string})=>x.id)).toEqual([one]);
  expect((await finance(exact)).totals).toEqual({grossVnd:'100',netVnd:'80',debtVnd:'-20'});
  expect((await list(period+'&debtMinVnd=-19')).total).toBe(11);
  expect((await list(period+'&debtMaxVnd=-21')).total).toBe(0);
  expect((await list(period+'&grossMinVnd=-1&grossMaxVnd=0')).total).toBe(10);
  const recent=period+'&from='+day(new Date())+'&to='+day(new Date())+'&debtMinVnd=-20&debtMaxVnd=-20';
  expect((await list(recent+'&grossMinVnd=0&grossMaxVnd=0')).items.map((x:{id:string})=>x.id)).toEqual([one]);
  expect((await finance(recent)).totals).toEqual({grossVnd:'0',netVnd:'-20',debtVnd:'-20'});
  const earlier=period+'&from='+day(old)+'&to='+day(old)+'&debtMinVnd=-20&debtMaxVnd=-20';
  expect((await finance(earlier)).totals).toEqual({grossVnd:'100',netVnd:'100',debtVnd:'-20'});
  expect((await list(recent+'&grossMinVnd=100')).total).toBe(0);
  const filter={q:'167-range',grossMinVnd:'100',grossMaxVnd:'100',debtMinVnd:'-20',debtMaxVnd:'-20'};
  const exported=await call('POST','/suppliers/export',{scope:'filtered',format:'csv',filters:filter});
  expect(exported.statusCode).toBe(200);expect(exported.body).toContain('167-range-negative');expect(exported.body).not.toContain('167-range-positive');expect(exported.body).not.toContain('167-range-zero');
  const selected=await call('POST','/suppliers/export',{scope:'selected',format:'csv',ids:[one],filters:filter});
  expect(selected.statusCode).toBe(200);expect(selected.body).toBe(exported.body);
  expect((await call('POST','/suppliers/export',{scope:'selected',format:'csv',ids:[one,two],filters:filter})).statusCode).toBe(409);
  expect((await call('GET','/suppliers?grossMinVnd=1&grossMaxVnd=0')).statusCode).toBe(422);
  expect((await call('GET','/supplier-finance?debtMinVnd=0&debtMaxVnd=-1')).statusCode).toBe(422);
  expect((await call('GET','/suppliers?grossMinVnd=1.5')).statusCode).toBe(422);
  for(const q of ['grossMinVnd=0','debtMaxVnd=-1','grossMinVnd=invalid','from='+day(old)])expect((await call('GET','/suppliers?'+q,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/supplier-finance?debtMinVnd=-1',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/suppliers/export',{scope:'filtered',format:'csv',filters:filter},staff)).statusCode).toBe(403);
  const ordinary=await json('GET','/suppliers?q=167-range',undefined,200,staff);
  expect(ordinary.total).toBe(12);expect(ordinary.items.every((x:object)=>!('debtVnd'in x)&&!('grossVnd'in x)&&!('phone'in x))).toBe(true);
});

it('AC-IMP-05/15: real receipt columns, four-line full totals, linked returns, audit time and money redaction',async()=>{
  const products=await Promise.all(['168-COL-A','168-COL-B','168-COL-C','168-COL-D'].map(n=>sku(n)));
  const quantities=[100,120,50,100],prices=['225000','225000','225000','242500'];
  const draft=await create(products.map((productId,i)=>({productId,quantity:quantities[i]!,unitPriceMinor:prices[i]!})),{discountValue:'250000'});
  const before=await json('GET',receipt+'/'+draft.id+'/workspace');
  expect(before).toMatchObject({itemCount:4,quantityTotal:370,merchandiseMinor:null,discountMinor:null,paidMinor:null,totalMinor:null});
  expect(await preview(draft.id)).toMatchObject({merchandiseVnd:'85000000',discountVnd:'250000',payableVnd:'84750000'});
  await post(draft.id,'100000');
  const source=await sourceLines(draft.id);
  const r1=await returnDraft(draft.id,source[0]!.id,1);await returnPost(r1.id);
  const r2=await returnDraft(draft.id,source[1]!.id,1);await returnPost(r2.id);
  await returnDraft(draft.id,source[2]!.id,1); // An unfinished return must not look like returned goods.
  const posted=await json('GET',receipt+'/'+draft.id+'/workspace');
  await json('PATCH',receipt+'/'+draft.id+'/note',{expectedVersion:posted.version,note:'168 receipt real audited update'});
  const row=await json('GET',receipt+'/'+draft.id+'/workspace');
  const expected={itemCount:4,quantityTotal:370,totalMinor:'84750000',merchandiseMinor:'85000000',discountMinor:'250000',paidMinor:'100000'};
  expect(row).toMatchObject(expected);
  const actualCodes=(await db.selectFrom('purchase_returns').select('code').where('receipt_id','=',draft.id).where('status','=','RETURNED').orderBy('created_at').orderBy('id').execute()).map(x=>x.code).join(', ');
  expect(row.returnCodes).toBe(actualCodes);expect(actualCodes.split(', ')).toHaveLength(2);
  const audit=await db.selectFrom('audit_logs').select('created_at').where('entity_id','=',draft.id).where('action','=','receipt.note').executeTakeFirstOrThrow();
  expect(row.updatedAt).toBe(audit.created_at.toISOString());
  const list=await json('GET',receipt+'/directory?q='+row.code+'&product='+encodeURIComponent(row.lines[0].sku));
  expect(list.items).toHaveLength(1);expect(list.items[0]).toMatchObject({...expected,returnCodes:actualCodes,updatedAt:row.updatedAt});
  expect(list.completedTotalMinor).toBe('84750000');
  const money=['merchandiseMinor','discountMinor','paidMinor','totalMinor'];
  const cols=['code','completedAt','createdAt','supplierCode','supplier','receiverName','createdByName','itemCount','totalMinor','note','status','returnCodes','updatedAt','quantityTotal','merchandiseMinor','discountMinor','paidMinor'];
  const pref=(actor:typeof admin,columns:string[])=>app.inject({method:'PUT',url:'/api/v1/receipt-list-columns',headers:{cookie:actor.cookie,origin},payload:{columns}});
  const adminPrefs=await pref(admin,cols);expect(adminPrefs.statusCode).toBe(200);expect(adminPrefs.json().columns).toEqual(cols);
  expect((await json('GET','/receipt-list-columns')).columns).toEqual(cols);
  for(const key of money)expect((await pref(staff,[key])).statusCode).toBe(403);
  expect((await pref(staff,['code','quantityTotal','returnCodes','updatedAt'])).statusCode).toBe(200);
  const staffRow=await json('GET',receipt+'/'+draft.id+'/workspace',undefined,200,staff);
  expect(staffRow).toMatchObject({itemCount:4,quantityTotal:370,totalMinor:null,merchandiseMinor:null,discountMinor:null,paidMinor:null,returnCodes:actualCodes});
  expect(staffRow.lines.every((l:{unitPriceMinor:unknown;lineTotalMinor:unknown})=>l.unitPriceMinor===null&&l.lineTotalMinor===null)).toBe(true);
  const readOnly=await account('STAFF',['purchase.view','purchase.view.others']);
  const redacted=await json('GET',receipt+'/directory?q='+row.code,undefined,200,readOnly);
  expect(redacted.items[0]).toMatchObject({itemCount:4,quantityTotal:370,totalMinor:null,merchandiseMinor:null,discountMinor:null,paidMinor:null,returnCodes:null});
  expect(redacted.completedTotalMinor).toBeNull();
  const csv=await call('POST',receipt+'/export',{scope:'selected',format:'csv',ids:[draft.id]});
  expect(csv.statusCode,csv.body).toBe(200);
  for(const text of ['Mã trả hàng nhập','Ngày cập nhật','Tổng số lượng','Tổng tiền hàng','Giảm giá','Tiền đã trả NCC',actualCodes,'84750000','85000000','250000','100000','370'])expect(csv.body).toContain(text);
  expect(csv.body).not.toContain('Chiết khấu thanh toán');
  expect((await call('POST',receipt+'/export',{scope:'selected',format:'csv',ids:[draft.id]},staff)).statusCode).toBe(403);
  expect((await pref(admin,[])).json().columns).toEqual(['code','completedAt','supplierCode','supplier','totalMinor','status']);
  // A later supplier-wide repayment cannot be attributed back to this receipt.
  const debtBefore=(await sql<{value:string}>`select coalesce(sum(amount_vnd),0)::text as value from supplier_debt_ledger where supplier_id=${supplier}`.execute(db)).rows[0]!.value;
  await json('POST','/suppliers/'+supplier+'/debt',{requestId:randomUUID(),kind:'PAYMENT',amountVnd:'50000',expectedDebtVnd:debtBefore,accountId:cash,reason:'168 supplier-wide repayment',confirmed:true});
  const after=await json('GET',receipt+'/'+draft.id+'/workspace');expect(after).toMatchObject(expected);
});

it('RET-AC15/30 stage 168.5: read-only original and net unit prices, scoped image metadata, unchanged draft order and ledgers',async()=>{
  const a=await sku('168-RETURN-A'),z=await sku('168-RETURN-Z');
  const doc=await create([{productId:z,quantity:3,unitPriceMinor:'40000',discountValue:'20000'},{productId:a,quantity:2,unitPriceMinor:'60000',discountValue:'20000'}]);
  await post(doc.id);
  const [zLine,aLine]=await sourceLines(doc.id);
  const image=randomUUID();
  // Metadata fixture only: this read endpoint does not fetch image bytes from object storage.
  await db.insertInto('product_images').values({id:image,product_id:a,uploaded_by:admin.id,object_key:'synthetic/'+image,content_type:'image/png',byte_size:8,position:0,ready:true}).execute();
  const viewer=await account('STAFF',['purchase.view','purchase.view.others','purchase.return.view','product.view']);
  const editor=await account('STAFF',['purchase.view','purchase.view.others','purchase.return.view','purchase.return.create','product.view']);
  const noScope=await account('STAFF',['purchase.view','purchase.return.view','purchase.return.create','product.view']);
  const route='/purchase-return-sources/'+doc.id;
  const before={a:await balance(a),z:await balance(z),debt:await debt(doc.id)};
  expect((await json('GET',route)).lines).toMatchObject([
    {id:zLine!.id,originalUnitPriceMinor:'40000',unitPriceMinor:'33333.333333',primaryImageId:null},
    {id:aLine!.id,originalUnitPriceMinor:'60000',unitPriceMinor:'50000.000000',primaryImageId:image}
  ]);
  expect((await json('GET',route,undefined,200,staff)).lines[1]).toMatchObject({originalUnitPriceMinor:null,unitPriceMinor:null,netMinor:null,primaryImageId:null});
  expect((await json('GET',route,undefined,200,viewer)).lines[1]).toMatchObject({originalUnitPriceMinor:null,unitPriceMinor:null,netMinor:null,primaryImageId:image});
  expect((await json('GET',route,undefined,200,editor)).lines[1]).toMatchObject({originalUnitPriceMinor:'60000',unitPriceMinor:'50000.000000',primaryImageId:image});
  expect((await call('GET',route,undefined,noScope)).statusCode).toBe(404);
  await db.updateTable('products').set({active:false}).where('id','=',a).execute();
  expect((await json('GET',route,undefined,200,editor)).lines[1]).toMatchObject({originalUnitPriceMinor:'60000',unitPriceMinor:'50000.000000',primaryImageId:null});
  expect((await json('GET',route)).lines[1]).toMatchObject({primaryImageId:image});
  const draft=await json('POST',returns,{requestId:randomUUID(),receiptId:doc.id,lines:[{receiptLineId:zLine!.id,quantity:1},{receiptLineId:aLine!.id,quantity:2}]},201);
  expect((await json('GET',returns+'/'+draft.id)).lines.map((line:{receiptLineId:string})=>line.receiptLineId)).toEqual([zLine!.id,aLine!.id]);
  expect(await json('POST',returns+'/'+draft.id+'/preview',{expectedVersion:1})).toMatchObject({totalMinor:'133333',lines:[{receiptLineId:zLine!.id,netMinor:'33333'},{receiptLineId:aLine!.id,netMinor:'100000'}]});
  expect({a:await balance(a),z:await balance(z),debt:await debt(doc.id)}).toEqual(before);
});

it('169.6 RET-AC15 unsaved return quote preserves cumulative rounding and performs no writes',async()=>{
  const p=await sku('STAGE169-QUOTE');
  const doc=await create([{productId:p,quantity:3,unitPriceMinor:'33333.333333'}]);
  await post(doc.id,'0');
  const [line]=await sourceLines(doc.id);
  const path='/purchase-return-sources/'+doc.id+'/preview';
  const request={lines:[{receiptLineId:line!.id,quantity:1}]};
  const actor=await account('STAFF',['purchase.view','purchase.view.others','purchase.return.view','purchase.return.create']);
  const noScope=await account('STAFF',['purchase.view','purchase.return.view','purchase.return.create']);
  const snapshot=async()=> (await sql<Record<string,string>>`select
    (select count(*)::text from purchase_returns) as returns,
    (select count(*)::text from purchase_return_lines) as lines,
    (select count(*)::text from stock_movements) as movements,
    (select count(*)::text from supplier_purchase_return_debt_entries) as debt,
    (select count(*)::text from cashbook_cash_entries) as cash,
    (select count(*)::text from audit_logs) as audit,
    (select count(*)::text from documents) as documents,
    (select count(*)::text from jobs) as jobs,
    (select sum(on_hand)::text from stock_balances) as stock
  `.execute(db)).rows[0];
  const before=await snapshot();
  const denied=await call('POST',path,request,staff);
  expect(denied.statusCode).toBe(403);expect(denied.json()).not.toHaveProperty('totalMinor');expect(denied.json()).not.toHaveProperty('lines');
  expect((await call('POST',path,request,noScope)).statusCode).toBe(404);
  expect(await json('POST',path,request,200,actor)).toEqual({totalMinor:'33333',lines:[{receiptLineId:line!.id,netMinor:'33333'}]});
  expect((await call('POST',path,{lines:[...request.lines,...request.lines]})).statusCode).toBe(422);
  expect((await call('POST',path,{lines:[{receiptLineId:randomUUID(),quantity:1}]})).statusCode).toBe(422);
  expect((await call('POST',path,{lines:[{receiptLineId:line!.id,quantity:0}]})).statusCode).toBe(422);
  expect((await call('POST',path,{lines:[{receiptLineId:line!.id,quantity:4}]})).statusCode).toBe(409);
  expect(await snapshot()).toEqual(before);
  const amounts:string[]=[];
  for(let i=0;i<3;i++){
    const previous=await snapshot();
    const result=await json('POST',path,request);
    expect(result.lines).toEqual([{receiptLineId:line!.id,netMinor:result.totalMinor}]);
    expect(await snapshot()).toEqual(previous);
    const saved=await returnDraft(doc.id,line!.id,1);
    const confirmed=await json('POST',returns+'/'+saved.id+'/preview',{expectedVersion:saved.version});
    expect(confirmed.totalMinor).toBe(result.totalMinor);
    const completed=await returnPost(saved.id);
    expect(completed.totalMinor).toBe(result.totalMinor);
    amounts.push(result.totalMinor);
  }
  expect(amounts).toEqual(['33333','33334','33333']);
  expect(amounts.reduce((sum,n)=>sum+BigInt(n),0n)).toBe(100000n);
  expect((await call('POST',path,request)).statusCode).toBe(409);
  await db.deleteFrom('user_permissions').where('user_id','=',actor.id).where('permission_code','=','purchase.return.create').execute();
  expect((await call('POST',path,request,actor)).statusCode).toBe(403);
  expect(await balance(p)).toMatchObject({on_hand:0});
});
