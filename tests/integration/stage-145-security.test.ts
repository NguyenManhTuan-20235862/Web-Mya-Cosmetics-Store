import {createHash,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {uploadProductImage} from '../../apps/server/src/modules/catalog/product-images.js';
import {testPng} from '../product-image-fixture.js';
import {cleanExpiredAuth} from '../../apps/server/src/modules/identity/auth-cleanup.js';

const schema='sec145_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
const id=randomUUID();
type Verb='GET'|'POST'|'PUT'|'PATCH'|'DELETE';
type App=Awaited<ReturnType<typeof createApp>>;
const spec=JSON.parse(readFileSync(new URL('../../docs/openapi.yaml',import.meta.url),'utf8')) as {paths:Record<string,Record<string,unknown>>};
const routes=Object.entries(spec.paths).flatMap(([path,ops])=>Object.keys(ops).filter(m=>/^(get|post|put|patch|delete)$/u.test(m) && !path.startsWith('/api/v1/integration/origin/')).map(m=>({method:m.toUpperCase() as Verb,path})));
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,dev:App,prod:App,storage:Storage;
let staff:string,admin:string,expired:string;
const devRegistered:string[]=[],prodRegistered:string[]=[];
const publicRoutes=new Set(['/health/live','/health/ready','/auth/login','/auth/callback']);
const sessionRoutes=new Set(['/auth/account','/auth/logout','/api/v1/session','/api/v1/reauth','/api/v1/reauth/status']);
async function account(role:'ADMIN'|'STAFF',isExpired=false){
  const {id}=await db.insertInto('users').values({issuer:'stage145',subject:randomUUID(),display_name:'Fixture',role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+(isExpired?-5000:600000))}).execute();
  return 'mya_session='+token;
}
beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Only isolated test DB');
  root=makeDb(u.href);await root.schema.createSchema(schema).execute();
  u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'sec145-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);
  dev=await createApp(config,db,storage);
  prod=await createApp({...config,NODE_ENV:'production',ENABLED_MODULES:'',APP_ORIGIN:'https://store.invalid',OIDC_ISSUER:'https://id.invalid'},db,storage);
  for(const [app,registered] of [[dev,devRegistered],[prod,prodRegistered]] as const){
    app.getHttpAdapter().getInstance().addHook('onRoute',(r:{method:string;url:string})=>{if(r.method!=='HEAD')registered.push(r.method+' '+r.url);});
    await app.init();
  }
  staff=await account('STAFF');admin=await account('ADMIN');expired=await account('STAFF',true);
},90000);
afterAll(async()=>{await dev?.close();await prod?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
function actual(path:string){return path.replace(/\{([^}]+)\}/gu,(_m,p:string)=>p==='kind'?(path.includes('/sales-documents/')?'BOOKING':'categories'):p==='directory'?'BOOKING':p==='scope'?'sku':id);}
const send=(app:App,method:Verb,path:string,from:string,cookie?:string)=>{
  const url=actual(path);
  const binary=method==='POST'&&path==='/api/v1/product-image-uploads';
  const image=method==='PUT'&&(path.endsWith('/avatar')||path.endsWith('/logo'));
  return app.inject({method,url,headers:{origin:from,...(cookie?{cookie}:{}),...(binary?{'content-type':'application/octet-stream'}:image?{'content-type':'image/png'}:{})},
    ...(binary||image?{payload:Buffer.from([0])}:method==='GET'?{}:method==='DELETE'?{}:{payload:{}})});
};
it('inventory matches both runtime configurations and deny-default guard matrix',async()=>{
  const expected=routes.map(r=>r.method+' '+r.path.replace(/\{([^}]+)\}/gu,':$1')).sort();
  expect(routes.length).toBeGreaterThanOrEqual(211);
  const machine = Object.entries(spec.paths).filter(([path]) => path.startsWith('/api/v1/integration/origin/'))
    .flatMap(([path,ops])=>Object.keys(ops).filter(m=>/^(get|post)$/u.test(m)).map(m=>m.toUpperCase()+' '+path.replace(/\{([^}]+)\}/gu,':$1'))).sort();
  const machineRoute = (route:string)=>route.includes(' /api/v1/integration/origin/');
  expect(devRegistered.filter(machineRoute).sort()).toEqual(machine);
  expect(prodRegistered.filter(machineRoute).sort()).toEqual(machine);
  expect(devRegistered.filter(x=>!machineRoute(x)).sort()).toEqual(expected);
  expect(prodRegistered.filter(x=>!machineRoute(x)).sort()).toEqual(expected);
  for (const route of machine) {
    const [method,path] = route.split(' ') as [Verb,string];
    const response = await dev.inject({method,url:path.replace(/:originOrderId/u,'fixture'),headers:{cookie:admin,origin},...(method==='POST'?{payload:{}}:{})});
    expect([403,503], route).toContain(response.statusCode);
  }
  const observations:string[]=[];const failures:string[]=[];
  for(const r of routes){
    if(publicRoutes.has(r.path)){observations.push([r.method,r.path,'public'].join('|'));continue;}
    const session=sessionRoutes.has(r.path);
    const anon=await send(dev,r.method,r.path,origin);
    const none=await send(dev,r.method,r.path,origin,staff);
    const stale=await send(dev,r.method,r.path,origin,expired);
    const prodAnon=await send(prod,r.method,r.path,'https://store.invalid');
    // Logout consumes its session: give the production-mode check its own Staff session.
    const prodNone=await send(prod,r.method,r.path,'https://store.invalid',r.path==='/auth/logout'?await account('STAFF'):staff);
    let wrongOrigin:number|string='-';
    if(r.method!=='GET')wrongOrigin=(await send(dev,r.method,r.path,'https://wrong.invalid',admin)).statusCode;
    observations.push([r.method,r.path,anon.statusCode,none.statusCode,stale.statusCode,prodAnon.statusCode,prodNone.statusCode,wrongOrigin].join('|'));
    if(anon.statusCode!==401||stale.statusCode!==401||(!session&&none.statusCode!==403)||(session&&none.statusCode!==({ '/auth/account':302,'/auth/logout':204,'/api/v1/session':200,'/api/v1/reauth':422,'/api/v1/reauth/status':422 } as Record<string,number>)[r.path])||(![401,404].includes(prodAnon.statusCode))||(!session&&![403,404].includes(prodNone.statusCode))||(r.method!=='GET'&&wrongOrigin!==403))failures.push(observations.at(-1)!);
    if(r.path==='/auth/logout')staff=await account('STAFF');
  }
  // Include guard observations in failures; successful runs stay concise.
  expect(observations.length).toBe(routes.length);
  expect(failures).toEqual([]);
},120000);
// SYS-AC-20, route delta 149-151 plus existing document download. Real routes, no mock grants.
const stage149To151 = [
  ['GET','/api/v1/customers/{id}/debt'],
  ['GET','/api/v1/delivery-sales-returns/{id}/refund-options'],
  ['GET','/api/v1/print-documents/source/{kind}/{sourceId}'],
  ['GET','/api/v1/print-documents/{id}/pdf'],
  ['GET','/api/v1/receipt-import-template'],
  ['GET','/api/v1/shipment-assignees'],
  ['GET','/api/v1/shipments/{id}/sales-return-options'],
  ['GET','/api/v1/supplier-finance'],
  ['GET','/api/v1/suppliers/{id}/debt'],
  ['POST','/api/v1/customers/{id}/debt/adjustments'],
  ['POST','/api/v1/customers/{id}/debt/allocations'],
  ['POST','/api/v1/customers/{id}/debt/receipts'],
  ['POST','/api/v1/delivery-sales-returns/{id}/refunds'],
  ['POST','/api/v1/price-lists/{id}/operations/apply'],
  ['POST','/api/v1/price-lists/{id}/operations/preview'],
  ['POST','/api/v1/receipt-import/preview'],
  ['POST','/api/v1/shipments/export'],
  ['POST','/api/v1/shipments/{id}/assignment'],
  ['POST','/api/v1/shipments/{id}/sales-returns'],
  ['POST','/api/v1/suppliers/{id}/debt'],
  ['POST','/api/v1/suppliers/{id}/debt/{operationId}/void'],
  ['GET','/api/v1/documents/{id}/pdf'],
] as const;
it('SYS-AC-20 rejects anonymous, expired and ungranted Staff on each new 149–151 endpoint and PDF download',async()=>{
  const ungranted=await account('STAFF');
  for(const [method,path] of stage149To151){
    expect(routes.some(r=>r.method===method&&r.path===path),path).toBe(true);
    expect((await send(dev,method,path,origin)).statusCode,path).toBe(401);
    expect((await send(dev,method,path,origin,expired)).statusCode,path).toBe(401);
    expect((await send(dev,method,path,origin,ungranted)).statusCode,path).toBe(403);
    if(method!=='GET')expect((await send(dev,method,path,'https://wrong.invalid',admin)).statusCode,path).toBe(403);
  }
});
it('public health and callback without an OIDC state are safe',async()=>{
  expect((await dev.inject({method:'GET',url:'/health/live'})).statusCode).toBe(200);
  expect((await dev.inject({method:'GET',url:'/health/ready'})).statusCode).toBe(200);
  expect((await dev.inject({method:'GET',url:'/auth/callback'})).statusCode).toBe(401);
});
it('browser reopening a finished login returns to the login page without leaking the request',async()=>{
  const browser='text/html,application/xhtml+xml,*/*;q=0.8';
  const back=await dev.inject({method:'GET',url:'/auth/callback?code=FIXTURE-SECRET&state=used',headers:{accept:browser}});
  expect(back.statusCode).toBe(302);
  expect(back.headers.location).toBe('/?login_error=LOGIN_EXPIRED');
  // The state cookie may outlive its one-time flow: it must be cleared on the way back.
  const used=await dev.inject({method:'GET',url:'/auth/callback?code=x&state=used',headers:{accept:browser,cookie:'mya_oidc_state=used'}});
  expect(used.headers.location).toBe('/?login_error=LOGIN_EXPIRED');
  expect(String(used.headers['set-cookie'])).toMatch(/^mya_oidc_state=;/u);
  expect(String(used.headers['set-cookie'])).not.toContain('mya_session');
  expect((await dev.inject({method:'GET',url:'/auth/callback',headers:{accept:'application/json'}})).statusCode).toBe(401);
});

it('OIDC login emits S256, hashed state, nonce and bounded flow; callback rejects mismatched and replayed state',async()=>{
  let issuer='';let tokenRequests=0;
  const server=createServer((req,res)=>{
    if(req.url==='/.well-known/openid-configuration'){
      res.setHeader('content-type','application/json');
      res.end(JSON.stringify({issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',jwks_uri:issuer+'/jwks',
        response_types_supported:['code'],subject_types_supported:['public'],id_token_signing_alg_values_supported:['RS256'],
        token_endpoint_auth_methods_supported:['client_secret_basic'],code_challenge_methods_supported:['S256']}));
    }else{tokenRequests++;res.writeHead(400,{'content-type':'application/json'}).end(JSON.stringify({error:'invalid_grant'}));}
  });
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const addr=server.address();
  if(!addr||typeof addr==='string'){server.close();throw Error('Fixture address missing');}
  issuer='http://127.0.0.1:'+addr.port;
  let oidcApp:App|undefined;
  const secureOrigin='https://store.invalid';
  try{
    oidcApp=await createApp({NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',APP_ORIGIN:secureOrigin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:process.env.TEST_DATABASE_URL!,
      OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'sec145-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1},db,storage);
    await oidcApp.init();
    const started=await oidcApp.inject({method:'GET',url:'/auth/login'});
    expect(started.statusCode).toBe(302);
    const redirect=new URL(String(started.headers.location));
    const state=redirect.searchParams.get('state')!;
    const nonce=redirect.searchParams.get('nonce')!;
    expect(redirect.searchParams.get('code_challenge_method')).toBe('S256');
    expect.soft(redirect.searchParams.get('prompt')).toBe('login');
    expect(redirect.searchParams.get('redirect_uri')).toBe(secureOrigin+'/auth/callback');
    expect(state.length).toBeGreaterThan(20);expect(nonce.length).toBeGreaterThan(20);
    const cookie=String(started.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/iu);expect(cookie).toMatch(/Secure/iu);expect(cookie).toMatch(/SameSite=Lax/iu);
    expect(cookie).toMatch(/Max-Age=600/iu);expect(cookie).toMatch(/Path=\/auth\/callback/iu);
    const flow=await db.selectFrom('oidc_flows').selectAll().where('state_hash','=',createHash('sha256').update(state).digest('hex')).executeTakeFirstOrThrow();
    expect(flow.nonce===nonce).toBe(true);
    expect(redirect.searchParams.get('code_challenge')===createHash('sha256').update(flow.verifier).digest('base64url')).toBe(true);
    expect(+flow.expires_at-Date.now()).toBeLessThanOrEqual(600000);
    const bad=await oidcApp.inject({method:'GET',url:'/auth/callback?code=fixture&state='+randomUUID(),headers:{cookie:'mya_oidc_state='+state}});
    expect(bad.statusCode).toBe(401);expect(tokenRequests).toBe(0);
    expect(await db.selectFrom('oidc_flows').select('state_hash').where('state_hash','=',flow.state_hash).executeTakeFirst()).toBeUndefined();
    expect((await oidcApp.inject({method:'GET',url:'/auth/callback?code=fixture&state='+state,headers:{cookie:'mya_oidc_state='+state}})).statusCode).toBe(401);
    // Login attempts from the same socket cannot rotate an untrusted forwarded header.
    for(let i=0;i<29;i++){
      const accepted=await oidcApp.inject({method:'GET',url:'/auth/login',headers:{'x-forwarded-for':'192.0.2.'+(i+1)}});
      expect(accepted.statusCode).toBe(302);
    }
    const count=await db.selectFrom('oidc_flows').select(eb=>eb.fn.countAll().as('count')).executeTakeFirstOrThrow();
    const limited=await oidcApp.inject({method:'GET',url:'/auth/login',headers:{'x-forwarded-for':'192.0.2.200'}});
    expect.soft(limited.statusCode).toBe(429);
    expect.soft(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect.soft(await db.selectFrom('oidc_flows').select(eb=>eb.fn.countAll().as('count')).executeTakeFirstOrThrow()).toEqual(count);
  }finally{await oidcApp?.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

// Reviewed role-only guards, independent of grant checks. Keep this list synchronized with route changes.
const adminOnly = [
  ['GET','/api/v1/customers/import-template'],
  ['POST','/api/v1/customers/import/preview'],
  ['POST','/api/v1/customers/import/commit'],
  ['GET','/api/v1/suppliers/import-template'],
  ['POST','/api/v1/suppliers/import/preview'],
  ['POST','/api/v1/suppliers/import/commit'],
  ['POST','/api/v1/bookings/{id}/confirm-local-pos'],
  ['PATCH','/api/v1/bookings/{id}/booked-date'],
  ['GET','/api/v1/cashbook/accounts'],
  ['POST','/api/v1/cashbook/accounts'],
  ['PATCH','/api/v1/cashbook/accounts/{id}'],
  ['POST','/api/v1/cashbook/accounts/{id}/remove'],
  ['GET','/api/v1/cashbook/vouchers'],
  ['GET','/api/v1/cashbook/vouchers/{id}'],
  ['POST','/api/v1/cashbook/vouchers'],
  ['POST','/api/v1/cashbook/vouchers/{id}/void'],
  ['POST','/api/v1/cashbook/transfers'],
  ['POST','/api/v1/cashbook/transfers/{id}/void'],
  ['GET','/api/v1/bookings/{id}/deposits'],
  ['POST','/api/v1/bookings/{id}/deposits'],
  ['POST','/api/v1/bookings/{id}/deposits/{receiptId}/refund'],
  ['POST','/api/v1/bookings/{id}/deposits/cancel-booking'],
  ['GET','/api/v1/cashbook/reconciliation'],
  ['GET','/api/v1/products/{id}/delete-check'],
  ['DELETE','/api/v1/products/{id}'],
  ['POST','/api/v1/product-attributes'],
  ['PATCH','/api/v1/product-attributes/{id}'],
  ['DELETE','/api/v1/product-attributes/{id}'],
  ['PATCH','/api/v1/catalog-settings/{kind}/{id}'],
  ['DELETE','/api/v1/catalog-settings/{kind}/{id}'],
  ['PUT','/api/v1/catalog-settings/categories/order'],
  ['POST','/api/v1/units'],
  ['PATCH','/api/v1/units/{id}'],
  ['DELETE','/api/v1/units/{id}'],
  ['PUT','/api/v1/products/{id}/base-unit'],
  ['GET','/api/v1/products/{id}/stock-balance-cost'],
  ['GET','/api/v1/dashboard/sales'],
  ['GET','/api/v1/dashboard/revenue'],
  ['GET','/api/v1/dashboard/ranking'],
  ['GET','/api/v1/dashboard/activity'],
  ['GET','/api/v1/settings/delivery'],
  ['POST','/api/v1/settings/delivery'],
  ['GET','/api/v1/delivery/cod'],
  ['POST','/api/v1/delivery/cod'],
  ['POST','/api/v1/delivery-invoices/{id}/cancel'],
  ['GET','/api/v1/delivery/overview'],
  ['GET','/api/v1/employees'],
  ['GET','/api/v1/employees/{id}'],
  ['GET','/api/v1/employees/{id}/avatar'],
  ['GET','/api/v1/employee-list-columns'],
  ['GET','/api/v1/price-list-matrix'],
  ['GET','/api/v1/price-list-matrix/columns'],
  ['PUT','/api/v1/price-list-matrix/columns'],
  ['POST','/api/v1/price-lists'],
  ['GET','/api/v1/price-lists/{id}/items'],
  ['POST','/api/v1/price-lists/{id}/operations/preview'],
  ['POST','/api/v1/price-lists/{id}/operations/apply'],
  ['PUT','/api/v1/price-lists/{id}/items/{productId}/{unitId}'],
  ['POST','/api/v1/purchase-returns/export'],
  ['POST','/api/v1/purchase-receipts/export'],
  ['GET','/api/v1/receipt-workspace-receivers'],
  ['GET','/api/v1/sales-returns/{id}/refund-options'],
  ['POST','/api/v1/sales-returns/{id}/refunds'],
  ['GET','/api/v1/settings/store-profile'],
  ['PATCH','/api/v1/settings/store-profile'],
  ['GET','/api/v1/settings/store-profile/logo'],
  ['PUT','/api/v1/settings/store-profile/logo'],
  ['DELETE','/api/v1/settings/store-profile/logo'],
  ['GET','/api/v1/settings/store-profile/administrative-areas'],
  ['GET','/api/v1/settings/customers'],
  ['PATCH','/api/v1/settings/customers'],
  ['GET','/api/v1/users'],
  ['GET','/api/v1/user-list-columns'],
  ['PUT','/api/v1/user-list-columns'],
  ['POST','/api/v1/employees'],
  ['PATCH','/api/v1/employees/{id}'],
  ['POST','/api/v1/employees/{id}/status'],
  ['PUT','/api/v1/employees/{id}/avatar'],
  ['DELETE','/api/v1/employees/{id}/avatar'],
  ['PUT','/api/v1/employee-list-columns'],
  ['GET','/api/v1/users/available-employees'],
  ['POST','/api/v1/users'],
  ['PATCH','/api/v1/users/{id}'],
  ['POST','/api/v1/users/{id}/status'],
  ['POST','/api/v1/users/{id}/reset-password'],
  ['GET','/api/v1/users/{id}/permissions'],
  ['PUT','/api/v1/users/{id}/permissions'],
  ['GET','/api/v1/users/{id}'],
  ['POST','/api/v1/stocktakes/export'],
  ['POST','/api/v1/stocktakes/{id}/export'],
  ['POST','/api/v1/stocktakes/{id}/balance-preview'],
  ['POST','/api/v1/stocktakes/{id}/balance'],
  ['POST','/api/v1/suppliers'],
  ['PATCH','/api/v1/suppliers/{id}'],
  ['POST','/api/v1/suppliers/export'],
  ['POST','/api/v1/supplier-groups'],
] as const;
// 151.5: explicitly granted counter routes remain deny-by-default and trial-only.
const scopedCounter = [
  ['POST','/api/v1/pos/checkout',422],
  ['GET','/api/v1/pos/options',200],
  ['GET','/api/v1/pos/items',422],
  ['GET','/api/v1/pos/customers',200],
  ['GET','/api/v1/invoices',200],
  ['GET','/api/v1/invoices/{id}',404],
  ['POST','/api/v1/delivery-invoices',422],
  ['POST','/api/v1/shipments/{id}/return',422],
  ['POST','/api/v1/shipments/{id}/transitions',422],
  ['GET','/api/v1/shipments',200],
  ['GET','/api/v1/shipments/{id}',404],
  ['POST','/api/v1/sales-returns',422],
  ['GET','/api/v1/sales-returns',200],
  ['GET','/api/v1/sales-returns/{id}',404],
  ['GET','/api/v1/invoices/{id}/sales-return-options',404],
  ['GET','/api/v1/delivery/payment-options',200],
  ['GET','/api/v1/sales-returns/filter-options',200],
  ['GET','/api/v1/shipments/{id}/sales-return-options',404],
  ['POST','/api/v1/shipments/{id}/sales-returns',422],
] as const;
const disabledInProduction = [
  ['GET','/api/v1/suppliers/import-template'],
  ['POST','/api/v1/suppliers/import/preview'],
  ['POST','/api/v1/suppliers/import/commit'],
  ['GET','/api/v1/delivery/payment-options'],
  ['POST','/api/v1/reports/snapshots/{id}/export'],
  ['POST','/api/v1/reports/snapshots'],
  ['GET','/api/v1/reports/snapshots/{id}'],
  ['GET','/api/v1/dashboard/activity'],
  ['GET','/api/v1/dashboard/ranking'],
  ['GET','/api/v1/dashboard/revenue'],
  ['GET','/api/v1/dashboard/sales'],
  ['POST','/api/v1/shipments/{id}/return'],
  ['GET','/api/v1/delivery/cod'],
  ['POST','/api/v1/delivery/cod'],
  ['POST','/api/v1/shipments/{id}/transitions'],
  ['POST','/api/v1/delivery-invoices/{id}/cancel'],
  ['GET','/api/v1/delivery/overview'],
  ['GET','/api/v1/settings/delivery'],
  ['POST','/api/v1/settings/delivery'],
  ['POST','/api/v1/delivery-invoices'],
  ['GET','/api/v1/shipments'],
  ['GET','/api/v1/shipments/{id}'],
  ['POST','/api/v1/pos/checkout'],
  ['GET','/api/v1/pos/options'],
  ['GET','/api/v1/pos/items'],
  ['GET','/api/v1/pos/customers'],
  ['POST','/api/v1/sales-returns'],
  ['GET','/api/v1/sales-returns'],
  ['GET','/api/v1/sales-returns/{id}'],
  ['GET','/api/v1/invoices/{id}/sales-return-options'],
  ['GET','/api/v1/sales-returns/{id}/refund-options'],
  ['POST','/api/v1/sales-returns/{id}/refunds'],
  ['GET','/api/v1/invoices'],
  ['GET','/api/v1/invoices/{id}'],
  ['GET','/api/v1/cashbook/reconciliation'],
  ['GET','/api/v1/bookings/{id}/deposits'],
  ['POST','/api/v1/bookings/{id}/deposits'],
  ['POST','/api/v1/bookings/{id}/deposits/{receiptId}/refund'],
  ['POST','/api/v1/bookings/{id}/deposits/cancel-booking'],
  ['POST','/api/v1/cashbook/vouchers/{id}/void'],
  ['POST','/api/v1/cashbook/transfers'],
  ['POST','/api/v1/cashbook/transfers/{id}/void'],
  ['POST','/api/v1/cashbook/vouchers'],
  ['GET','/api/v1/cashbook/vouchers'],
  ['GET','/api/v1/cashbook/vouchers/{id}'],
  ['GET','/api/v1/cashbook/accounts'],
  ['POST','/api/v1/cashbook/accounts'],
  ['PATCH','/api/v1/cashbook/accounts/{id}'],
  ['POST','/api/v1/cashbook/accounts/{id}/remove'],
  ['POST','/api/v1/stocktakes/{id}/balance-preview'],
  ['POST','/api/v1/stocktakes/{id}/balance'],
  ['POST','/api/v1/stocktakes/{id}/cancel'],
  ['GET','/api/v1/bookings'],
  ['POST','/api/v1/bookings'],
  ['PATCH','/api/v1/bookings/{id}'],
  ['POST','/api/v1/bookings/{id}/open'],
  ['POST','/api/v1/bookings/{id}/cancel'],
  ['POST','/api/v1/bookings/{id}/confirm-local-pos'],
  ['GET','/api/v1/bookings/price-lists'],
  ['POST','/api/v1/bookings/merge'],
  ['POST','/api/v1/bookings/{id}/finish'],
  ['PATCH','/api/v1/bookings/{id}/booked-date'],
  ['GET','/api/v1/stocktake-favorites'],
  ['PUT','/api/v1/stocktakes/{id}/favorite'],
  ['GET','/api/v1/stocktake-list-columns'],
  ['PUT','/api/v1/stocktake-list-columns'],
  ['GET','/api/v1/stocktake-template'],
  ['POST','/api/v1/stocktake-import/preview'],
  ['POST','/api/v1/stocktakes/export'],
  ['POST','/api/v1/stocktakes/{id}/export'],
  ['GET','/api/v1/stocktake-products'],
  ['GET','/api/v1/stocktakes'],
  ['POST','/api/v1/stocktakes'],
  ['PATCH','/api/v1/stocktakes/{id}/note'],
  ['GET','/api/v1/stocktakes/{id}/copy-candidate'],
  ['GET','/api/v1/stocktakes/{id}'],
  ['PATCH','/api/v1/stocktakes/{id}'],
  ['GET','/api/v1/products/{id}/delete-check'],
  ['POST','/api/v1/product-catalog/export'],
  ['POST','/api/v1/product-business-status/bulk/preview'],
  ['PATCH','/api/v1/product-business-status/bulk'],
  ['GET','/api/v1/product-business-status/{scope}/{id}'],
  ['PATCH','/api/v1/product-business-status/{scope}/{id}'],
  ['GET','/api/v1/products/{id}/shared-edit'],
  ['PATCH','/api/v1/products/{id}/shared-edit'],
  ['POST','/api/v1/products/{id}/stock-ledger/export'],
  ['DELETE','/api/v1/products/{id}'],
] as const;
it('denies every reviewed Admin-only route even with all Staff grants and closes all trial routes for Admin in production mode',async()=>{
  const staffCookie=await account('STAFF');
  const token=staffCookie.slice('mya_session='.length);
  const {user_id}=await db.selectFrom('sessions').select('user_id').where('token_hash','=',createHash('sha256').update(token).digest('hex')).executeTakeFirstOrThrow();
  for(const [method,path] of scopedCounter)expect((await send(dev,method,path,origin,staffCookie)).statusCode,path).toBe(403);
  const codes=await db.selectFrom('permissions').select('code').execute();
  await db.insertInto('user_permissions').values(codes.map(({code})=>({user_id,permission_code:code}))).execute();
  const failures:string[]=[];
  for(const [method,path] of adminOnly){
    const reply=await send(dev,method,path,origin,staffCookie);
    if(reply.statusCode!==403)failures.push(method+' '+path+': '+reply.statusCode);
  }
  for(const [method,path,status] of scopedCounter){
    const reply=await send(dev,method,path,origin,staffCookie);
    if(reply.statusCode!==status)failures.push('COUNTER '+method+' '+path+': '+reply.statusCode);
  }
  for(const [method,path] of disabledInProduction){
    const reply=await send(prod,method,path,'https://store.invalid',admin);
    if(reply.statusCode!==404)failures.push('PROD '+method+' '+path+': '+reply.statusCode);
  }
  expect(failures).toEqual([]);
});

it('logout revokes Store before returning a fixed Keycloak end-session destination',async()=>{
  const cookie=await account('STAFF');
  const response=await dev.inject({method:'POST',url:'/auth/logout?redirect=https://untrusted.invalid',headers:{cookie,origin},payload:{redirect:'https://untrusted.invalid'}});
  expect(response.statusCode).toBe(204);
  expect((await dev.inject({method:'GET',url:'/api/v1/session',headers:{cookie}})).statusCode).toBe(401);
  const target=response.headers['x-mya-logout-url'];
  expect(typeof target).toBe('string');
  const url=new URL(String(target));
  expect(url.origin).toBe(origin);
  expect(url.pathname).toBe('/protocol/openid-connect/logout');
  expect(url.searchParams.get('client_id')).toBe('fixture');
  expect(url.searchParams.get('post_logout_redirect_uri')).toBe(origin+'/');
  expect([...url.searchParams.keys()].sort()).toEqual(['client_id','post_logout_redirect_uri']);
});

it('does not store a structurally valid but undecodable product image',async()=>{
  const actor=await db.selectFrom('users').select('id').where('role','=','ADMIN').executeTakeFirstOrThrow();
  const writes:string[]=[];
  const fake={putImage:async(key:string)=>{writes.push(key);},removeImage:async()=>{}};
  const before=await db.selectFrom('product_images').select(eb=>eb.fn.countAll().as('count')).executeTakeFirstOrThrow();
  await expect(uploadProductImage(db,fake,actor.id,testPng(0,true))).rejects.toMatchObject({status:422});
  expect(writes).toEqual([]);
  expect(await db.selectFrom('product_images').select(eb=>eb.fn.countAll().as('count')).executeTakeFirstOrThrow()).toEqual(before);
  await expect(uploadProductImage(db,fake,actor.id,testPng())).resolves.toMatchObject({id:expect.any(String)});
  expect(writes).toHaveLength(1);
});
it('purges only expired authentication rows in bounded batches and preserves live sessions',async()=>{
  const actor=await db.selectFrom('users').select('id').where('role','=','ADMIN').executeTakeFirstOrThrow();
  const now=new Date();
  const old=new Date(+now-60_000),future=new Date(+now+60_000);
  const flowKeys=Array.from({length:502},()=>randomUUID());
  const sessionKeys=Array.from({length:502},()=>randomUUID());
  await db.insertInto('oidc_flows').values(flowKeys.map(state_hash=>({state_hash,verifier:'fixture',nonce:'fixture',expires_at:old}))).execute();
  await db.insertInto('sessions').values(sessionKeys.map(token_hash=>({token_hash,user_id:actor.id,expires_at:old}))).execute();
  const liveFlow=randomUUID(),liveSession=randomUUID();
  await db.insertInto('oidc_flows').values({state_hash:liveFlow,verifier:'fixture',nonce:'fixture',expires_at:future}).execute();
  await db.insertInto('sessions').values({token_hash:liveSession,user_id:actor.id,expires_at:future}).execute();
  expect(await cleanExpiredAuth(db,now)).toEqual({flows:500,sessions:500});
  expect((await db.selectFrom('oidc_flows').select('state_hash').where('state_hash','in',flowKeys).execute()).length).toBe(2);
  expect((await db.selectFrom('sessions').select('token_hash').where('token_hash','in',sessionKeys).execute()).length).toBeGreaterThanOrEqual(2);
  await cleanExpiredAuth(db,now);
  expect(await db.selectFrom('oidc_flows').select('state_hash').where('state_hash','in',flowKeys).execute()).toEqual([]);
  expect(await db.selectFrom('sessions').select('token_hash').where('token_hash','in',sessionKeys).execute()).toEqual([]);
  expect(await db.selectFrom('oidc_flows').select('state_hash').where('state_hash','=',liveFlow).executeTakeFirst()).toBeDefined();
  expect(await db.selectFrom('sessions').select('token_hash').where('token_hash','=',liveSession).executeTakeFirst()).toBeDefined();
  expect((await dev.inject({method:'GET',url:'/api/v1/session',headers:{cookie:admin}})).statusCode).toBe(200);
});
