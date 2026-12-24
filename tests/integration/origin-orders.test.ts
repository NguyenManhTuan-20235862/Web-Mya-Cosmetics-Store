import {createSign,generateKeyPairSync,randomUUID} from 'node:crypto';
import {createServer,type Server} from 'node:http';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {canonicalPhoneSql} from '../../apps/server/src/modules/parties/customer-identity.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {createDeliveryInvoice} from '../../apps/server/src/modules/delivery/create.js';
import {listBookings} from '../../apps/server/src/modules/booking/bookings.js';
import {lookupOriginOrder} from '../../apps/server/src/modules/origin-integration/orders.js';
const schema='origin157_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,server:Server;
let warehouse:string,unit:string,product:string,actor:string,client:string,admin:string,issuer:string,token:string;
const keypair=generateKeyPairSync('rsa',{modulusLength:2048});
const b64=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString('base64url');
function sign(scope:string){const now=Math.floor(Date.now()/1000);const data=b64({alg:'RS256',kid:'fixture'})+'.'+b64({iss:issuer,aud:'mya-store-integration',sub:'fixture-sub',azp:'origin-fixture',typ:'Bearer',scope,iat:now,exp:now+300});return data+'.'+createSign('RSA-SHA256').update(data).sign(keypair.privateKey).toString('base64url');}
const sender=(method:'GET'|'POST',path:string,payload?:object,key=randomUUID(),auth=token)=>app.inject({method,url:'/api/v1/integration/origin'+path,headers:{authorization:'Bearer '+auth,'idempotency-key':key},...(payload&&{payload})});
const input=(id:string,quantity=1,phone='0901234567')=>({schemaVersion:1,originOrderId:id,originOrderCode:'WEB-'+id,receiver:{name:'Fixture receiver',phone,email:'fixture@example.test',address:{line:'Fixture address',provinceCode:'01',wardCode:'00004'}},lines:[{storeProductId:product,sku:'ORIGIN-157',quantity,expectedUnitPriceVnd:'100000'}],couponCode:'TEST',discountVnd:'1000',shippingFeeVnd:'20000',prepaidVnd:'0',expectedTotalVnd:String(quantity*100000+19000)});
beforeAll(async()=>{const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Isolated test DB only');root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 server=createServer((_req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[{...keypair.publicKey.export({format:'jwk'}),kid:'fixture',use:'sig',alg:'RS256'}]}));});await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();if(!address||typeof address==='string')throw Error('Fixture JWKS address');issuer=`http://127.0.0.1:${address.port}/realms/fixture`;
 actor=(await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:'fixture-actor',display_name:'Origin fixture',role:'STAFF',active:false}).returning('id').executeTakeFirstOrThrow()).id;
 admin=(await db.insertInto('users').values({issuer:'fixture',subject:'admin',display_name:'Admin fixture',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
 client=(await db.insertInto('origin_integration_clients').values({issuer,client_id:'origin-fixture',subject:'fixture-sub',actor_id:actor,enabled:true}).returning('id').executeTakeFirstOrThrow()).id;
 warehouse=(await db.insertInto('warehouses').values({code:'ORIGIN157',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
 unit=(await db.insertInto('units').values({name:'Fixture item',normalized_name:'fixture item'}).returning('id').executeTakeFirstOrThrow()).id;
 product=(await db.insertInto('products').values({sku:'ORIGIN-157',name:'Fixture product',base_unit_id:unit,sale_price_vnd:'100000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:2,unitCost:'50000'}]));await db.updateTable('origin_integration_settings').set({warehouse_id:warehouse,enabled:true}).where('singleton','=',true).execute();
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',ORIGIN_INTEGRATION_ENABLED:'1',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:'http://localhost:5173',API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'origin-orders-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();token=sign('orders.read orders.write');
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();if(server)await new Promise<void>(r=>server.close(()=>r()));await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
it('actual machine endpoints: concurrent final available item, exact replay, same-order replay, cancellation and financial isolation',async()=>{
 const a=input('race-a',2),b=input('race-b',2),ka=randomUUID(),kb=randomUUID();const results=await Promise.all([sender('POST','/orders',a,ka),sender('POST','/orders',b,kb)]);const idx=results.findIndex(r=>r.statusCode===201);expect(results.map(r=>r.statusCode).sort(),results.map(r=>r.body).join('\n')).toEqual([201,409]);const winner=idx===0?a:b,key=idx===0?ka:kb,accepted=results[idx]!.json();expect(accepted).toMatchObject({webStatus:'PENDING_CONFIRMATION',totalVnd:'219000',version:'1',canCancel:true,prepaidVnd:'0'});expect(results[1-idx]!.json().code).toBe('STOCK_INSUFFICIENT');
 const replay=await sender('POST','/orders',winner,key);expect(replay.statusCode).toBe(200);expect(replay.json()).toEqual(accepted);const replayOther=await sender('POST','/orders',winner);expect(replayOther.statusCode).toBe(200);expect(replayOther.json()).toEqual(accepted);
 const conflict=await sender('POST','/orders',{...winner,customerNote:'other'},key);expect(conflict.statusCode).toBe(409);expect(conflict.json().code).toBe('IDEMPOTENCY_CONFLICT');
 // Rate limiter is deliberately finite; reset only this disposable fixture bucket to avoid timing dependency.
 await db.deleteFrom('origin_rate_limits').where('client_id','=',client).execute();
 const lookup=await sender('GET','/orders/'+winner.originOrderId);expect(lookup.statusCode).toBe(200);expect(lookup.json()).toMatchObject({storeBookingId:accepted.storeBookingId,version:'1'});expect(JSON.stringify(lookup.json())).not.toContain('Fixture receiver');
 const cancelKey=randomUUID();const cancel=await sender('POST','/orders/'+winner.originOrderId+'/cancel',{expectedVersion:'1',reason:'CUSTOMER_CANCELLED'},cancelKey);expect(cancel.statusCode,cancel.body).toBe(200);expect(cancel.json()).toEqual({originOrderId:winner.originOrderId,webStatus:'CANCELLED',version:'2'});expect(await lookupOriginOrder(db,client,winner.originOrderId)).toMatchObject({couponRestorable:true,canCancel:false});const again=await sender('POST','/orders/'+winner.originOrderId+'/cancel',{expectedVersion:'1',reason:'CUSTOMER_CANCELLED'},cancelKey);expect(again.json()).toEqual(cancel.json());
 expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand).toBe(2);expect(await db.selectFrom('cashbook_cash_entries').select('id').execute()).toEqual([]);
});
it('batch lookup stays inside the client scope and omits unknown orders',async()=>{
 await db.deleteFrom('origin_rate_limits').where('client_id','=',client).execute();
 const known=await db.selectFrom('origin_order_mappings').select('origin_order_id').where('client_id','=',client).execute();expect(known.length).toBeGreaterThan(0);
 const ids=known.map(r=>r.origin_order_id),found=await sender('POST','/orders/lookup',{originOrderIds:[...ids,'khong-co']});
 expect(found.statusCode,found.body).toBe(200);expect(found.json().items.map((o:{originOrderId:string})=>o.originOrderId).sort()).toEqual([...ids].sort());
 expect(found.json().items[0]).toEqual((await sender('GET','/orders/'+found.json().items[0].originOrderId)).json());expect(found.body).not.toContain('Fixture receiver');
 for(const bad of [[],[ids[0],ids[0]],Array.from({length:201},(_,i)=>'x'+i)])expect((await sender('POST','/orders/lookup',{originOrderIds:bad})).statusCode).toBe(400);
 expect((await sender('POST','/orders/lookup',{originOrderIds:ids},randomUUID(),sign('orders.write'))).statusCode).toBe(403);
});
it('phone duplicate check uses its canonical index',async()=>{
 const query=db.selectFrom('customers').select('id').where(eb=>eb.or([eb(canonicalPhoneSql('primary_phone'),'=','+84901234567'),eb(canonicalPhoneSql('secondary_phone'),'=','+84901234567')]));
 const plan=await db.transaction().execute(async trx=>{await sql`set local enable_seqscan=off`.execute(trx);const {rows}=await sql<{'QUERY PLAN':string}>`explain ${query}`.execute(trx);return rows.map(r=>r['QUERY PLAN']).join('\n');});
 expect(plan).toContain('customers_primary_phone_canonical');expect(plan).toContain('customers_secondary_phone_canonical');
});
it('ambiguous normalized phone yields true walk-in and immutable web delivery snapshot rather than a fabricated customer',async()=>{
 await db.deleteFrom('origin_rate_limits').where('client_id','=',client).execute();for(const [i,phone] of ['0908888888','+84908888888'].entries())await db.insertInto('customers').values({code:'ORIG-'+i,name:'Other profile',primary_phone:phone,created_by:admin}).execute();
 const body=input('walkin',1,'0908888888'),received=await sender('POST','/orders',body);expect(received.statusCode,received.body).toBe(201);const accepted=received.json();expect(accepted.warnings).toContain('CUSTOMER_PHONE_AMBIGUOUS');
 const listed=await listBookings(db,admin,true,{canOpen:true,canCancel:true,canCancelOthers:true,canConvert:true,canViewCustomer:true,canViewContact:true});const booking=listed.items.find(b=>b.id===accepted.storeBookingId)!;expect(booking).toMatchObject({customer:null,canConvert:false,canConvertDelivery:true});
 const row=(await sql<{receiver:{name:string;phone:string;addressLine:string}}>`select receiver_snapshot receiver from origin_order_mappings where booking_id=${booking.id}`.execute(db)).rows[0]!;
 const delivery={requestId:randomUUID(),warehouseId:warehouse,recipient:row.receiver.name,phone:row.receiver.phone,address:row.receiver.addressLine,shippingVnd:'20000',expectedTotalVnd:'119000',confirmed:true as const,bookingId:booking.id,expectedBookingVersion:booking.version,lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
 await expect(createDeliveryInvoice(db,admin,{...delivery,recipient:'Tampered'})).rejects.toMatchObject({code:'DELIVERY_BOOKING_CHANGED'});await expect(createDeliveryInvoice(db,admin,{...delivery,provinceCode:'04',wardCode:'01273'})).rejects.toMatchObject({code:'DELIVERY_BOOKING_CHANGED'});const converted=await createDeliveryInvoice(db,admin,delivery);const area=(await sql<{province:string|null;ward:string|null}>`select recipient_province_code province,recipient_ward_code ward from shipments where id=${converted.id}`.execute(db)).rows[0];expect(area).toEqual({province:'01',ward:'00004'});const projection=await lookupOriginOrder(db,client,'walkin');expect(projection).toMatchObject({webStatus:'PREPARING',canCancel:false,invoiceId:converted.invoiceId});const {rows:[invoice]}=await sql<{customer_id:string|null;cod:string}>`select customer_id,cod_vnd::text cod from delivery_invoices where id=${converted.invoiceId}`.execute(db);expect(invoice).toEqual({customer_id:null,cod:'119000'});expect(await db.selectFrom('cashbook_cash_entries').select('id').execute()).toEqual([]);
});
it('validates machine order errors without creating booking, cash, stock, or outbox effects',async()=>{
 await db.deleteFrom('origin_rate_limits').where('client_id','=',client).execute();const base=input('invalid');const before=(await db.selectFrom('origin_order_mappings').select(eb=>eb.fn.countAll<string>().as('n')).executeTakeFirstOrThrow()).n;
 for(const [patch,status,code] of [[{schemaVersion:2},400,'UNKNOWN_SCHEMA_VERSION'],[{shippingFeeVnd:null},422,'SHIPPING_FEE_REQUIRED'],[{prepaidVnd:'1'},422,'PREPAYMENT_UNVERIFIED'],[{receiver:{...base.receiver,phone:'123'}},422,'PHONE_INVALID'],[{discountVnd:'999999999999999999'},422,'AMOUNT_INVALID']] as const){const response=await sender('POST','/orders',{...base,...patch});expect(response.statusCode,response.body).toBe(status);expect(response.json().code).toBe(code);expect(response.body).not.toContain('Fixture receiver');}
 expect((await db.selectFrom('origin_order_mappings').select(eb=>eb.fn.countAll<string>().as('n')).executeTakeFirstOrThrow()).n).toBe(before);expect(await db.selectFrom('cashbook_cash_entries').select('id').execute()).toEqual([]);
});
