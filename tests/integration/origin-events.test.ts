import {randomUUID} from 'node:crypto';
import {beforeAll,afterAll,expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {bookingInput,createBooking,openBooking,cancelBooking} from '../../apps/server/src/modules/booking/bookings.js';
import {enqueueOriginEvent,relayOriginEvents} from '../../apps/server/src/modules/origin-integration/outbox.js';
import {readOriginEvents,cleanupOriginEvents} from '../../apps/server/src/modules/origin-integration/events.js';
import {createOriginOrder,cancelOriginOrder,lookupOriginOrder,orderInput} from '../../apps/server/src/modules/origin-integration/orders.js';
import {createDeliveryInvoice,deliveryInput} from '../../apps/server/src/modules/delivery/create.js';
import {transitionShipment,cancelDeliveryInvoice} from '../../apps/server/src/modules/delivery/workflow.js';
import {receiveReturn} from '../../apps/server/src/modules/delivery/settlement.js';

const url=new URL(process.env.TEST_DATABASE_URL!);
if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Isolated test database required');
const schema='origin157ev_'+randomUUID().replaceAll('-',''),root=makeDb(url.href);
url.searchParams.set('options','-csearch_path='+schema);
const db=makeDb(url.href),other=makeDb(url.href);
let actor:string,warehouse:string,unit:string,product:string,clientA:string,clientB:string;
async function client(){
 const user=await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:randomUUID(),display_name:'Origin fixture',active:false,role:'STAFF'}).returning('id').executeTakeFirstOrThrow();
 return (await db.insertInto('origin_integration_clients').values({issuer:'fixture',client_id:randomUUID(),subject:randomUUID(),actor_id:user.id,enabled:true}).returning('id').executeTakeFirstOrThrow()).id;
}
async function events(id=product){return db.selectFrom('origin_outbox').selectAll().where('aggregate_id','=',id).orderBy(sql`version`).execute();}
beforeAll(async()=>{
 await root.schema.createSchema(schema).execute();await migrate(db,schema);
 actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Fixture Admin',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
 warehouse=(await db.insertInto('warehouses').values({code:'EV157',name:'Fixture web warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
 unit=(await db.insertInto('units').values({name:'Fixture unit',normalized_name:'fixture unit'}).returning('id').executeTakeFirstOrThrow()).id;
 clientA=await client();clientB=await client();
 await db.updateTable('origin_integration_settings').set({warehouse_id:warehouse,enabled:true}).execute();
 product=(await db.insertInto('products').values({sku:'EV157',name:'Fixture web SKU',base_unit_id:unit,sale_price_vnd:'30000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
},60000);
afterAll(async()=>{await db.destroy();await other.destroy();await root.schema.dropSchema(schema).cascade().ifExists().execute();await root.destroy();},30000);

it('coalesces final product and stock state, rejects rollback and retains exact OPEN demand',async()=>{
 expect(await events()).toHaveLength(1);
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:6,unitCost:'10000'}]));
 const before=await events();
 expect(before.at(-1)?.projection).toMatchObject({stockStatus:'in',salePriceVnd:'30000',version:before.at(-1)?.version});
 await expect(db.transaction().execute(async trx=>{
  await trx.updateTable('products').set({sale_price_vnd:'31000'}).where('id','=',product).execute();
  throw Error('fixture rollback');
 })).rejects.toThrow('fixture rollback');
 expect(await events()).toHaveLength(before.length);
 await db.transaction().execute(async trx=>{
  await trx.updateTable('products').set({sale_price_vnd:'32000'}).where('id','=',product).execute();
  await trx.updateTable('products').set({name:'Final fixture name',sku:'EV157-RENAMED'}).where('id','=',product).execute();
 });
 const changed=await events();
 expect(changed).toHaveLength(before.length+1);
 expect(changed.at(-1)?.projection).toMatchObject({storeProductId:product,sku:'EV157-RENAMED',name:'Final fixture name',salePriceVnd:'32000',stockStatus:'in'});
 const booking=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),lines:[{productId:product,quantity:1}]}));
 expect(await events()).toHaveLength(changed.length);
 await openBooking(db,actor,booking.id,false);
 expect((await events()).at(-1)?.projection).toMatchObject({stockStatus:'low'});
 await cancelBooking(db,actor,booking.id,{reason:'Fixture cancel'},true,true);
 expect((await events()).at(-1)?.projection).toMatchObject({stockStatus:'in'});
 const once=await events();await cancelBooking(db,actor,booking.id,{reason:'Fixture cancel'},true,true);expect(await events()).toHaveLength(once.length);
 const deleted=(await db.insertInto('products').values({sku:'EV157-DEL',name:'Disposable fixture',base_unit_id:unit,sale_price_vnd:'1000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.deleteFrom('products').where('id','=',deleted).execute();
 expect((await events(deleted)).at(-1)).toMatchObject({event_type:'catalog.tombstone',projection:{storeProductId:deleted,sku:'EV157-DEL',active:false}});
 expect((await sql<{n:string}>`select count(*)::text n from origin_dirty_aggregates`.execute(db)).rows[0]!.n).toBe('0');
});

it('same aggregate concurrent writers produce monotonic final authoritative projection',async()=>{
 const initial=await events();
 let written!:()=>void,release!:()=>void;
 const locked=new Promise<void>(r=>{written=r;}),wait=new Promise<void>(r=>{release=r;});
 const first=db.transaction().execute(async trx=>{await trx.updateTable('products').set({name:'Concurrent final name'}).where('id','=',product).execute();written();await wait;});
 await locked;
 const second=other.transaction().execute(async trx=>{
  const bal=await trx.selectFrom('stock_balances').select('version').where('warehouse_id','=',warehouse).where('product_id','=',product).executeTakeFirstOrThrow();
  await postStock(trx,{kind:'STOCKTAKE',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:4,expectedVersion:bal.version}]);
 });
 release();await Promise.all([first,second]);
 const after=await events();expect(after).toHaveLength(initial.length+2);
 expect(after.map(e=>BigInt(e.version))).toEqual(after.map((_,i)=>BigInt(i+1)));
 expect(after.at(-1)?.projection).toMatchObject({name:'Concurrent final name',stockStatus:'low'});
});

it('published feed is scoped, stable on replay, retained prefix expires old cursors and pending is safe',async()=>{
 const orderId=randomUUID();
 await db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'order.changed',aggregateId:orderId,clientId:clientA,reason:'BOOKING_CREATED',projection:{storeBookingId:orderId,bookingCode:'WEB-FIXTURE',originOrderId:'fixture-1',webStatus:'PENDING_CONFIRMATION',subtotalVnd:'30000',discountVnd:'0',shippingFeeVnd:'0',prepaidVnd:'0',totalVnd:'30000',canCancel:true,couponRestorable:false}}));
 const visibleId=randomUUID();await db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:visibleId,reason:'SELLABILITY_CHANGED',projection:{storeProductId:visibleId,sku:'VISIBLE',active:false,deletedAt:new Date().toISOString()}}));
 for(let i=0;i<20&&(await relayOriginEvents(db,500));i++){/* drain committed batches */}
 const first=await readOriginEvents(db,clientA,{limit:1});
 const next=await readOriginEvents(db,clientA,{cursor:first.nextCursor});
 const replay=await readOriginEvents(db,clientA,{cursor:first.nextCursor});
 expect(replay.items).toEqual(next.items);
 await expect(readOriginEvents(db,clientB,{cursor:first.nextCursor})).rejects.toMatchObject({code:'RESYNC_REQUIRED'});
 const allA=await readOriginEvents(db,clientA,{limit:500}),allB=await readOriginEvents(db,clientB,{limit:500});
 expect(allA.items.some(e=>e.aggregateId===orderId)).toBe(true);expect(allB.items.some(e=>e.aggregateId===orderId)).toBe(false);
 expect(JSON.stringify(allA.items)).not.toMatch(/phone|recipient|address|unitCost|object_key|on_hand|availableBase/i);
 const pendingId=randomUUID();await db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:pendingId,reason:'SELLABILITY_CHANGED',projection:{storeProductId:pendingId,sku:'PENDING',active:false,deletedAt:new Date().toISOString()}}));
 const expired=new Date(Date.now()-31*86_400_000);
 await db.updateTable('origin_outbox').set({published_at:expired}).where('sequence','<=',String(BigInt(first.items[0]!.sequence)+1n)).execute();
 expect(await cleanupOriginEvents(db)).toBe(2);
 await expect(readOriginEvents(db,clientA,{cursor:first.nextCursor})).rejects.toMatchObject({code:'RESYNC_REQUIRED'});
 expect((await db.selectFrom('origin_outbox').select('sequence').where('aggregate_id','=',pendingId).executeTakeFirstOrThrow()).sequence).toBeNull();
 const fresh=await readOriginEvents(db,clientA,{limit:500});
 expect(fresh.items[0]?.sequence).toBe('3');
 const previous=fresh.nextCursor;
 await db.updateTable('origin_integration_settings').set({low_stock_threshold:7}).execute();
 await expect(readOriginEvents(db,clientA,{cursor:previous})).rejects.toMatchObject({code:'RESYNC_REQUIRED'});
 await db.updateTable('origin_integration_settings').set({enabled:false}).execute();
 await expect(readOriginEvents(db,clientA,{})).rejects.toMatchObject({code:'STORE_UNAVAILABLE'});
 await db.updateTable('origin_integration_settings').set({enabled:true}).execute();
});


it('emits all six web states from actual booking, delivery, pickup, return and cancel transitions',async()=>{
 // Use a fresh SKU so this test can run alone or after the catalog fixture above.
 const item=(await db.insertInto('products').values({sku:'EV157-ORDER',name:'Fixture order goods',base_unit_id:unit,sale_price_vnd:'32000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:item,quantityBase:6,unitCost:'10000'}]));
 const technical=(await db.selectFrom('origin_integration_clients').select('actor_id').where('id','=',clientA).executeTakeFirstOrThrow()).actor_id;
 const principal={clientId:clientA,actorId:technical};
 const states=new Set<string>();
 const create=async(id:string)=>{
  const r=await createOriginOrder(db,principal,randomUUID(),orderInput.parse({schemaVersion:1,originOrderId:id,originOrderCode:'WEB-'+id,receiver:{name:'Fixture private receiver',phone:'0908888888',email:'private@example.test',address:{line:'Private fixture address',provinceCode:'01',wardCode:'00004'}},lines:[{storeProductId:item,sku:'EV157-ORDER',quantity:1,expectedUnitPriceVnd:'32000'}],couponCode:'FIXTURE',discountVnd:'2000',shippingFeeVnd:'0',prepaidVnd:'0',expectedTotalVnd:'30000'}));
  expect(r.response.webStatus).toBe('PENDING_CONFIRMATION');expect(r.response.version).toBe('1');states.add(r.response.webStatus);return r.response;
 };
 const check=async(id:string,expected:string)=>{
  const projection=await lookupOriginOrder(db,clientA,id);
  expect(projection.webStatus).toBe(expected);states.add(expected);
  const rows=await events(projection.storeBookingId);
  expect(rows.at(-1)?.projection).toMatchObject({webStatus:expected,version:projection.version});
  expect(rows.map(r=>BigInt(r.version))).toEqual(rows.map((_,i)=>BigInt(i+1)));
  expect(JSON.stringify(rows.map(r=>r.projection))).not.toMatch(/private@example|Fixture private receiver|Private fixture address|0908888888/i);
  return projection;
 };
 const convert=async(order:Awaited<ReturnType<typeof create>>)=>{
  const row=await db.selectFrom('bookings').select(['version','customer_id']).where('id','=',order.storeBookingId).executeTakeFirstOrThrow();
  const {rows:[m]}=await sql<{receiver:{name:string;phone:string;addressLine:string}}>`select receiver_snapshot receiver from origin_order_mappings where booking_id=${order.storeBookingId}`.execute(db);
  return createDeliveryInvoice(db,actor,deliveryInput.parse({requestId:randomUUID(),warehouseId:warehouse,...(row.customer_id?{customerId:row.customer_id}:{}),bookingId:order.storeBookingId,expectedBookingVersion:row.version,recipient:m!.receiver.name,phone:m!.receiver.phone,address:m!.receiver.addressLine,shippingVnd:'0',expectedTotalVnd:'30000',confirmed:true,lines:[{productId:item,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'32000'}]}));
 };
 const step=async(shipmentId:string,to:'PICKING'|'PICKED_UP'|'IN_TRANSIT'|'DELIVERED'|'RETURN_PENDING'|'RETURNING')=>{
  const row=await db.selectFrom('shipments').select('version').where('id','=',shipmentId).executeTakeFirstOrThrow();
  await transitionShipment(db,actor,shipmentId,{requestId:randomUUID(),expectedVersion:row.version,confirmed:true,to,...(to==='RETURN_PENDING'?{reason:'Fixture return'}:{})});
 };
 const a=await create('event-delivered'),delivered=await convert(a);await check(a.originOrderId,'PREPARING');
 await step(delivered.id,'PICKING');await step(delivered.id,'PICKED_UP');await check(a.originOrderId,'SHIPPING');await step(delivered.id,'IN_TRANSIT');await step(delivered.id,'DELIVERED');await check(a.originOrderId,'DELIVERED');
 const b=await create('event-returned'),returned=await convert(b);await step(returned.id,'PICKING');await step(returned.id,'PICKED_UP');await step(returned.id,'IN_TRANSIT');await step(returned.id,'RETURN_PENDING');await check(b.originOrderId,'SHIPPING');await step(returned.id,'RETURNING');await check(b.originOrderId,'SHIPPING');
 const line=await db.selectFrom('delivery_invoice_lines').select('id').where('invoice_id','=',returned.invoiceId).executeTakeFirstOrThrow();
 const rv=(await db.selectFrom('shipments').select('version').where('id','=',returned.id).executeTakeFirstOrThrow()).version;
 const ret={requestId:randomUUID(),expectedVersion:rv,confirmed:true as const,lines:[{id:line.id,good:1}]};
 await receiveReturn(db,actor,returned.id,ret);const returnedState=await check(b.originOrderId,'RETURNED');expect(returnedState.couponRestorable).toBe(false);
 await receiveReturn(db,actor,returned.id,ret);expect((await check(b.originOrderId,'RETURNED')).version).toBe(returnedState.version);
 const c=await create('event-cancelled');const key=randomUUID();const cancel={expectedVersion:c.version,reason:'CUSTOMER_CANCELLED' as const};
 await cancelOriginOrder(db,principal,key,c.originOrderId,cancel);const cancelled=await check(c.originOrderId,'CANCELLED');expect(cancelled.couponRestorable).toBe(true);
 await cancelOriginOrder(db,principal,key,c.originOrderId,cancel);expect((await check(c.originOrderId,'CANCELLED')).version).toBe(cancelled.version);
 const d=await create('event-reopened'),reopened=await convert(d);await check(d.originOrderId,'PREPARING');
 await cancelDeliveryInvoice(db,actor,reopened.invoiceId,{requestId:randomUUID(),expectedVersion:1,reason:'Fixture reopens mapped booking',confirmed:true});
 const reopenedState=await check(d.originOrderId,'PENDING_CONFIRMATION');expect(reopenedState).toMatchObject({canCancel:true,couponRestorable:false});
 // ADR 0016 mục 2: đơn về Chờ xác nhận thì khách tự hủy được; đã từng có hóa đơn nên không trả lượt coupon.
 await cancelOriginOrder(db,principal,randomUUID(),d.originOrderId,{expectedVersion:reopenedState.version,reason:'CUSTOMER_CANCELLED'});
 expect((await check(d.originOrderId,'CANCELLED')).couponRestorable).toBe(false);
 const sold=await db.selectFrom('delivery_invoices').select('seller_name').where('id','=',delivered.invoiceId).executeTakeFirstOrThrow();expect(sold.seller_name).toBe('Fixture Admin');
 expect([...states].sort()).toEqual(['CANCELLED','DELIVERED','PENDING_CONFIRMATION','PREPARING','RETURNED','SHIPPING']);
});
