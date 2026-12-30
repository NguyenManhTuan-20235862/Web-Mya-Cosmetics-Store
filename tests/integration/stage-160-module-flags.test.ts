import {createHash,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from '@playwright/test';
import {expect,it} from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import {enabledModules,type Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';

const all='goods,stocktake,sales,reports,origin';
const endpoints=['/api/v1/product-catalog','/api/v1/stocktakes','/api/v1/bookings','/api/v1/reports/filter-options','/api/v1/settings/origin'];
const paths=['/products','/inventory/stocktakes','/orders/bookings','/reports','/cashbook'];

it('only explicit module allowlist opens workspaces; production browser uses the same build off and on',async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('isolated test database required');
 const baseDb=makeDb(url.href),schema='flags160_'+randomUUID().replaceAll('-','');
 await baseDb.schema.createSchema(schema).execute();
 url.searchParams.set('options','-csearch_path='+schema);
 const db=makeDb(url.href);
 const cfg:Config={NODE_ENV:'production',APP_ORIGIN:'https://fixture.invalid',API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
 OIDC_ISSUER:'https://id.invalid',OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'flags160-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 const storage=new Storage(cfg);
 const apps:Awaited<ReturnType<typeof createApp>>[]=[];
 const browser=await chromium.launch({headless:true});
 const dist=resolve('apps/web/dist');
 let server:ReturnType<typeof createServer>|undefined;
 try{
  await migrate(db,schema);
  await stat(resolve(dist,'index.html'));
  for(const name of await readdir(resolve(dist,'assets'))){
   if(!name.endsWith('.js'))continue;
   const bundle=await readFile(resolve(dist,'assets',name),'utf8');
   for(const marker of ['products-preview','dashboard-preview','2026-11-23','/reports/workspace','Lập nhanh theo luồng cũ','ôi trường thử','óa đơn thử'])expect(bundle).not.toContain(marker);
  }
  for(const mode of ['development','test','production'] as const){
   expect(enabledModules({...cfg,NODE_ENV:mode})).toEqual([]);
   expect(enabledModules({...cfg,NODE_ENV:mode,LOCAL_POS_FIXTURE:'1'})).toEqual([]);
  }
  expect(()=>enabledModules({...cfg,ENABLED_MODULES:'goods,unknown'})).toThrow();
  expect(()=>enabledModules({...cfg,ENABLED_MODULES:'goods,goods'})).toThrow();
  const tokens:Record<string,string>={};
  for(const role of ['ADMIN','STAFF'] as const){
   const actor=await db.insertInto('users').values({issuer:'flags160',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
   const token=randomUUID();tokens[role]=token;
   await db.insertInto('sessions').values({user_id:actor.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  }
  for(const enabled of ['',all]){
   const app=await createApp({...cfg,ENABLED_MODULES:enabled,...(enabled?{ORIGIN_INTEGRATION_ENABLED:'1',TRIAL_MODE:'1'} as const:{})},db,storage);apps.push(app);await app.init();
   const cookie='mya_session='+tokens.ADMIN;
   const session=await app.inject({method:'GET',url:'/api/v1/session',headers:{cookie}});
   expect(session.statusCode).toBe(200);
   expect(session.json().enabledModules).toEqual(enabled?all.split(','):[]);
   for(const path of endpoints){
    const response=await app.inject({method:'GET',url:path,headers:{cookie}});
    expect(response.statusCode,path).toBe(enabled?200:404);
    const denied=await app.inject({method:'GET',url:path,headers:{cookie:'mya_session='+tokens.STAFF}});
    expect(denied.statusCode,path).toBe(enabled?403:404);
   }
   const machine=await app.inject({method:'GET',url:'/api/v1/integration/origin/catalog'});
   expect(machine.statusCode).toBe(enabled?401:404);
   if(enabled){
    const sample=await app.inject({method:'POST',url:'/api/v1/reports/snapshots',headers:{cookie,origin:cfg.APP_ORIGIN},payload:{report:'ENGINE_SAMPLE',from:'2026-01-01',to:'2026-01-01'}});
    expect(sample.statusCode).toBe(404);
   }
   server=createServer(async(req,res)=>{
    try{
     const path=new URL(req.url??'/','http://localhost').pathname;
     if(path.startsWith('/api/')||path.startsWith('/auth/')||path.startsWith('/health/')){
      const upstream=await app.inject({method:'GET',url:req.url??'/',headers:{cookie:req.headers.cookie??''}});
      res.writeHead(upstream.statusCode,{'content-type':String(upstream.headers['content-type']??'application/json')});res.end(upstream.rawPayload);return;
     }
     const file=resolve(dist,'.'+path);const target=path.startsWith('/assets/')&&file.startsWith(dist+sep)?file:resolve(dist,'index.html');
     const body=await readFile(target);const mime:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
     res.writeHead(200,{'content-type':mime[extname(target)]??'application/octet-stream'});res.end(body);
    }catch{res.writeHead(404);res.end();}
   });
   await new Promise<void>(r=>server!.listen(0,'127.0.0.1',r));
   const addr=server.address();if(!addr||typeof addr==='string')throw Error('fixture server failed');
   const base='http://127.0.0.1:'+addr.port;
   const context=await browser.newContext();await context.addCookies([{name:'mya_session',value:tokens.ADMIN,url:base}]);const page=await context.newPage();
   await page.goto(base+'/');
   await expect.poll(async()=>await page.getByRole('banner').count()).toBe(1);
   expect(await page.getByRole('banner').getByRole('button',{name:'Hàng hóa',exact:true}).count()).toBe(enabled?1:0);
   expect(await page.getByRole('link',{name:'Sổ quỹ',exact:true}).count()).toBe(enabled?1:0);
   expect(await page.getByRole('banner').getByRole('button',{name:'Báo cáo',exact:true}).count()).toBe(enabled?1:0);
   expect(await page.getByText('Bản dùng thử, dữ liệu mẫu',{exact:true}).count()).toBe(enabled?1:0);
   for(const path of paths){
    await page.goto(base+path);
    await expect.poll(()=>page.url()).toBe(base+(enabled?path:'/'));
    await expect.poll(async()=>await page.getByRole('banner').count()).toBe(1);
   }
   await context.close();await new Promise<void>(r=>server!.close(()=>r()));server=undefined;
  }
 }finally{
  if(server)await new Promise<void>(r=>server!.close(()=>r()));
  await browser.close();for(const app of apps)await app.close();storage.destroy();await db.destroy();await baseDb.schema.dropSchema(schema).cascade().execute();await baseDb.destroy();
 }
},180000);
