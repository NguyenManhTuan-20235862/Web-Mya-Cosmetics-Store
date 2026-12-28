import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {chromium,type Browser} from '@playwright/test';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
const kc=process.env.TEST_178_KEYCLOAK_URL;
const realm='mya-178-root-test-'+randomUUID().slice(0,8),schema='native178_'+randomUUID().replaceAll('-','');
const origin='http://127.0.0.1:51878',sha=(x:string)=>createHash('sha256').update(x).digest('hex');
const username='fixture-owner',password='FixtureOwner178Long!';const client='fixture-root',secret='FixtureClient178Long!';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,storage:Storage,app:Awaited<ReturnType<typeof createApp>>,browser:Browser,headers:Record<string,string>,session:string;
let created=false;
beforeAll(async()=>{
 if(!kc)return;
 const addr=new URL(kc);if(addr.origin!=='http://127.0.0.1:58082')throw new Error('Expected disposable 178 Keycloak');
 const u=new URL(process.env.TEST_DATABASE_URL!);if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw new Error('Only isolated test DB');
 const a=await fetch(kc+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:process.env.TEST_178_KEYCLOAK_ADMIN!,password:process.env.TEST_178_KEYCLOAK_PASSWORD!})});
 expect(a.status).toBe(200);const {access_token}=await a.json() as {access_token:string};headers={'Authorization':'Bearer '+access_token,'Content-Type':'application/json'};
 const userId=randomUUID();const create=await fetch(kc+'/admin/realms',{method:'POST',headers,body:JSON.stringify({realm,enabled:true,registrationAllowed:false,clients:[{clientId:client,secret,publicClient:false,enabled:true,standardFlowEnabled:true,directAccessGrantsEnabled:false,redirectUris:[origin+'/auth/callback'],attributes:{'pkce.code.challenge.method':'S256'}}],users:[{id:userId,username,enabled:true,firstName:'Fixture',lastName:'Owner',email:'fixture@example.invalid',emailVerified:true,credentials:[{type:'password',value:password,temporary:false}]}]})});expect(create.status).toBe(201);created=true;
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
 const env:Config={NODE_ENV:'test',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:51878,DATABASE_URL:u.href,OIDC_ISSUER:kc+'/realms/'+realm,OIDC_CLIENT_ID:client,OIDC_CLIENT_SECRET:secret,S3_REGION:'us-east-1',S3_BUCKET:'native178-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(env);app=await createApp(env,db,storage);await app.listen(51878,'127.0.0.1');
 const {id}=await db.insertInto('users').values({issuer:env.OIDC_ISSUER,subject:userId,display_name:'Owner fixture',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow();
 session=randomBytes(32).toString('base64url');await db.insertInto('sessions').values({token_hash:sha(session),user_id:id,expires_at:new Date(Date.now()+600_000)}).execute();
 browser=await chromium.launch({channel:'chrome',headless:true});
},90000);
afterAll(async()=>{await browser?.close();await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
 if(created&&kc)await fetch(kc+'/admin/realms/'+realm,{method:'DELETE',headers});});
it.skipIf(!kc)('native Keycloak 26.8.2 reauth prompts password, retains Store session, uses scoped proof once',async()=>{
 const context=await browser.newContext();await context.addCookies([{name:'mya_session',value:session,url:origin}]);const page=await context.newPage();
 try{
  const enable=await context.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin},data:{enabled:true,lockDate:'2026-12-01',expectedVersion:1}});expect(enable.status()).toBe(200);
  const r=await context.request.post(origin+'/api/v1/reauth',{headers:{origin},data:{purpose:'security:lock'}});expect(r.status()).toBe(200);
  const {challengeToken,authorizationUrl}=await r.json() as {challengeToken:string;authorizationUrl:string};
  const url=new URL(authorizationUrl);expect(url.searchParams.get('prompt')).toBe('login');expect(url.searchParams.get('max_age')).toBe('0');expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  await page.goto(authorizationUrl);await page.locator('#username').fill(username);await page.locator('#password').fill(password);await page.locator('#kc-login').click();await page.waitForURL(origin+'/auth/callback?**');
  await expect.poll(async()=>{const s=await context.request.post(origin+'/api/v1/reauth/status',{headers:{origin},data:{challengeToken}});return (await s.json()).state;}).toBe('VERIFIED');
  expect((await context.cookies()).find(c=>c.name==='mya_session')?.value).toBe(session);
  const patch={enabled:false,lockDate:'2026-12-01',expectedVersion:2,reason:'Native test'};
  const success=await context.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin,'x-mya-reauth':challengeToken},data:patch});expect(success.status()).toBe(200);
  // Re-enable then attempt using the already spent grant.
  expect((await context.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin},data:{enabled:true,lockDate:'2026-12-01',expectedVersion:3}})).status()).toBe(200);
  expect((await context.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin,'x-mya-reauth':challengeToken},data:{...patch,expectedVersion:4}})).status()).toBe(428);
 }finally{await context.close();}
},60000);
