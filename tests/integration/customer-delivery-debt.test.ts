import {knownCustomerDebt,customerDebtSummarySet} from '../../apps/server/src/modules/parties/customer-ledger-query.js';
import {bookingInput,createBooking,openBooking} from '../../apps/server/src/modules/booking/bookings.js';
import {bookingDepositInfo,receiveBookingDeposit} from '../../apps/server/src/modules/cashbook/booking-deposits.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='customer_delivery_debt_'+randomUUID().replaceAll('-','');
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
const stock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand;
const create=async(qty=1,fee=0):Promise<Shipment>=>post('/delivery-invoices',order(qty,fee));
const step=(to:string,expectedVersion:number,reason?:string)=>({requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason&&{reason})});
const move=(s:Shipment,to:string,v:number,reason?:string)=>post('/shipments/'+s.id+'/transitions',step(to,v,reason));
const inspect=(s:Shipment)=>get('/shipments/'+s.id);
async function delivered(qty=1,fee=0) {
  const s=await create(qty,fee);
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
  return s;
}
async function returning(qty=10) {
  const s=await create(qty,0);
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);
  await move(s,'RETURN_PENDING',4,'Không liên hệ được');await move(s,'RETURNING',5);
  return s;
}
const cashTotal=async()=> (await sql<{n:string}>`select coalesce(sum(amount_vnd),0)::text as n
  from cashbook_cash_entries where account_id=${fund}`.execute(db)).rows[0]!.n;
const cod=(rows:{shipmentId:string;expectedVersion:number;netVnd:string;feeVnd:string}[],reference=randomUUID())=>
  ({rows,reference,requestId:randomUUID(),confirmed:true,accountId:fund});
const row=(s:Shipment,netVnd:string,feeVnd='0')=>({shipmentId:s.id,expectedVersion:5,netVnd,feeVnd});


it('records expected COD at creation, verified gross not net at settlement, and never collects it again through POS',async()=>{
  const path='/customers/'+customer+'/debt';
  const pending=await create(1,5000);
  const initial=await get(path);
  expect(staffId).toBeTruthy();
  expect((await call('GET',path,undefined,staff)).statusCode).toBe(403);
  expect(initial).toMatchObject({scope:'POS_AND_DELIVERY',ledgerBalanceVnd:'35000',carrierOutstandingVnd:'35000',carrierPendingVnd:'35000',
    receivableVnd:'0',deliveryUnverified:false,deliveryInvoices:[{invoiceId:pending.invoiceId,verified:true,expectedCodVnd:'35000',confirmedGrossVnd:'0',outstandingVnd:'35000'}]});
  expect(initial.history.map((r:{kind:string;amountVnd:string})=>[r.kind,r.amountVnd])).toEqual([['DELIVERY_SALE','35000']]);
  const receipt={requestId:randomUUID(),accountId:fund,amountVnd:'1',reason:'Không thu trùng',confirmed:true};
  expect((await call('POST',path+'/receipts',receipt)).statusCode).toBe(409);
  await move(pending,'PICKING',1);await move(pending,'PICKED_UP',2);await move(pending,'IN_TRANSIT',3);await move(pending,'DELIVERED',4);
  expect(await get(path)).toMatchObject({carrierOutstandingVnd:'35000',carrierPendingVnd:'0',receivableVnd:'0'});
  const before=BigInt(await cashTotal());
  const batch=cod([row(pending,'18000','2000')]);
  const done=await post('/delivery/cod',batch);expect(await post('/delivery/cod',batch)).toEqual(done);
  expect(BigInt(await cashTotal())-before).toBe(18000n);
  const partial=await get(path);
  expect(partial).toMatchObject({ledgerBalanceVnd:'15000',carrierOutstandingVnd:'15000',carrierPendingVnd:'0',receivableVnd:'0'});
  expect(partial.history.map((r:{kind:string;amountVnd:string})=>[r.kind,r.amountVnd])).toEqual([['DELIVERY_SALE','35000'],['DELIVERY_COD','-20000']]);
  expect((await call('POST',path+'/receipts',receipt)).statusCode).toBe(409);
  await post('/delivery/cod',cod([row(pending,'15000')]));
  expect(await get(path)).toMatchObject({ledgerBalanceVnd:'0',carrierOutstandingVnd:'0',receivableVnd:'0'});
  const another=await delivered(1,0);
  // Shift only synthetic original invoice date to before the filter. Running balance must still include it.
  await sql`update delivery_invoices set created_at='2025-01-01T00:00:00Z' where id=${another.invoiceId}`.execute(db);
  await post('/delivery/cod',cod([row(another,'10000')]));
  const filtered=await get(path+'?from=2025-01-02');
  expect(filtered.history.find((r:{kind:string;amountVnd:string})=>r.kind==='DELIVERY_COD'&&r.amountVnd==='-10000').balanceVnd).toBe('20000');
});

it('records booking deposit application and release once, and cancels full debt before pickup',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-COD-PREPAY',name:'Khách cọc',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const path='/customers/'+other+'/debt';
  const cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Booking delivery cash',note:''},201)).id;
  const booking=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),customerId:other,lines:[{productId:product,unitId:unit,quantity:2,discount:{kind:'AMOUNT',value:'1000'}}],documentDiscount:{kind:'PERCENT',value:'10'}}),{canViewCustomer:true});
  await openBooking(db,actor,booking.id,false,{canViewCustomer:true});
  let info=await bookingDepositInfo(db,booking.id);
  await receiveBookingDeposit(db,actor,booking.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:cash,amountVnd:'15000',note:'Fixture deposit'});
  info=await bookingDepositInfo(db,booking.id);
  expect(await get(path)).toMatchObject({ledgerBalanceVnd:'0',carrierOutstandingVnd:'0'});
  const request={...order(2,5000),customerId:other,bookingId:booking.id,expectedBookingVersion:info.version,expectedTotalVnd:'58100'};
  const s=await post('/delivery-invoices',request);
  const applied=await get(path);
  expect(applied).toMatchObject({ledgerBalanceVnd:'43100',carrierOutstandingVnd:'43100',carrierPendingVnd:'43100',receivableVnd:'0',deliveryUnverified:false});
  expect(applied.history.map((r:{kind:string;amountVnd:string;balanceVnd:string})=>[r.kind,r.amountVnd,r.balanceVnd])).toEqual([
    ['DELIVERY_SALE','58100','58100'],['DELIVERY_DEPOSIT_APPLIED','-15000','43100']]);
  const cancel={requestId:randomUUID(),expectedVersion:1,reason:'Hủy thử trước lấy hàng',confirmed:true};
  const endpoint='/delivery-invoices/'+s.invoiceId+'/cancel';
  expect(await post(endpoint,cancel)).toEqual(await post(endpoint,cancel));
  const cancelled=await get(path);
  expect(cancelled).toMatchObject({ledgerBalanceVnd:'0',carrierOutstandingVnd:'0',deliveryUnverified:false});
  expect(cancelled.history.map((r:{kind:string;amountVnd:string})=>[r.kind,r.amountVnd])).toEqual([
    ['DELIVERY_SALE','58100'],['DELIVERY_DEPOSIT_APPLIED','-15000'],['DELIVERY_DEPOSIT_RELEASED','15000'],['DELIVERY_CANCEL','-58100']]);
  expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('15000');
  const reopened=await bookingDepositInfo(db,booking.id);
  await post('/delivery-invoices',{...request,requestId:randomUUID(),expectedBookingVersion:reopened.version});
  expect(await get(path)).toMatchObject({ledgerBalanceVnd:'43100',carrierOutstandingVnd:'43100',deliveryUnverified:false});
});

it('shows legacy in-transit return offsets without creating cash',async()=>{
  const path='/customers/'+customer+'/debt';
  const before=await get(path),money=await cashTotal(),oldStock=await stock();
  const s=await returning(2),detail=await inspect(s);
  await post('/shipments/'+s.id+'/return',{requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id:detail.lines[0].id,good:1,reason:'Thiếu một sản phẩm'}]});
  const next=await get(path);
  expect(BigInt(next.ledgerBalanceVnd)-BigInt(before.ledgerBalanceVnd)).toBe(30000n);
  expect(next.history).toEqual(expect.arrayContaining([expect.objectContaining({kind:'DELIVERY_RETURN',amountVnd:'-30000'})]));
  expect(next.deliveryInvoices).toEqual(expect.arrayContaining([expect.objectContaining({invoiceId:s.invoiceId,state:'RETURNED',outstandingVnd:'30000',verified:true})]));
  expect(await cashTotal()).toBe(money);
  expect(await stock()).toBe(oldStock-1);
});

it('does not inflate collectible POS debt from a positive pending COD balance when recording adjustments',async()=>{
  const path='/customers/'+customer+'/debt';
  const before=await get(path);
  const sale=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,cashTenderVnd:'0',
    bankVnd:'0',allowReceivable:true,confirmed:true,expectedTotalVnd:'30000',
    lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
  expect(sale.id).toBeTruthy();
  const mixed=await get(path);
  expect(mixed).toMatchObject({receivableVnd:'30000',carrierOutstandingVnd:before.carrierOutstandingVnd});
  await post(path+'/adjustments',{requestId:randomUUID(),confirmed:true,reason:'Điều chỉnh thử độc lập',
    expectedBalanceVnd:mixed.ledgerBalanceVnd,targetBalanceVnd:String(BigInt(mixed.ledgerBalanceVnd)-20000n)},201);
  expect(await get(path)).toMatchObject({receivableVnd:'10000',carrierOutstandingVnd:before.carrierOutstandingVnd});
  const receipt={requestId:randomUUID(),accountId:fund,amountVnd:'10001',reason:'Không dùng nợ COD để tăng giới hạn POS',confirmed:true};
  expect((await call('POST',path+'/receipts',receipt)).statusCode).toBe(409);
});


it('reconciles actual split prepayment, booking deposit and cancellation PC once in signed history',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-COD-PAID',name:'Khách trả trước',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const path='/customers/'+other+'/debt';
  const cash=(await sql<{id:string}>`select id from cashbook_cash_accounts where warehouse_id=${warehouse} and kind='CASH'`.execute(db)).rows[0]?.id??
    (await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Prepay cash',note:''},201)).id;
  const booking=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),customerId:other,lines:[{productId:product,unitId:unit,quantity:2}]}),{canViewCustomer:true});
  await openBooking(db,actor,booking.id,false,{canViewCustomer:true});
  const info=await bookingDepositInfo(db,booking.id);
  await receiveBookingDeposit(db,actor,booking.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:cash,amountVnd:'5000',note:'Fixture deposit'});
  const ready=await bookingDepositInfo(db,booking.id);
  const request={...order(2,5000),customerId:other,bookingId:booking.id,expectedBookingVersion:ready.version,
    payments:[{accountId:cash,amountVnd:'12000'},{accountId:fund,amountVnd:'8000'}],confirmedReceived:true};
  const s=await post('/delivery-invoices',request);expect(await post('/delivery-invoices',request)).toEqual(s);
  const initial=await get(path);
  expect(initial).toMatchObject({ledgerBalanceVnd:'40000',carrierOutstandingVnd:'40000',carrierPendingVnd:'40000',deliveryUnverified:false,
    deliveryInvoices:[{expectedCodVnd:'40000',outstandingVnd:'40000',verified:true}]});
  expect(initial.history.filter((r:{kind:string})=>r.kind==='DELIVERY_PREPAYMENT').map((r:{amountVnd:string})=>r.amountVnd).sort()).toEqual(['-12000','-8000']);
  const cancel={requestId:randomUUID(),expectedVersion:1,reason:'Hoàn trả trước khi hủy',confirmed:true,confirmedRefunded:true};
  const endpoint='/delivery-invoices/'+s.invoiceId+'/cancel';
  expect(await post(endpoint,cancel)).toEqual(await post(endpoint,cancel));
  const final=await get(path);
  expect(final).toMatchObject({ledgerBalanceVnd:'0',carrierOutstandingVnd:'0',deliveryUnverified:false,
    deliveryInvoices:[{expectedCodVnd:'40000',outstandingVnd:'0',verified:true}]});
  expect(final.history.filter((r:{kind:string})=>r.kind==='DELIVERY_PREPAYMENT_REFUND').map((r:{amountVnd:string})=>r.amountVnd).sort()).toEqual(['12000','8000']);
  expect(final.history.filter((r:{kind:string})=>r.kind==='DELIVERY_DEPOSIT_RELEASED')).toHaveLength(1);
  expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('5000');
});

it('blocks a return while COD is outstanding, then uses its full value and records actual PC as positive debt history',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-COD-FINRETURN',name:'Khách trả hàng',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const path='/customers/'+other+'/debt';
  const s=await post('/delivery-invoices',{...order(2,0),customerId:other,payments:[{accountId:fund,amountVnd:'20000'}],confirmedReceived:true});
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
  await post('/delivery/cod',cod([row(s,'25000','5000')]));
  expect(await get(path)).toMatchObject({ledgerBalanceVnd:'10000',carrierOutstandingVnd:'10000',deliveryUnverified:false});
  const returnPath='/shipments/'+s.id+'/sales-returns',options=await get('/shipments/'+s.id+'/sales-return-options');
  const input={requestId:randomUUID(),reason:'Trả hàng thử',confirmedSellable:true,expectedValueVnd:'30000',
    lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]};
  expect((await call('POST',returnPath,input)).json().code).toBe('DELIVERY_RETURN_COD_PENDING');
  expect(await get(path)).toMatchObject({ledgerBalanceVnd:'10000',carrierOutstandingVnd:'10000'});
  await post('/delivery/cod',cod([row(s,'10000')]));
  const r=await post(returnPath,input);
  expect(r).toMatchObject({returnValueVnd:'30000',debtOffsetVnd:'0',refundDueVnd:'30000'});
  const due=await get(path);
  expect(due).toMatchObject({ledgerBalanceVnd:'-30000',carrierOutstandingVnd:'0',deliveryUnverified:false,
    deliveryInvoices:[{expectedCodVnd:'40000',confirmedGrossVnd:'40000',outstandingVnd:'0',verified:true}]});
  expect(due.history).toContainEqual(expect.objectContaining({id:r.id,kind:'DELIVERY_RETURN',amountVnd:'-30000'}));
  const rp='/delivery-sales-returns/'+r.id,refundOptions=await get(rp+'/refund-options');
  const source=refundOptions.receipts.find((x:{kind:string})=>x.kind==='PREPAYMENT');
  expect(source).toMatchObject({kind:'PREPAYMENT',maxVnd:'20000'});
  const refund={requestId:randomUUID(),receiptId:source.receiptId,accountId:fund,amountVnd:'20000',reason:'Hoàn phần đã thu',confirmedDisbursed:true};
  const pc=await post(rp+'/refunds',refund);expect(await post(rp+'/refunds',refund)).toEqual(pc);
  expect((await get(path)).history).toContainEqual(expect.objectContaining({id:pc.voucherId,kind:'DELIVERY_REFUND',amountVnd:'20000',balanceVnd:'-10000'}));
  const codSource=(await get(rp+'/refund-options')).receipts.find((x:{kind:string})=>x.kind==='COD');
  await post(rp+'/refunds',{...refund,requestId:randomUUID(),receiptId:codSource.receiptId,amountVnd:'10000'});
  const final=await get(path);
  expect(final).toMatchObject({ledgerBalanceVnd:'0',carrierOutstandingVnd:'0',deliveryUnverified:false});
  expect(final.history.filter((x:{kind:string})=>x.kind==='DELIVERY_REFUND')).toHaveLength(2);
  expect(final.history.filter((x:{kind:string})=>x.kind==='DELIVERY_COD').map((x:{amountVnd:string})=>x.amountVnd).sort()).toEqual(['-10000','-30000']);
});

it('counts carrier financial return exactly once when legacy shipment_return row also exists',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-CARRIER-RETURN',name:'Khách chuyển hoàn',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const path='/customers/'+other+'/debt';
  const cash=(await sql<{id:string}>`select id from cashbook_cash_accounts where warehouse_id=${warehouse} and kind='CASH'`.execute(db)).rows[0]?.id??
    (await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Carrier deposit',note:''},201)).id;
  const booking=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),customerId:other,lines:[{productId:product,unitId:unit,quantity:1}]}),{canViewCustomer:true});
  await openBooking(db,actor,booking.id,false,{canViewCustomer:true});
  const info=await bookingDepositInfo(db,booking.id);
  await receiveBookingDeposit(db,actor,booking.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:cash,amountVnd:'25000',note:'Fixture deposit'});
  const ready=await bookingDepositInfo(db,booking.id);
  const s=await post('/delivery-invoices',{...order(1,0),customerId:other,bookingId:booking.id,expectedBookingVersion:ready.version});
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'RETURN_PENDING',4,'Fixture');await move(s,'RETURNING',5);
  const detail=await inspect(s);
  await post('/shipments/'+s.id+'/return',{requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id:detail.lines[0].id,good:1}]});
  const returns=(await get('/shipments/'+s.id+'/sales-return-options')).returns;
  expect(returns).toMatchObject([{kind:'CARRIER_RETURN',returnValueVnd:'30000',debtOffsetVnd:'5000',refundDueVnd:'25000'}]);
  const due=await get(path);
  expect(due).toMatchObject({ledgerBalanceVnd:'-25000',carrierOutstandingVnd:'0',deliveryUnverified:false});
  expect(due.history.filter((x:{kind:string})=>x.kind==='DELIVERY_RETURN')).toEqual([expect.objectContaining({id:returns[0].id,amountVnd:'-30000'})]);
  const rp='/delivery-sales-returns/'+returns[0].id,opts=await get(rp+'/refund-options');
  await post(rp+'/refunds',{requestId:randomUUID(),receiptId:opts.receipts[0].receiptId,accountId:cash,amountVnd:'25000',reason:'Hoàn cọc',confirmedDisbursed:true});
  expect(await get(path)).toMatchObject({ledgerBalanceVnd:'0',carrierOutstandingVnd:'0',deliveryUnverified:false});
});

it('grouped directory proof agrees with the exact scalar ledger for all delivery source scenarios',async()=>{
  const rows=await db.transaction().execute(async trx=>{
    await sql`set local jit=off`.execute(trx);
    return sql<{id:string;scalar:string|null;grouped:string|null}>`
      select c.id,(${knownCustomerDebt(sql`c.id`)})::text scalar,d.debt grouped from customers c
      join (${customerDebtSummarySet()}) d on d.id=c.id order by c.id
    `.execute(trx);
  });
  expect(rows.rows.length).toBeGreaterThan(1);
  expect(rows.rows.every(row=>row.scalar===row.grouped)).toBe(true);
});
