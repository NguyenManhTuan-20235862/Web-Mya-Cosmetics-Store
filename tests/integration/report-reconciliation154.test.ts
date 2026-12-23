import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='report_reconciliation154_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let staffId:string;
let admin:string,actor:string,warehouse:string,bank:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;else staffId=id;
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
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID(),postedAt:new Date(Date.now()-3*86400000)},
    [{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'15000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

async function get(url:string) {
  const r=await call('GET',url);
  expect(r.statusCode,r.body).toBe(200);return r.json();
}

// Only the process clock is controlled. Real API operations emit their normal
// immutable documents, stock movements, tender allocations and cashbook entries.
// We never UPDATE source timestamps or invent monetary rows in SQL.
it('154.5 reconciles sale-date reports against two days of actual receipts, COD and refunds',async()=>{
 const calendar=(time:number)=>new Date(time+7*3600000).toISOString().slice(0,10);
 const realNow=Date.now(),day1=calendar(realNow-86400000),day2=calendar(realNow);
 const cash=(await get('/cashbook/accounts')).accounts.find((x:{kind:string})=>x.kind==='CASH').id;
 const staff=await session('STAFF');
 await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'report.daily.view'}).execute();
 vi.useFakeTimers({toFake:['Date']});
 let time=new Date(day1+'T09:00:00+07:00').getTime();
 const tick=()=>{if(vi.isFakeTimers()){time+=1;vi.setSystemTime(time);}};
 const issue=async(url:string,input:object,status=200)=>{tick();return post(url,input,status);};
 const report=async(kind:string,from=day1,to=day2)=>{tick();return post('/reports/snapshots',{report:kind,from,to},201);};
 try{
  vi.setSystemTime(time);
  const invoice=await issue('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'50000',
   cashTenderVnd:'20000',bankVnd:'0',allowReceivable:true,confirmed:true,documentDiscount:{kind:'AMOUNT',value:'4000'},
   lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'30000',discount:{kind:'PERCENT',value:'10'}}]});
  const booking=await issue('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,quantity:1}],
    documentDiscount:{kind:'AMOUNT',value:'3000'}},201);
  await issue('/bookings/'+booking.id+'/open',{});
  const depositPath='/bookings/'+booking.id+'/deposits';
  await issue(depositPath,{requestId:randomUUID(),expectedVersion:(await get(depositPath)).version,confirmed:true,accountId:cash,
    amountVnd:'5000',note:'Fixture booking deposit'},201);
  const delivery=await issue('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,bookingId:booking.id,
   expectedBookingVersion:(await get(depositPath)).version,recipient:'Fixture',phone:'0902000110',address:'Fixture address',
   shippingVnd:'3000',expectedTotalVnd:'30000',confirmedReceived:true,confirmed:true,payments:[{accountId:cash,amountVnd:'4000'}],
   lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
  for(const [i,to] of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'].entries())
   await issue('/shipments/'+delivery.id+'/transitions',{requestId:randomUUID(),expectedVersion:i+1,to,confirmed:true});
  expect(await get('/shipments/'+delivery.id)).toMatchObject({totalVnd:'30000',depositVnd:'5000',prepaidVnd:'4000',codVnd:'21000'});
  const first=await report('DAILY_SALES',day1,day1);
  expect(first).toMatchObject({totalVnd:'77000',rows:expect.arrayContaining([
    expect.objectContaining({id:invoice.id,amountVnd:'50000',values:expect.arrayContaining(['20000','30000'])}),
    expect.objectContaining({id:delivery.invoiceId,amountVnd:'27000',values:expect.arrayContaining(['8100','18900'])})
  ])});
  expect((await report('DAILY_CASH',day1,day1)).totalVnd).toBe('29000');
  expect(await get('/dashboard/sales')).toMatchObject({netVnd:'28100'});
  // On the next Vietnam business day, collect debt and partial COD (gross
  // 11,000 = bank net 10,000 plus verified independent carrier-fee PC 1,000).
  time=new Date(day2+'T00:00:00+07:00').getTime();vi.setSystemTime(time);
  const receipt=await issue('/customers/'+customer+'/debt/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'10000',
    reason:'Fixture next-day POS debt',confirmed:true,allocations:[{invoiceId:invoice.id,amountVnd:'10000'}]},201);
  expect(receipt.allocations).toEqual([{invoiceId:invoice.id,amountVnd:'10000'}]);
  await issue('/delivery/cod',{requestId:randomUUID(),reference:'RECON-154-COD',confirmed:true,accountId:bank,
    rows:[{shipmentId:delivery.id,expectedVersion:5,netVnd:'10000',feeVnd:'1000'}]});
  expect(await get('/shipments/'+delivery.id)).toMatchObject({codReceivedVnd:'11000',codRemainingVnd:'10000'});
  const original=await get('/invoices/'+invoice.id);
  const returned=await issue('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'25000',confirmedSellable:true,
    reason:'Fixture next-day return',lines:[{invoiceLineId:original.lines[0].id,quantity:1}]});
  expect(returned).toMatchObject({returnValueVnd:'25000',debtOffsetVnd:'20000',refundDueVnd:'5000'});
  // Refund PC uses the database's clock (SQL now()), not the process clock.
  // Return to the real current business day before disbursement; retain all
  // accounting rows and timestamps generated by the actual posting handlers.
  vi.useRealTimers();
  expect(calendar(Date.now())).toBe(day2);
  const refund=await post('/sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:receipt.voucherId,accountId:cash,
    amountVnd:'5000',reason:'Fixture actual refund',confirmedDisbursed:true});
  const actual=(await get('/cashbook/vouchers')).items as {id:string;sourceKind:string;amountVnd:string;postedAt:string}[];
  const dated=actual.map(v=>({kind:v.sourceKind,amount:v.amountVnd,day:calendar(Date.parse(v.postedAt))}));
  expect(dated).toEqual(expect.arrayContaining([
    {kind:'POS_INVOICE',amount:'20000',day:day1},{kind:'DEPOSIT',amount:'5000',day:day1},
    {kind:'DELIVERY_INVOICE_PAYMENT',amount:'4000',day:day1},{kind:'CUSTOMER_DEBT_RECEIPT',amount:'10000',day:day2},
    {kind:'DELIVERY_COD',amount:'11000',day:day2},{kind:'DELIVERY_COD_FEE',amount:'-1000',day:day2},
    {kind:'POS_RETURN',amount:'-5000',day:day2}
  ]));
  expect(actual).toHaveLength(7);expect(actual.find(v=>v.id===refund.voucherId)?.amountVnd).toBe('-5000');
  // Sale-date: previous day is unchanged in value; today's return is -25,000.
  // Collection: today has +10,000 POS +9,900 COD merchandise -5,000 refund.
  for(const kind of ['DAILY_SALES','DAILY_GOODS','SALES_TIME','SALES_GROSS_PROFIT','GOODS_SALES']){
   expect((await report(kind,day1,day1)).totalVnd).toBe('77000');
   expect((await report(kind,day2,day2)).totalVnd).toBe('-25000');
   expect((await report(kind)).totalVnd).toBe('52000');
  }
  expect(await report('SALES_RETURNS',day1,day1)).toMatchObject({totalVnd:'0',count:0});
  const returns=await report('SALES_RETURNS');
  expect(returns).toMatchObject({totalVnd:'25000',rows:[{id:returned.id,amountVnd:'25000',values:expect.arrayContaining(['20000','5000','0'])}]});
  const daily=await report('DAILY_SALES');
  expect(daily.rows).toContainEqual(expect.objectContaining({id:delivery.invoiceId,amountVnd:'27000',values:['18000','9000','2000','1000','11000']}));
  expect(daily.rows).toContainEqual(expect.objectContaining({id:invoice.id,amountVnd:'50000',values:expect.arrayContaining(['30000','0'])}));
  const profit=await report('SALES_GROSS_PROFIT');
  expect(profit.projection.stats).toEqual(expect.arrayContaining([
   {label:'Giá vốn ròng (VND)',value:'30000.000000'},{label:'Lợi nhuận gộp (VND)',value:'22000.000000'}
  ]));
  const goods=await report('GOODS_SALES');
  expect(goods.rows).toHaveLength(1);expect(goods.rows[0]).toMatchObject({amountVnd:'52000'});
  expect(await report('DAILY_CASH',day2,day2)).toMatchObject({totalVnd:'15000'});
  expect(await report('DAILY_CASH')).toMatchObject({totalVnd:'44000'});
  expect(await get('/dashboard/sales')).toMatchObject({netVnd:'14900'});
  const chart=await get('/dashboard/revenue?period=LAST_7_DAYS&group=day');
  expect(chart.totalVnd).toBe('43000'); // 28,100 + 14,900
  const vouchers=await get('/cashbook/vouchers?from='+day1+'&to='+day2);
  expect(vouchers.totals.balanceVnd).toBe('44000'); // shipping received 2k less carrier fee 1k => +1k vs merchandise
  expect(vouchers.items.reduce((sum:bigint,v:{amountVnd:string})=>sum+BigInt(v.amountVnd),0n)).toBe(44000n);
  expect(await get('/cashbook/reconciliation')).toMatchObject({ok:true});
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand).toBe(8);
  // Snapshot ownership, re-read and export use the same real rows and RBAC.
  const snap=await report('SALES_TIME');
  expect((await call('GET','/reports/snapshots/'+snap.id,undefined,staff)).statusCode).toBe(404);
  expect((await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'csv'},staff)).statusCode).toBe(404);
  const csv=await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'csv'});
  expect(csv.statusCode,csv.body).toBe(200);
  expect(csv.body).toContain('52000');
  expect((await call('GET','/reports/snapshots/'+snap.id)).json()).toEqual(snap);
 }finally{vi.useRealTimers();}
},60000);
