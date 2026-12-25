import { up as installExportPermissions, down as rollbackExportPermissions } from '../../apps/server/migrations/108-sales-export-permissions.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import { confirmLocalPos, confirmLocalPosReturn } from '../../apps/server/src/modules/sales/pos-source.js';
import { makeDb, sql, type SalesDirectory } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import type { Config } from '../../apps/server/src/platform/config.js';

const schema='listprefs163_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
const endpoint='/api/v1/sales-list-preferences/';
let root:ReturnType<typeof makeDb>, db:ReturnType<typeof makeDb>, storage:Storage, cfg:Config;
let app:Awaited<ReturnType<typeof createApp>>;
type Account={id:string;cookie:string};
let owner:Account, a:Account, b:Account, bookingA:string, bookingB:string, invoiceA:string;
let docs:Record<SalesDirectory,string>, deliveryInvoice:string;

const permissions=['booking.view','booking.create','product.view','product.saleprice.view','customer.view',
  'invoice.view','finance.revenue.view','invoice.create','invoice.payment.collect'];

async function account(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'listpref-test',subject:randomUUID(),display_name:'Synthetic '+role,role})
    .returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+600000)}).execute();
  if(role==='STAFF') await db.insertInto('user_permissions').values(permissions.map(permission_code=>({user_id:id,permission_code}))).execute();
  return {id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'PUT'|'POST',url:string,actor:Account|undefined,payload?:object,source=origin)=>app.inject({
  method,url,headers:{...(actor&&{cookie:actor.cookie}),origin:source},...(payload&&{payload}),
});
async function post(url:string,actor:Account,payload:object,status:number) {
  const result=await call('POST',url,actor,payload);
  expect(result.statusCode,result.body).toBe(status);
  return result.json();
}
const prefs=(directory:SalesDirectory,actor:Account,input?:object)=>call(input?'PUT':'GET',endpoint+directory,actor,input);
const stars=(directory:SalesDirectory,id:string,actor:Account,starred?:boolean)=>call(starred===undefined?'GET':'PUT',
  endpoint+directory+'/stars/'+id,actor,starred===undefined?undefined:{starred});

beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw new Error('Only isolated local test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);
  await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'sales',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'list-prefs-fixture',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1,LOCAL_POS_FIXTURE:'1'};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  owner=await account('ADMIN');a=await account('STAFF');b=await account('STAFF');
  const {id:customerId}=await db.insertInto('customers').values({code:'KH-PREF',name:'Khách mẫu',created_by:owner.id})
    .returning('id').executeTakeFirstOrThrow();
  const {id:warehouse}=await db.insertInto('warehouses').values({code:'PREF',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow();
  const {id:unit}=await db.insertInto('units').values({name:'Thỏi',normalized_name:'thoi'}).returning('id').executeTakeFirstOrThrow();
  const {id:product}=await db.insertInto('products').values({sku:'PREF-A',name:'Hàng thử',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow();
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:20,unitCost:'2000'}]));
  await post('/api/v1/cashbook/accounts',owner,{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ thử',note:''},201);
  const book=()=>({requestId:randomUUID(),lines:[{productId:product,unitId:unit,quantity:1}]});
  bookingA=(await post('/api/v1/bookings',a,book(),201)).id;
  bookingB=(await post('/api/v1/bookings',b,book(),201)).id;
  const line={productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'};
  invoiceA=(await post('/api/v1/pos/checkout',a,{requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'10000',
    cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line]},200)).id;
  const invoice=await confirmLocalPos(db,{environment:'test',actor:{id:owner.id,role:'ADMIN'}},
    {requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'10000',lines:[{productId:product,unitId:unit,quantity:1}]});
  const invoiceLine=(await sql<{id:string}>`select id from sales_pos_invoice_lines where invoice_id=${invoice.id}`.execute(db)).rows[0]!;
  const returned=await confirmLocalPosReturn(db,{environment:'test',actor:{id:owner.id,role:'ADMIN'}},{
    requestId:randomUUID(),invoiceId:invoice.id,refundedCashVnd:'10000',reason:'Mẫu',lines:[{invoiceLineId:invoiceLine.id,quantity:1}]});
  const shipment=await post('/api/v1/delivery-invoices',owner,{requestId:randomUUID(),warehouseId:warehouse,customerId,confirmed:true,
    recipient:'Người mẫu',phone:'0901000110',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'10000',lines:[line]},200);
  deliveryInvoice=shipment.invoiceId;
  const cash=await sql<{id:string}>`select id from cashbook_cash_entries where invoice_id=${invoice.id}`.execute(db).then(r=>r.rows[0]!);
  docs={BOOKING:bookingA,INVOICE:invoice.id,RETURN:returned.id,SHIPMENT:shipment.id,CASHBOOK:cash.id,CUSTOMER:customerId};
},120000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

it('stores each directory independently, restores defaults and strips revoked sensitive columns on the next request',async()=>{
  for(const directory of Object.keys(docs) as SalesDirectory[]){
    const initial=await prefs(directory,owner);
    expect(initial.statusCode,initial.body).toBe(200);
    const original=initial.json();
    if(directory==='SHIPMENT') expect(original.defaultColumns).toEqual(['code','invoiceCode','state','createdAt','codVnd','shippingVnd','sellerName','assigneeName']);
    if (directory === 'BOOKING' || directory === 'INVOICE' || directory === 'CASHBOOK') {
      expect(original.defaultColumns).toHaveLength({BOOKING:7,INVOICE:9,CASHBOOK:5}[directory]);
    }
    expect(original.columns.length).toBeGreaterThan(0);
    expect(original.availableColumns).not.toContain('starred');
    expect((await prefs(directory,owner,{columns:['starred']})).statusCode).toBe(422);
    expect((await prefs(directory,owner,{columns:['code']})).json().columns).toEqual(['code']);
    expect((await prefs(directory,owner)).json().columns).toEqual(['code']);
    expect((await prefs(directory,owner,{columns:['code','code']})).statusCode).toBe(422);
    expect((await prefs(directory,owner,{columns:[]})).statusCode).toBe(422);
    expect((await prefs(directory,owner,{columns:['not-a-column']})).statusCode).toBe(422);
    expect((await prefs(directory,owner,{reset:true})).json()).toEqual(original);
  }
  expect((await prefs('BOOKING',a,{columns:['code','note']})).json().columns).toEqual(['code','note']);
  expect((await prefs('BOOKING',b)).json().columns).not.toEqual(['code','note']);
  expect((await prefs('CUSTOMER',a)).json().columns).not.toEqual(['code','note']);
  expect((await prefs('CUSTOMER',a,{columns:['primaryPhone']})).statusCode).toBe(403);
  await db.insertInto('user_permissions').values({user_id:a.id,permission_code:'customer.sensitive.view'}).execute();
  expect((await prefs('CUSTOMER',a,{columns:['primaryPhone']})).json().columns).toEqual(['primaryPhone']);
  await db.deleteFrom('user_permissions').where('user_id','=',a.id).where('permission_code','=','customer.sensitive.view').execute();
  const after=(await prefs('CUSTOMER',a)).json();
  expect(after.columns.length).toBeGreaterThan(0);
  expect(after.columns).not.toContain('primaryPhone');
  expect(after.availableColumns).not.toContain('primaryPhone');
  expect((await prefs('INVOICE',a)).json().availableColumns).not.toContain('receivableVnd');
  for(const directory of ['RETURN','SHIPMENT','CASHBOOK'] as const) expect((await prefs(directory,a)).statusCode).toBe(403);
});

it('stars actual documents independently by actor and enforces owner scope even on direct requests',async()=>{
  const stock=await db.selectFrom('stock_balances').selectAll().execute();
  const money=await sql`select * from cashbook_cash_entries order by id`.execute(db).then(r=>r.rows);
  for(const directory of Object.keys(docs) as SalesDirectory[]){
    expect((await stars(directory,docs[directory],owner)).json()).toEqual({starred:false});
    const parallel=await Promise.all([stars(directory,docs[directory],owner,true),stars(directory,docs[directory],owner,true)]);
    expect(parallel.map(r=>r.statusCode)).toEqual([200,200]);
    expect((await stars(directory,docs[directory],owner)).json()).toEqual({starred:true});
  }
  expect((await stars('BOOKING',bookingA,a)).json()).toEqual({starred:false});
  expect((await stars('BOOKING',bookingA,a,true)).statusCode).toBe(200);
  expect((await stars('BOOKING',bookingB,a,true)).statusCode).toBe(404);
  expect((await stars('BOOKING',bookingA,b)).statusCode).toBe(404);
  await db.insertInto('user_permissions').values({user_id:b.id,permission_code:'booking.view.others'}).execute();
  expect((await stars('BOOKING',bookingA,b)).json()).toEqual({starred:false});
  expect((await stars('BOOKING',bookingA,b,true)).json()).toEqual({starred:true});
  await db.deleteFrom('user_permissions').where('user_id','=',b.id).where('permission_code','=','booking.view.others').execute();
  expect((await stars('BOOKING',bookingA,b)).statusCode).toBe(404);
  expect((await stars('INVOICE',invoiceA,a,true)).statusCode).toBe(200);
  expect((await stars('INVOICE',docs.INVOICE,a,true)).statusCode).toBe(404);
  await db.insertInto('user_permissions').values({user_id:a.id,permission_code:'invoice.view.others'}).execute();
  expect((await stars('INVOICE',deliveryInvoice,a,true)).statusCode).toBe(404);
  expect((await stars('INVOICE',deliveryInvoice,owner,true)).statusCode).toBe(200);
  expect((await stars('CUSTOMER',docs.CUSTOMER,a)).json()).toEqual({starred:false});
  expect((await stars('CUSTOMER',docs.CUSTOMER,a,true)).statusCode).toBe(200);
  expect((await stars('CUSTOMER',docs.CUSTOMER,b)).json()).toEqual({starred:false});
  for(const directory of ['RETURN','SHIPMENT','CASHBOOK'] as const) expect((await stars(directory,docs[directory],a,true)).statusCode).toBe(403);
  expect((await stars('BOOKING',bookingA,a,false)).json()).toEqual({starred:false});
  expect((await stars('BOOKING',bookingA,owner)).json()).toEqual({starred:true});
  expect((await stars('INVOICE',randomUUID(),owner,true)).statusCode).toBe(404);
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual(stock);
  expect(await sql`select * from cashbook_cash_entries order by id`.execute(db).then(r=>r.rows)).toEqual(money);
});

it('requires Origin on writes, denies unauthenticated/malformed requests and gates every preference endpoint when sales is off',async()=>{
  expect((await call('GET',endpoint+'CUSTOMER',undefined)).statusCode).toBe(401);
  expect((await call('PUT',endpoint+'CUSTOMER',owner,{columns:['code']},'http://outside.invalid')).statusCode).toBe(403);
  expect((await call('PUT',endpoint+'CUSTOMER/stars/'+docs.CUSTOMER,owner,{starred:true},'http://outside.invalid')).statusCode).toBe(403);
  expect((await call('PUT',endpoint+'CUSTOMER/stars/'+docs.CUSTOMER,owner,{starred:true,userId:b.id})).statusCode).toBe(422);
  expect((await call('GET',endpoint+'bad',owner)).statusCode).toBe(422);
  const off=await createApp({...cfg,ENABLED_MODULES:''},db,storage);
  try {
    await off.init();
    for(const target of ['CUSTOMER','CUSTOMER/stars/'+docs.CUSTOMER]) {
      expect((await off.inject({url:endpoint+target,headers:{cookie:owner.cookie}})).statusCode).toBe(404);
      expect((await off.inject({method:'PUT',url:endpoint+target,headers:{cookie:owner.cookie,origin},payload:{}})).statusCode).toBe(404);
    }
  } finally {await off.close();}
});

it('keeps export grants default-denied and refuses rollback of explicitly assigned grants',async()=>{
  const codes=['booking.export','invoice.export'];
  const assigned=await db.selectFrom('user_permissions').select('permission_code').where('permission_code','in',codes).execute();
  expect(assigned).toEqual([]);
  const existing=await db.selectFrom('permissions').select('code').where('code','in',codes).orderBy('code').execute();
  expect(existing.map(r=>r.code)).toEqual(codes);
  await db.insertInto('user_permissions').values({user_id:a.id,permission_code:'invoice.export'}).execute();
  await expect(db.transaction().execute(rollbackExportPermissions)).rejects.toThrow('Revoke sales export permissions explicitly before rollback');
  await db.deleteFrom('user_permissions').where('user_id','=',a.id).where('permission_code','=','invoice.export').execute();
  await db.transaction().execute(rollbackExportPermissions);
  expect(await db.selectFrom('permissions').select('code').where('code','in',codes).execute()).toEqual([]);
  await db.transaction().execute(installExportPermissions);
});
