import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const schema='stage177_report_commons_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,actor:string,staff:string,warehouse:string,unit:string;
const day=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const call=(method:'GET'|'POST',path:string,data?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(data&&{payload:data})});
async function post(path:string,data:object,status=200){
 const r=await call('POST',path,data);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function session(role:'ADMIN'|'STAFF'){
 const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
 const token=randomUUID();
 await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 if(role==='ADMIN')actor=id;
 else await db.insertInto('user_permissions').values(['report.daily.view','report.daily.view.others','report.daily.money','report.daily.export','report.daily.print'].map(permission_code=>({user_id:id,permission_code}))).execute();
 return 'mya_session='+token;
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();
 url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3177,DATABASE_URL:url.href,
 OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage177-reports-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
 admin=await session('ADMIN');staff=await session('STAFF');
 warehouse=(await db.insertInto('warehouses').values({code:'R177',name:'Kho báo cáo mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
 unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
 await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt mẫu',note:''},201);
},120000);
afterAll(async()=>{
 await app?.close();storage?.destroy();await db?.destroy();
 if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const modes=['BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS','SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS'];
const report=(kind:string,extra:object={})=>post('/reports/snapshots',{report:kind,from:day(),to:day(),...extra},201);
type Fixture={product:string;customer:string;seller:string;supplier:string};
async function book(f:Fixture){return post('/bookings',{requestId:randomUUID(),customerId:f.customer,sellerId:f.seller,lines:[{productId:f.product,unitId:unit,quantity:1}]},201);}
async function sale(f:Fixture){return post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:f.customer,sellerId:f.seller,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,
 lines:[{productId:f.product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});}
async function receipt(f:Fixture){
 const d=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:f.supplier,lines:[{productId:f.product,unitId:unit,quantity:5,unitPriceMinor:'2000'}]},201);
 return post('/purchase-receipts/'+d.id+'/post',{expectedVersion:d.version,operationId:randomUUID()});
}
const reverseDay='2000-01-01';

it('177.7 common report contract: all derived modes deny invalid dates, unsupported dimensions and Staff access',async()=>{
 for(const kind of modes){
  const payload={report:kind,from:day(),to:day()};
  for(const extra of [{to:reverseDay},{salesChannelId:randomUUID()},{branchId:randomUUID()},{paymentMethod:'CASH'}])
   expect((await call('POST','/reports/snapshots',{...payload,...extra})).statusCode,kind).toBe(422);
  expect((await call('POST','/reports/snapshots',payload,staff)).statusCode,kind).toBe(403);
  expect((await call('GET','/reports/filter-options?report='+kind,undefined,staff)).statusCode,kind).toBe(403);
 }
 for(const kind of ['BOOKING_PROFIT','CUSTOMER_PAYROLL','SUPPLIER_OTHER','EMPLOYEE_PAYROLL'])
  expect((await call('POST','/reports/snapshots',{report:kind,from:day(),to:day()})).statusCode,kind).toBe(422);
 for(const extra of [{expectedFrom:day()},{expectedFrom:day(),expectedTo:reverseDay},{bookingStatuses:['CANCELLED']}])
  expect((await call('POST','/reports/snapshots',{report:'BOOKING_GOODS',from:day(),to:day(),...extra})).statusCode).toBe(422);
});

it('177.7 four groups: 21 actual sources, stable Top 10 and full frozen export, audit and business tables unchanged',async()=>{
 const fixtures:Fixture[]=[];
 for(let i=1;i<=21;i++){
  const tag='R177-'+String(i).padStart(2,'0');
  const p=await db.insertInto('products').values({sku:tag,name:tag,base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow();
  const c=await post('/customers',{requestId:randomUUID(),name:'Khách '+tag,primaryPhone:'09017700'+String(i).padStart(2,'0')},201);
  const e=await post('/employees',{requestId:randomUUID(),code:'NV-'+tag,displayName:'Nhân viên '+tag},201);
  const s=await post('/suppliers',{requestId:randomUUID(),name:i===21?'=HYPERLINK("https://example.invalid","Mẫu")':'NCC '+tag},201);
  const f={product:p.id,customer:c.id,seller:e.id,supplier:s.id};fixtures.push(f);
  await receipt(f);await book(f);await sale(f);
 }
 // Fingerprint all mutable business source tables in this disposable schema except
 // audit logs (export must append its own event); sessions are auth metadata.
 const {rows:tableRows}=await sql<{tablename:string}>`select tablename from pg_tables where schemaname=${schema} and
 (tablename ~ '^(stock_|cashbook_|sales_pos_|customer_debt_|supplier_.*debt_|purchase_receipts$|purchase_receipt_lines$|purchase_returns$|purchase_return_lines$|bookings$|booking_lines$|delivery_invoices$|shipments$|customers$|suppliers$|employees$|documents$)')
 order by tablename`.execute(db);
 const tables=tableRows.map(r=>r.tablename);
 for(const name of ['stock_balances','stock_movements','cashbook_cash_entries','sales_pos_invoices','bookings','purchase_receipts','customers','suppliers','employees'])
  expect(tables).toContain(name);
 const fingerprint=()=>Promise.all(tables.map(async table=>{
  const r=await sql<{value:string}>`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]') value from ${sql.table(table)} r`.execute(db);
  return [table,r.rows[0]?.value];
 }));
 const cases=[
  {kind:'BOOKING_GOODS',write:book,delta:10000},
  {kind:'CUSTOMER_SALES',write:sale,delta:10000},
  {kind:'SUPPLIER_PURCHASES',write:receipt,delta:10000},
  {kind:'EMPLOYEE_SALES',write:sale,delta:10000},
 ] as const;
 for(const {kind,write,delta} of cases){
  const before=await fingerprint();
  const old=await report(kind);
  const route='/reports/snapshots/'+old.id;
  expect(old).toMatchObject({count:21,pageSize:20});
  expect(old.rows).toHaveLength(20);
  const second=await call('GET',route+'?page=2');expect(second.statusCode).toBe(200);
  expect(second.json()).toMatchObject({count:21,totalVnd:old.totalVnd});
  expect(second.json().rows).toHaveLength(1);
  const all=[...old.rows,...second.json().rows] as {id:string;code:string;amountVnd:string}[];
  expect(new Set(all.map(r=>r.id)).size).toBe(21);
  expect(all.reduce((sum,r)=>sum+BigInt(r.amountVnd),0n).toString()).toBe(old.totalVnd);
  const ranked=[...all].sort((a,b)=>BigInt(a.amountVnd)>BigInt(b.amountVnd)?-1:BigInt(a.amountVnd)<BigInt(b.amountVnd)?1:a.code.localeCompare(b.code,'vi')||a.id.localeCompare(b.id)).slice(0,10);
  expect(old.top10.map((r:{id:string;amountVnd:string})=>[r.id,r.amountVnd])).toEqual(ranked.map(r=>[r.id,r.amountVnd]));
  if(kind==='BOOKING_GOODS'){
   expect(old.projection.quantityTop).toHaveLength(10);
   expect(old.projection.quantityTop.map((x:{label:string})=>x.label.split(' · ')[0])).toEqual(Array.from({length:10},(_,i)=>'R177-'+String(i+1).padStart(2,'0')));
  }
  expect((await call('GET',route,undefined,staff)).statusCode).toBe(404);
  expect((await call('POST',route+'/export',{format:'csv'},staff)).statusCode).toBe(404);
  const csv=await call('POST',route+'/export',{format:'csv'});expect(csv.statusCode).toBe(200);
  for(const row of all)expect(csv.body).toContain(row.code);
  expect(csv.body).toContain('"Tổng","21 dòng"');
  const xlsx=await call('POST',route+'/export',{format:'xlsx'});expect(xlsx.statusCode).toBe(200);
  const sheet=zipEntry(xlsx.rawPayload,'xl/worksheets/sheet1.xml');
  expect(sheet).toContain(all[20]!.code);
  if(kind==='SUPPLIER_PURCHASES'){
   expect(sheet).toContain("'=HYPERLINK");
   expect(sheet).not.toContain('<f>');
   expect(sheet).toMatch(/<c r="A\d+" t="inlineStr">/u);
  }
  expect(sheet).toMatch(new RegExp('<c r="D23"[^>]*><v>'+old.totalVnd+'</v></c>','u'));
  for(const format of ['pdf','print']){
   const out=await call('POST',route+'/export',{format,orientation:'landscape'});expect(out.statusCode,out.body).toBe(200);
   expect(out.rawPayload.subarray(0,4).toString()).toBe('%PDF');
  }
  expect(await db.selectFrom('audit_logs').select(['actor_id','entity_id','action']).where('entity_id','=',old.id).execute())
   .toEqual(Array.from({length:4},()=>({actor_id:actor,entity_id:old.id,action:'report.export'})));
  expect(await fingerprint()).toEqual(before);
  // Legitimate source write after the snapshot; reading/exporting retained rows must
  // not run the live query again. Refresh explicitly gets the new total.
  await write(fixtures[0]!);
  const after=await fingerprint();expect(after).not.toEqual(before);
  const reread=await call('GET',route);expect(reread.statusCode).toBe(200);expect(reread.json()).toEqual(old);
  expect((await call('GET',route+'?page=2')).json()).toEqual(second.json());
  const retained=await call('POST',route+'/export',{format:'csv'});expect(retained.statusCode).toBe(200);expect(retained.body).toBe(csv.body);
  expect(await fingerprint()).toEqual(after);
  const refreshed=await report(kind);
  expect(refreshed.totalVnd).toBe(String(BigInt(old.totalVnd)+BigInt(delta)));
  expect(refreshed.count).toBe(21);
  expect((await call('GET',route)).statusCode).toBe(404);
  expect(await fingerprint()).toEqual(after);
 }
 // Logout revokes the authenticated session. The only Admin is the
 // protected owner, so do not bypass the owner invariant to simulate demotion.
 const authorized=await report('SUPPLIER_PURCHASES');
 const path='/reports/snapshots/'+authorized.id;
 expect((await app.inject({method:'POST',url:'/auth/logout',headers:{cookie:admin,origin}})).statusCode).toBe(204);
 expect((await call('GET',path)).statusCode).toBe(401);
 expect((await call('POST',path+'/export',{format:'csv'})).statusCode).toBe(401);
},120000);
