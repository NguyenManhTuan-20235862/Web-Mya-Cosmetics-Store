import {up as sellerUp,down as sellerDown} from '../../apps/server/migrations/096-seller-snapshots.js';
import {createHash,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='seller153_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5293';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,actor:string,warehouse:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;else staffId=id;
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST'|'PATCH',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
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
  db=makeDb(url.href);await migrate(db,schema);await db.transaction().execute(async trx=>{await sellerDown(trx);await sellerUp(trx);});
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3193,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'pos-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'POS104',name:'Kho POS thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201);
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201);
  unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'POS-01',barcode:'000001',name:'Son Đỏ %',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-POS-104',name:'Hồ Khánh',primary_phone:'0912345678',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:18,unitCost:'2000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const sale=(extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'10000',
  cashTenderVnd:'10000',bankVnd:'0',confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}],...extra});
const stock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand;


it('AC-EMP-31/34/37: seller snapshots, duplicate/inactive ID filters, default maker, role and metadata audit',async()=>{
 const employees=await Promise.all(['NV-SELL-A','NV-SELL-B'].map(code=>db.insertInto('employees').values({code,display_name:'Trùng tên'}).returning('id').executeTakeFirstOrThrow()));
 const [one,two]=employees.map(e=>e.id);
 const base='/invoices';
 expect((await call('GET','/sellers',undefined,'')).statusCode).toBe(401);
 expect((await call('GET','/sellers',undefined,staff)).statusCode).toBe(403);
 const grant= ['invoice.view','invoice.create','invoice.payment.collect','product.view','product.saleprice.view','customer.view','finance.revenue.view','booking.view','booking.create'];
 await db.insertInto('user_permissions').values(grant.map(permission_code=>({user_id:staffId,permission_code}))).execute();
 const choices=(await call('GET','/sellers',undefined,staff)).json();
 expect(choices.some((x:{id:string})=>x.id===actor)).toBe(false);
 expect(choices).toContainEqual(expect.objectContaining({id:staffId,active:true,code:null,isMe:true}));
 expect((await call('POST','/pos/checkout',sale({sellerId:actor}),staff)).statusCode).toBe(409);

 expect(choices.filter((x:{name:string})=>x.name==='Trùng tên').map((x:{code:string})=>x.code).sort()).toEqual(['NV-SELL-A','NV-SELL-B']);
 const a=await post('/pos/checkout',sale({sellerId:one}));
 const b=(await call('POST','/pos/checkout',sale({sellerId:two}),staff)).json();
 expect(b.id).toBeTruthy();
 const maker=await post('/pos/checkout',sale());
 expect((await call('GET',base+'/'+maker.id)).json()).toMatchObject({createdBy:actor,sellerId:actor,sellerName:'ADMIN'});
 expect((await call('GET',base+'?sellerId='+two,undefined,staff)).json()).toMatchObject({total:1,items:[{id:b.id,createdBy:staffId,sellerId:two}]});
 expect((await call('GET',base+'?sellerId='+one,undefined,staff)).json().total).toBe(0);
 const ownFallback=await call('POST','/pos/checkout',sale(),staff);
 expect(ownFallback.statusCode,ownFallback.body).toBe(200);
 expect((await call('GET','/sellers')).json()).toContainEqual(expect.objectContaining({id:staffId,active:false,code:null,isMe:false}));
 expect((await call('PATCH',base+'/'+b.id+'/seller',{sellerId:staffId,expectedSellerId:two,reason:'Fixture'})).statusCode).toBe(409);
 const body={sellerId:one,expectedSellerId:two,reason:'Chỉnh thử'};
 expect((await call('PATCH',base+'/'+b.id+'/seller',body,staff)).statusCode).toBe(403);
 expect((await call('PATCH',base+'/'+b.id+'/seller',body,'')).statusCode).toBe(401);
 expect((await call('PATCH',base+'/'+b.id+'/seller',body,admin,'https://invalid.test')).statusCode).toBe(403);
 const before=await stock();
 const changed=await call('PATCH',base+'/'+b.id+'/seller',body);
 expect(changed.statusCode,changed.body).toBe(200);
 expect((await call('GET',base+'/'+b.id)).json()).toMatchObject({createdBy:staffId,sellerId:one,sellerName:'Trùng tên'});
 expect(await stock()).toBe(before);
 expect((await db.selectFrom('audit_logs').select('id').where('entity_id','=',b.id).where('action','=','invoice.seller_changed').execute())).toHaveLength(1);
 const c=await post('/pos/checkout',sale({sellerId:two}));
 await db.updateTable('employees').set({display_name:'Tên mới',active:false}).where('id','=',two).execute();
 expect((await call('GET',base+'?sellerId='+two)).json()).toMatchObject({total:1,items:[{id:c.id,sellerName:'Trùng tên'}]});
 expect((await call('GET','/sellers')).json()).toContainEqual(expect.objectContaining({id:two,active:false,name:'Tên mới',code:'NV-SELL-B'}));
 expect((await call('POST','/pos/checkout',sale({sellerId:two}))).statusCode).toBe(409);
 expect((await call('GET',base+'/'+a.id)).json().sellerName).toBe('Trùng tên');
 const book=(await call('POST','/bookings',{requestId:randomUUID(),sellerId:one,lines:[{productId:product,quantity:1}]},staff));
 expect(book.statusCode,book.body).toBe(201);
 const booked=book.json();
 expect((await call('PATCH','/bookings/'+booked.id+'/seller',{sellerId:two,expectedSellerId:one,reason:'Không có quyền'},staff)).statusCode).toBe(403);
 expect((await call('POST','/bookings/'+booked.id+'/open',{},staff)).statusCode).toBe(200);
 const booking=(await call('GET','/bookings?sellerId='+one)).json().items.find((x:{id:string})=>x.id===booked.id);
 expect(booking).toMatchObject({sellerId:one,sellerName:'Trùng tên'});
 const converted=await post('/bookings/'+booked.id+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'10000',expectedVersion:booking.version});
 expect((await call('GET',base+'/'+converted.id)).json()).toMatchObject({sellerId:one,sellerName:'Trùng tên',createdBy:actor});
 const invoice=(await call('GET',base+'/'+a.id)).json();
 const returned=await post('/sales-returns',{requestId:randomUUID(),invoiceId:a.id,expectedValueVnd:'10000',confirmedSellable:true,reason:'Fixture return',lines:[{invoiceLineId:invoice.lines[0].id,quantity:1}]});
 expect((await call('GET','/sales-returns/'+returned.id)).json()).toMatchObject({sellerId:one,sellerName:'Trùng tên'});
 expect((await call('GET','/sales-returns?sellerId='+one)).json().total).toBe(1);
 await expect(db.transaction().execute(sellerDown)).rejects.toThrow('Seller snapshots exist');
});
it('keeps old unknown seller and delivery seller after employee deactivation without mutating money or stock',async()=>{
 const legacy=(await sql<{id:string}>`insert into bookings(code,created_by,note,request_id,input_hash) values('DH-LEGACY',${actor},'',${randomUUID()},'old') returning id`.execute(db)).rows[0]!;
 expect((await sql<{id:string|null;name:string|null}>`select seller_id as id,seller_name as name from bookings where id=${legacy.id}`.execute(db)).rows[0]).toMatchObject({id:null,name:null});
 const employee=(await db.insertInto('employees').values({display_name:'Giao hàng thử',code:'NV-SELL-DEL'}).returning('id').executeTakeFirstOrThrow()).id;
 const s=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,sellerId:employee,recipient:'Fixture',phone:'0900000000',address:'Fixture',shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
 expect((await call('GET','/shipments/'+s.id)).json()).toMatchObject({sellerId:employee,sellerName:'Giao hàng thử',state:'PENDING'});
 const before=await stock();
 await db.updateTable('employees').set({active:false,display_name:'Đã nghỉ'}).where('id','=',employee).execute();
 expect((await call('GET','/shipments?sellerId='+employee)).json()).toMatchObject({total:1,items:[{sellerId:employee,sellerName:'Giao hàng thử',state:'PENDING'}]});
 expect(await stock()).toBe(before);
 expect((await call('PATCH','/delivery-invoices/'+s.invoiceId+'/seller',{sellerId:actor,expectedSellerId:employee,reason:'Fixture'},staff)).statusCode).toBe(403);
 const changed=await call('PATCH','/delivery-invoices/'+s.invoiceId+'/seller',{sellerId:actor,expectedSellerId:employee,reason:'Fixture'});
 expect(changed.statusCode,changed.body).toBe(200);
 const detail=(await call('GET','/shipments/'+s.id)).json();
 expect(detail).toMatchObject({sellerId:actor,sellerName:'ADMIN',state:'PENDING',version:2});
 expect(await stock()).toBe(before);
 expect((await sql`select id from cashbook_cash_entries where delivery_invoice_payment_id in (select id from delivery_invoice_payments where invoice_id=${s.invoiceId})`.execute(db)).rows).toHaveLength(0);
});

it('blocks seller correction when a concurrent real return commits while correction waits for invoice lock',async()=>{
 const employee=(await db.insertInto('employees').values({display_name:'Race Seller',code:'NV-SELL-RACE'}).returning('id').executeTakeFirstOrThrow()).id;
 const invoice=await post('/pos/checkout',sale({sellerId:employee}));
 const detail=(await call('GET','/invoices/'+invoice.id)).json();
 let returning:ReturnType<typeof call>|undefined,changing:ReturnType<typeof call>|undefined;
 let returnPid:number|undefined,changeBlocked=false;
 const blockedBy=async(pid:number)=>{
   for(let attempt=0;attempt<100;attempt++){
     const {rows:[row]}=await sql<{pid:number}>`select pid from pg_stat_activity
       where datname=current_database() and ${pid}=any(pg_blocking_pids(pid)) limit 1`.execute(root);
     if(row)return row.pid;
     await delay(25);
   }
 };
 // Stall the real return after it has obtained the invoice lock, but before
 // the return row is inserted (postStock locks stock_balances).
 await db.transaction().execute(async trx=>{
   const {rows:[backend]}=await sql<{pid:number}>`select pg_backend_pid() as pid`.execute(trx);
   await sql`select product_id from stock_balances where warehouse_id=${warehouse} and product_id=${product} for update`.execute(trx);
   returning=call('POST','/sales-returns',{requestId:randomUUID(),invoiceId:invoice.id,expectedValueVnd:'10000',
     confirmedSellable:true,reason:'Concurrent actual return',lines:[{invoiceLineId:detail.lines[0].id,quantity:1}]});
   returnPid=await blockedBy(backend!.pid);
   if(returnPid){
     changing=call('PATCH','/invoices/'+invoice.id+'/seller',{sellerId:actor,expectedSellerId:employee,reason:'Concurrent correction'});
     changeBlocked=Boolean(await blockedBy(returnPid));
   }
 });
 expect(returnPid).toBeTruthy();expect(changeBlocked).toBe(true);
 const returned=await returning!;
 expect(returned.statusCode,returned.body).toBe(200);
 const changed=await changing!;
 expect(changed.statusCode,changed.body).toBe(409);
 expect(changed.json().code).toBe('SELLER_DOCUMENT_CHANGED');
 expect((await call('GET','/sales-returns/'+returned.json().id)).json()).toMatchObject({sellerId:employee,sellerName:'Race Seller'});
 expect((await db.selectFrom('audit_logs').select('id').where('entity_id','=',invoice.id).where('action','=','invoice.seller_changed').execute())).toHaveLength(0);
},15000);
