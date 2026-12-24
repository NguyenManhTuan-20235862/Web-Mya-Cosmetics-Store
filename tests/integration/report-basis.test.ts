import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {salesSummary} from '../../apps/server/src/modules/dashboard/revenue.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='report_basis151_'+randomUUID().replaceAll('-','');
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
  product=(await db.insertInto('products').values({sku:'POS-01',barcode:'000001',name:'Son Đỏ %',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'30000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-POS-104',name:'Hồ Khánh',primary_phone:'0912345678',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'15000'}]));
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

it('separates immutable discounted transaction revenue, later cash receipt/allocation, and debt-offset/refund',async()=>{
  const invoice=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'50000',
    cashTenderVnd:'20000',bankVnd:'0',allowReceivable:true,confirmed:true,documentDiscount:{kind:'AMOUNT',value:'4000'},
    lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'30000',discount:{kind:'PERCENT',value:'10'}}]});
  expect(await report('DAILY_SALES')).toMatchObject({count:1,totalVnd:'50000',rows:[{id:invoice.id,values:['20000','30000',null,null,null]}]});
  expect(await get('/dashboard/sales')).toMatchObject({receivedVnd:'20000',refundedVnd:'0',netVnd:'20000',invoiceCount:1});
  const debt='/customers/'+customer+'/debt';
  const receipt=await post(debt+'/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'10000',confirmed:true,
    reason:'Fixture later payment',allocations:[{invoiceId:invoice.id,amountVnd:'4000'}]},201);
  expect(receipt.unappliedVnd).toBe('6000');
  expect(await report('DAILY_CASH')).toMatchObject({count:2,totalVnd:'30000',rows:expect.arrayContaining([
    expect.objectContaining({id:receipt.voucherId,amountVnd:'10000'})])});
  expect(await report('DAILY_SALES')).toMatchObject({count:1,totalVnd:'50000',rows:[{id:invoice.id,values:['24000','26000',null,null,null]}]});
  expect(await get('/dashboard/sales')).toMatchObject({receivedVnd:'24000',netVnd:'24000',invoiceCount:1});
  const allocation={requestId:randomUUID(),receiptId:receipt.receiptId,allocations:[{invoiceId:invoice.id,amountVnd:'6000'}]};
  expect(await post(debt+'/allocations',allocation,201)).toMatchObject({unappliedVnd:'0'});
  expect(await post(debt+'/allocations',allocation,201)).toMatchObject({unappliedVnd:'0'});
  expect(await report('DAILY_SALES')).toMatchObject({count:1,totalVnd:'50000',rows:[{id:invoice.id,values:['30000','20000',null,null,null]}]});
  expect(await get('/dashboard/sales')).toMatchObject({receivedVnd:'30000',netVnd:'30000',invoiceCount:1});
  expect(await get('/dashboard/revenue?period=TODAY&group=day')).toMatchObject({totalVnd:'30000'});
  const detail=await get('/invoices/'+invoice.id);
  const returned=await post('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'25000',confirmedSellable:true,
    reason:'Fixture return',lines:[{invoiceLineId:detail.lines[0].id,quantity:1}]});
  expect(returned).toMatchObject({returnValueVnd:'25000',debtOffsetVnd:'20000',refundDueVnd:'5000'});
  expect(await report('DAILY_SALES')).toMatchObject({count:2,totalVnd:'25000',rows:expect.arrayContaining([
    expect.objectContaining({id:invoice.id,amountVnd:'50000',values:['30000','0',null,null,null]}),
    expect.objectContaining({id:returned.id,amountVnd:'-25000'})])});
  expect(await report('DAILY_GOODS')).toMatchObject({count:2,totalVnd:'25000',projection:{stats:expect.arrayContaining([
    {label:'Giá vốn ròng (VND)',value:'15000.000000'},
    {label:'Lợi nhuận gộp (VND)',value:'10000.000000'},
    {label:'Bán ròng · POS-01',value:'1'}])}});
  expect(await get('/dashboard/sales')).toMatchObject({receivedVnd:'30000',refundedVnd:'0',netVnd:'30000'});
  const options=await get('/sales-returns/'+returned.id+'/refund-options');
  expect(options.receipts).toEqual(expect.arrayContaining([expect.objectContaining({receiptId:receipt.voucherId,maxVnd:'5000'})]));
  const cash=options.funds.find((f:{kind:string})=>f.kind==='CASH');
  const refundInput={requestId:randomUUID(),receiptId:receipt.voucherId,accountId:cash.id,amountVnd:'5000',reason:'Fixture actual refund from chosen cash fund',confirmedDisbursed:true};
  const refund=await post('/sales-returns/'+returned.id+'/refunds',refundInput);
  expect(await post('/sales-returns/'+returned.id+'/refunds',refundInput)).toEqual(refund);
  expect(await get('/dashboard/sales')).toMatchObject({receivedVnd:'30000',refundedVnd:'5000',netVnd:'25000',invoiceCount:1});
  expect(await report('DAILY_CASH')).toMatchObject({count:3,totalVnd:'25000'});
  expect(await report('DAILY_SALES')).toMatchObject({count:2,totalVnd:'25000'});
  expect(await get(debt)).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'0'});
});

it('counts verified delivery deposit application and prepayment, then reverses recognition on real cancellation',async()=>{
  const before=await get('/dashboard/sales');
  const cash=(await get('/cashbook/accounts')).accounts.find((f:{kind:string})=>f.kind==='CASH');
  const priorCash=BigInt((await report('DAILY_CASH')).totalVnd);
  const priorSales=BigInt((await report('DAILY_SALES')).totalVnd);
  const booking=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,quantity:1}]},201);
  await post('/bookings/'+booking.id+'/open',{});
  const path='/bookings/'+booking.id+'/deposits';
  const initial=await get(path);
  await post(path,{requestId:randomUUID(),expectedVersion:initial.version,confirmed:true,accountId:cash.id,amountVnd:'5000',note:'Fixture booking deposit'},201);
  expect((await get('/dashboard/sales')).netVnd).toBe(before.netVnd);
  const deposited=await get(path);
  const made=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,bookingId:booking.id,
    expectedBookingVersion:deposited.version,recipient:'Fixture receiver',phone:'0900000012',address:'Fixture address',shippingVnd:'6000',
    expectedTotalVnd:'36000',payments:[{accountId:cash.id,amountVnd:'4000'}],confirmedReceived:true,confirmed:true,
    lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
  expect((await get('/dashboard/sales')).netVnd).toBe(String(BigInt(before.netVnd)+7500n));
  expect((await report('DAILY_SALES')).rows).toContainEqual(expect.objectContaining({id:made.invoiceId,amountVnd:'30000',values:['7500','22500','1500','0','0']}));
  const cancel={requestId:randomUUID(),expectedVersion:1,reason:'Fixture cancelled delivery',confirmed:true,confirmedRefunded:true};
  await post('/delivery-invoices/'+made.invoiceId+'/cancel',cancel);
  await post('/delivery-invoices/'+made.invoiceId+'/cancel',cancel);
  expect((await get('/dashboard/sales')).netVnd).toBe(before.netVnd);
  expect((await report('DAILY_SALES')).totalVnd).toBe(String(priorSales));
  expect((await report('DAILY_CASH')).totalVnd).toBe(String(priorCash+5000n));
  expect(await get(path)).toMatchObject({availableVnd:'5000'});
});

it('records a debt receipt reversal at reversal time, not by rewriting the original recognition',async()=>{
  const person=(await db.insertInto('customers').values({code:'KH-REPORT-REVERSAL',name:'Fixture reversal customer',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const prior=await get('/dashboard/sales'),cashBefore=BigInt((await report('DAILY_CASH')).totalVnd),salesBefore=BigInt((await report('DAILY_SALES')).totalVnd);
  const invoice=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:person,expectedTotalVnd:'30000',
    cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,confirmed:true,
    lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
  const receipt=await post('/customers/'+person+'/debt/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'10000',reason:'Fixture partial allocated receipt',
    confirmed:true,allocations:[{invoiceId:invoice.id,amountVnd:'4000'}]},201);
  expect(receipt.unappliedVnd).toBe('6000');
  expect((await get('/dashboard/sales')).netVnd).toBe(String(BigInt(prior.netVnd)+4000n));
  expect((await report('DAILY_CASH')).totalVnd).toBe(String(cashBefore+10000n));
  const beforeReversal=new Date();
  const voidInput={requestId:randomUUID(),confirmed:true,reason:'Fixture collection reversal'};
  const reversed=await post('/cashbook/vouchers/'+receipt.voucherId+'/void',voidInput);
  expect(reversed.amountVnd).toBe('-10000');
  expect(await post('/cashbook/vouchers/'+receipt.voucherId+'/void',voidInput)).toEqual(reversed);
  expect((await salesSummary(db,beforeReversal)).netVnd).toBe(String(BigInt(prior.netVnd)+4000n));
  const after=await get('/dashboard/sales');
  expect(after).toMatchObject({receivedVnd:String(BigInt(prior.receivedVnd)+4000n),refundedVnd:String(BigInt(prior.refundedVnd)+4000n),netVnd:prior.netVnd});
  expect((await report('DAILY_CASH')).totalVnd).toBe(String(cashBefore));
  expect((await report('DAILY_SALES')).totalVnd).toBe(String(salesBefore+30000n));
  expect((await report('DAILY_SALES')).rows).toContainEqual(expect.objectContaining({id:invoice.id,amountVnd:'30000',values:['0','30000',null,null,null]}));
  expect(await get('/customers/'+person+'/debt')).toMatchObject({receivableVnd:'30000',ledgerBalanceVnd:'30000',unapplied:[]});
});


it('refuses a guessed net SKU split when an invoice-level debt offset precedes later collection',async()=>{
 const person=(await db.insertInto('customers').values({code:'KH-DASH-MULTI',name:'Fixture multi SKU',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
 const secondary=(await db.insertInto('products').values({sku:'POS-DASH-OTHER',name:'Fixture second SKU',base_unit_id:unit,sale_price_vnd:'20000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:secondary,quantityBase:5,unitCost:'10000'}]));
 const prior=BigInt((await get('/dashboard/sales')).netVnd);
 const invoice=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:person,expectedTotalVnd:'50000',
  cashTenderVnd:'10000',bankVnd:'0',allowReceivable:true,confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'},
   {productId:secondary,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'20000'}]});
 const detail=await get('/invoices/'+invoice.id);
 const line=detail.lines.find((x:{sku:string})=>x.sku==='POS-01');
 const returned=await post('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'30000',confirmedSellable:true,
  reason:'Fixture full offset',lines:[{invoiceLineId:line.id,quantity:1}]});
 expect(returned).toMatchObject({returnValueVnd:'30000',debtOffsetVnd:'30000',refundDueVnd:'0'});
 await post('/customers/'+person+'/debt/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'10000',confirmed:true,
  reason:'Fixture later payment',allocations:[{invoiceId:invoice.id,amountVnd:'10000'}]},201);
 expect(BigInt((await get('/dashboard/sales')).netVnd)-prior).toBe(20000n);
 expect(await get('/dashboard/ranking?kind=sku-revenue&period=TODAY')).toMatchObject({available:false,items:[]});
 expect((await get('/dashboard/ranking?kind=sku-quantity&period=TODAY')).items).toContainEqual(expect.objectContaining({key:secondary,value:'1'}));
});


it('filters Daily by exact customer and historical seller independently of creator, before totals and source links',async()=>{
 const [a,b]=await db.insertInto('customers').values([{code:'KH-DAILY-A',name:'Same name',created_by:actor},{code:'KH-DAILY-B',name:'Same name',created_by:actor}]).returning('id').execute();
 const seller=(await db.insertInto('employees').values({display_name:'Fixture seller'}).returning('id').executeTakeFirstOrThrow()).id;
 const make=(customerId:string,method:'BANK'|'CASH')=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId,sellerId:seller,expectedTotalVnd:'30000',cashTenderVnd:method==='CASH'?'30000':'0',bankVnd:method==='BANK'?'30000':'0',...(method==='BANK'?{bankAccountId:bank}:{}),confirmed:true,lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
 const one=await make(a!.id,'CASH'),two=await make(b!.id,'BANK');
 await db.updateTable('employees').set({active:false}).where('id','=',seller).execute();
 const snap=(report:string,extra:object)=>post('/reports/snapshots',{report,from:today(),to:today(),...extra},201);
 const filter={customerId:a!.id,sellerIds:[seller,randomUUID()],creatorIds:[actor,randomUUID()],saleMethod:'POS',paymentMethod:'CASH'};
 expect(await snap('DAILY_SALES',filter)).toMatchObject({count:1,totalVnd:'30000',rows:[{id:one.id,source:{kind:'invoice',id:one.id}}]});
 expect(await snap('DAILY_GOODS',filter)).toMatchObject({count:1,totalVnd:'30000',rows:[{source:{kind:'invoice',id:one.id}}]});
 expect(await snap('DAILY_SALES',{...filter,paymentMethod:'BANK'})).toMatchObject({count:0,totalVnd:'0'});
 expect(await snap('DAILY_SALES',{...filter,customerId:b!.id,paymentMethod:'BANK'})).toMatchObject({count:1,rows:[{id:two.id}]});
 expect(await snap('DAILY_SALES',{...filter,saleMethod:'DELIVERY'})).toMatchObject({count:0,totalVnd:'0'});
 expect(await snap('DAILY_SALES',{...filter,creatorIds:[seller]})).toMatchObject({count:0,totalVnd:'0'});
 const staff=await session('STAFF');
 const staffId=(await db.selectFrom('users').select('id').where('role','=','STAFF').executeTakeFirstOrThrow()).id;
 await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'report.daily.view'}).onConflict(oc=>oc.doNothing()).execute();
 const restricted=await call('POST','/reports/snapshots',{report:'DAILY_SALES',from:today(),to:today(),paymentMethod:'BANK'},staff);
 expect(restricted.statusCode).toBe(403);
 const scoped=await call('POST','/reports/snapshots',{report:'DAILY_SALES',from:today(),to:today(),creatorId:actor},staff);
 expect(scoped.statusCode).toBe(201);expect(scoped.json()).toMatchObject({count:0,totalVnd:null,series:[]});
});
