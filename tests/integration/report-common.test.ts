import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='report_common154_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let staffId:string;
let admin:string,actor:string,warehouse:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;else staffId=id;
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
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
  db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'pos-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');
  warehouse=(await db.insertInto('warehouses').values({code:'POS104',name:'Kho POS thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201);
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201);
  unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'POS-01',barcode:'000001',name:'Son Đỏ %',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'30000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-POS-104',name:'Hồ Khánh',primary_phone:'0912345678',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'15000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});


it('dispatches four admin modes, keeps immutable page and export, and denies Staff',async()=>{
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const invoice=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,
  expectedTotalVnd:'30000',cashTenderVnd:'30000',bankVnd:'0',confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
 const staff=await session('STAFF');
 await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'report.daily.view'}).execute();
 const opts=await call('GET','/reports/filter-options');
 expect(opts.statusCode,opts.body).toBe(200);
 expect(opts.json()).toMatchObject({customers:[{id:customer}],sellers:[{id:actor}],creators:[{id:actor}],categories:[],truncated:false});
 const staffOpts=await call('GET','/reports/filter-options',undefined,staff);
 expect(staffOpts.statusCode,staffOpts.body).toBe(200);
 expect(staffOpts.json()).toMatchObject({customers:[],sellers:[],creators:[{id:staffId}],categories:[]});
 for(const report of ['SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','GOODS_SALES']){
   const input={report,from:day,to:day};
   expect((await call('POST','/reports/snapshots',input,staff)).statusCode).toBe(403);
   const snap=await post('/reports/snapshots',input,201);
   expect(snap).toMatchObject({coverage:'POSTED_TEST',filters:{report},totalVnd:report==='SALES_RETURNS'?'0':'30000'});
   if(report==='SALES_TIME')expect(snap.rows).toContainEqual(expect.objectContaining({source:{kind:'invoice',id:invoice.id}}));
   expect((await call('GET','/reports/snapshots/'+snap.id,undefined,staff)).statusCode).toBe(404);
   const reread=await call('GET','/reports/snapshots/'+snap.id);
   expect(reread.json()).toEqual(snap);
   expect((await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'xlsx'},staff)).statusCode).toBe(404);
   const exported=await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'xlsx'});
   expect(exported.statusCode,exported.body).toBe(200);
   expect(exported.headers['content-disposition']).toContain(report);
 }
 const named=await post('/reports/snapshots',{report:'SALES_TIME',from:day,to:day,customerId:customer,sellerIds:[actor]},201);
 const namedCsv=await call('POST','/reports/snapshots/'+named.id+'/export',{format:'csv'});
 expect(namedCsv.body).toContain('Hồ Khánh');expect(namedCsv.body).toContain('"Người bán","ADMIN"');expect(namedCsv.body).not.toContain(customer);
 expect((await call('POST','/reports/snapshots',{report:'DAILY_SALES',from:day,to:day,paymentMethod:'CASH'},staff)).statusCode).toBe(403);
});
