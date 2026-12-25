import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='staff_counter_'+randomUUID().replaceAll('-','');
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
const call=(method:'GET'|'POST'|'PUT'|'PATCH',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(path:string,input:object,status=200) {
  const r=await call('POST',path,input);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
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

const invoiceRights=['product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.view'];
const counterRights=[...invoiceRights,'invoice.create','invoice.payment.collect'];
const grants='/users/';
async function setRights(permissions:string[]) {
  const initial=await call('GET',grants+staffId+'/permissions');
  const result=await call('PUT',grants+staffId+'/permissions',{permissions,version:initial.json().version});
  expect(result.statusCode,result.body).toBe(200);
}
const sale=()=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
  expectedTotalVnd:'30000',cashTenderVnd:'0',bankVnd:'30000',bankAccountId:fund,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
it('enforces new counter rights and creator scope from fresh grants on the same authenticated session',async()=>{
  expect((await call('GET','/pos/options',undefined,'')).statusCode).toBe(401);
  expect((await call('GET','/pos/options',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/pos/checkout',sale(),staff)).statusCode).toBe(403);
  const other=await post('/pos/checkout',sale());
  await setRights(invoiceRights);
  expect((await call('GET','/invoices',undefined,staff)).json().total).toBe(0);
  expect((await call('GET','/invoices/'+other.id,undefined,staff)).statusCode).toBe(404);
  expect((await call('GET','/pos/options',undefined,staff)).statusCode).toBe(403);
  await setRights(counterRights);
  expect((await call('GET','/pos/options',undefined,staff)).statusCode).toBe(200);
  expect((await call('GET','/pos/items?warehouseId='+warehouse+'&q=DEL',undefined,staff)).statusCode).toBe(200);
  expect((await call('POST','/pos/checkout',{...sale(),allowReceivable:true},staff)).statusCode).toBe(403);
  expect((await call('POST','/pos/checkout',sale(),staff,'https://invalid.example')).statusCode).toBe(403);
  const full={kind:'PERCENT',value:'100'},half={kind:'AMOUNT',value:'15000'},line=sale().lines[0]!;
  expect((await call('POST','/pos/checkout',{...sale(),expectedTotalVnd:'0',bankVnd:'0',documentDiscount:full},staff)).statusCode).toBe(403);
  expect((await call('POST','/pos/checkout',{...sale(),expectedTotalVnd:'15000',bankVnd:'15000',lines:[{...line,discount:half}]},staff)).statusCode).toBe(403);
  await post('/pos/checkout',{...sale(),expectedTotalVnd:'15000',bankVnd:'15000',lines:[{...line,discount:half}]});
  const sold=await call('POST','/pos/checkout',sale(),staff);
  expect(sold.statusCode,sold.body).toBe(200);
  const invoice=sold.json();
  const adminVouchers=await call('GET','/cashbook/vouchers?accountId='+fund);
  expect(adminVouchers.statusCode).toBe(200);
  expect(adminVouchers.json().items.filter((v:{sourceId:string})=>v.sourceId===invoice.id)).toEqual([
    expect.objectContaining({sourceKind:'POS_INVOICE',accountId:fund,amountVnd:'30000',createdBy:staffId})
  ]);
  const own=await call('GET','/invoices/'+invoice.id,undefined,staff);
  expect(own.statusCode).toBe(200);
  expect(own.json()).toMatchObject({createdBy:staffId,totalVnd:'30000',receivableVnd:null});
  expect(own.body).not.toMatch(/unitCost|costVnd|unit_cost|profit/);
  expect((await call('GET','/invoices',undefined,staff)).json().items.map((r:{id:string})=>r.id)).toEqual([invoice.id]);
  expect((await call('GET','/invoices?createdBy='+actor,undefined,staff)).json().total).toBe(0);
  expect((await call('GET','/invoices?bookingCode=hidden',undefined,staff)).statusCode).toBe(403);
  for(const route of ['/cashbook/vouchers','/cashbook/accounts','/cashbook/reconciliation','/shipments','/delivery/cod','/sales-returns','/invoices/'+invoice.id+'/sales-return-options'])
    expect((await call('GET',route,undefined,staff)).statusCode,route).toBe(403);
  for(const route of ['/cashbook/vouchers','/delivery-invoices','/delivery/cod','/sales-returns'])
    expect((await call('POST',route,{},staff)).statusCode,route).toBe(403);
  await setRights([...counterRights,'invoice.view.others']);
  expect((await call('GET','/invoices',undefined,staff)).json().total).toBe(3);
  expect((await call('GET','/invoices/'+other.id,undefined,staff)).statusCode).toBe(200);
  await setRights([]);
  expect((await call('GET','/invoices/'+invoice.id,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/pos/options',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/pos/checkout',sale(),staff)).statusCode).toBe(403);
  const disabled=await createApp({...cfg,NODE_ENV:'production',ENABLED_MODULES:''},db,storage);
  try{await disabled.init();expect((await disabled.inject({url:'/api/v1/pos/options',headers:{cookie:admin}})).statusCode).toBe(404);}
  finally{await disabled.close();}
});

it('lets explicitly granted Staff create discounted booking and preserves discount on edit',async()=>{
  await setRights(['product.view','product.saleprice.view','booking.view','booking.create']);
  const created=await call('POST','/bookings',{requestId:randomUUID(),note:'Discount fixture',lines:[{productId:product,quantity:1,discount:{kind:'PERCENT',value:'10'}}],
    documentDiscount:{kind:'AMOUNT',value:'1000'}},staff);
  expect(created.statusCode,created.body).toBe(201);
  const id=created.json().id;
  const current=async()=> (await call('GET','/bookings',undefined,staff)).json().items.find((row:{id:string})=>row.id===id);
  expect(await current()).toMatchObject({lines:[{netVnd:'26000'}]});
  await setRights(['product.view','product.saleprice.view','booking.view','booking.edit']);
  const edit=await call('PATCH','/bookings/'+id,{requestId:randomUUID(),expectedVersion:(await current()).version,note:'Edited discount fixture',documentDiscount:{kind:'AMOUNT',value:'2000'},
    lines:[{productId:product,quantity:2,discount:{kind:'PERCENT',value:'20'}}]},staff);
  expect(edit.statusCode,edit.body).toBe(200);
  expect(await current()).toMatchObject({lines:[{netVnd:'46000'}]});
  await setRights(['product.view','product.saleprice.view','booking.view']);
  expect((await call('PATCH','/bookings/'+id,{requestId:randomUUID(),expectedVersion:edit.json().version,note:'Denied',lines:[{productId:product,quantity:3}]},staff)).statusCode).toBe(403);
});
