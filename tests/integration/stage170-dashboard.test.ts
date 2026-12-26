import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {salesSummary} from '../../apps/server/src/modules/dashboard/revenue.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='dashboard170_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,actor:string,warehouse:string,bank:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(url:string,payload:object,status=200) {
  const r=await call('POST',url,payload);
  expect(r.statusCode,r.body).toBe(status);
  return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test')) throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'pos-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');
  warehouse=(await db.insertInto('warehouses').values({code:'POS104',name:'Kho POS thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201);
  bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'DASH170',barcode:'000001',name:'Son mẫu Tổng quan',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'30000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-POS-104',name:'Hồ Khánh',primary_phone:'0912345678',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'15000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

async function get(url:string) {
  const r=await call('GET',url);
  expect(r.statusCode,r.body).toBe(200);return r.json();
}
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const report=(kind:'DAILY_SALES'|'DAILY_CASH'|'DAILY_GOODS')=>post('/reports/snapshots',{report:kind,from:today(),to:today()},201);


const line=(quantity:number)=>({productId:product,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'30000'});
let walkInInvoice:string;
const sale=(quantity:number)=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,
  expectedTotalVnd:String(quantity*30000),cashTenderVnd:String(quantity*30000),bankVnd:'0',confirmed:true,lines:[line(quantity)]});
const create=(quantity:number)=>post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,
  recipient:'Fixture người nhận',phone:'0900000012',address:'Fixture địa chỉ',shippingVnd:'0',
  expectedTotalVnd:String(quantity*30000),confirmed:true,lines:[line(quantity)]});
const move=(id:string,to:string,expectedVersion:number,reason?:string)=>post('/shipments/'+id+'/transitions',
  {requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason&&{reason})});
const ranking=(kind:string)=>get('/dashboard/ranking?kind='+kind+'&period=TODAY');
const stock=async()=> (await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand;
const ledger=async()=> (await db.selectFrom('stock_movements').selectAll().orderBy('id').execute());
const cash=async()=>db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute();

it('170.6 AC-DASH-004/011/026 actual default day-to-date chart and customer periods include walk-in once',async()=>{
  const one=await sale(1),two=await sale(2);
  expect(one.id).not.toBe(two.id);walkInInvoice=two.id;
  const chart=await get('/dashboard/revenue');
  expect(chart).toMatchObject({group:'day',from:today().slice(0,8)+'01',to:today(),totalVnd:'90000'});
  expect(chart.points.at(-1)).toEqual({key:today(),vnd:'90000'});
  expect(await ranking('customers')).toMatchObject({items:[{key:'walk-in',name:'Khách lẻ',value:'90000'}]});
  expect((await get('/dashboard/ranking?kind=customers&period=THIS_MONTH')).items).toEqual((await ranking('customers')).items);
  expect((await get('/dashboard/ranking?kind=customers&period=YESTERDAY')).items).toEqual([]);
});

it('170.6 AC-DASH-026/044 delivered customer return changes value and net quantity exactly once',async()=>{
  const before=await stock(),ship=await create(3);
  await move(ship.id,'PICKING',1);await move(ship.id,'PICKED_UP',2);await move(ship.id,'IN_TRANSIT',3);await move(ship.id,'DELIVERED',4);
  expect((await get('/dashboard/ranking?kind=customers&period=TODAY')).items).toContainEqual(expect.objectContaining({key:customer,value:'90000'}));
  // Receive actual COD first; the subsequent return may be completed but the refund is still a separate action.
  await post('/delivery/cod',{requestId:randomUUID(),reference:'DASH170-COD',confirmed:true,accountId:bank,
    rows:[{shipmentId:ship.id,expectedVersion:5,netVnd:'90000',feeVnd:'0'}]});
  const priorCash=await cash();
  const options=await get('/shipments/'+ship.id+'/sales-return-options');
  const body={requestId:randomUUID(),reason:'Fixture hàng tốt',confirmedSellable:true,expectedValueVnd:'30000',
    lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]};
  const returned=await post('/shipments/'+ship.id+'/sales-returns',body);
  expect(await post('/shipments/'+ship.id+'/sales-returns',body)).toEqual(returned);
  expect(returned).toMatchObject({returnValueVnd:'30000',refundDueVnd:'30000'});
  expect(await cash()).toEqual(priorCash);
  expect(await stock()).toBe(before-2);
  expect((await ranking('customers')).items).toContainEqual(expect.objectContaining({key:customer,value:'60000'}));
  expect((await ranking('sku-quantity')).items).toContainEqual(expect.objectContaining({key:product,value:'5'}));
});

it('170.6 AC-DASH-035/044/046 and FR-AC-DEL-04: carrier out 3, good return 2 once, gap 1; inventory/report share ledger',async()=>{
  const before=await stock(),beforeCash=await cash(),ship=await create(3);
  await move(ship.id,'PICKING',1);await move(ship.id,'PICKED_UP',2);await move(ship.id,'IN_TRANSIT',3);
  await move(ship.id,'RETURN_PENDING',4,'Fixture không giao được');await move(ship.id,'RETURNING',5);
  expect(await stock()).toBe(before-3);
  const detail=await get('/shipments/'+ship.id);
  const body={requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id:detail.lines[0].id,good:2,reason:'Fixture hỏng một'}]};
  const endpoint='/shipments/'+ship.id+'/return';
  expect((await call('POST',endpoint,{...body,lines:[{id:detail.lines[0].id,good:4}]})).statusCode).toBe(422);
  const returned=await post(endpoint,body);
  expect(await post(endpoint,body)).toEqual(returned);
  expect(await stock()).toBe(before-1);
  expect(await cash()).toEqual(beforeCash);
  expect(await get('/shipments/'+ship.id)).toMatchObject({state:'RETURNED',codReceivedVnd:'0',returnItems:[{good:2,gap:1,reason:'Fixture hỏng một'}]});
  const moves=(await ledger()).filter(r=>r.document_id===ship.id);
  expect(moves).toEqual(expect.arrayContaining([expect.objectContaining({kind:'PICKUP',delta:-3}),expect.objectContaining({kind:'DELIVERY_RETURN',delta:2})]));
  expect(moves).toHaveLength(2);
  expect((await ranking('sku-quantity')).items).toContainEqual(expect.objectContaining({key:product,value:'6'}));
  const goods=await report('DAILY_GOODS');
  expect(goods.projection.stats).toContainEqual({label:'Bán ròng · DASH170',value:'6'});
  const negative=(await db.insertInto('products').values({sku:'DASH170-NEG',name:'Fixture tồn âm',base_unit_id:unit,sale_price_vnd:'30000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:negative,quantityBase:-3,unitCost:'15000'}]));
  const expected=(await db.selectFrom('stock_balances').selectAll().execute()).reduce((sum,row)=>sum+row.on_hand,0);
  expect((await ledger()).reduce((sum,row)=>sum+row.delta,0)).toBe(expected);
  expect(await get('/dashboard/inventory')).toMatchObject({quantity:String(expected),negative:1,canSeeValue:true});
  const negatives=await get('/product-catalog?stock=range&stockTo=-1');
  expect(negatives).toMatchObject({totalSkus:1,items:[{skus:[{id:negative,onHand:-3}]}]});
});

it('170.6 AC-DASH-026/044 counter return reduces walk-in purchases and net sold quantity while refund remains separate',async()=>{
  const before=await stock(),beforeCash=await cash();
  const original=await get('/invoices/'+walkInInvoice);
  const returned=await post('/sales-returns',{invoiceId:walkInInvoice,requestId:randomUUID(),expectedValueVnd:'30000',confirmedSellable:true,
    reason:'Fixture đổi ý',lines:[{invoiceLineId:original.lines[0].id,quantity:1}]});
  expect(returned).toMatchObject({returnValueVnd:'30000',refundDueVnd:'30000'});
  expect(await stock()).toBe(before+1);expect(await cash()).toEqual(beforeCash);
  expect((await ranking('customers')).items).toContainEqual({key:'walk-in',name:'Khách lẻ',value:'60000'});
  expect((await ranking('sku-quantity')).items).toContainEqual(expect.objectContaining({key:product,value:'5'}));
  expect((await report('DAILY_GOODS')).projection.stats).toContainEqual({label:'Bán ròng · DASH170',value:'5'});
});

it('170.6 AC-DASH-041 clamped comparison reads real sales through exact Vietnam cutoff',async()=>{
  async function backdate(quantity:number,at:string) {
    const invoice=await sale(quantity);
    // Only fixture-generated rows are backdated, never real records.
    await db.updateTable('sales_pos_invoices').set({completed_at:new Date(at)}).where('id','=',invoice.id).execute();
    await db.updateTable('cashbook_cash_entries').set({posted_at:new Date(at)}).where('invoice_id','=',invoice.id).execute();
  }
  await backdate(1,'2023-02-01T08:00:00+07:00');
  await backdate(1,'2023-02-28T23:59:59+07:00');
  await backdate(3,'2023-03-07T08:00:00+07:00');
  await backdate(1,'2023-03-31T08:00:00+07:00');
  // 31 March uses the full 28-day February, including the last second: 120k vs 60k.
  expect(await salesSummary(db,new Date('2023-03-31T09:15:00+07:00'))).toMatchObject({versusPreviousMonth:'100.00'});
  // At 7 March, February is not arbitrarily N/A just because its month has fewer days.
  expect(await salesSummary(db,new Date('2023-03-07T09:15:00+07:00'))).toMatchObject({versusPreviousMonth:'200.00'});
});

it('170.7 FR-AC-DEL-01/03/05 settings are Admin-only, reject disabling delivery and conflict, audit exact before/after without writes to business ledgers',async()=>{
  const staff=await session('STAFF');
  expect((await call('GET','/settings/delivery',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/settings/delivery',{expectedVersion:1,defaultDelivery:true},staff)).statusCode).toBe(403);
  expect((await call('POST','/settings/delivery',{expectedVersion:1,defaultDelivery:true},admin,'https://untrusted.invalid')).statusCode).toBe(403);
  expect(await get('/settings/delivery')).toEqual({defaultDelivery:false,version:1});
  expect((await call('POST','/settings/delivery',{expectedVersion:1,defaultDelivery:true,enabled:false})).statusCode).toBe(422);
  const prev={stock:await ledger(),cash:await cash(),invoices:await db.selectFrom('delivery_invoices').select('id').execute(),
    pos:await db.selectFrom('sales_pos_invoices').select('id').execute(),shipments:await db.selectFrom('shipments').select('id').execute()};
  expect(await post('/settings/delivery',{expectedVersion:1,defaultDelivery:true})).toEqual({defaultDelivery:true,version:2});
  expect((await call('POST','/settings/delivery',{expectedVersion:1,defaultDelivery:false})).statusCode).toBe(409);
  expect(await get('/settings/delivery')).toEqual({defaultDelivery:true,version:2});
  const audit=await db.selectFrom('audit_logs').select(['actor_id','created_at','details']).where('action','=','delivery.settings_updated').execute();
  expect(audit).toEqual([expect.objectContaining({actor_id:actor,created_at:expect.any(Date),details:expect.objectContaining({
    before:{defaultDelivery:false,version:1},after:{defaultDelivery:true,version:2}})})]);
  expect({stock:await ledger(),cash:await cash(),invoices:await db.selectFrom('delivery_invoices').select('id').execute(),
    pos:await db.selectFrom('sales_pos_invoices').select('id').execute(),shipments:await db.selectFrom('shipments').select('id').execute()}).toEqual(prev);
});
