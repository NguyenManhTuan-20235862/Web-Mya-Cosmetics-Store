import {createHash,randomUUID,generateKeyPairSync,sign as signJwt} from 'node:crypto';
import {createServer,type Server} from 'node:http';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {relayOriginEvents} from '../../apps/server/src/modules/origin-integration/outbox.js';
import {readOriginReconciliation,readOriginReconciliationAdmin,latestReconciliationDay,runOriginNightlyReconciliation,originOrderTotalsHash} from '../../apps/server/src/modules/origin-integration/reconciliation.js';
import {down,up} from '../../apps/server/migrations/102-origin-reconciliation.js';
import {down as rollbackFixes,up as fixes} from '../../apps/server/migrations/103-origin-review-fixes.js';
const schema='reconcile157_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,server:Server,token:string,otherToken:string,noScope:string,warehouse:string,unit:string,clientId:string,otherId:string,actorId:string;
const prefix='/api/v1/integration/origin';
async function call(path:string,options:{method?:'GET'|'POST';payload?:object;bearer?:string;etag?:string}={}){
 return app.inject({method:options.method??'GET',url:prefix+path,headers:{authorization:'Bearer '+(options.bearer??token),...(options.etag?{'if-none-match':options.etag}:{})},...(options.payload?{payload:options.payload}:{})});
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);await db.transaction().execute(rollbackFixes);await db.transaction().execute(down);await db.transaction().execute(up);await db.transaction().execute(fixes);
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});const jwk=publicKey.export({format:'jwk'});Object.assign(jwk,{kid:'fixture',alg:'RS256',use:'sig'});server=createServer((req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[jwk]}));});await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string')throw Error('Fixture issuer');const issuer='http://127.0.0.1:'+address.port+'/realms/catalog-fixture';
 const createClient=async(name:string)=>{const subject=randomUUID();const actor=(await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:randomUUID(),display_name:name,role:'STAFF',active:false}).returning('id').executeTakeFirstOrThrow()).id;const client=(await db.insertInto('origin_integration_clients').values({issuer,client_id:name,subject,actor_id:actor,enabled:true}).returning('id').executeTakeFirstOrThrow()).id;return {subject,client,name,actor};};
 const one=await createClient('origin-fixture'),two=await createClient('origin-other');clientId=one.client;otherId=two.client;actorId=one.actor;
 const sign=(c:typeof one,scope:string)=>{const encode=(value:object)=>Buffer.from(JSON.stringify(value)).toString('base64url');const now=Math.floor(Date.now()/1000);const payload=encode({alg:'RS256',kid:'fixture'})+'.'+encode({scope,azp:c.name,typ:'Bearer',iss:issuer,sub:c.subject,aud:'mya-store-integration',iat:now,exp:now+300});return payload+'.'+signJwt('RSA-SHA256',Buffer.from(payload),privateKey).toString('base64url');};
 token=await sign(one,'reconcile.read');otherToken=await sign(two,'reconcile.read');noScope=await sign(one,'events.read');
 warehouse=(await db.insertInto('warehouses').values({code:'CAT157',name:'Synthetic warehouse'}).returning('id').executeTakeFirstOrThrow()).id;unit=(await db.insertInto('units').values({name:'Each',normalized_name:'each'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.updateTable('origin_integration_settings').set({warehouse_id:warehouse,enabled:true}).where('singleton','=',true).execute();
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',ORIGIN_INTEGRATION_ENABLED:'1',APP_ORIGIN:'http://localhost:5173',API_HOST:'127.0.0.1',PORT:3199,DATABASE_URL:url.href,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'employee',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'catalog-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,stock:number|null){const id=(await db.insertInto('products').values({sku:code,name:code,base_unit_id:unit,sale_price_vnd:'1000'}).returning('id').executeTakeFirstOrThrow()).id;if(stock!==null)await db.insertInto('stock_balances').values({warehouse_id:warehouse,product_id:id,on_hand:stock,avg_cost:'99.5'}).execute();return id;}

it('authenticates reconcile.read, denies browser/session/wrong scope and scopes immutable snapshot cursor',async()=>{
 const a=await sku('REC-A',6),b=await sku('REC-B',0);
 await db.insertInto('origin_product_mappings').values({origin_variant_id:'mapped-a',store_product_id:a}).execute();
 // Seed a valid mapping with a deliberately private receiver snapshot; the
 // authoritative order projection may expose only status and safe totals.
 const booking=(await sql<{id:string}>`insert into bookings(code,created_by,status,note,request_id,input_hash,origin_order_code)
   values('DH-RECON',${actorId},'OPEN','private-note',${randomUUID()},'fixture','WEB-RECON') returning id`.execute(db)).rows[0]!.id;
 await sql`insert into origin_order_mappings(client_id,origin_order_id,booking_id,input_hash,receiver_snapshot,warehouse_id,
  subtotal_vnd,discount_vnd,shipping_fee_vnd,prepaid_vnd,total_vnd,warnings)
  values(${clientId},'WEB-RECON',${booking},${'a'.repeat(64)},${JSON.stringify({phone:'0900000123',name:'Private fixture'})}::jsonb,${warehouse},1000,100,100,0,1000,'[]'::jsonb)`.execute(db);
 await sql`insert into origin_aggregate_versions(aggregate_kind,aggregate_id,version) values('order',${booking},1) on conflict do nothing`.execute(db);
 await relayOriginEvents(db,500);
 expect((await app.inject({method:'GET',url:prefix+'/reconciliation'})).statusCode).toBe(401);
 expect((await call('/reconciliation',{bearer:noScope})).statusCode).toBe(403);
 const first=await call('/reconciliation?limit=1');expect(first.statusCode,first.body).toBe(200);
 const page=first.json();expect(page.hasMore).toBe(true);expect(page.items).toHaveLength(1);
 expect((await call('/reconciliation?cursor='+page.nextCursor,{bearer:otherToken})).statusCode).toBe(410);
 const secondId=page.items[0].storeProductId===a?b:a;
 await db.updateTable('products').set({sale_price_vnd:'2200'}).where('id','=',secondId).execute();
 const second=await readOriginReconciliation(db,clientId,{cursor:page.nextCursor,limit:1});
 expect(second.items).toContainEqual(expect.objectContaining({storeProductId:secondId,salePriceVnd:'1000'}));
 expect(second.snapshotWatermark).toBe(page.snapshotWatermark);
 const tail=await readOriginReconciliation(db,clientId,{cursor:second.nextCursor!,limit:1});
 expect(tail.items).toEqual([{kind:'order',originOrderId:'WEB-RECON',webStatus:'PENDING_CONFIRMATION',version:'1',totalsHash:originOrderTotalsHash({subtotalVnd:'1000',discountVnd:'100',shippingFeeVnd:'100',prepaidVnd:'0',totalVnd:'1000'})}]);
 expect(tail.hasMore).toBe(false);
 expect(JSON.stringify([page,second,tail])).not.toMatch(/0900000123|Private fixture|private-note|avg_cost|availableBase/u);
 const current=await readOriginReconciliation(db,clientId,{limit:500});
 expect(current.items).toContainEqual(expect.objectContaining({storeProductId:secondId,salePriceVnd:'2200'}));
 const foreign=await readOriginReconciliation(db,otherId,{limit:500});expect(foreign.items.some(x=>x.kind==='order')).toBe(false);
 await db.updateTable('origin_integration_settings').set({low_stock_threshold:2}).where('singleton','=',true).execute();
 await expect(readOriginReconciliation(db,clientId,{cursor:page.nextCursor,limit:1})).rejects.toMatchObject({status:410});
});
it('02:00 Vietnam schedule, off gate, concurrent workers and immutable local alerts without repair',async()=>{
 expect(latestReconciliationDay(new Date('2027-01-02T01:59:59+07:00'))).toBe('2027-01-01');
 expect(latestReconciliationDay(new Date('2027-01-02T02:00:00+07:00'))).toBe('2027-01-02');
 const day=new Date('2027-01-02T02:01:00+07:00');
 expect(await runOriginNightlyReconciliation(db,false,day)).toEqual({captured:0,expired:0});
 expect(await readOriginReconciliationAdmin(db,true,day)).toMatchObject({awaiting:2,alert:true,runs:[]});
 const before=await sql`select id,sale_price_vnd::text from products order by id`.execute(db);
 const testUrl=new URL(process.env.TEST_DATABASE_URL!);testUrl.searchParams.set('options','-csearch_path='+schema);const other=makeDb(testUrl.href);
 try{await Promise.all([runOriginNightlyReconciliation(db,true,day),runOriginNightlyReconciliation(other,true,day)]);}
 finally{await other.destroy();}
 expect(await runOriginNightlyReconciliation(db,true,day)).toEqual({captured:0,expired:0});
 const admin=await readOriginReconciliationAdmin(db,true,day);
 expect(admin).toMatchObject({awaiting:0,alert:true,runs:[expect.objectContaining({comparison:'NOT_REPORTED',diagnostics:expect.objectContaining({unmappedActive:1})}),expect.objectContaining({comparison:'NOT_REPORTED'})]});
 expect((await sql`select id,sale_price_vnd::text from products order by id`.execute(db)).rows).toEqual(before.rows);
 await expect(sql`delete from origin_reconciliation_runs where kind='NIGHTLY'`.execute(db)).rejects.toThrow('immutable');
 await expect(sql`update origin_reconciliation_items set manifest='{}'::jsonb`.execute(db)).rejects.toThrow('immutable');
 await expect(db.transaction().execute(down)).rejects.toThrow('Cannot discard');
 // Sau 30 ngày chỉ dọn danh sách từng dòng; báo cáo tổng của đêm vẫn còn.
 const nightly=(await sql<{id:string}>`insert into origin_reconciliation_runs(client_id,kind,run_day,captured_at,watermark,settings_version,item_count,diagnostics)
  select client_id,kind,'2020-01-01',now()-interval '31 days',watermark,settings_version,1,diagnostics from origin_reconciliation_runs where kind='NIGHTLY' limit 1 returning id`.execute(db)).rows[0]!.id;
 await sql`insert into origin_reconciliation_items(run_id,ordinal,manifest) values(${nightly},1,'{"kind":"order"}')`.execute(db);
 const remaining=async()=>(await sql<{old:number;kept:number}>`select count(*) filter(where run_id=${nightly})::int old,count(*) filter(where run_id<>${nightly})::int kept from origin_reconciliation_items`.execute(db)).rows[0]!;
 const kept=(await remaining()).kept;await runOriginNightlyReconciliation(db,true,day);expect(await remaining()).toEqual({old:0,kept});
 expect((await sql`select id from origin_reconciliation_runs where id=${nightly}`.execute(db)).rows).toHaveLength(1);
 // The actual GET admin endpoint is role-gated and publishes only safe local diagnostics.
 const adminUser=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin test',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
 const session=randomUUID();await db.insertInto('sessions').values({user_id:adminUser,token_hash:createHash('sha256').update(session).digest('hex'),expires_at:new Date(Date.now()+60000)}).execute();
 const response=await app.inject({method:'GET',url:'/api/v1/settings/origin/reconciliation',headers:{cookie:'mya_session='+session}});
 expect(response.statusCode,response.body).toBe(200);expect(response.json()).toMatchObject({enabled:true,runs:expect.any(Array)});
 expect(response.body).not.toMatch(/0900000123|private-note|Private fixture/u);
 expect((await app.inject({method:'GET',url:'/api/v1/settings/origin/reconciliation'})).statusCode).toBe(401);
});
