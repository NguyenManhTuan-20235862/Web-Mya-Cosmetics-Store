import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage166_sales_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,admin:string,secondStaff:string,warehouse:string,unit:string,pack:string,customer:string,supplier:string,cash:string;
async function account(role:'ADMIN'|'STAFF'='ADMIN'){
  const {id}=await db.insertInto('users').values({issuer:'stage166',subject:randomUUID(),display_name:'Fixture',role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return {id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'POST',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
async function post(path:string,payload:object,status=200,cookie=admin){
  const r=await call('POST',path,payload,cookie);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function get(path:string){
  const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(200);return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage166-sales-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  const first=await account();actor=first.id;admin=first.cookie;const second=await account('STAFF');secondStaff=second.cookie;
  const current=await get('/users/'+second.id+'/permissions');
  const grants=await app.inject({method:'PUT',url:'/api/v1/users/'+second.id+'/permissions',headers:{cookie:admin,origin},payload:{version:current.version,
    permissions:['product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','invoice.view.others','sales_return.view','sales_return.create']}});
  expect(grants.statusCode,grants.body).toBe(200);
  warehouse=(await db.insertInto('warehouses').values({code:'S166',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
  unit=(await db.insertInto('units').values({name:'Piece',normalized_name:'piece'}).returning('id').executeTakeFirstOrThrow()).id;
  pack=(await db.insertInto('units').values({name:'Pack',normalized_name:'pack'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-S166',name:'Fixture customer',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  supplier=(await db.insertInto('suppliers').values({name:'Fixture supplier'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture cash',note:''},201)).id;
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
async function sku(code:string,price:string,quantity?:number,cost?:string){
  const id=(await db.insertInto('products').values({sku:code,name:'Fixture '+code,base_unit_id:unit,sale_price_vnd:price}).returning('id').executeTakeFirstOrThrow()).id;
  if(quantity!==undefined)await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:id,quantityBase:quantity,...(cost!==undefined&&{unitCost:cost})}]));
  return id;
}
const line=(productId:string,price:string,quantity=1,unitId=unit,factor=1)=>({productId,unitId,quantity,expectedFactor:factor,expectedUnitPriceVnd:price});
const sale=(lines:ReturnType<typeof line>[],total:string,extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,lines,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,...extra});
const receive=(invoiceId:string,invoiceLineId:string,quantity:number,value:string)=>({requestId:randomUUID(),invoiceId,expectedValueVnd:value,confirmedSellable:true,reason:'Fixture sellable return',lines:[{invoiceLineId,quantity}]});
async function state(productId:string){
  return {
    stocks:await db.selectFrom('stock_balances').selectAll().where('product_id','=',productId).execute(),
    movements:await db.selectFrom('stock_movements').select('id').where('product_id','=',productId).orderBy('id').execute(),
    invoices:await db.selectFrom('sales_pos_invoices').select('id').orderBy('id').execute(),
    returns:await db.selectFrom('sales_pos_returns').select('id').orderBy('id').execute(),
    entries:await db.selectFrom('cashbook_cash_entries').select(['id','amount_vnd']).orderBy('id').execute(),
    receivables:await db.selectFrom('sales_pos_receivables').selectAll().orderBy('invoice_id').execute()
  };
}

it('SYS-AC-01 and SYS-AC-03 reject 3 against 2 and combined base/pack demand, with no invoice movement or money',async()=>{
  const p=await sku('S166-OVER','10000',2,'4000');
  await db.insertInto('product_units').values({product_id:p,unit_id:pack,factor:2,sale_price_vnd:'20000',active:true,direct_sale:true}).execute();
  const before=await state(p);
  for(const input of [sale([line(p,'10000',3)],'30000'),sale([line(p,'10000'),line(p,'20000',1,pack,2)],'30000')]){
    const r=await call('POST','/pos/checkout',input);
    expect(r.statusCode,r.body).toBe(409);expect(r.json().code).toBe('STOCK_INSUFFICIENT');
    expect(await state(p)).toEqual(before);
  }
  const sold=await post('/pos/checkout',sale([line(p,'20000',1,pack,2)],'20000'));
  expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',p).executeTakeFirst()).toEqual({on_hand:0});
  expect(await db.selectFrom('stock_movements').select('delta').where('document_id','=',sold.id).execute()).toEqual([{delta:-2}]);
});

it('SYS-AC-06 preserves signed opening and blocks negative or costless sales; cost must come from an actual receipt',async()=>{
  const negative=await sku('S166-NEG','10000',-2,'4000'),unknown=await sku('S166-UNKNOWN','10000',2);
  expect((await get('/pos/items?warehouseId='+warehouse+'&q=S166-NEG')).items).toMatchObject([{productId:negative,onHand:-2}]);
  for(const [p,code] of [[negative,'STOCK_INSUFFICIENT'],[unknown,'STOCK_COST_UNKNOWN']] as const){
    const before=await state(p),r=await call('POST','/pos/checkout',sale([line(p,'10000')],'10000'));
    expect(r.statusCode,r.body).toBe(409);expect(r.json().code).toBe(code);expect(await state(p)).toEqual(before);
  }
  const draft=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:negative,quantity:3,unitPriceMinor:'6000'}]},201);
  await post('/purchase-receipts/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
  expect(await db.selectFrom('stock_balances').select(['on_hand','avg_cost']).where('product_id','=',negative).executeTakeFirst()).toEqual({on_hand:1,avg_cost:'6000.000000'});
  await post('/pos/checkout',sale([line(negative,'10000')],'10000'));
});

it('AC-SRET-25, 33, 39 and SYS-AC-08 keep cumulative net 100 VND, preserve purchase/sale price, and allow only one competing last-unit return',async()=>{
  const p=await sku('S166-ROUND','50');
  const draft=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:p,quantity:3,unitPriceMinor:'20'}]},201);
  await post('/purchase-receipts/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
  const prices=async()=>({
    sale:await db.selectFrom('products').select('sale_price_vnd').where('id','=',p).executeTakeFirstOrThrow(),
    last:await db.selectFrom('receipt_last_purchase_costs').selectAll().where('product_id','=',p).executeTakeFirstOrThrow()
  });
  const originalPrices=await prices();expect(originalPrices.last.cost).toBe('20.000000');
  const invoice=await post('/pos/checkout',sale([line(p,'50',3)],'100',{documentDiscount:{kind:'AMOUNT',value:'50'}}));
  const source=(await get('/invoices/'+invoice.id)).lines[0].id;
  const beforeInvalid=await state(p);
  const tooMany=await call('POST','/sales-returns',receive(invoice.id,source,4,'100'));
  expect(tooMany.statusCode).toBe(409);expect(tooMany.json().code).toBe('SALES_RETURN_EXCEEDS_SOURCE');
  const negative=await call('POST','/sales-returns',receive(invoice.id,source,-1,'0'));
  expect(negative.statusCode).toBe(422);expect(await state(p)).toEqual(beforeInvalid);
  await post('/sales-returns',receive(invoice.id,source,1,'33'));
  await post('/sales-returns',receive(invoice.id,source,1,'34'));
  const final=receive(invoice.id,source,1,'33');
  const beforeRace=await state(p);
  const a=call('POST','/sales-returns',final),b=call('POST','/sales-returns',{...final,requestId:randomUUID()},secondStaff);
  const results=await Promise.all([a,b]);
  expect(results.map(r=>r.statusCode).sort()).toEqual([200,409]);
  expect(results.find(r=>r.statusCode===409)!.json().code).toBe('SALES_RETURN_EXCEEDS_SOURCE');
  const afterRace=await state(p);expect(afterRace.movements.length).toBe(beforeRace.movements.length+1);
  expect(afterRace.returns.length).toBe(beforeRace.returns.length+1);expect(afterRace.entries).toEqual(beforeRace.entries);
  expect(afterRace.stocks[0]?.on_hand).toBe(3);expect(await prices()).toEqual(originalPrices);
  const proof=(await sql<{qty:number;net:string;costs:string[]}>`select sum(l.quantity)::int qty,sum(l.net_vnd)::text net,array_agg(m.unit_cost::text) costs
    from sales_pos_return_lines l join stock_movements m on m.document_id=l.return_id and m.line_id=l.id where l.invoice_line_id=${source}`.execute(db)).rows[0];
  expect(proof).toEqual({qty:3,net:'100',costs:['20.000000','20.000000','20.000000']});
  const refused=await call('POST','/sales-returns',receive(invoice.id,source,1,'33'));expect(refused.statusCode).toBe(409);
  expect(await state(p)).toEqual(afterRace);
});

it('AC-SRET-37 offsets 300k debt without revenue movement and subtracts the actual 100k refund once',async()=>{
  const p=await sku('S166-DEBT','100000',10,'60000');
  const baseline=await get('/dashboard/sales');
  const invoice=await post('/pos/checkout',sale([line(p,'100000',10)],'1000000',{cashTenderVnd:'700000',allowReceivable:true,customerId:customer}));
  const paid=await get('/dashboard/sales');
  expect(BigInt(paid.netVnd)-BigInt(baseline.netVnd)).toBe(700000n);
  const source=(await get('/invoices/'+invoice.id)).lines[0].id;
  expect((await get('/invoices/'+invoice.id)).receivableVnd).toBe('300000');
  const r=await post('/sales-returns',receive(invoice.id,source,4,'400000'));
  expect(r).toMatchObject({returnValueVnd:'400000',debtOffsetVnd:'300000',refundDueVnd:'100000'});
  expect((await get('/invoices/'+invoice.id)).receivableVnd).toBe('0');
  expect((await get('/dashboard/sales')).netVnd).toBe(paid.netVnd);
  expect((await sql`select id from cashbook_cash_entries where return_id=${r.id}`.execute(db)).rows).toEqual([]);
  const path='/sales-returns/'+r.id,options=await get(path+'/refund-options');
  const refund={requestId:randomUUID(),receiptId:options.receipts[0].receiptId,amountVnd:'100000',reason:'Fixture refund',confirmedDisbursed:true};
  expect(await post(path+'/refunds',refund)).toEqual(await post(path+'/refunds',refund));
  const final=await get('/dashboard/sales');
  expect(BigInt(final.netVnd)-BigInt(paid.netVnd)).toBe(-100000n);
  expect(BigInt(final.refundedVnd)-BigInt(baseline.refundedVnd)).toBe(100000n);
  expect((await sql<{amount_vnd:string}>`select amount_vnd from cashbook_cash_entries where return_id=${r.id}`.execute(db)).rows).toEqual([{amount_vnd:'-100000'}]);
});

it('AC-DEL-09 and AC-DEL-30 exclude cancelled COD and only record confirmed 100k of 429k',async()=>{
  const p=await sku('S166-DEL','399000',2,'200000');
  const create=()=>post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
    recipient:'Fixture recipient',phone:'0900000000',address:'Fixture address',shippingVnd:'30000',expectedTotalVnd:'429000',lines:[line(p,'399000')]});
  const baseline=await get('/delivery/overview');
  const cancelled=await create();
  const beforeUncollected=await state(p);
  const uncollected=await get('/shipments/'+cancelled.id);
  expect(uncollected.state).toBe('PENDING');
  const lineId=uncollected.lines[0].id;
  const carrierReturn=await call('POST','/shipments/'+cancelled.id+'/return',{requestId:randomUUID(),expectedVersion:1,confirmed:true,lines:[{id:lineId,good:1}]});
  expect(carrierReturn.statusCode,carrierReturn.body).toBe(409);expect(carrierReturn.json().code).toBe('DELIVERY_RETURN_BLOCKED');
  const customerReturn=await call('POST','/shipments/'+cancelled.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture not picked up',confirmedSellable:true,expectedValueVnd:'399000',lines:[{invoiceLineId:lineId,quantity:1}]});
  expect(customerReturn.statusCode,customerReturn.body).toBe(409);expect(customerReturn.json().code).toBe('DELIVERY_RETURN_FINANCE_UNVERIFIED');
  expect(await state(p)).toEqual(beforeUncollected);
  expect((await sql`select id from delivery_sales_returns where shipment_id=${cancelled.id}`.execute(db)).rows).toEqual([]);
  expect((await sql`select shipment_id from shipment_returns where shipment_id=${cancelled.id}`.execute(db)).rows).toEqual([]);
  expect(await get('/shipments/'+cancelled.id)).toEqual(uncollected);
  await post('/delivery-invoices/'+cancelled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Fixture cancel'});
  const overview=await get('/delivery/overview');
  expect(overview.totals.codVnd).toBe(baseline.totals.codVnd);expect(overview.totals.shippingVnd).toBe(baseline.totals.shippingVnd);
  const s=await create();
  for(const [i,to] of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'].entries())await post('/shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion:i+1,confirmed:true});
  const details=()=>get('/shipments/'+s.id);expect(await details()).toMatchObject({codReceivedVnd:'0',codRemainingVnd:'429000'});
  const payload={requestId:randomUUID(),reference:'S166-COD',accountId:cash,rows:[{shipmentId:s.id,expectedVersion:5,netVnd:'100000',feeVnd:'0'}],confirmed:true};
  expect((await call('POST','/delivery/cod',{...payload,confirmed:false})).statusCode).toBe(422);
  expect(await details()).toMatchObject({codReceivedVnd:'0',codRemainingVnd:'429000'});
  const result=await post('/delivery/cod',payload);expect(await post('/delivery/cod',payload)).toEqual(result);
  expect(await details()).toMatchObject({codReceivedVnd:'100000',codRemainingVnd:'329000'});
});
it('AC-SRET-26 and AC-SRET-32 distinguish genuinely free goods from an unproven historical source',async()=>{
  const free=await sku('S166-FREE','0',1,'2000');
  const invoice=await post('/pos/checkout',sale([line(free,'0')],'0'));
  const src=(await get('/invoices/'+invoice.id)).lines[0].id;
  const before=await state(free);
  expect(await post('/sales-returns',receive(invoice.id,src,1,'0'))).toMatchObject({returnValueVnd:'0',debtOffsetVnd:'0',refundDueVnd:'0'});
  const after=await state(free);expect(after.stocks[0]?.on_hand).toBe(1);expect(after.entries).toEqual(before.entries);

  // Deliberately incomplete legacy source: only the historical invoice/tender and item
  // snapshots survived migration. There is no original issue movement at all.
  // A real checkout cannot produce this (the stock posting is atomic).
  const p=await sku('S166-LEGACY','10000',1,'3000');
  const historical=(await db.insertInto('sales_pos_invoices').values({warehouse_id:warehouse,created_by:actor,request_id:randomUUID(),
    input_hash:'synthetic incomplete legacy',code:'HD-S166-UNPROVEN',total_vnd:'10000',completed_at:new Date(),cash_account_id:cash}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('sales_pos_tenders').values({invoice_id:historical,price_list_name:'Fixture',cash_vnd:'10000',bank_vnd:'0',change_vnd:'0'}).execute();
  const source=(await db.insertInto('sales_pos_invoice_lines').values({invoice_id:historical,product_id:p,unit_id:unit,sku:'S166-LEGACY',name:'Fixture historical SKU',
    unit_name:'Piece',unit_factor:1,quantity:1,quantity_base:1,unit_price_vnd:'10000',net_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  const initial=await state(p);
  for(const reply of [await call('GET','/invoices/'+historical+'/sales-return-options'),await call('POST','/sales-returns',receive(historical,source,1,'10000'))]){
    expect(reply.statusCode,reply.body).toBe(409);expect(reply.json().code).toBe('SALES_RETURN_SOURCE_UNVERIFIED');
  }
  expect(await state(p)).toEqual(initial);
});
it.each(['POS','DELIVERY'] as const)('ADR 0011 continues a trusted OPEN stopped-SKU booking through %s but rejects new sales',async(mode)=>{
  const p=await sku('S166-STOP-'+mode,'10000',2,'4000');
  const bookingInput={requestId:randomUUID(),customerId:customer,lines:[{productId:p,unitId:unit,quantity:1}]};
  const opened=await post('/bookings',bookingInput,201);
  await post('/bookings/'+opened.id+'/open',{});
  const draft=await post('/bookings',{...bookingInput,requestId:randomUUID()},201);
  const original=(await get('/bookings?q='+opened.code)).items[0];
  expect(original).toMatchObject({id:opened.id,status:'OPEN'});
  const target='/product-business-status/sku/'+p;
  const preview=await get(target+'?active=false');
  const stopped=await app.inject({method:'PATCH',url:'/api/v1'+target,headers:{cookie:admin,origin},payload:{version:preview.version,active:false,confirmed:true}});
  expect(stopped.statusCode,stopped.body).toBe(200);
  expect(stopped.json()).toEqual({updatedSkus:1});
  expect((await get('/pos/items?warehouseId='+warehouse+'&q=S166-STOP-'+mode)).items).toEqual([]);
  const delivery={requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
    recipient:'Fixture receiver',phone:'0900000000',address:'Fixture address',shippingVnd:'2000',expectedTotalVnd:'12000',lines:[line(p,'10000')]};
  const noWrites=await state(p);
  const noDelivery=await db.selectFrom('delivery_invoices').select('id').orderBy('id').execute();
  const blockedSale=await call('POST','/pos/checkout',sale([line(p,'10000')],'10000'));
  expect(blockedSale.statusCode,blockedSale.body).toBe(409);expect(blockedSale.json().code).toBe('POS_SKU_NOT_SELLABLE');
  const blockedDelivery=await call('POST','/delivery-invoices',delivery);
  expect(blockedDelivery.statusCode,blockedDelivery.body).toBe(409);expect(blockedDelivery.json().code).toBe('POS_SKU_NOT_SELLABLE');
  const blockedBooking=await call('POST','/bookings',{...bookingInput,requestId:randomUUID()});
  expect(blockedBooking.statusCode,blockedBooking.body).toBe(422);expect(blockedBooking.json().code).toBe('BOOKING_SKU_UNAVAILABLE');
  expect((await call('POST','/bookings/'+draft.id+'/open',{})).statusCode).toBe(409);
  const sourceLine=(await db.selectFrom('booking_lines').select('id').where('booking_id','=',opened.id).executeTakeFirstOrThrow()).id;
  const forged={...line(p,'10000'),bookingLineId:sourceLine};
  expect((await call('POST','/pos/checkout',sale([forged],'10000'))).statusCode).toBe(422);
  expect((await call('POST','/delivery-invoices',{...delivery,lines:[forged]})).statusCode).toBe(422);
  expect(await state(p)).toEqual(noWrites);
  expect(await db.selectFrom('delivery_invoices').select('id').orderBy('id').execute()).toEqual(noDelivery);

  const endpoint=mode==='POS'?'/bookings/'+opened.id+'/confirm-local-pos':'/delivery-invoices';
  const conversion=mode==='POS'?{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'10000',expectedVersion:original.version}
    :{...delivery,requestId:randomUUID(),bookingId:opened.id,expectedBookingVersion:original.version,confirmedReceived:true,payments:[{accountId:cash,amountVnd:'3000'}]};
  expect((await call('POST',endpoint,conversion,secondStaff)).statusCode).toBe(403);
  if(mode==='DELIVERY'){
    const mismatch=await call('POST',endpoint,{...conversion,lines:[line(p,'10000',2)],expectedTotalVnd:'22000'});
    expect(mismatch.statusCode).toBe(409);expect(mismatch.json().code).toBe('DELIVERY_BOOKING_CHANGED');
  }
  // Stopped-SKU continuation does not bypass inactive/non-saleable unit constraints.
  await db.updateTable('product_units').set({direct_sale:false}).where('product_id','=',p).where('unit_id','=',unit).execute();
  const inactiveUnit=await call('POST',endpoint,conversion);
  expect(inactiveUnit.statusCode).toBe(409);expect(inactiveUnit.json().code).toBe('POS_SKU_NOT_SELLABLE');
  await db.updateTable('product_units').set({direct_sale:true}).where('product_id','=',p).where('unit_id','=',unit).execute();
  expect(await state(p)).toEqual(noWrites);
  expect(await db.selectFrom('delivery_invoices').select('id').orderBy('id').execute()).toEqual(noDelivery);
  // A changed current selling price must not replace the OPEN booking price.
  await db.updateTable('products').set({sale_price_vnd:'14000'}).where('id','=',p).execute();
  const issued=await post(endpoint,conversion);
  expect(await post(endpoint,conversion)).toEqual(issued);
  const completed=(await get('/bookings?q='+opened.code)).items[0];
  expect(completed).toMatchObject({id:opened.id,status:'COMPLETED'});
  const stock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',p).executeTakeFirstOrThrow()).on_hand;
  if(mode==='POS'){
    expect(issued.amount).toBe('10000');expect(await stock()).toBe(1);
    expect((await sql`select delta from stock_movements where document_id=${issued.id}`.execute(db)).rows).toEqual([{delta:-1}]);
    expect((await sql`select amount_vnd from cashbook_cash_entries where invoice_id=${issued.id}`.execute(db)).rows).toEqual([{amount_vnd:'10000'}]);
    expect((await sql`select booking_line_id,unit_price_vnd from sales_pos_invoice_lines where invoice_id=${issued.id}`.execute(db)).rows).toEqual([{booking_line_id:sourceLine,unit_price_vnd:'10000'}]);
  }else{
    expect(await stock()).toBe(2);
    expect(await get('/shipments/'+issued.id)).toMatchObject({state:'PENDING',totalVnd:'12000',codVnd:'9000',codReceivedVnd:'0'});
    expect((await sql`select e.amount_vnd from cashbook_cash_entries e join delivery_invoice_payments p on p.id=e.delivery_invoice_payment_id where p.invoice_id=${issued.invoiceId}`.execute(db)).rows).toEqual([{amount_vnd:'3000'}]);
    expect((await sql`select unit_price_vnd from delivery_invoice_lines where invoice_id=${issued.invoiceId}`.execute(db)).rows).toEqual([{unit_price_vnd:'10000'}]);
    await post('/shipments/'+issued.id+'/transitions',{requestId:randomUUID(),expectedVersion:1,to:'PICKING',confirmed:true});
    const collect={requestId:randomUUID(),expectedVersion:2,to:'PICKED_UP',confirmed:true};
    expect(await post('/shipments/'+issued.id+'/transitions',collect)).toEqual(await post('/shipments/'+issued.id+'/transitions',collect));
    expect(await stock()).toBe(1);
    expect((await sql`select delta from stock_movements where document_id=${issued.id}`.execute(db)).rows).toEqual([{delta:-1}]);
  }
  expect((await db.selectFrom('products').select('active').where('id','=',p).executeTakeFirstOrThrow()).active).toBe(false);
  expect((await get('/pos/items?warehouseId='+warehouse+'&q=S166-STOP-'+mode)).items).toEqual([]);
});