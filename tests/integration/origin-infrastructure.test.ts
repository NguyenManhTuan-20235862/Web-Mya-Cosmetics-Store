import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll,beforeAll,expect,it } from 'vitest';
const decodeJwt=(token:string)=>JSON.parse(Buffer.from(token.split('.')[1]!,'base64url').toString()) as {sub?:string;exp?:number};
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { enqueueOriginEvent,relayOriginEvents,getOriginSettings } from '../../apps/server/src/modules/origin-integration/outbox.js';
import { originBucket, takeOriginRate } from '../../apps/server/src/modules/origin-integration/auth.js';
import { down,up } from '../../apps/server/migrations/098-origin-integration.js';

const url=new URL(process.env.TEST_DATABASE_URL!);
if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Isolated test database required');
const schema='origin156_'+randomUUID().replaceAll('-','');
const root=makeDb(url.href);
url.searchParams.set('options','-csearch_path='+schema);
const db=makeDb(url.href),other=makeDb(url.href);
let clientId:string,actorId:string;
const projection=(id:string)=>({storeProductId:id,sku:'DEMO',active:false as const,deletedAt:new Date().toISOString()});
const add=(id:string)=>db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:id,reason:'SELLABILITY_CHANGED',projection:projection(id)}));
beforeAll(async()=>{
  await root.schema.createSchema(schema).execute();
  // Verify 098 with its own prerequisites, before later integration tables/triggers depend on it.
  await migrate(db,schema,'098_origin_integration');
  // Reapply empty migration before any business history exists.
  await db.transaction().execute(trx=>down(trx));await db.transaction().execute(trx=>up(trx));await migrate(db,schema);
  const actor=await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:randomUUID(),display_name:'Origin fixture',role:'STAFF',active:false}).returning('id').executeTakeFirstOrThrow();actorId=actor.id;
  clientId=(await db.insertInto('origin_integration_clients').values({issuer:'fixture',client_id:'fixture',subject:'fixture',actor_id:actorId}).returning('id').executeTakeFirstOrThrow()).id;
},60000);
afterAll(async()=>{
  await other.destroy();await db.destroy();await root.schema.dropSchema(schema).cascade().ifExists().execute();await root.destroy();
},30000);
it('defaults disabled, technical actor cannot become interactive, and rollback preserves history',async()=>{
  expect(await getOriginSettings(db)).toMatchObject({warehouseId:null,lowStockThreshold:5,enabled:false,version:'1'});
  await expect(db.updateTable('users').set({active:true}).where('id','=',actorId).execute()).rejects.toThrow();
  await expect(db.updateTable('users').set({issuer:'interactive'}).where('id','=',actorId).execute()).rejects.toThrow();
  await expect(db.transaction().execute(trx=>down(trx))).rejects.toThrow('Cannot discard');
});
it('shared PostgreSQL limiter cannot overspend across independent pools',async()=>{
  const attempts=await Promise.all(Array.from({length:15},(_,i)=>takeOriginRate(i%2?db:other,clientId,'catalog')));
  expect(attempts.filter(x=>x===0)).toHaveLength(10);
  expect(attempts.filter(x=>x>0)).toHaveLength(5);
});
it('one website identity can serve many simultaneous shoppers',async()=>{
  expect(originBucket('catalog.read','/api/v1/integration/origin/checkout/validate')).toBe('checkout');
  expect(originBucket('orders.read','/api/v1/integration/origin/orders/lookup')).toBe('orders');
  // 20 khách đặt cùng lúc: mỗi đơn tra cứu rồi gửi (2 lượt đơn) và kiểm giỏ 2 lần.
  const taken=await Promise.all((['orders','checkout'] as const).flatMap(bucket=>Array.from({length:40},(_,i)=>takeOriginRate(i%2?db:other,clientId,bucket))));
  expect(taken.filter(x=>x>0)).toEqual([]);
});
it('outbox rollback, uncommitted visibility and serial relay produce contiguous unique sequence',async()=>{
  const id=randomUUID(),rollbackId=randomUUID();
  await expect(db.transaction().execute(async trx=>{await enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:rollbackId,reason:'SELLABILITY_CHANGED',projection:projection(rollbackId)});throw Error('rollback');})).rejects.toThrow('rollback');
  expect(await db.selectFrom('origin_aggregate_versions').selectAll().where('aggregate_id','=',rollbackId).execute()).toEqual([]);
  let inserted!:()=>void,release!:()=>void;
  const insertedPromise=new Promise<void>(r=>{inserted=r;}),releasePromise=new Promise<void>(r=>{release=r;});
  const tx=db.transaction().execute(async trx=>{await enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:id,reason:'SELLABILITY_CHANGED',projection:projection(id)});inserted();await releasePromise;});
  await insertedPromise;
  try {await add(randomUUID());expect(await relayOriginEvents(other)).toBe(1);}finally{release();await tx;}
  await add(id);await add(randomUUID());
  for(let n=0;n<4;n++)await Promise.all([relayOriginEvents(db,2),relayOriginEvents(other,2)]);
  const rows=await db.selectFrom('origin_outbox').selectAll().orderBy('sequence').execute();
  expect(rows.map(r=>r.sequence)).toEqual(['1','2','3','4']);
  expect(rows.filter(r=>r.aggregate_id===id).map(r=>r.version)).toEqual(['1','2']);
  expect(new Set(rows.map(r=>r.event_id)).size).toBe(4);
  expect((await db.selectFrom('origin_relay_state').selectAll().executeTakeFirstOrThrow()).high_watermark).toBe('4');
  await expect(db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:id,reason:'SELLABILITY_CHANGED',projection:{...projection(id),phone:'synthetic'} as ReturnType<typeof projection>}))).rejects.toThrow();
},30000);
it.runIf(Boolean(process.env.ORIGIN_FIXTURE_ADMIN))('real Keycloak tokens: valid service, wrong scope, expiry, employee and browser rejected',async()=>{
  const base='http://127.0.0.1:58023',realm='origin-fixture-'+randomUUID().slice(0,8),issuer=base+'/realms/'+realm;
  const adminSecret=process.env.ORIGIN_FIXTURE_ADMIN!;
  async function token(iss:string,body:Record<string,string>){const res=await fetch(iss+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams(body),signal:AbortSignal.timeout(4000)});if(!res.ok)throw Error('Fixture token request failed: '+res.status);return (await res.json() as {access_token:string}).access_token;}
  let admin='';
  for(let i=0;i<120&&!admin;i++){try{admin=await token(base+'/realms/master',{grant_type:'password',client_id:'admin-cli',username:'fixture-admin',password:adminSecret});}catch{await sleep(1000);}}
  if(!admin)throw Error('Disposable Keycloak startup timed out');
  const secret=randomUUID(),employeeSecret=randomUUID(),wrongAudSecret=randomUUID(),password=randomUUID(),scope='catalog.read';
  const audienceMapper={name:'integration audience',protocol:'openid-connect',protocolMapper:'oidc-audience-mapper',config:{'included.custom.audience':'mya-store-integration','access.token.claim':'true','id.token.claim':'false'}};
  const client=(id:string,s:string,service:boolean)=>({clientId:id,enabled:true,secret:s,publicClient:false,serviceAccountsEnabled:service,standardFlowEnabled:false,directAccessGrantsEnabled:!service,defaultClientScopes:[scope],protocolMappers:[audienceMapper]});
  const header={authorization:'Bearer '+admin,'content-type':'application/json'};
  const created=await fetch(base+'/admin/realms',{method:'POST',headers:header,body:JSON.stringify({realm,enabled:true,sslRequired:'NONE',accessTokenLifespan:1,
    clientScopes:[{name:scope,protocol:'openid-connect',attributes:{'include.in.token.scope':'true'}}],
    clients:[client('origin-integration-fixture',secret,true),client('employee-fixture',employeeSecret,false),{...client('wrong-audience-fixture',wrongAudSecret,true),protocolMappers:[]}],
    users:[{username:'employee',enabled:true,firstName:'Test',lastName:'Employee',email:'test@invalid.example',emailVerified:true,credentials:[{type:'password',value:password,temporary:false}]}]})});
  if(!created.ok)throw Error('Fixture realm creation failed: '+created.status);
  let app:Awaited<ReturnType<typeof createApp>>|undefined;
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',ORIGIN_INTEGRATION_ENABLED:'1',APP_ORIGIN:'http://localhost:5173',API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'employee-fixture',OIDC_CLIENT_SECRET:employeeSecret,S3_REGION:'us-east-1',S3_BUCKET:'origin-fixture',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  const storage=new Storage(cfg);
  try{
    const service=await token(issuer,{grant_type:'client_credentials',client_id:'origin-integration-fixture',client_secret:secret});
    const employee=await token(issuer,{grant_type:'password',client_id:'employee-fixture',client_secret:employeeSecret,username:'employee',password});
    const wrongAud=await token(issuer,{grant_type:'client_credentials',client_id:'wrong-audience-fixture',client_secret:wrongAudSecret});
    const technical=await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:randomUUID(),display_name:'Origin KC',role:'STAFF',active:false}).returning('id').executeTakeFirstOrThrow();
    await db.insertInto('origin_integration_clients').values({issuer,client_id:'origin-integration-fixture',subject:decodeJwt(service).sub!,actor_id:technical.id,enabled:true}).execute();
    const warehouse = await db.insertInto('warehouses').values({code:'WEB-FIXTURE',name:'Web fixture',active:true}).returning('id').executeTakeFirstOrThrow();
    await db.updateTable('origin_integration_settings').set({enabled:true,warehouse_id:warehouse.id}).execute();
    app=await createApp(cfg,db,storage);await app.init();
    const call=(path:string,t:string,extra:Record<string,string>={})=>app!.inject({method:'GET',url:'/api/v1/integration/origin/'+path,headers:{authorization:'Bearer '+t,...extra}});
    const valid = await call('catalog',service);
    expect(valid.statusCode).toBe(200);
    expect(valid.json()).toMatchObject({items:[],hasMore:false});
    expect((await call('events',service)).json().code).toBe('INTEGRATION_SCOPE_REQUIRED');
    expect((await call('catalog',wrongAud)).json().code).toBe('TOKEN_INVALID');
    expect((await call('catalog',admin)).json().code).toBe('TOKEN_INVALID');
    const denied=await call('catalog',employee);
    expect([401,403]).toContain(denied.statusCode);
    expect(['INTEGRATION_CLIENT_DENIED','TOKEN_INVALID']).toContain(denied.json().code);
    expect((await call('catalog',service,{origin:'https://browser.invalid'})).json().code).toBe('INTEGRATION_CLIENT_DENIED');
    const remaining=(decodeJwt(service).exp!+32-Math.floor(Date.now()/1000))*1000;
    if(remaining>0)await sleep(remaining);
    expect((await call('catalog',service)).json().code).toBe('TOKEN_EXPIRED');
  }finally{await app?.close();storage.destroy();await fetch(base+'/admin/realms/'+realm,{method:'DELETE',headers:header});}
},180000);
