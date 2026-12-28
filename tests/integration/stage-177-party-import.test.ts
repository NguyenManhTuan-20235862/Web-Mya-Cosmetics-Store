import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {partyImportHeaders,type PartyImportKind} from '../../apps/server/src/modules/parties/party-import.js';
import {zipEntry} from '../xlsx-zip-fixture.js';
const schema='stage177_import_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,admin:string,staff:string;
async function account(role:'ADMIN'|'STAFF'){
 const user=(await db.insertInto('users').values({role,issuer:'fixture',subject:randomUUID(),display_name:'Stage177 import test'}).returning('id').executeTakeFirstOrThrow()).id;
 const token=randomUUID();await db.insertInto('sessions').values({user_id:user,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 if(role==='STAFF'){const codes=await db.selectFrom('permissions').select('code').execute();await db.insertInto('user_permissions').values(codes.map(({code})=>({user_id:user,permission_code:code}))).execute();}
 return 'mya_session='+token;
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Requires isolated *_test DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const env:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
 OIDC_ISSUER:origin,OIDC_CLIENT_ID:'test',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage177-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(env);app=await createApp(env,db,storage);await app.init();admin=await account('ADMIN');staff=await account('STAFF');
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object,cookie=admin,from=origin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin:from},...(payload?{payload}:{})});
async function post(path:string,body:object,status=200){const res=await call('POST',path,body);expect(res.statusCode,path+' '+res.body).toBe(status);return res.json();}
const body=(kind:PartyImportKind,rows:string[][],extras:string[]=[])=>({headers:[...partyImportHeaders[kind],...extras],rows:rows.map((cells,i)=>({row:i+2,cells}))});
const row=(code:string,name:string,phone='',rest:string[]=[])=>[code,name,phone,...rest,...Array.from({length:9-rest.length},()=>'')];
const preview=(kind:PartyImportKind,data:ReturnType<typeof body>)=>post('/'+kind+'/import/preview',data);
const commit=(kind:PartyImportKind,data:ReturnType<typeof body>,fingerprint:string,requestId=randomUUID())=>post('/'+kind+'/import/commit',{...data,fingerprint,requestId,confirmed:true});
async function finance(){return Promise.all([
 db.selectFrom('stock_movements').selectAll().orderBy('id').execute(),db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute(),
 sql`select * from supplier_debt_ledger order by id`.execute(db).then(r=>r.rows),sql`select * from customer_debt_opening_balances order by customer_id`.execute(db).then(r=>r.rows),
 sql`select * from customer_debt_adjustments order by id`.execute(db).then(r=>r.rows),sql`select * from customer_debt_receipts order by id`.execute(db).then(r=>r.rows),
]);}
it('177.1/2: real XLSX templates, Admin-only including Staff with all grants and Origin guard',async()=>{
 for(const kind of ['customers','suppliers'] as const){
  const file=await call('GET','/'+kind+'/import-template');expect(file.statusCode).toBe(200);
  expect(file.headers['content-type']).toContain('spreadsheetml');expect(file.rawPayload.subarray(0,2).toString()).toBe('PK');
  const sheet=zipEntry(file.rawPayload,'xl/worksheets/sheet1.xml');for(const header of partyImportHeaders[kind])expect(sheet).toContain(header);
  expect((await call('GET','/'+kind+'/import-template',undefined,staff)).statusCode).toBe(403);
  for(const op of ['preview','commit']){
   expect((await call('POST','/'+kind+'/import/'+op,{},staff)).statusCode).toBe(403);
   expect((await call('POST','/'+kind+'/import/'+op,{},admin,'https://wrong.invalid')).statusCode).toBe(403);
  }
 }
});
it('177.1: customer preview is read-only; one invalid cell blocks all rows; exact code and normalized phone conflicts',async()=>{
 const baseline=await finance(),existing=await post('/customers',{requestId:randomUUID(),name:'Existing import customer',primaryPhone:'0901770001'},201);
 const data=body('customers',[row('IM-C-NEW','Valid customer','0901770002'),row(existing.code.toLowerCase(),'Duplicate code','+84901770001')]);
 const checked=await preview('customers',data);expect(checked.items).toEqual([]);
 expect(checked.errors).toEqual(expect.arrayContaining([expect.objectContaining({row:3,column:'Mã khách hàng'}),expect.objectContaining({row:3,column:'Điện thoại chính'})]));
 expect(await commit('customers',data,checked.fingerprint)).toMatchObject({count:0,ids:[],errors:checked.errors});
 expect(await db.selectFrom('customers').select('id').where('code','=','IM-C-NEW').execute()).toHaveLength(0);expect(await finance()).toEqual(baseline);
 const malformed=body('customers',[row('IM-C-OK','Valid','0901770010'),row('IM-C-BAD','Bad','not a phone')]);expect((await preview('customers',malformed)).errors).toContainEqual(expect.objectContaining({row:3,column:'Điện thoại chính'}));
 const debtColumn=body('customers',[[...row('IM-C-DEBT','Has external debt column'),'1000000']],['Công nợ']);
 const debtPreview=await preview('customers',debtColumn);expect(debtPreview.errors).toContainEqual(expect.objectContaining({row:1}));
 expect(await commit('customers',debtColumn,debtPreview.fingerprint)).toMatchObject({count:0,ids:[]});expect(await finance()).toEqual(baseline);

});
it('177.1: import supplied and generated codes atomically, preserve zero phone, address/required policy, replay and finance',async()=>{
 const before=await finance();
 const data=body('customers',[row('KH000003','First import customer','0901770003',['0911770003','sample@example.invalid','Nữ','2000-01-02','Sample address','01','00004','','Sample note']),row('','Second import customer','0901770004')]);
 const checked=await preview('customers',data);expect(checked.errors).toEqual([]);expect(checked.items).toHaveLength(2);
 expect(await db.selectFrom('customers').select('id').where('name','in',['First import customer','Second import customer']).execute()).toHaveLength(0);
 const key=randomUUID(),result=await commit('customers',data,checked.fingerprint,key);expect(result.count).toBe(2);
 expect(await commit('customers',data,checked.fingerprint,key)).toEqual(result);
 const actual=(await call('GET','/customers/'+result.ids[0])).json();expect(actual).toMatchObject({code:'KH000003',primaryPhone:'0901770003',secondaryPhone:'0911770003',profileAddress:'Sample address',gender:'FEMALE',birthDate:'2000-01-02'});
 const next=await post('/customers',{requestId:randomUUID(),name:'Ordinary after import'},201);expect(next.code).not.toBe('KH000003');
 const altered=body('customers',[row('IM-X','Altered')]);expect((await call('POST','/customers/import/commit',{...altered,requestId:key,confirmed:true,fingerprint:checked.fingerprint})).statusCode).toBe(409);
 expect(await finance()).toEqual(before);
 const policy=(await call('GET','/customer-form-policy')).json();
 const changed=await call('PATCH','/settings/customers',{expectedVersion:policy.version,required:['primaryPhone']});
 expect(changed.statusCode).toBe(200);
 try{expect((await preview('customers',body('customers',[row('IM-REQ','No phone')]))).errors).toContainEqual(expect.objectContaining({row:2,column:'Điện thoại chính'}));}
 finally{expect((await call('PATCH','/settings/customers',{expectedVersion:changed.json().version,required:policy.required})).statusCode).toBe(200);}
});
it('177.2: supplier optional debt column ignored; supplied and blank codes create only profiles; existing duplicate phone/name/code rejected',async()=>{
 const before=await finance();
 const data=body('suppliers',[[...row('NCC000001','Stage177 supplier A','0901771001',['sample@example.invalid','Sample address','01','00004','','Stage177 Co','0012345','00123','sample note']),'99999999'],
  [...row('','Stage177 supplier B','0901771002'),'120000']],['Công nợ']);
 const checked=await preview('suppliers',data);expect(checked).toMatchObject({errors:[],ignoredDebtColumns:['Công nợ']});
 const key=randomUUID(),saved=await commit('suppliers',data,checked.fingerprint,key);expect(saved.count).toBe(2);
 expect(await commit('suppliers',data,checked.fingerprint,key)).toEqual(saved);
 expect(await db.selectFrom('suppliers').selectAll().where('id','=',saved.ids[0]).executeTakeFirstOrThrow()).toMatchObject({code:'NCC000001',phone:'0901771001',tax_code:'0012345',identity_number:'00123'});
 const bad=body('suppliers',[row('NCC000001','Stage177 supplier A','+84 901771001'),row('NCC999001','Will not write','0901771003')]);
 const invalid=await preview('suppliers',bad);expect(invalid.items).toEqual([]);expect(invalid.errors).toEqual(expect.arrayContaining([
  expect.objectContaining({row:2,column:'Mã nhà cung cấp'}),expect.objectContaining({row:2,column:'Tên nhà cung cấp'}),expect.objectContaining({row:2,column:'Điện thoại'})]));
 expect(await commit('suppliers',bad,invalid.fingerprint)).toMatchObject({count:0,ids:[]});expect(await finance()).toEqual(before);
 expect((await preview('suppliers',body('suppliers',[row('INVALID-CODE','Invalid supplier code')]))).errors).toContainEqual(expect.objectContaining({row:2,column:'Mã nhà cung cấp'}));
 const unknown=body('suppliers',[row('IM-NCC-X','Unknown column')],['Magic']);expect((await preview('suppliers',unknown)).errors).toContainEqual(expect.objectContaining({row:1}));
});
it('177.1/2: concurrent previews revalidate at commit; no partial writes on race; exact limit 1,000 rows',async()=>{
 for(const kind of ['customers','suppliers'] as const){
  const phone=kind==='customers'?'0901772001':'0901772002';
  const codes=kind==='customers'?['RACE-C-A','RACE-C-A2','RACE-C-B','RACE-C-B2']:['NCC800001','NCC800002','NCC800003','NCC800004'];
  const a=body(kind,[row(codes[0]!,'Race '+kind+' A',phone),row(codes[1]!,'Race '+kind+' only A')]);
  const b=body(kind,[row(codes[2]!,'Race '+kind+' B',phone),row(codes[3]!,'Race '+kind+' only B')]);
  const [x,y]=await Promise.all([preview(kind,a),preview(kind,b)]);expect(x.errors).toEqual([]);expect(y.errors).toEqual([]);
  const results=await Promise.all([commit(kind,a,x.fingerprint),commit(kind,b,y.fingerprint)]);
  expect(results.map(r=>r.count).sort()).toEqual([0,2]);expect(results.find(r=>r.count===0).errors).toContainEqual(expect.objectContaining({row:2}));
 }
 const large=body('customers',Array.from({length:1000},(_,i)=>row('BATCH-177-'+i,'Sample '+i,'',['','','','','','','','','x'.repeat(300)])));
 const checked=await preview('customers',large);expect(checked.errors).toEqual([]);expect(checked.items).toHaveLength(1000);
 const saved=await commit('customers',large,checked.fingerprint);expect(saved.count).toBe(1000);
 expect((await sql<{count:string}>`select count(*)::text count from customers where code like 'BATCH-177-%'`.execute(db)).rows[0]?.count).toBe('1000');
 const tooMany={...large,rows:[...large.rows,{row:1002,cells:row('OVER','Too many')}]};expect((await call('POST','/customers/import/preview',tooMany)).statusCode).toBe(422);
},60000);
it('177 review: accepts dd/mm/yyyy and any-case gender, and explains every rejected cell in Vietnamese',async()=>{
 const good=body('customers',[row('IM-VN-1','Khách ngày Việt','0901770101',['','','nữ','01/02/1990']),row('IM-VN-2','Khách ngày ISO','0901770102',['','','NAM','1991-03-04'])]);
 const checked=await preview('customers',good);expect(checked.errors).toEqual([]);expect(await commit('customers',good,checked.fingerprint)).toMatchObject({count:2});
 expect(await db.selectFrom('customers').select(['code','gender','birth_date']).where('code','like','IM-VN-%').orderBy('code').execute())
  .toEqual([{code:'IM-VN-1',gender:'FEMALE',birth_date:'1990-02-01'},{code:'IM-VN-2',gender:'MALE',birth_date:'1991-03-04'}]);
 const bad=await preview('customers',body('customers',[row('','x'.repeat(151),'abc',['','khong-phai-email','nam giới','31/02/1990']),row('','Ngày tương lai','',['','','','01/01/2999'])]));
 expect(bad.errors.map((e:{row:number;column:string})=>e.row+' '+e.column).sort()).toEqual(['2 Email','2 Giới tính','2 Ngày sinh','2 Tên khách hàng','2 Điện thoại chính','3 Ngày sinh'].sort());
 const supplier=await preview('suppliers',body('suppliers',[row('','','abc',['khong-phai-email'])]));expect(supplier.errors).toHaveLength(3);
 for(const e of [...bad.errors,...supplier.errors])expect(e.message).not.toMatch(/invalid|expected|too (small|big)|string/iu);
});
