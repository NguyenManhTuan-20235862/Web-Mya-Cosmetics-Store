import {randomUUID,generateKeyPairSync,sign as signJwt} from 'node:crypto';
import {createServer,type Server} from 'node:http';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {enqueueOriginEvent,relayOriginEvents} from '../../apps/server/src/modules/origin-integration/outbox.js';
import {bookingInput,createBooking,openBooking,cancelBooking} from '../../apps/server/src/modules/booking/bookings.js';
import {readOriginCatalogProjection} from '../../apps/server/src/modules/origin-integration/catalog.js';
const schema='catalog157_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,server:Server,token:string,otherToken:string,noScope:string,warehouse:string,unit:string,clientId:string;
const prefix='/api/v1/integration/origin';
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function call(path:string,options:{method?:'GET'|'POST';payload?:object;bearer?:string;etag?:string}={}){
 return app.inject({method:options.method??'GET',url:prefix+path,headers:{authorization:'Bearer '+(options.bearer??token),...(options.etag?{'if-none-match':options.etag}:{})},...(options.payload?{payload:options.payload}:{})});
}
async function request(path:string,options:Parameters<typeof call>[1]={},status=200){let response=await call(path,options);for(let i=0;i<30&&response.statusCode===429&&status!==429;i++){await sleep(Number(response.headers['retry-after']??1)*1000);response=await call(path,options);}expect(response.statusCode,response.body).toBe(status);return response;}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});const jwk=publicKey.export({format:'jwk'});Object.assign(jwk,{kid:'fixture',alg:'RS256',use:'sig'});server=createServer((req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[jwk]}));});await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string')throw Error('Fixture issuer');const issuer='http://127.0.0.1:'+address.port+'/realms/catalog-fixture';
 const createClient=async(name:string)=>{const subject=randomUUID();const actor=(await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:randomUUID(),display_name:name,role:'STAFF',active:false}).returning('id').executeTakeFirstOrThrow()).id;const client=(await db.insertInto('origin_integration_clients').values({issuer,client_id:name,subject,actor_id:actor,enabled:true}).returning('id').executeTakeFirstOrThrow()).id;return {subject,client,name};};
 const one=await createClient('origin-fixture'),two=await createClient('origin-other');clientId=one.client;
 const sign=(c:typeof one,scope:string)=>{const encode=(value:object)=>Buffer.from(JSON.stringify(value)).toString('base64url');const now=Math.floor(Date.now()/1000);const payload=encode({alg:'RS256',kid:'fixture'})+'.'+encode({scope,azp:c.name,typ:'Bearer',iss:issuer,sub:c.subject,aud:'mya-store-integration',iat:now,exp:now+300});return payload+'.'+signJwt('RSA-SHA256',Buffer.from(payload),privateKey).toString('base64url');};
 token=await sign(one,'catalog.read');otherToken=await sign(two,'catalog.read');noScope=await sign(one,'events.read');
 warehouse=(await db.insertInto('warehouses').values({code:'CAT157',name:'Synthetic warehouse'}).returning('id').executeTakeFirstOrThrow()).id;unit=(await db.insertInto('units').values({name:'Each',normalized_name:'each'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.updateTable('origin_integration_settings').set({warehouse_id:warehouse,enabled:true}).where('singleton','=',true).execute();
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',ORIGIN_INTEGRATION_ENABLED:'1',APP_ORIGIN:'http://localhost:5173',API_HOST:'127.0.0.1',PORT:3197,DATABASE_URL:url.href,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'employee',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'catalog-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,stock:number|null){const id=(await db.insertInto('products').values({sku:code,name:code,base_unit_id:unit,sale_price_vnd:'1000'}).returning('id').executeTakeFirstOrThrow()).id;if(stock!==null)await db.insertInto('stock_balances').values({warehouse_id:warehouse,product_id:id,on_hand:stock,avg_cost:'99.5'}).execute();return id;}
it('catalog snapshot retains exact pages across rename, delta emits stable UUID tombstone, validates only safe statuses and scoped cursors',async()=>{
 const a=await sku('CAT-A',5),b=await sku('CAT-B',6),zero=await sku('CAT-ZERO',0),unknown=await sku('CAT-UNKNOWN',null);
 // In the integrated stack, source hooks already enqueue initial versions. Drain those before snapshot; isolated migration100 has none.
 while(await relayOriginEvents(db)>0){ /* drain committed prefix */ }
 await request('/catalog',{bearer:noScope},403);const first=await request('/catalog?limit=1');const page=first.json();expect(page.hasMore).toBe(true);expect(page.deltaCursor).toBeNull();expect(page.eventCursor).toBeNull();expect(page.items[0]).not.toHaveProperty('availableBase');expect(page.items[0]).not.toHaveProperty('cost');expect(page.items[0].images).toEqual([]);
 await request('/catalog?limit=1',{etag:first.headers.etag as string},304);await request('/catalog?cursor='+page.nextCursor,{bearer:otherToken},410);await request('/catalog?cursor=garbage',{},410);
 await db.updateTable('products').set({sku:'CAT-RENAMED'}).where('id','=',a).execute();const changed=(await readOriginCatalogProjection(db,[a]))[0]!;const {version:_,...projection}=changed;void _;
 if(!(await db.selectFrom('origin_outbox').select('event_id').where('aggregate_id','=',a).where('sequence','is',null).executeTakeFirst()))await db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'catalog.changed',aggregateId:a,reason:'SELLABILITY_CHANGED',projection}));
 await db.updateTable('products').set({active:false}).where('id','=',b).execute();if(!(await db.selectFrom('origin_outbox').select('event_id').where('aggregate_id','=',b).where('sequence','is',null).executeTakeFirst()))await db.transaction().execute(trx=>enqueueOriginEvent(trx,{type:'catalog.tombstone',aggregateId:b,reason:'SELLABILITY_CHANGED',projection:{storeProductId:b,sku:'CAT-B',active:false,deletedAt:new Date().toISOString()}}));while(await relayOriginEvents(db)>0){ /* drain committed prefix */ }
 const aVersion=(await db.selectFrom('origin_aggregate_versions').select('version').where('aggregate_kind','=','catalog').where('aggregate_id','=',a).executeTakeFirstOrThrow()).version;const bVersion=(await db.selectFrom('origin_aggregate_versions').select('version').where('aggregate_kind','=','catalog').where('aggregate_id','=',b).executeTakeFirstOrThrow()).version;
 let next=page.nextCursor,delta:string|null=null;const frozen=[...page.items];while(next){const r=(await request('/catalog?cursor='+next)).json();frozen.push(...r.items);next=r.nextCursor;delta=r.deltaCursor;if(!r.hasMore)expect(r.eventCursor).toMatch(/^[0-9a-f-]{36}$/u);expect(r.snapshotWatermark).toBe(page.snapshotWatermark);}
 expect(frozen.map(x=>x.sku).sort()).toEqual(['CAT-A','CAT-B','CAT-UNKNOWN','CAT-ZERO']);expect(delta).toBeTruthy();
 let d=(await request('/catalog/changes?cursor='+delta)).json();const changes=[...d.items];while(d.hasMore){d=(await request('/catalog/changes?cursor='+d.nextCursor)).json();changes.push(...d.items);}expect(changes).toEqual([expect.objectContaining({storeProductId:a,sku:'CAT-RENAMED',version:aVersion,active:true}),expect.objectContaining({storeProductId:b,active:false,version:bVersion})]);
 const staff=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Fixture admin',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
 const booking=await createBooking(db,staff,bookingInput.parse({requestId:randomUUID(),lines:[{productId:a,unitId:unit,quantity:2}]}));
 const testLine={storeProductId:a,sku:'CAT-A',quantity:4,expectedUnitPriceVnd:'1000'};
 const one=(async(line:typeof testLine)=> (await request('/checkout/validate',{method:'POST',payload:{lines:[line]}})).json().lines[0]);
 expect(await one(testLine)).toMatchObject({eligible:true,stockStatus:'low'});await openBooking(db,staff,booking.id,true);
 expect(await one(testLine)).toMatchObject({eligible:false,reason:'STOCK_INSUFFICIENT'});
 expect(await one({...testLine,expectedUnitPriceVnd:'999'})).toMatchObject({eligible:false,reason:'PRICE_CHANGED'});await cancelBooking(db,staff,booking.id,{reason:'Fixture'},true,true);
 expect(await one(testLine)).toMatchObject({eligible:true});
 const lines=[{storeProductId:a,sku:'CAT-A',quantity:3,expectedUnitPriceVnd:'1000'},{storeProductId:a,sku:'CAT-A',quantity:3,expectedUnitPriceVnd:'1000'},{storeProductId:b,sku:'CAT-B',quantity:1,expectedUnitPriceVnd:'1000'},{storeProductId:zero,sku:'CAT-ZERO',quantity:1,expectedUnitPriceVnd:'1000'},{storeProductId:unknown,sku:'CAT-UNKNOWN',quantity:1,expectedUnitPriceVnd:'1000'}];
 const valid=(await request('/checkout/validate',{method:'POST',payload:{lines}})).json();expect(valid.lines).toEqual([expect.objectContaining({storeProductId:a,sku:'CAT-RENAMED',requestedQuantity:6,eligible:false,stockStatus:'low',reason:'STOCK_INSUFFICIENT'}),expect.objectContaining({storeProductId:b,eligible:false,priceVnd:null,reason:'SKU_NOT_SELLABLE'}),expect.objectContaining({storeProductId:zero,stockStatus:'out',eligible:false}),expect.objectContaining({storeProductId:unknown,stockStatus:'unknown',reason:'STORE_UNAVAILABLE'})]);expect(valid.lines.every((l:object)=>!('availableBase' in l))).toBe(true);
 await db.updateTable('origin_integration_settings').set({low_stock_threshold:2}).where('singleton','=',true).execute();await request('/catalog/changes?cursor='+d.nextCursor,{},410);
},120000);
it('10,000 synthetic SKUs via authenticated actual HTTP pages in <30s with real rate limiter',async()=>{
 await sql`insert into products(id,sku,name,base_unit_id,sale_price_vnd) select md5('cat157-'||i)::uuid,'CAT157-'||i,'Synthetic '||i,${unit},1000 from generate_series(1,10000)i`.execute(db);
 await sql`insert into stock_balances(warehouse_id,product_id,on_hand) select ${warehouse},id,10 from products where sku like 'CAT157-%'`.execute(db);
 // Fresh isolated principal bucket; no limiter bypass, all 21 pages authenticated and backoff honors Retry-After.
 const start=performance.now(),ids=new Set<string>();let path='/catalog?limit=500',pages=0;
 for(;;){const p=(await request(path,{bearer:otherToken})).json();pages++;for(const item of p.items){expect(ids.has(item.storeProductId)).toBe(false);ids.add(item.storeProductId);}if(!p.hasMore)break;path='/catalog?cursor='+p.nextCursor;}
 const elapsed=performance.now()-start;console.log('Actual authenticated catalog HTTP',JSON.stringify({rows:ids.size,pages,elapsedMs:elapsed,rate:60,burst:10,clientId:clientId?'synthetic':null}));expect(ids.size).toBe(10003);expect(elapsed).toBeLessThan(30000);
},120000);
