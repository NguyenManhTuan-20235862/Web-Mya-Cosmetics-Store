import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const schema='report172_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string;
async function session(role:'ADMIN'|'STAFF'){
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  if(role==='STAFF')await db.insertInto('user_permissions').values({user_id:id,permission_code:'report.daily.view'}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'PATCH'|'POST',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload?{payload}:{})});
async function api(method:'GET'|'PATCH'|'POST',path:string,payload?:object,status=200,cookie=admin){
  const result=await call(method,path,payload,cookie);
  expect(result.statusCode,result.body).toBe(status);
  return result.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,ENABLED_MODULES:'goods,stocktake,sales,reports',
    LOCAL_POS_FIXTURE:'1',OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'report172-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
},90000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

it('172.2 AC-REPORT-009: profile name is pinned to live report snapshots and exports without exposing profile fields to Staff',async()=>{
  const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const filters={report:'DAILY_SALES',from:day,to:day};
  const profile=await api('GET','/settings/store-profile');
  const before=await api('POST','/reports/snapshots',filters,201);
  expect(before.storeName).toBe(profile.name);
  const name='Mỹ phẩm & <Thử> "Đẹp"';
  await api('PATCH','/settings/store-profile',{expectedVersion:profile.version,name});
  expect((await api('GET','/reports/snapshots/'+before.id)).storeName).toBe(profile.name);
  const oldCsv=await call('POST','/reports/snapshots/'+before.id+'/export',{format:'csv'});
  expect(oldCsv.statusCode).toBe(200);expect(oldCsv.body).toContain('"Cửa hàng","'+profile.name+'"');
  for(const report of ['DAILY_SALES','DAILY_GOODS','DAILY_CASH','SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','GOODS_SALES']){
    const snapshot=await api('POST','/reports/snapshots',{...filters,report},201);
    expect(snapshot.storeName).toBe(name);
    const path='/reports/snapshots/'+snapshot.id+'/export';
    const csv=await call('POST',path,{format:'csv'});
    expect(csv.statusCode).toBe(200);expect(csv.body).toContain('"Cửa hàng","Mỹ phẩm & <Thử> ""Đẹp"""');
    const excel=await call('POST',path,{format:'xlsx'});
    expect(excel.statusCode).toBe(200);
    expect(zipEntry(excel.rawPayload,'xl/worksheets/sheet1.xml')).toContain('Mỹ phẩm &amp; &lt;Thử&gt; &quot;Đẹp&quot;');
    if(report==='DAILY_SALES'){
      for(const format of ['print','pdf']){
        const pdf=await call('POST',path,{format});
        expect(pdf.statusCode).toBe(200);expect(pdf.rawPayload.subarray(0,4).toString()).toBe('%PDF');
      }
    }
  }
  expect((await call('GET','/settings/store-profile',undefined,staff)).statusCode).toBe(403);
  const limited=await api('POST','/reports/snapshots',filters,201,staff);
  expect(limited).toMatchObject({storeName:name,totalVnd:null});
  for(const key of ['phone','addressLine','logo','version','accessUrl'])expect(limited).not.toHaveProperty(key);
  expect((await call('POST','/reports/snapshots/'+limited.id+'/export',{format:'print'},staff)).statusCode).toBe(403);
},120000);
