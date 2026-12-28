import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {exportPurposes} from '../../apps/server/src/modules/identity/export-security.js';

const schema='stage178_export_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182',issuer='http://127.0.0.1:58082/realms/export-api-fixture';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,owner:string,staffId:string,adminSubject:string,customer:string;
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
let nativeEvents:{id:string;type:string;clientId:string;userId:string;time:number;error?:string}[]=[];
const call=(method:'GET'|'POST'|'PATCH',url:string,body?:object,cookie=admin,grant?:string)=>app.inject({method,url:'/api/v1'+url,headers:{origin,cookie,...(grant?{'x-mya-reauth':grant}:{})},...(body?{payload:body}:{})});
async function actor(role:'ADMIN'|'STAFF'){
 const subject=randomUUID(),token=randomBytes(32).toString('base64url');
 const id=(await db.insertInto('users').values({issuer,subject,role,display_name:role+' fixture'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.insertInto('sessions').values({user_id:id,token_hash:hash(token),expires_at:new Date(Date.now()+3_600_000)}).execute();
 if(role==='ADMIN'){owner=id;adminSubject=subject;}else staffId=id;
 return 'mya_session='+token;
}
async function grant(purpose:string){
 const token=randomBytes(32).toString('base64url');
 await db.insertInto('reauth_flows').values({state_hash:randomUUID(),token_hash:hash(token),session_hash:hash(admin.split('=')[1]!),user_id:owner,
  purpose,verifier:'',nonce:'',issued_at:new Date(),expires_at:new Date(Date.now()+90_000),status:'VERIFIED'}).execute();
 return token;
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Use isolated loopback *_test DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();
 url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const env:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3182,DATABASE_URL:url.href,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'web',OIDC_CLIENT_SECRET:'fixture',
  EXPORT_REAUTH_CLIENT_ID:'export-only',EXPORT_REAUTH_CLIENT_SECRET:'fixture-only',EXPORT_EVENTS_CLIENT_ID:'reader',EXPORT_EVENTS_CLIENT_SECRET:'reader-fixture',
  S3_REGION:'us-east-1',S3_BUCKET:'stage178-export-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(env);app=await createApp(env,db,storage);await app.init();
 admin=await actor('ADMIN');staff=await actor('STAFF');
 customer=(await db.insertInto('customers').values({name:'Khách mẫu xuất',code:'XUAT178',created_by:owner}).returning('id').executeTakeFirstOrThrow()).id;
 const realFetch=globalThis.fetch;
 vi.spyOn(globalThis,'fetch').mockImplementation(async(input,init)=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  if(url.origin!=='http://127.0.0.1:58082')return realFetch(input,init);
  if(url.pathname.endsWith('/token'))return Response.json({access_token:'fixture-reader'});
  if(url.pathname.endsWith('/events/config'))return Response.json({eventsEnabled:true,enabledEventTypes:['LOGIN','LOGIN_ERROR'],eventsExpiration:2592000});
  if(url.pathname.endsWith('/events'))return Response.json(nativeEvents.filter(e=>e.userId===url.searchParams.get('user')&&e.clientId===url.searchParams.get('client')));
  throw Error('No unexpected fixture OIDC network request');
 });
},120000);
afterAll(async()=>{
 vi.useRealTimers();vi.restoreAllMocks();await app?.close();storage?.destroy();await db?.destroy();
 if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const customerInput=()=>({scope:'selected',ids:[customer],format:'csv'});
it('178.4 all 16 export routes enforce default-off policy, RBAC before reauth, one-use exact grant, and no print prompt',async()=>{
 expect((await call('GET','/settings/export-security')).json()).toEqual({enabled:false,version:1});
 expect((await call('GET','/settings/export-security',undefined,staff)).statusCode).toBe(403);
 expect((await call('PATCH','/settings/export-security',{enabled:true,expectedVersion:1},staff)).statusCode).toBe(403);
 const off=await call('POST','/customers/export',customerInput());expect(off.statusCode,off.body).toBe(200);expect(off.body).toContain('XUAT178');
 expect((await call('PATCH','/settings/export-security',{enabled:true,expectedVersion:1})).statusCode).toBe(428);
 expect((await call('GET','/settings/export-security')).json()).toEqual({enabled:false,version:1});
 expect((await call('PATCH','/settings/export-security',{enabled:true,expectedVersion:1},admin,await grant('security:export'))).json()).toEqual({enabled:true,version:2});
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const report=await call('POST','/reports/snapshots',{report:'DAILY_SALES',from:day,to:day});
 expect(report.statusCode,report.body).toBe(201);const snapshot=report.json().id;
 const id=randomUUID();
 const valid={
  '/customers/export':customerInput(),'/suppliers/export':{scope:'filtered',format:'csv'},'/invoices/export':{scope:'filtered',format:'csv',filters:{}},
  ['/products/'+id+'/stock-ledger/export']:{format:'csv'},['/stocktakes/'+id+'/export']:{format:'csv'},
  ['/reports/snapshots/'+snapshot+'/export']:{format:'csv'}
 } as Record<string,object>;
 for(const purpose of exportPurposes){
  const [,method,...tail]=purpose.split(':');
  const url=tail.join(':').replace('/api/v1','').replace(':id',purpose.includes('reports/snapshots')?snapshot:id);
  const response=await call(method as 'GET'|'POST',url,method==='GET'?undefined:valid[url]??{});
  expect(response.statusCode,purpose+' '+response.body).toBe(428);
  expect(response.json().code).toBe('REAUTH_REQUIRED');
 }
 const foreign=await grant('export:POST:/api/v1/suppliers/export');
 expect((await call('POST','/customers/export',customerInput(),admin,foreign)).statusCode).toBe(428);
 const correct=await grant('export:POST:/api/v1/customers/export');
 expect((await call('POST','/customers/export',customerInput(),staff,correct)).statusCode).toBe(403);
 const authorized=await call('POST','/customers/export',customerInput(),admin,correct);
 expect(authorized.statusCode,authorized.body).toBe(200);expect(authorized.body).toContain('XUAT178');
 expect((await call('POST','/customers/export',customerInput(),admin,correct)).statusCode).toBe(428);
 // A blank import template is not an export. The report print path reaches its
 // unchanged renderer; a malformed orientation is still ordinary validation.
 expect((await call('GET','/customers/import-template')).statusCode).toBe(200);
 const print=await call('POST','/reports/snapshots/'+snapshot+'/export',{format:'print'});
 expect(print.statusCode,print.body).toBe(200);expect(print.rawPayload.subarray(0,4).toString()).toBe('%PDF');
 expect((await call('PATCH','/settings/export-security',{enabled:false,expectedVersion:2})).statusCode).toBe(428);
 const disable=await grant('security:export');
 expect((await call('PATCH','/settings/export-security',{enabled:false,expectedVersion:2},admin,disable)).json()).toEqual({enabled:false,version:3});
 expect((await call('POST','/customers/export',customerInput())).statusCode).toBe(200);
 expect(await db.selectFrom('audit_logs').select('action').where('action','=','settings.export_security').execute()).toHaveLength(2);
},120000);
it('178.4 persistent five invalid native event lock blocks both challenge and export, not print or other account; expiry 15 minutes',async()=>{
 expect((await call('PATCH','/settings/export-security',{enabled:true,expectedVersion:3},admin,await grant('security:export'))).json()).toEqual({enabled:true,version:4});
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const snap=await call('POST','/reports/snapshots',{report:'DAILY_SALES',from:day,to:day});expect(snap.statusCode,snap.body).toBe(201);
 await db.insertInto('user_permissions').values(['customer.view','customer.export'].map(permission_code=>({user_id:staffId,permission_code}))).execute();
 const start=Date.now()+10;
 const bad=(i:number,userId=adminSubject,clientId='export-only')=>({id:randomUUID(),type:'LOGIN_ERROR',clientId,userId,time:start+i,error:'invalid_user_credentials'});
 nativeEvents=[bad(1),bad(2),bad(3),bad(4),bad(5,'different-account'),bad(6,adminSubject,'web'),{...bad(7),error:'rejected_by_user'}];
 expect((await call('POST','/customers/export',customerInput())).statusCode).toBe(428);
 nativeEvents.push(bad(8));
 const r=await call('POST','/customers/export',customerInput());expect(r.statusCode,r.body).toBe(429);expect(r.json().code).toBe('EXPORT_REAUTH_LOCKED');
 const q=await call('POST','/reauth',{purpose:'export:POST:/api/v1/customers/export'});expect(q.statusCode,q.body).toBe(429);expect(q.json().code).toBe('EXPORT_REAUTH_LOCKED');
 const g=await grant('export:POST:/api/v1/customers/export');
 expect((await call('POST','/customers/export',customerInput(),admin,g)).statusCode).toBe(429);
 expect((await call('POST','/customers/export',customerInput(),staff)).statusCode).toBe(428);
 const print=await call('POST','/reports/snapshots/'+snap.json().id+'/export',{format:'print'});
 expect(print.statusCode,print.body).toBe(200);expect(print.rawPayload.subarray(0,4).toString()).toBe('%PDF');
 const state=await db.selectFrom('export_security_activity').selectAll().where('actor_id','=',owner).executeTakeFirstOrThrow();
 expect(state.locked_until?.getTime()).toBe(start+8+900_000);
 expect(await db.selectFrom('audit_logs').select('action').where('action','=','security.export_locked').execute()).toHaveLength(1);
 // Simulate time only in this disposable fixture; old grant expires independently.
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(start+8+900_001));
 try{expect((await call('POST','/customers/export',customerInput())).statusCode).toBe(428);}
 finally{vi.useRealTimers();}
},120000);


