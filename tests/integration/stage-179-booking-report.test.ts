import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage179_booking_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5379';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,cookie:string,warehouse:string,cash:string,unit:string,x:string,y:string,customer:string,seller:string,parent:string,child:string,mainBooking:string,priceList:string;
const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const next=new Date(Date.now()+7*3600000+8*86400000).toISOString().slice(0,10);
const expectedAt=next+'T10:00:00+07:00';
const call=(method:'GET'|'POST'|'PATCH',url:string,payload?:object)=>app.inject({method,url:'/api/v1'+url,headers:{cookie,origin},...(payload&&{payload})});
async function post(url:string,payload:object,status=200){const r=await call('POST',url,payload);expect(r.statusCode,r.body).toBe(status);return r.json();}
async function get(url:string){const r=await call('GET',url);expect(r.statusCode,r.body).toBe(200);return r.json();}
const report=(filter:object={})=>post('/reports/snapshots',{report:'BOOKING_GOODS',from:day,to:day,...filter},201);
const line=(productId:string,quantity=1)=>({productId,unitId:unit,quantity});
const booking=(extra:object)=>post('/bookings',{requestId:randomUUID(),...extra},201);
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3379,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage179-booking-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin 179',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();cookie='mya_session='+token;
  await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+1800000)}).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'R179',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  parent=(await db.insertInto('categories').values({name:'Nhóm cha mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  child=(await db.insertInto('categories').values({name:'Nhóm con mẫu',parent_id:parent}).returning('id').executeTakeFirstOrThrow()).id;
  const product=async(sku:string,price:string,categoryId:string|null)=>{
    const id=(await db.insertInto('products').values({sku,name:sku+' hàng mẫu',base_unit_id:unit,sale_price_vnd:price,category_id:categoryId}).returning('id').executeTakeFirstOrThrow()).id;
    await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:20,unitCost:'1000'}]));
    return id;
  };
  x=await product('R179-X','200000',child);y=await product('R179-Y','300000',null);
  customer=(await post('/customers',{requestId:randomUUID(),name:'Khách Mẫu 179',primaryPhone:'0901790001'},201)).id;
  const e=await post('/employees',{requestId:randomUUID(),code:'NV-179-BOOK',displayName:'Nhân viên đặt mẫu'},201);seller=e.id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
  priceList=(await db.insertInto('sale_price_lists').values({name:'Bảng giá mẫu 179',active:true,starts_at:new Date(Date.now()-86400000),ends_at:new Date(Date.now()+86400000),created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('sale_price_overrides').values([{price_list_id:priceList,product_id:x,unit_id:unit,price_vnd:'200000'},{price_list_id:priceList,product_id:y,unit_id:unit,price_vnd:'300000'}]).execute();
  const saved=await booking({customerId:customer,sellerId:seller,priceListId:priceList,expectedAt,lines:[line(x),line(y)]});mainBooking=saved.id;
  await post('/bookings/'+mainBooking+'/open',{});
  const beforeDeposit=await get('/bookings/'+mainBooking+'/deposits');
  await post('/bookings/'+mainBooking+'/deposits',{requestId:randomUUID(),expectedVersion:beforeDeposit.version,accountId:cash,amountVnd:'100000',confirmed:true,note:'Cọc mẫu'},201);
  await booking({lines:[line(y)]}); // walk-in, null expected date, DRAFT.
  const canceled=await booking({customerId:customer,sellerId:seller,lines:[line(x,3)]});
  await post('/bookings/'+canceled.id+'/cancel',{reason:'Hủy mẫu'});
  await post('/employees/'+seller+'/status',{requestId:randomUUID(),expectedVersion:e.version,status:'INACTIVE'});
  // Current catalogue changes after the immutable booking is saved.
  await db.updateTable('sale_price_overrides').set({price_vnd:'700000'}).where('price_list_id','=',priceList).where('product_id','=',x).execute();
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

it('179.2 AC-RBOOK-07/08/09/10/13/15/35/36: stored X 200000 Y 300000, 100000 real deposit, future expected date, canceled and inactive historical seller',async()=>{
  const before=await get('/bookings/'+mainBooking+'/deposits');expect(before.availableVnd).toBe('100000');
  const saved=(await get('/bookings?id='+mainBooking)).items[0];expect(saved).toMatchObject({status:'OPEN',priceListId:priceList,sellerId:seller});
  expect(await db.selectFrom('bookings').select(['seller_id','created_by']).where('id','=',mainBooking).executeTakeFirstOrThrow()).toEqual({seller_id:seller,created_by:actor});
  const source=await report({customerId:customer});
  expect(source).toMatchObject({count:2,totalVnd:'500000',rows:[{code:'R179-Y',amountVnd:'300000'},{code:'R179-X',amountVnd:'200000'}]});
  expect(await report({customerId:customer,sku:'R179-X'})).toMatchObject({count:1,totalVnd:'200000',rows:[{code:'R179-X',values:['Chai','1']}]});
  expect(await report({sellerIds:[seller]})).toMatchObject({count:2,totalVnd:'500000'});
  expect(await report({bookingStatuses:['OPEN']})).toMatchObject({count:2,totalVnd:'500000'});
  expect(await report({bookingStatuses:['DRAFT']})).toMatchObject({count:1,totalVnd:'300000'});
  expect(await report()).toMatchObject({count:2,totalVnd:'800000'});
  expect(await report({expectedFrom:next,expectedTo:next})).toMatchObject({count:2,totalVnd:'500000'});
  expect(await report({expectedFrom:day,expectedTo:day})).toMatchObject({count:0,totalVnd:'0'});
  expect(await report({customerWalkIn:true})).toMatchObject({count:1,totalVnd:'300000',rows:[{code:'R179-Y'}]});
  expect(await report({categoryIds:[parent]})).toMatchObject({count:1,totalVnd:'200000'});
  expect(await report({categoryIds:[parent,child]})).toMatchObject({count:1,totalVnd:'200000'});
  expect((await get('/reports/filter-options?report=BOOKING_GOODS')).sellers).toContainEqual(expect.objectContaining({id:seller}));
  expect(await get('/bookings/'+mainBooking+'/deposits')).toEqual(before);
  expect(await report({customerId:customer})).toMatchObject({projection:{stats:expect.arrayContaining([{label:'SL đặt · Chai',value:'2'}]),quantityTop:expect.anything()}});
});
it('179.2 AC-RBOOK-32/36: allocating the same actual deposit to delivery keeps booking amount and quantity; report does not create money',async()=>{
  const current=(await get('/bookings?id='+mainBooking)).items[0];
  const before=await report({customerId:customer});
  const delivery=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,bookingId:mainBooking,expectedBookingVersion:current.version,
    recipient:'Khách mẫu',phone:'0901790001',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'500000',confirmed:true,
    lines:current.lines.map((l:{id:string;productId:string;unitId:string;quantity:number;unitFactor:number;unitPriceVnd:string})=>({bookingLineId:l.id,productId:l.productId,unitId:l.unitId,quantity:l.quantity,expectedFactor:l.unitFactor,expectedUnitPriceVnd:l.unitPriceVnd}))});
  expect(await db.selectFrom('delivery_invoices').select(['deposit_vnd','total_vnd','cod_vnd']).where('id','=',delivery.invoiceId).executeTakeFirstOrThrow()).toEqual({deposit_vnd:'100000',total_vnd:'500000',cod_vnd:'400000'});
  expect((await get('/bookings/'+mainBooking+'/deposits')).availableVnd).toBe('0');
  const cashBefore=await db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute();
  const after=await report({customerId:customer,bookingStatuses:['COMPLETED']});
  expect(after.totalVnd).toBe(before.totalVnd);expect(after.rows).toEqual(before.rows);
  expect(await report({customerId:customer,sku:'R179-X'})).toMatchObject({count:1,totalVnd:'200000'});
  expect(await db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute()).toEqual(cashBefore);
});
it('179.2 AC-RBOOK-19: one SKU booked as Chai and Hộp stays two rows with separate quantities, no mixed total',async()=>{
  const box=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({product_id:y,unit_id:box,factor:5,direct_sale:true,sale_price_vnd:'1500000'}).execute();
  const buyer=(await post('/customers',{requestId:randomUUID(),name:'Khách hai đơn vị'},201)).id;
  await booking({customerId:buyer,lines:[{clientLineId:randomUUID(),...line(y,3)},{clientLineId:randomUUID(),productId:y,unitId:box,quantity:2}]});
  const snap=await report({customerId:buyer});
  expect(snap).toMatchObject({count:2,totalVnd:'3900000'});
  expect(snap.rows.map((r:{code:string;values:string[]})=>[r.code,...r.values]).sort()).toEqual([['R179-Y','Chai','3'],['R179-Y','Hộp','2']]);
  const quantities=snap.projection.stats.filter((s:{label:string})=>s.label.startsWith('SL đặt'));
  expect(quantities).toHaveLength(2);
  expect(quantities).toEqual(expect.arrayContaining([{label:'SL đặt · Chai',value:'3'},{label:'SL đặt · Hộp',value:'2'}]));
  expect(snap.projection.quantityTop.map((q:{unit:string;quantity:string})=>[q.unit,q.quantity]).sort()).toEqual([['Chai','3'],['Hộp','2']]);
});
