import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {listAdministrativeAreas} from '../../apps/server/src/modules/administrative-areas/catalog.js';
import {down as rollback} from '../../apps/server/migrations/106-sales-document-metadata.js';

const schema='metadata163_'+randomUUID().replaceAll('-','');
const origin='http://localhost:53163';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,actor:string,warehouse:string,unit:string,product:string,customer:string,fund:string,seller:string;
async function session(role:'ADMIN'|'STAFF'){
 const {id}=await db.insertInto('users').values({issuer:'metadata-fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 if(role==='ADMIN')actor=id;else staffId=id;return 'mya_session='+token;
}
const call=(method:'GET'|'POST'|'PATCH',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(path:string,input:object,status=200,cookie=admin){const r=await call('POST',path,input,cookie);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();}
async function get(path:string,status=200,cookie=admin){const r=await call('GET',path,undefined,cookie);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();}
async function patch(path:string,input:object,status=200){const r=await call('PATCH',path,input);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();}
const metadata=(kind:string,id:string)=>'/sales-documents/'+kind+'/'+id+'/metadata';
const copy=(kind:string,id:string)=>'/sales-documents/'+kind+'/'+id+'/copy-draft';
const qty=(n:number)=>[{productId:product,unitId:unit,quantity:n,expectedFactor:1,expectedUnitPriceVnd:'10000'}];
const sale=(n:number)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,sellerId:seller,confirmed:true,expectedTotalVnd:String(n*10000),cashTenderVnd:String(n*10000),bankVnd:'0',lines:qty(n)});
const snapshot=async()=> (await sql<{state:unknown}>`select jsonb_build_object(
 'cash',(select jsonb_agg(to_jsonb(e) order by e.id) from cashbook_cash_entries e),
 'stock',(select jsonb_agg(to_jsonb(s) order by s.id) from stock_movements s),
 'balances',(select jsonb_agg(to_jsonb(b) order by b.warehouse_id,b.product_id) from stock_balances b),
 'receivables',(select jsonb_agg(to_jsonb(r) order by r.invoice_id) from sales_pos_receivables r),
 'invoiceTotals',(select jsonb_agg(jsonb_build_array(i.id,i.total_vnd,i.customer_id,i.cash_account_id) order by i.id) from sales_pos_invoices i),
 'tenders',(select jsonb_agg(to_jsonb(t) order by t.invoice_id) from sales_pos_tenders t),
 'posDeposits',(select jsonb_agg(to_jsonb(a) order by a.receipt_id) from cashbook_deposit_allocations a),
 'deliveryDeposits',(select jsonb_agg(to_jsonb(a) order by a.receipt_id) from cashbook_delivery_deposit_allocations a),
 'delivery',(select jsonb_agg(jsonb_build_array(i.id,i.goods_vnd,i.shipping_vnd,i.total_vnd,i.cod_vnd,i.status) order by i.id) from delivery_invoices i),
 'booking',(select jsonb_agg(to_jsonb(b) order by b.id) from bookings b),
 'lines',(select jsonb_agg(to_jsonb(l) order by l.id) from sales_pos_invoice_lines l),
 'deliveryLines',(select jsonb_agg(to_jsonb(l) order by l.id) from delivery_invoice_lines l),
 'returns',(select jsonb_agg(to_jsonb(r) order by r.id) from sales_pos_returns r),
 'deliveryReturns',(select jsonb_agg(to_jsonb(r) order by r.id) from delivery_sales_returns r)) as state`.execute(db)).rows[0]!.state;
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 await migrate(db,schema,'105_delivery_source_snapshots');await migrate(db,schema);
 cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:53163,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'metadata-fixture',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();admin=await session('ADMIN');staff=await session('STAFF');
 warehouse=(await db.insertInto('warehouses').values({code:'META163',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
 fund=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture cash',note:''},201)).id;
 unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
 product=(await db.insertInto('products').values({sku:'META163',name:'Fixture item',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 customer=(await db.insertInto('customers').values({code:'KH-META163',name:'Fixture customer',primary_phone:'0900000000',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
 seller=(await db.insertInto('employees').values({code:'NV-META163',display_name:'Fixture seller'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'1000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

it('invoice and cash metadata: authorization, strict fields, lost update and immutable financial state',async()=>{
 const invoice=await post('/pos/checkout',sale(3));const p=metadata('POS_INVOICE',invoice.id);
 expect(await get(p)).toMatchObject({version:0,note:null,sellerId:seller,canEditSeller:true});
 const voucher=await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:fund,direction:'receipt',amountVnd:'1000',confirmed:true,note:'Original proof',counterparty:'Fixture'},201);
 const c=metadata('CASHBOOK',voucher.id);expect(await get(c)).toMatchObject({version:0,note:'Original proof'});
 const before=await snapshot();
 expect((await call('PATCH',p,{expectedVersion:0,note:'No access'},staff)).statusCode).toBe(403);
 expect((await call('PATCH',p,{expectedVersion:0,note:'No login'},'')).statusCode).toBe(401);
 expect((await call('PATCH',p,{expectedVersion:0,note:'Bad origin'},admin,'https://invalid.test')).statusCode).toBe(403);
 await patch(p,{expectedVersion:0,note:'No change',totalVnd:'1'},422);await patch(p,{expectedVersion:0,note:'No change',lines:qty(9)},422);
 const concurrent=await Promise.all([call('PATCH',p,{expectedVersion:0,note:'First'}),call('PATCH',p,{expectedVersion:0,note:'Second'})]);
 expect(concurrent.map(r=>r.statusCode).sort()).toEqual([200,409]);
 const winner=concurrent.find(r=>r.statusCode===200)!.json();expect(winner.version).toBe(1);
 expect(await get(p)).toMatchObject({version:1,note:winner.note});
 expect(await patch(p,{expectedVersion:1,sellerId:actor})).toMatchObject({version:2,note:winner.note,sellerId:actor});
 const legacy=await call('PATCH','/invoices/'+invoice.id+'/seller',{sellerId:seller,expectedSellerId:actor,reason:'Legacy CAS'});expect(legacy.statusCode).toBe(200);
 expect(await get(p)).toMatchObject({version:3,note:winner.note,sellerId:seller});
 await patch(p,{expectedVersion:2,note:'Stale after legacy seller'},409);
 expect(await patch(c,{expectedVersion:0,note:'Display note'})).toMatchObject({version:1,note:'Display note'});
 expect(await patch(c,{expectedVersion:1,note:null})).toMatchObject({version:2,note:null});
 const cashHistory=await db.selectFrom('audit_logs').select('details').where('entity_id','=',voucher.id).where('action','=','cashbook.metadata_updated').orderBy('created_at').execute();
 expect(cashHistory).toHaveLength(2);expect(cashHistory[0]!.details).toMatchObject({before:{version:0,note:'Original proof'},after:{version:1,note:'Display note'}});expect(cashHistory[1]!.details).toMatchObject({before:{version:1,note:'Display note'},after:{version:2,note:null}});
 expect(await snapshot()).toEqual(before);
 const history=(await db.selectFrom('audit_logs').select('details').where('entity_id','=',invoice.id).where('action','=','pos_invoice.metadata_updated').orderBy('created_at').execute());
 expect(history).toHaveLength(2);expect(history[0]!.details).toMatchObject({before:{version:0,note:null},after:{version:1,note:winner.note}});
 await expect(db.transaction().execute(rollback)).rejects.toThrow('Document metadata history exists');
 const disabled=await createApp({...cfg,ENABLED_MODULES:'goods'},db,storage);await disabled.init();try{expect((await disabled.inject({method:'GET',url:'/api/v1'+p,headers:{cookie:admin}})).statusCode).toBe(404);}finally{await disabled.close();}
});

it('booking and invoice copy are read-only and scope checked; return copy revalidates cap',async()=>{
 const booking=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:2}]},201);
 const invoice=await post('/pos/checkout',sale(5));const detail=await get('/invoices/'+invoice.id);
 const before=await snapshot();
 expect(await get(copy('BOOKING',booking.id))).toEqual({kind:'BOOKING',status:'DRAFT',sourceId:booking.id,customerId:customer,lines:[{productId:product,unitId:unit,quantity:2}]});
 expect(await get(copy('POS_INVOICE',invoice.id))).toEqual({kind:'INVOICE',status:'DRAFT',sourceId:invoice.id,customerId:customer,lines:[{productId:product,unitId:unit,quantity:5}]});
 expect(await snapshot()).toEqual(before);
 await get(copy('BOOKING',booking.id),403,staff);
 const grants=['booking.view','booking.create','product.view','product.saleprice.view','customer.view'];
 await db.insertInto('user_permissions').values(grants.map(permission_code=>({user_id:staffId,permission_code}))).execute();
 await get(copy('BOOKING',booking.id),404,staff);
 const own=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,quantity:1}]},201,staff);
 expect(await get(copy('BOOKING',own.id),200,staff)).toMatchObject({sourceId:own.id,customerId:customer});
 const returned=async(n:number)=>post('/sales-returns',{requestId:randomUUID(),invoiceId:invoice.id,expectedValueVnd:String(n*10000),confirmedSellable:true,reason:'Immutable return reason',lines:[{invoiceLineId:detail.lines[0].id,quantity:n}]});
 const first=await returned(2);await returned(2);
 const saved=await snapshot();
 expect(await get(copy('POS_RETURN',first.id))).toEqual({kind:'RETURN',status:'DRAFT',sourceId:first.id,invoiceId:invoice.id,customerId:customer,adjusted:true,lines:[{productId:product,unitId:unit,invoiceLineId:detail.lines[0].id,sourceQuantity:2,quantityRemaining:1,quantity:1}]});
 expect(await patch(metadata('POS_RETURN',first.id),{expectedVersion:0,note:'Return note'})).toMatchObject({version:1,note:'Return note'});
 await patch(metadata('POS_INVOICE',invoice.id),{expectedVersion:0,sellerId:actor},409);
 expect(await snapshot()).toEqual(saved);await returned(1);await get(copy('POS_RETURN',first.id),409);
});

it('shipment recipient edit is local to document, versioned across invoice and shipment, blocked after pickup; delivery-return copy caps',async()=>{
 const order=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,sellerId:seller,recipient:'Fixture',phone:'0900000001',address:'Original',shippingVnd:'0',expectedTotalVnd:'30000',confirmed:true,lines:qty(3)});
 const s=metadata('SHIPMENT',order.id),i=metadata('DELIVERY_INVOICE',order.invoiceId);
 const before=await snapshot();
 const area=listAdministrativeAreas('01').items[0]!.code;
 const edited=await patch(s,{expectedVersion:0,expectedShipmentVersion:1,recipient:{name:'Edited',phone:'0900000002',address:'Fixture address',provinceCode:'01',wardCode:area},expectedAt:'2027-01-01T12:00:00+07:00'});
 expect(edited).toMatchObject({version:1,shipmentVersion:2,recipient:{name:'Edited',provinceCode:'01',wardCode:area},expectedAt:'2027-01-01T05:00:00.000Z'});
 expect(await get(i)).toMatchObject({version:1,shipmentVersion:2});
 await patch(i,{expectedVersion:0,expectedShipmentVersion:1,sellerId:actor},409);
 expect(await patch(i,{expectedVersion:1,expectedShipmentVersion:2,sellerId:actor})).toMatchObject({version:2,shipmentVersion:3,sellerId:actor});
 expect(await get(s)).toMatchObject({version:2,shipmentVersion:3,sellerId:actor});
 expect(await snapshot()).toEqual(before);
 expect((await db.selectFrom('customers').select(['name','primary_phone']).where('id','=',customer).executeTakeFirstOrThrow())).toEqual({name:'Fixture customer',primary_phone:'0900000000'});
 const move=(to:string,v:number)=>post('/shipments/'+order.id+'/transitions',{requestId:randomUUID(),to,expectedVersion:v,confirmed:true});
 await move('PICKING',3);await move('PICKED_UP',4);
 await patch(s,{expectedVersion:2,expectedShipmentVersion:5,recipient:{name:'Blocked',phone:'0900000003',address:'Blocked',provinceCode:null,wardCode:null}},409);
 await patch(s,{expectedVersion:2,note:'After pickup'});
 await move('IN_TRANSIT',5);await move('DELIVERED',6);
 const cod=await post('/delivery/cod',{requestId:randomUUID(),accountId:fund,confirmed:true,reference:'Fixture COD',rows:[{shipmentId:order.id,expectedVersion:7,netVnd:'30000',feeVnd:'0'}]});expect(cod).toBeTruthy();
 const opts=await get('/shipments/'+order.id+'/sales-return-options');
 const ret=await post('/shipments/'+order.id+'/sales-returns',{requestId:randomUUID(),reason:'Delivery original reason',expectedValueVnd:'20000',confirmedSellable:true,lines:[{invoiceLineId:opts.lines[0].invoiceLineId,quantity:2}]});
 const saved=await snapshot();expect(await get(copy('DELIVERY_RETURN',ret.id))).toMatchObject({kind:'RETURN',invoiceId:order.invoiceId,adjusted:true,lines:[{quantity:1,sourceQuantity:2,quantityRemaining:1}]});
 expect(await patch(metadata('DELIVERY_RETURN',ret.id),{expectedVersion:0,note:'Return annotation'})).toMatchObject({version:1,note:'Return annotation'});expect(await snapshot()).toEqual(saved);
});
