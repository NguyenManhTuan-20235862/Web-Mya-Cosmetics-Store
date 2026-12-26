import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {readAuditPreferences} from '../../apps/server/src/modules/audit/history.js';
import {down as rollbackAuditClientIp,up as installAuditClientIp} from '../../apps/server/migrations/120-audit-client-ip.js';

const schema='audit155_'+randomUUID().replaceAll('-',''),origin='http://localhost:5297';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,adminId:string,staffId:string;
async function session(role:'ADMIN'|'STAFF',name:string){
 const {id}=await db.insertInto('users').values({issuer:'audit-fixture',subject:randomUUID(),display_name:name,role}).returning('id').executeTakeFirstOrThrow();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
 return {id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'POST'|'PATCH'|'DELETE',url:string,payload?:object,cookie=admin,o=origin)=>app.inject({method,url,headers:{cookie,origin:o},...(payload&&{payload})});
const base='/api/v1/settings/audit';
beforeAll(async()=>{
 const u=new URL(process.env.TEST_DATABASE_URL!);if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Fixture only');
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3197,DATABASE_URL:u.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'audit-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
 const a=await session('ADMIN','Chủ shop');admin=a.cookie;adminId=a.id;const s=await session('STAFF','Nhân viên Ánh');staff=s.cookie;staffId=s.id;
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
it('restricts audit API, snapshots actor before rename/deactivate, masks secrets and filters OR/AND',async()=>{
 expect((await call('GET',base,undefined,'')).statusCode).toBe(401);
 expect((await call('GET',base,undefined,staff)).statusCode).toBe(403);
 const entity=randomUUID();
 const row=await db.insertInto('audit_logs').values({actor_id:staffId,entity_id:entity,action:'product.update',created_at:new Date('2026-12-22T17:00:00Z'),
   details:JSON.stringify({code:'SP001',before:{salePriceVnd:'1000',phone:'0901000000',password:'PASSWORD-TEST'},after:{salePriceVnd:'2000',token:'TOKEN-TEST',note:'free text PII'}})}).returning('id').executeTakeFirstOrThrow();
 await db.insertInto('audit_logs').values({actor_id:null,entity_id:randomUUID(),action:'auth.login_failed',created_at:new Date('2026-12-23T16:59:59Z'),details:JSON.stringify({code:'INVALID_LOGIN'})}).execute();
 await db.insertInto('audit_logs').values({actor_id:adminId,entity_id:randomUUID(),action:'product.create',created_at:new Date('2026-12-22T16:59:59Z'),details:'{}'}).execute();
 await db.updateTable('users').set({display_name:'Renamed',active:false}).where('id','=',staffId).execute();
 const result=await call('GET',base+'?from=2026-12-23&to=2026-12-23&actor='+staffId+'&actor=system&feature=product&feature=auth');
 expect(result.statusCode,result.body).toBe(200);expect(result.headers['cache-control']).toContain('no-store');
 expect(result.json().items).toMatchObject([{actor:'Hệ thống',action:'auth.login_failed'},{id:row.id,actor:'Nhân viên Ánh',actorSnapshot:true,details:{before:{salePriceVnd:'1000'},after:{salePriceVnd:'2000'}}}]);
 expect(result.body).not.toMatch(/PASSWORD-TEST|TOKEN-TEST|0901000000|free text PII/);
 const stored=await db.selectFrom('audit_logs').select('details').where('id','=',row.id).executeTakeFirstOrThrow();expect(JSON.stringify(stored.details)).not.toMatch(/PASSWORD-TEST|TOKEN-TEST/);
 expect((await call('GET',base+'?q=nhan vien anh')).json().total).toBe(1);
 expect((await call('GET',base+'?q=SP001')).json().total).toBe(1);
 expect((await call('GET',base+'?from=2026-12-24&to=2026-12-23')).statusCode).toBe(422);
 await expect(sql`update audit_logs set action='wrong' where id=${row.id}`.execute(db)).rejects.toMatchObject({code:'23514'});
 await expect(sql`delete from audit_logs where id=${row.id}`.execute(db)).rejects.toMatchObject({code:'23514'});
 expect((await call('DELETE',base)).statusCode).toBe(404);
});
it('retains per-account columns with minimum one, records login failure without secrets, no read log',async()=>{
 const path=base+'/columns';
 expect((await call('PATCH',path,{columns:[]})).statusCode).toBe(422);
 expect((await call('PATCH',path,{columns:['action']},admin,'https://wrong.test')).statusCode).toBe(403);
 expect((await call('PATCH',path,{columns:['action']})).json()).toEqual({columns:['action']});
 expect((await call('GET',path)).json()).toEqual({columns:['action']});
 expect(await readAuditPreferences(db,staffId)).toEqual({columns:['actor','feature','time','detail']});
 const count=async()=> (await db.selectFrom('audit_logs').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n;
 const before=await count();await call('GET',base+'?q=SP001');expect(await count()).toBe(before);
 expect((await call('GET','/auth/callback?code=SECRET-EXAMPLE',undefined,'')).statusCode).toBe(401);
 expect((await call('GET',base+'?action=auth.login_failed')).body).not.toContain('SECRET-EXAMPLE');
 expect((await call('GET',base+'?action=auth.login_failed')).json().total).toBe(2);
});

it('records actual committed master-data changes exactly once and not failed or no-op modifications',async()=>{
 const created=await call('POST','/api/v1/units',{name:'Hộp thử'});
 expect(created.statusCode,created.body).toBe(201);
 const id=created.json().id;
 expect((await call('POST','/api/v1/units',{name:'Hộp thử'})).statusCode).toBe(409);
 expect((await call('PATCH','/api/v1/units/'+id,{name:'Thùng thử'})).statusCode).toBe(200);
 expect((await call('PATCH','/api/v1/units/'+id,{name:'Thùng thử'})).statusCode).toBe(200);
 const view=await call('GET',base+'?feature=unit');
 expect(view.json().items.filter((x:{entityId:string})=>x.entityId===id)).toMatchObject([
   {action:'unit.rename',details:{before:'Hộp thử',after:'Thùng thử'}},{action:'unit.create',details:{after:'Hộp thử'}}
 ]);
});

it('shows granted permissions, names and reasons to the owner while masking contacts typed inside them',async()=>{
 const rows:[string,object,unknown][]=[
  ['staff.permissions_updated',{added:['invoice.view'],removed:['stocktake.view']},{added:['Bán hàng tại quầy: Xem hóa đơn của mình'],removed:['Kiểm kho: Xem phiếu của mình']}],
  ['category.update',{before:{name:'Son môi'},after:{name:'Son kem'}},{before:{name:'Son môi'},after:{name:'Son kem'}}],
  ['product_attribute.rename',{before:'Màu',after:'Màu sắc'},{before:'Màu',after:'Màu sắc'}],
  ['invoice.seller_changed',{before:{sellerName:'Lan'},after:{sellerName:'Mai'},reason:'Ghi nhầm, gọi 0901 000 000 hoặc a@example.test'},{before:{sellerName:'Lan'},after:{sellerName:'Mai'},reason:'Ghi nhầm, gọi [Ẩn] hoặc [Ẩn]'}],
  ['customer.debt.adjust',{name:'Khách riêng',reason:'Bù lệch',before:'1000.500000'},{name:'[Ẩn]',reason:'Bù lệch',before:'1000.500000'}],
  ['store_profile.updated',{before:{name:'Mya',phone:'0901000000'},after:{name:'Mya Cosmetics',phone:'0902000000'}},{before:{name:'Mya'},after:{name:'Mya Cosmetics'}}],
 ];
 for(const [action,stored,shown] of rows){
  const entity=randomUUID();
  await db.insertInto('audit_logs').values({actor_id:adminId,entity_id:entity,action,details:JSON.stringify(stored)}).execute();
  const item=(await call('GET',base+'?q='+entity)).json().items[0];
  expect(item.details,action).toEqual(shown);
 }
});

it('171.6 BE-39/FE-36: records only socket or trusted proxy client IP, isolates concurrent requests and leaves historical/system rows unknown',async()=>{
 const untrustedHeader='203.0.113.250',direct='198.51.100.12';
 const historical=await db.insertInto('audit_logs').values({actor_id:adminId,entity_id:randomUUID(),action:'unit.historical_fixture',details:'{}'}).returning('id').executeTakeFirstOrThrow();
 const newUnit=(runtime:typeof app,name:string,peer:string,forwarded:string)=>runtime.inject({
  method:'POST',url:'/api/v1/units',remoteAddress:peer,headers:{cookie:admin,origin,'x-forwarded-for':forwarded},payload:{name}});
 const outside=await newUnit(app,'IPv4 direct fixture',direct,untrustedHeader);
 expect(outside.statusCode,outside.body).toBe(201);
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3197,DATABASE_URL:process.env.TEST_DATABASE_URL!,OIDC_ISSUER:origin,
   OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'audit-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1,TRUSTED_PROXY_IPS:'192.0.2.9'};
 const trusted=await createApp(cfg,db,storage);
 try{
  await trusted.init();
  const [a,b,c,d]=await Promise.all([
    newUnit(trusted,'Trusted IPv4 fixture','192.0.2.9',untrustedHeader+', 198.51.100.32'),
    newUnit(trusted,'Untrusted peer fixture','198.51.100.45',untrustedHeader),
    newUnit(trusted,'Trusted IPv6 fixture','192.0.2.9','2001:db8::42'),
    newUnit(trusted,'Malformed forwarded fixture','192.0.2.9','not-an-ip'),
  ]);
  for(const response of [a,b,c,d])expect(response.statusCode,response.body).toBe(201);
  const ids=[outside,a,b,c,d].map(r=>r.json().id as string);
  const rows=(await call('GET',base+'?feature=unit&pageSize=100')).json().items as {id:string;entityId:string;ipAddress:string|null;action:string}[];
  expect(ids.map(id=>rows.find(row=>row.entityId===id)?.ipAddress)).toEqual([
    direct,'198.51.100.32','198.51.100.45','2001:db8::42','192.0.2.9'
  ]);
  expect(rows.find(row=>row.id===historical.id)?.ipAddress).toBeNull();
  const failed=await trusted.inject({method:'GET',url:'/auth/callback?code=FIXTURE-SECRET',remoteAddress:'192.0.2.9',headers:{'x-forwarded-for':'198.51.100.66'}});
  expect(failed.statusCode).toBe(401);
  const logged=await call('GET',base+'?action=auth.login_failed');
  expect(logged.body).not.toContain('FIXTURE-SECRET');
  expect(logged.json().items).toEqual(expect.arrayContaining([expect.objectContaining({ipAddress:'198.51.100.66',actorId:null})]));
  const activeStaff=await session('STAFF','Nhân viên thử quyền IP');
  expect((await call('GET',base,undefined,activeStaff.cookie)).statusCode).toBe(403);
  const read=await db.selectFrom('audit_logs').select('ip_address').where('id','=',historical.id).executeTakeFirstOrThrow();
  expect(read.ip_address).toBeNull();
  await expect(sql`update audit_logs set ip_address='192.0.2.1' where id=${historical.id}`.execute(db)).rejects.toMatchObject({code:'23514'});
 }finally{await trusted.close();}
});

it('171.6 BE-39: migration preserves historical row content and refuses destroying recorded IP',async()=>{
 const legacySchema='audit171_legacy_'+randomUUID().replaceAll('-','');
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Fixture only');
 await root.schema.createSchema(legacySchema).execute();
 url.searchParams.set('options','-csearch_path='+legacySchema);
 const legacy=makeDb(url.href);
 try{
  await migrate(legacy,legacySchema,'119_user_list_column_preferences');
  const oldRow=await legacy.insertInto('audit_logs').values({actor_id:null,entity_id:randomUUID(),action:'document.fixture',details:JSON.stringify({before:'PENDING',after:'READY'})})
   .returning(['id','actor_name','entity_id','details','action','created_at']).executeTakeFirstOrThrow();
  await migrate(legacy,legacySchema);
  const after=await legacy.selectFrom('audit_logs').selectAll().where('id','=',oldRow.id).executeTakeFirstOrThrow();
  expect(after).toMatchObject({...oldRow,actor_id:null,ip_address:null});
  await legacy.transaction().execute(rollbackAuditClientIp);
  await legacy.transaction().execute(installAuditClientIp);
  expect(await legacy.selectFrom('audit_logs').selectAll().where('id','=',oldRow.id).executeTakeFirstOrThrow()).toEqual(after);
 }finally{
  await legacy.destroy();
  await root.schema.dropSchema(legacySchema).ifExists().cascade().execute();
 }
 // The prior HTTP tests have recorded known IPs; rollback must now refuse.
 await expect(db.transaction().execute(rollbackAuditClientIp)).rejects.toThrow('Audit client IP snapshots exist');
});
it('171.6 BE-39: batch audit writes retain request IP on every committed row and failed replay creates no rows',async()=>{
 const tag='IP171-'+randomUUID().slice(0,8).toUpperCase();
 const items=await db.insertInto('products').values([0,1].map(i=>({sku:tag+'-'+i,name:tag+' '+i,product_group_id:null,base_unit_id:null}))).returning('id').execute();
 const ids=items.map(i=>i.id),baseUrl='/api/v1/product-business-status/bulk',headers={cookie:admin,origin,'x-forwarded-for':'203.0.113.250'};
 const input={active:false,ids,pageQuery:{q:tag,page:'1',pageSize:'10',businessStatus:'all'}};
 const preview=await app.inject({method:'POST',url:baseUrl+'/preview',remoteAddress:'198.51.100.88',headers,payload:input});
 expect(preview.statusCode,preview.body).toBe(200);
 const payload={...input,version:preview.json().version,confirmed:true};
 const update=await app.inject({method:'PATCH',url:baseUrl,remoteAddress:'198.51.100.88',headers,payload});
 expect(update.statusCode,update.body).toBe(200);
 expect(update.json()).toMatchObject({updatedSkus:2});
 const rows=()=>db.selectFrom('audit_logs').select(['entity_id','ip_address']).where('entity_id','in',ids).where('action','=','product.business_status').orderBy('entity_id').execute();
 expect(await rows()).toEqual(ids.sort().map(id=>({entity_id:id,ip_address:'198.51.100.88'})));
 const replay=await app.inject({method:'PATCH',url:baseUrl,remoteAddress:'198.51.100.99',headers,payload});
 expect(replay.statusCode).toBe(409);
 expect(await rows()).toEqual(ids.sort().map(id=>({entity_id:id,ip_address:'198.51.100.88'})));
});
