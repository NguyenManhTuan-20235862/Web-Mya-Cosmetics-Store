import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage167_debt_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,actor:string,warehouse:string,unit:string,product:string,customer:string,fund:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'delivery-fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  if(role==='ADMIN')actor=id;else staffId=id;
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+600000)}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(path:string,input:object,status=200) {
  const r=await call('POST',path,input);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function get(path:string,status=200) {
  const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'delivery-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'DEL110',name:'Kho thử giao hàng'}).returning('id').executeTakeFirstOrThrow()).id;
  fund=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000119',
    holder:'Fixture',name:'Ngân hàng COD thử',note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'DEL-110',name:'Hộp giao thử',base_unit_id:unit,sale_price_vnd:'30000',
    product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-DEL-110',name:'Khách giao thử',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'15000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
type Shipment={id:string;code:string;invoiceId:string;invoiceCode:string};
const order=(qty=10,fee=30000)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
  recipient:'Người nhận thử',phone:'0901000110',address:'Địa chỉ thử',shippingVnd:String(fee),expectedTotalVnd:String(qty*30000+fee),
  lines:[{productId:product,unitId:unit,quantity:qty,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
const create=async(qty=1,fee=0):Promise<Shipment>=>post('/delivery-invoices',order(qty,fee));
const step=(to:string,expectedVersion:number,reason?:string)=>({requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason&&{reason})});
const move=(s:Shipment,to:string,v:number,reason?:string)=>post('/shipments/'+s.id+'/transitions',step(to,v,reason));
const inspect=(s:Shipment)=>get('/shipments/'+s.id);
async function delivered(qty=1,fee=0) {
  const s=await create(qty,fee);
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
  return s;
}
const cod=(rows:{shipmentId:string;expectedVersion:number;netVnd:string;feeVnd:string}[],reference=randomUUID())=>
  ({rows,reference,requestId:randomUUID(),confirmed:true,accountId:fund});
const row=(s:Shipment,netVnd:string,feeVnd='0')=>({shipmentId:s.id,expectedVersion:5,netVnd,feeVnd});



it('CUS-AC029 groups all nineteen POS and delivery debt kinds without changing signed running balances, current summary or access',async()=>{
  const path='/customers/'+customer+'/debt';
  // Opening debt is an import-only source, not a payment or new sale. Construct
  // a synthetic imported record with a date before all the real API actions.
  await sql`insert into customer_debt_opening_balances(customer_id,amount_vnd,source_reference,as_of,imported_by)
    values(${customer},1000,'Synthetic opening','2000-01-01T23:59:00+07:00'::timestamptz,${actor})`.execute(db);
  const cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture cash',note:''},201)).id;
  const sale=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
    expectedTotalVnd:'60000',cashTenderVnd:'0',bankVnd:'20000',bankAccountId:fund,allowReceivable:true,
    lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
  const collect=(amountVnd:string)=>post(path+'/receipts',{requestId:randomUUID(),accountId:fund,amountVnd,confirmed:true,reason:'Fixture collection'},201);
  const receipt=await collect('20000');
  await post('/cashbook/vouchers/'+receipt.voucherId+'/void',{requestId:randomUUID(),confirmed:true,reason:'Fixture collection reversal'});
  await collect('30000');
  const line=(await get('/invoices/'+sale.id)).lines[0].id;
  const returned=await post('/sales-returns',{invoiceId:sale.id,requestId:randomUUID(),expectedValueVnd:'30000',
    confirmedSellable:true,reason:'Fixture POS return',lines:[{invoiceLineId:line,quantity:1}]});
  expect(returned).toMatchObject({debtOffsetVnd:'10000',refundDueVnd:'20000'});
  const refundSource=(await get('/sales-returns/'+returned.id+'/refund-options')).receipts.find((r:{maxVnd:string})=>BigInt(r.maxVnd)>=20000n);
  expect(refundSource).toBeDefined();
  await post('/sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:refundSource.receiptId,accountId:fund,
    amountVnd:'20000',reason:'Fixture actual POS refund',confirmedDisbursed:true});
  async function openedWithDeposit(amountVnd:string){
    const b=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,quantity:1}]},201);
    const bookingPath='/bookings/'+b.id;await post(bookingPath+'/open',{});
    const info=await get(bookingPath+'/deposits');
    await post(bookingPath+'/deposits',{requestId:randomUUID(),expectedVersion:info.version,accountId:cash,amountVnd,
      note:'Fixture booking deposit',confirmed:true},201);
    return {bookingId:b.id,path:bookingPath,version:(await get(bookingPath+'/deposits')).version};
  }
  const booking=await openedWithDeposit('5000');
  await post(booking.path+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'25000',expectedVersion:booking.version});
  const web=await openedWithDeposit('7000');
  const cancelled=await post('/delivery-invoices',{...order(1,0),bookingId:web.bookingId,expectedBookingVersion:web.version,
    payments:[{accountId:fund,amountVnd:'3000'}],confirmedReceived:true});
  await post('/delivery-invoices/'+cancelled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,
    confirmedRefunded:true,reason:'Fixture cancellation with prepayment and deposit'});
  const delivery=await delivered(2,0);
  await post('/delivery/cod',cod([row(delivery,'60000')]));
  const options=await get('/shipments/'+delivery.id+'/sales-return-options');
  const deliveryReturn=await post('/shipments/'+delivery.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture delivery return',
    expectedValueVnd:'30000',confirmedSellable:true,lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
  const deliveryRefund=(await get('/delivery-sales-returns/'+deliveryReturn.id+'/refund-options')).receipts[0];
  await post('/delivery-sales-returns/'+deliveryReturn.id+'/refunds',{requestId:randomUUID(),receiptId:deliveryRefund.receiptId,accountId:fund,
    amountVnd:'30000',reason:'Fixture actual delivery refund',confirmedDisbursed:true});
  const shortage=await delivered(1,0);
  await post('/delivery/cod',cod([row(shortage,'20000')]));
  await post('/shipments/'+shortage.id+'/carrier-shortfall',{requestId:randomUUID(),expectedVersion:(await inspect(shortage)).version,
    amountVnd:'10000',reason:'Fixture confirmed carrier debt',confirmed:true});
  const beforeAdjustment=await get(path);
  expect(beforeAdjustment).toMatchObject({ledgerBalanceVnd:'1000',openingVerified:true,carrierDebtVnd:'10000',deliveryUnverified:false});
  await post(path+'/adjustments',{requestId:randomUUID(),expectedBalanceVnd:'1000',targetBalanceVnd:'500',
    reason:'Fixture opening correction',confirmed:true},201);
  const full=await get(path);
  expect(full).toMatchObject({ledgerBalanceVnd:'500',receivableVnd:'0',carrierDebtVnd:'10000',deliveryUnverified:false});
  type Row={kind:string;amountVnd:string;balanceVnd:string;postedAt:string};
  const history=full.history as Row[];
  // Independent calculation over the actual ledger, not over filtered results.
  let running=0n;
  for(const event of history){running+=BigInt(event.amountVnd);expect(event.balanceVnd).toBe(String(running));}
  expect(running).toBe(500n);
  // Exhaustive expected classification: reversals remain with their source
  // operation, sale cancellation is not a payment, carrier debt and opening
  // are adjustments, and refunds for actual returned goods count as returns.
  const groups={
    SALE:['SALE','DELIVERY_SALE','DELIVERY_CANCEL'],
    PAYMENT:['SALE_PAYMENT','DEPOSIT_APPLIED','DEBT_RECEIPT','DEBT_RECEIPT_REVERSAL','DELIVERY_DEPOSIT_APPLIED',
      'DELIVERY_DEPOSIT_RELEASED','DELIVERY_PREPAYMENT','DELIVERY_PREPAYMENT_REFUND','DELIVERY_COD'],
    RETURN:['RETURN','REFUND','DELIVERY_RETURN','DELIVERY_REFUND'],
    ADJUSTMENT:['OPENING','ADJUSTMENT','DELIVERY_CARRIER_SHORTFALL'],
  };
  const expectedKinds=Object.values(groups).flat();
  expect(expectedKinds).toHaveLength(19);expect(new Set(expectedKinds).size).toBe(19);
  expect([...new Set(history.map(r=>r.kind))].sort()).toEqual([...expectedKinds].sort());
  for(const [kind,kinds] of Object.entries(groups)){
    expect(await get(path+'?kind='+kind)).toEqual({...full,history:history.filter(r=>kinds.includes(r.kind))});
  }
  const date='2000-01-02';
  expect(await get(path+'?kind=ADJUSTMENT&from='+date)).toEqual({...full,
    history:history.filter(r=>groups.ADJUSTMENT.includes(r.kind)&&Date.parse(r.postedAt)>=Date.parse(date+'T00:00:00+07:00'))});
  expect(await get(path+'?kind=PAYMENT&to=2000-01-01')).toEqual({...full,history:[]});
  expect((await call('GET',path+'?kind=SALE_PAYMENT')).statusCode).toBe(422);
  expect((await call('GET',path+'?kind=PAYMENT&from=2026-03-02&to=2026-03-01')).statusCode).toBe(422);
  await db.insertInto('user_permissions').values(['customer.view','customer.sensitive.view'].map(permission_code=>({user_id:staffId,permission_code}))).execute();
  expect((await call('GET',path+'?kind=PAYMENT',undefined,staff)).statusCode).toBe(403);
  expect((await call('GET',path+'?kind=INVALID',undefined,staff)).statusCode).toBe(403);
  expect((await call('GET',path+'?kind=PAYMENT',undefined,'')).statusCode).toBe(401);
  expect(await get(path)).toEqual(full);
},120000);