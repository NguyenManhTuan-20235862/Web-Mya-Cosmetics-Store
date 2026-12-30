import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {spawn,type ChildProcess} from 'node:child_process';
import {resolve} from 'node:path';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {chromium,type Browser,type BrowserContext,type Page} from '@playwright/test';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import type {Config} from '../../apps/server/src/platform/config.js';

// Opt-in only. Generates no credentials outside a fresh synthetic loopback realm/schema.
const kc=process.env.TEST_179_KEYCLOAK_URL;
const realm='mya-179-security-test-'+randomUUID().slice(0,8),schema='native179_'+randomUUID().replaceAll('-','');
const origin='http://127.0.0.1:5197',apiPort=3197,client='fixture-store',exportClient='fixture-export',reader='fixture-events',staffClient='fixture-staff';
const secret=()=>randomBytes(24).toString('hex');
const accounts=['owner','staff','restricted'].map(name=>({name,subject:randomUUID(),password:secret()+'A1!',id:''}));
const [owner,staff,restricted]=accounts as [typeof accounts[number],typeof accounts[number],typeof accounts[number]];
const cap=30*86400;
let headers:Record<string,string>,root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,storage:Storage,app:Awaited<ReturnType<typeof createApp>>,browser:Browser,web:ChildProcess;
let created=false,ownerContext:BrowserContext,staffContext:BrowserContext,restrictedContext:BrowserContext,staffPage:Page;
async function administer(){
 const token=await fetch(kc+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:process.env.TEST_179_KEYCLOAK_ADMIN!,password:process.env.TEST_179_KEYCLOAK_PASSWORD!})});
 expect(token.status).toBe(200);headers={Authorization:'Bearer '+(await token.json()).access_token,'Content-Type':'application/json'};
}
async function rest(path:string,method='GET',body?:object,base=kc+'/admin/realms/'+realm){
 const request=()=>fetch(base+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});let r=await request();
 if(r.status===401){await administer();r=await request();}
 if(!r.ok)throw Error('Fixture Keycloak '+method+' '+path.replace(/[0-9a-f-]{36}/gu,':id')+' HTTP '+r.status);
 const text=await r.text();return text?JSON.parse(text):null;
}
function totp(text:string,time=Date.now()){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,buffer=0;const bytes:number[]=[];
 for(const ch of text.toUpperCase().replace(/[^A-Z2-7]/g,'')){buffer=(buffer<<5)|alphabet.indexOf(ch);bits+=5;if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255);}}
 const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(time/30000)));
 const hash=createHmac('sha1',Buffer.from(bytes)).update(counter).digest(),offset=hash[hash.length-1]!&15;
 return String((hash.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0');
}
const financialFingerprint=async()=> (await sql`select (select jsonb_agg(to_jsonb(x) order by x.id) from stock_movements x) as movements, (select jsonb_agg(to_jsonb(x) order by x.product_id) from stock_balances x) as stock, (select jsonb_agg(to_jsonb(x) order by x.id) from cashbook_cash_entries x) as cash, (select jsonb_agg(to_jsonb(x) order by x.id) from sales_pos_invoices x) as invoices, (select jsonb_agg(to_jsonb(x) order by x.id) from customer_debt_receipts x) as debt_receipts, (select jsonb_agg(to_jsonb(x) order by x.receipt_id,x.invoice_id) from customer_debt_allocations x) as debt_allocations`.execute(db)).rows;
const wait=async(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function nextOtp(secretText:string){const remain=30000-Date.now()%30000;await wait(remain+300);return totp(secretText);}
async function login(account:typeof owner,context?:BrowserContext,remember=false){
 const ctx=context??await browser.newContext();const page=await ctx.newPage();await page.goto(origin);
 await page.getByRole('link',{name:'Đăng nhập'}).click();
 await page.locator('#username').fill(account.name);await page.locator('#password').fill(account.password);
 if(remember){expect(await page.locator('#rememberMe').isChecked()).toBe(false);await page.locator('#rememberMe').check();}
 await page.locator('#kc-login').click();return {ctx,page};
}
async function admitted(ctx:BrowserContext,page:Page,account:typeof owner){
 await page.waitForURL(origin+'/');await expect.poll(async()=>{const r=await ctx.request.get(origin+'/api/v1/session');return r.status()===200?(await r.json()).id:null;}).toBe(account.id);
}
const write=(ctx:BrowserContext,path:string,data:object,grant?:string,method='POST')=>ctx.request.fetch(origin+'/api/v1'+path,{method,headers:{origin,...(grant?{'x-mya-reauth':grant}:{})},data});
async function proof(ctx:BrowserContext,account:typeof owner,purpose:string,otpSecret?:string){
 const result=await write(ctx,'/reauth',{purpose});expect(result.status()).toBe(200);const {authorizationUrl,challengeToken}=await result.json();
 const target=new URL(authorizationUrl);expect(target.searchParams.get('prompt')).toBe('login');expect(target.searchParams.get('max_age')).toBe('0');expect(target.searchParams.get('code_challenge_method')).toBe('S256');
 const page=await ctx.newPage();await page.goto(authorizationUrl);await page.locator('#password').waitFor();if(await page.locator('#username').isVisible())await page.locator('#username').fill(account.name);await page.locator('#password').fill(account.password);await page.locator('#kc-login').click();
 if(otpSecret){await page.locator('#otp').fill(await nextOtp(otpSecret));await page.locator('#kc-login').click();}
 await page.waitForURL(origin+'/auth/callback?**');expect((await write(ctx,'/reauth/status',{challengeToken})).status()).toBe(200);
 expect((await (await write(ctx,'/reauth/status',{challengeToken})).json()).state).toBe('VERIFIED');await page.close();return challengeToken as string;
}
async function exportMenu(page:Page){
 await page.goto(origin+'/reports');const output=page.getByRole('region',{name:'Kết quả báo cáo'});
 // Menu Xuất file đóng sau mỗi lần chọn, nên mở lại trước khi bấm.
 const csv={click:async()=>{await output.getByRole('button',{name:'Xuất file',exact:true}).click();await output.getByRole('button',{name:'Xuất CSV'}).click();}};
 return {output,csv};
}
async function recovery(page:Page,code:string){
 await page.locator('#otp').waitFor();await page.locator('#try-another-way').click();
 await page.getByRole('button',{name:/Mã khôi phục|Recovery Authentication Code/i}).click();
 await page.locator('#recoveryCodeInput').fill(code);await page.locator('#kc-login').click();
}
async function codes(page:Page){
 await page.locator('#kc-recovery-codes-list li').first().waitFor();
 const values=(await page.locator('#kc-recovery-codes-list li').allTextContents()).map(v=>v.replace(/^\s*\d+:\s*/,'').trim());
 expect(values.length).toBeGreaterThan(1);await page.locator('#kcRecoveryCodesConfirmationCheck').check();await page.locator('#saveRecoveryAuthnCodesBtn').click();return values;
}
async function enroll(page:Page,ctx:BrowserContext,account:typeof owner){
 await page.locator('#totp').waitFor();expect((await ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);
 expect(await page.locator('link[href*="/mya/"]').count()).toBeGreaterThan(0);
 const qr=page.locator('#kc-totp-secret-qr-code');await qr.waitFor();expect((await qr.getAttribute('src'))?.startsWith('data:image/')).toBe(true);
 await page.locator('#mode-manual').click();const otpSecret=await page.locator('#kc-totp-secret-key').innerText();
 await page.locator('#totp').fill(totp(otpSecret));await page.locator('#userLabel').fill('Fixture phone');await page.locator('#saveTOTPBtn').click();
 const values=await codes(page);await admitted(ctx,page,account);return {otpSecret,values};
}
beforeAll(async()=>{
 if(!kc)return;
 const addr=new URL(kc);if(addr.protocol!=='http:'||addr.hostname!=='127.0.0.1'||addr.pathname!=='/'||['8080','80','443'].includes(addr.port))throw Error('Only disposable loopback Keycloak allowed');
 const u=new URL(process.env.TEST_DATABASE_URL!);if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Only isolated *_test DB');
 await administer();
 const webSecret=secret(),exportSecret=secret(),readerSecret=secret(),staffSecret=secret();
 const oidc=(clientId:string,secret:string)=>({clientId,secret,enabled:true,publicClient:false,standardFlowEnabled:true,directAccessGrantsEnabled:false,redirectUris:[origin+'/auth/callback'],webOrigins:[origin],attributes:{'pkce.code.challenge.method':'S256','post.logout.redirect.uris':origin+'/'}});
 await rest('','POST',{realm,enabled:true,registrationAllowed:false,sslRequired:'none',loginTheme:'mya',internationalizationEnabled:true,supportedLocales:['vi'],defaultLocale:'vi',rememberMe:true,bruteForceProtected:true,passwordPolicy:'length(15)',clients:[oidc(client,webSecret),oidc(exportClient,exportSecret)],users:accounts.map(a=>({id:a.subject,username:a.name,enabled:true,firstName:'Fixture',lastName:a.name,email:a.name+'@example.invalid',emailVerified:true,credentials:[{type:'password',value:a.password,temporary:false}]}))},kc+'/admin/realms');created=true;
 await rest('/authentication/flows/browser/copy','POST',{newName:'mya-native-mfa'});
 const execution=(await rest('/authentication/flows/mya-native-mfa/executions')).find((e:{providerId:string})=>e.providerId==='auth-recovery-authn-code-form');
 expect(execution).toBeTruthy();await rest('/authentication/flows/mya-native-mfa/executions','PUT',{...execution,requirement:'ALTERNATIVE'});
 for(const alias of ['CONFIGURE_TOTP','CONFIGURE_RECOVERY_AUTHN_CODES']){const p='/authentication/required-actions/'+alias;await rest(p,'PUT',{...await rest(p),enabled:true,defaultAction:false});}
 await rest('','PUT',{browserFlow:'mya-native-mfa',ssoSessionIdleTimeoutRememberMe:cap,ssoSessionMaxLifespanRememberMe:cap});
 await rest('/events/config','PUT',{...await rest('/events/config'),eventsEnabled:true,eventsExpiration:cap,enabledEventTypes:['LOGIN','LOGIN_ERROR']});
 const defaults=await rest('/roles/default-roles-'+realm);for(const a of accounts)await rest('/users/'+a.subject+'/role-mappings/realm','POST',[defaults]);
 if(!(await rest('/client-scopes')).some((s:{name:string})=>s.name==='kc-admin-api'))await rest('/client-scopes','POST',{name:'kc-admin-api',protocol:'openid-connect'});
 const scope=(await rest('/client-scopes')).find((s:{name:string})=>s.name==='kc-admin-api');
 const management=(await rest('/clients?clientId=realm-management'))[0];
 for(const [id,pw,roles] of [[reader,readerSecret,['view-events']],[staffClient,staffSecret,['manage-users','view-users','view-realm']]] as const){
  await rest('/clients','POST',{clientId:id,secret:pw,enabled:true,publicClient:false,standardFlowEnabled:false,directAccessGrantsEnabled:false,serviceAccountsEnabled:true,fullScopeAllowed:true});
  const row=(await rest('/clients?clientId='+id))[0],user=await rest('/clients/'+row.id+'/service-account-user');
  await rest('/users/'+user.id+'/role-mappings/clients/'+management.id,'POST',await Promise.all(roles.map(role=>rest('/clients/'+management.id+'/roles/'+role))));
  await rest('/clients/'+row.id+'/default-client-scopes/'+scope.id,'PUT');
 }
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
 const env:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:apiPort,DATABASE_URL:u.href,OIDC_ISSUER:kc+'/realms/'+realm,OIDC_CLIENT_ID:client,OIDC_CLIENT_SECRET:webSecret,OIDC_NATIVE_SSO:'1',STAFF_CLIENT_ID:staffClient,STAFF_CLIENT_SECRET:staffSecret,EXPORT_REAUTH_CLIENT_ID:exportClient,EXPORT_REAUTH_CLIENT_SECRET:exportSecret,EXPORT_EVENTS_CLIENT_ID:reader,EXPORT_EVENTS_CLIENT_SECRET:readerSecret,S3_REGION:'us-east-1',S3_BUCKET:'native179-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 for(const a of accounts){a.id=(await db.insertInto('users').values({issuer:env.OIDC_ISSUER,subject:a.subject,display_name:'Fixture '+a.name,role:a===owner?'ADMIN':'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;}
 for(const a of [staff,restricted])await db.insertInto('employees').values({display_name:'Fixture '+a.name,user_id:a.id,phone:null,email:null,created_by:owner.id}).execute();
 for(const a of [staff,restricted])await db.insertInto('user_permissions').values(['report.daily.view','report.daily.view.others','report.daily.money','report.daily.print',...(a===staff?['report.daily.export','invoice.view','invoice.view.others','product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.print']:[])].map(permission_code=>({user_id:a.id,permission_code}))).execute();
 storage=new Storage(env);app=await createApp(env,db,storage);await app.listen(apiPort,'127.0.0.1');
 web=spawn(process.execPath,['node_modules/vite/bin/vite.js','--configLoader','runner','--config','../../tests/fixtures/stage179-security-vite.config.ts'],{cwd:resolve('apps/web'),env:{...process.env,NODE_ENV:'test'},stdio:'ignore',windowsHide:true});
 for(let i=0;i<60;i++){if(web.exitCode!==null)throw Error('Vite exited');if(await fetch(origin+'/health/ready',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false))break;if(i===59)throw Error('Vite fixture not ready');await wait(500);}
 browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),headless:true});console.log('179.6 fresh realm + PostgreSQL + Vite ready');
},120000);
afterAll(async()=>{vi.useRealTimers();await browser?.close();web?.kill();await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}if(created)await rest('','DELETE');},60000);
it.skipIf(!kc)('179.6 native Store export button: Admin reauth and failed save, Staff RBAC, repeat proof, five real failures, 15 minute lock, print, audit and period-lock proof',async()=>{
 const a=await login(owner);ownerContext=a.ctx;await admitted(a.ctx,a.page,owner);
 const s=await login(staff);staffContext=s.ctx;staffPage=s.page;await admitted(s.ctx,s.page,staff);
 const b=await login(restricted);restrictedContext=b.ctx;await admitted(b.ctx,b.page,restricted);
 // Native proof also supports AC-SET-LOCK-07; use an already-past date in the isolated fixture.
 const period=(data:object,grant?:string)=>write(ownerContext,'/settings/period-lock',data,grant,'PATCH');
 expect((await period({enabled:true,lockDate:'2026-12-01',expectedVersion:1})).status()).toBe(200);
 const lockGrant=await proof(ownerContext,owner,'security:lock');
 expect((await period({enabled:false,lockDate:'2026-12-01',expectedVersion:2,reason:'Native fixture'},lockGrant)).status()).toBe(200);
 expect((await period({enabled:true,lockDate:'2026-12-01',expectedVersion:3})).status()).toBe(200);
 expect((await period({enabled:false,lockDate:'2026-12-01',expectedVersion:4,reason:'Native fixture'},lockGrant)).status()).toBe(428);
 expect((await period({enabled:false,lockDate:'2026-12-01',expectedVersion:4,reason:'Native fixture'},await proof(ownerContext,owner,'security:lock'))).status()).toBe(200);
 console.log('179.6 native period-lock proof + replay denied');
 const setting=()=>ownerContext.request.get(origin+'/api/v1/settings/export-security');
 expect(await (await setting()).json()).toEqual({enabled:false,version:1});
 expect((await staffContext.request.get(origin+'/api/v1/settings/export-security')).status()).toBe(403);
 expect((await write(staffContext,'/settings/export-security',{enabled:true,expectedVersion:1},undefined,'PATCH')).status()).toBe(403);
 expect((await write(ownerContext,'/settings/export-security',{enabled:true,expectedVersion:1},undefined,'PATCH')).status()).toBe(428);
 const warehouse=(await db.insertInto('warehouses').values({code:'SEC179',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.insertInto('cashbook_cash_accounts').values({kind:'CASH',warehouse_id:warehouse,name:'Fixture cash'}).execute();
 const unit=(await db.insertInto('units').values({name:'Fixture',normalized_name:'fixture'}).returning('id').executeTakeFirstOrThrow()).id;
 const product=(await db.insertInto('products').values({sku:'SEC179',name:'Fixture item',base_unit_id:unit,product_group_id:null,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
 const customer=(await db.insertInto('customers').values({code:'KH-SEC179',name:'Fixture customer',created_by:owner.id}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:5,unitCost:'2000'}]));
 const sale=await write(ownerContext,'/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'10000',cashTenderVnd:'4000',bankVnd:'0',allowReceivable:true,confirmed:true,lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});expect(sale.status()).toBe(200);const invoice=(await sale.json()).id;
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const snapshot=async(ctx:BrowserContext)=>{const r=await write(ctx,'/reports/snapshots',{report:'DAILY_SALES',from:day,to:day});expect(r.status()).toBe(201);return '/reports/snapshots/'+(await r.json()).id+'/export';};
 const staffPath=await snapshot(staffContext),restrictedPath=await snapshot(restrictedContext);
 expect((await write(staffContext,staffPath,{format:'csv'})).status()).toBe(200);
 expect((await write(restrictedContext,restrictedPath,{format:'csv'})).status()).toBe(403);

 const dataBefore=await financialFingerprint();expect(dataBefore[0]).toMatchObject({movements:expect.any(Array),stock:expect.any(Array),cash:expect.any(Array),invoices:expect.any(Array)});
 expect((await write(ownerContext,'/settings/export-security',{enabled:true,expectedVersion:99},await proof(ownerContext,owner,'security:export'),'PATCH')).status()).toBe(409);
 expect(await (await setting()).json()).toEqual({enabled:false,version:1});
 await a.page.goto(origin+'/settings/security');
 const security=a.page.getByRole('region',{name:'Nhập lại mật khẩu khi xuất file'});
 const readerRow=(await rest('/clients?clientId='+reader))[0];
 async function toggle(){
  await security.getByRole('button',{name:'Bật nhập lại mật khẩu'}).click();
  const dialog=a.page.getByRole('dialog');const popup=ownerContext.waitForEvent('page');await dialog.getByRole('button',{name:'Bật',exact:true}).click();
  const p=await popup;await p.locator('#password').waitFor();if(await p.locator('#username').isVisible())await p.locator('#username').fill(owner.name);await p.locator('#password').fill(owner.password);await p.locator('#kc-login').click();
 }
 await rest('/clients/'+readerRow.id,'PUT',{...readerRow,enabled:false});
 try{await toggle();await security.getByRole('alert').waitFor();expect(await security.getByText('Đang tắt',{exact:true}).isVisible()).toBe(true);expect(await (await setting()).json()).toEqual({enabled:false,version:1});}
 finally{await rest('/clients/'+readerRow.id,'PUT',{...readerRow,enabled:true});}
 await toggle();await security.getByText('Đang bật',{exact:true}).waitFor();expect(await (await setting()).json()).toEqual({enabled:true,version:2});
 console.log('179.6 Admin toggles real export policy; native provider failure preserved disabled UI');
 const deniedProof=await proof(restrictedContext,restricted,'export:POST:/api/v1/reports/snapshots/:id/export');
 expect((await write(restrictedContext,restrictedPath,{format:'csv'},deniedProof)).status()).toBe(403);
 const {output,csv}=await exportMenu(staffPage);
 async function popup(){const event=staffContext.waitForEvent('page');await csv.click();const p=await event;await p.locator('#password').waitFor();expect(new URL(p.url()).searchParams.get('client_id')).toBe(exportClient);return p;}
 for(let n=0;n<2;n++){const p=await popup();const downloaded=staffPage.waitForEvent('download');if(await p.locator('#username').isVisible())await p.locator('#username').fill(staff.name);await p.locator('#password').fill(staff.password);await p.locator('#kc-login').click();expect((await downloaded).suggestedFilename()).toMatch(/\.csv$/i);}
 console.log('179.6 two independent real CSV downloads after two native password prompts');
 const p=await popup();
 // Human-paced submissions respect Keycloak's independent quick-login protection; do not disable brute-force protection.
 const spacing=Math.max(1500,Number((await rest('')).quickLoginCheckMilliSeconds??1000)+350);
 for(let n=0;n<5;n++){await wait(spacing);if(await p.locator('#username').isVisible())await p.locator('#username').fill(staff.name);await p.locator('#password').fill('Wrong_'+secret());await p.locator('#kc-login').click();await p.locator('#kc-form-login').waitFor();}
 const events=await rest('/events?type=LOGIN_ERROR&client='+exportClient+'&user='+staff.subject);
 const failures=events.filter((e:{error:string})=>e.error==='invalid_user_credentials');console.log('179.6 native error categories: '+JSON.stringify(events.map((e:{error:string})=>e.error)));
 expect(failures).toHaveLength(5);expect(new Set(failures.map((e:{id:string})=>e.id)).size).toBe(5);
 await p.close();await output.getByRole('alert').waitFor();
 const blockedResponse=staffPage.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/export')&&r.status()===429);
 await csv.click();const blocked=await blockedResponse;const uiStaffPath=new URL(blocked.url()).pathname.replace('/api/v1','');
 await expect.poll(async()=> (await output.getByRole('alert').innerText()).includes('15 phút')).toBe(true);
 const locked=await write(staffContext,uiStaffPath,{format:'csv'});expect(locked.status()).toBe(429);expect((await locked.json()).code).toBe('EXPORT_REAUTH_LOCKED');
 const state=await db.selectFrom('export_security_activity').selectAll().where('actor_id','=',staff.id).executeTakeFirstOrThrow();
 const expiry=Math.max(...failures.map((e:{time:number})=>e.time))+900000;expect(state.locked_until?.getTime()).toBe(expiry);
 console.log('179.6 five real scoped Keycloak events and exact lock deadline');
 const ordinaryPrint=await staffContext.request.get(origin+'/api/v1/print-documents/source/POS_INVOICE/'+invoice);expect(ordinaryPrint.status()).toBe(200);expect((await ordinaryPrint.json()).length).toBeGreaterThan(0);
 const print=await write(staffContext,uiStaffPath,{format:'print'});expect(print.status()).toBe(200);expect((await print.body()).subarray(0,4).toString()).toBe('%PDF');
 await output.getByRole('button',{name:'In báo cáo',exact:true}).click();await output.getByRole('link',{name:'Mở PDF để in'}).waitFor();
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(expiry-1);
 try{const freshPath=await snapshot(staffContext);expect((await write(staffContext,freshPath,{format:'csv'})).status()).toBe(429);vi.setSystemTime(expiry);expect((await write(staffContext,freshPath,{format:'csv'})).status()).toBe(428);}finally{vi.useRealTimers();}
 expect(await financialFingerprint()).toEqual(dataBefore);
 const logs=await db.selectFrom('audit_logs').select(['action','actor_id','created_at','entity_id','details']).where('action','in',['settings.export_security','security.export_locked','report.daily.export']).execute();
 expect(logs.filter(l=>l.action==='security.export_locked')).toHaveLength(1);expect(logs.some(l=>l.action==='settings.export_security')).toBe(true);const csvLogs=logs.filter(l=>l.action==='report.daily.export'&&(l.details as {format?:string}).format==='csv');expect(csvLogs).toHaveLength(3);
 expect(csvLogs.every(l=>l.actor_id===staff.id&&!!l.created_at&&!!l.entity_id&&(l.details as {report?:string}).report==='DAILY_SALES')).toBe(true);
 for(const a of accounts)expect(JSON.stringify(logs).includes(a.password)).toBe(false);
},120000);
it.skipIf(!kc)('179.6 native Store login: mandatory enrollment, OTP and recovery single-use, new set invalidation, remember opt-in and Admin revocation',async()=>{
 await ownerContext?.close();await staffContext?.close();await restrictedContext?.close();const beforeMfa=await financialFingerprint();
 const ownerRecord=await rest('/users/'+owner.subject);await rest('/users/'+owner.subject,'PUT',{...ownerRecord,requiredActions:['CONFIGURE_TOTP','CONFIGURE_RECOVERY_AUTHN_CODES']});
 const a=await login(owner);const own=await enroll(a.page,a.ctx,owner);
 const policy=(await (await a.ctx.request.get(origin+'/api/v1/security/staff-mfa')).json());
 expect(policy.required).toBe(false);
 const result=await write(a.ctx,'/security/staff-mfa',{required:true,expectedVersion:policy.version},await proof(a.ctx,owner,'security:mfa',own.otpSecret),'PUT');expect(result.status()).toBe(200);
 const s=await login(staff);const enrolled=await enroll(s.page,s.ctx,staff);expect(enrolled.otpSecret===own.otpSecret).toBe(false);expect((await rest('/authentication/flows/mya-native-mfa/executions')).some((e:{providerId?:string})=>/question/i.test(e.providerId??''))).toBe(false);console.log('179.6 mandatory OTP and recovery enrollment through the Store');
 const first=await login(staff);await recovery(first.page,enrolled.values[0]!);await admitted(first.ctx,first.page,staff);await first.ctx.close();
 const replay=await login(staff);await recovery(replay.page,enrolled.values[0]!);await replay.page.locator('#recoveryCodeInput').waitFor();expect((await replay.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await replay.ctx.close();
 console.log('179.6 first native recovery accepted, replay rejected before issuing Store session');
 // AIA uses the same real Store authorization flow and callback; regenerate in native Keycloak, not via an admin replacement.
 const flow=await s.ctx.request.get(origin+'/auth/login',{maxRedirects:0});expect(flow.status()).toBe(302);const url=new URL(flow.headers().location!);url.searchParams.set('kc_action','CONFIGURE_RECOVERY_AUTHN_CODES');
 await s.page.goto(url.href);if(await s.page.locator('#password').isVisible()){if(await s.page.locator('#username').isVisible())await s.page.locator('#username').fill(staff.name);await s.page.locator('#password').fill(staff.password);await s.page.locator('#kc-login').click();}
 if(await s.page.locator('#otp').isVisible()){await s.page.locator('#otp').fill(await nextOtp(enrolled.otpSecret));await s.page.locator('#kc-login').click();}
 const updated=await codes(s.page);await admitted(s.ctx,s.page,staff);expect(updated.some(v=>enrolled.values.includes(v))).toBe(false);expect(await s.page.locator('#kc-recovery-codes-list').count()).toBe(0);const credentialMetadata=JSON.stringify(await rest('/users/'+staff.subject+'/credentials'));expect([...updated,...enrolled.values].some(v=>credentialMetadata.includes(v))).toBe(false);await s.ctx.close();
 const stale=await login(staff);await recovery(stale.page,enrolled.values[1]!);await stale.page.locator('#recoveryCodeInput').waitFor();expect((await stale.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await stale.ctx.close();
 const replacement=await login(staff);await recovery(replacement.page,updated[0]!);await admitted(replacement.ctx,replacement.page,staff);await replacement.ctx.close();
 const used=await login(staff);await recovery(used.page,updated[0]!);await used.page.locator('#recoveryCodeInput').waitFor();expect((await used.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await used.ctx.close();
 console.log('179.6 regeneration native AIA: unused old code invalid and replacement one-use');
 const otp=await login(staff,undefined,true);await otp.page.locator('#otp').waitFor();const code=await nextOtp(enrolled.otpSecret),issuedStep=Math.floor(Date.now()/30000);await otp.page.locator('#otp').fill(code);await otp.page.locator('#kc-login').click();await admitted(otp.ctx,otp.page,staff);
 const again=await login(staff);await again.page.locator('#otp').fill(code);expect(Math.floor(Date.now()/30000)).toBe(issuedStep);await again.page.locator('#kc-login').click();await again.page.locator('#otp').waitFor();expect((await again.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await again.ctx.close();
 const settings=await rest('');expect(settings.ssoSessionIdleTimeoutRememberMe).toBe(cap);expect(settings.ssoSessionMaxLifespanRememberMe).toBe(cap);
 // Remember only as native SSO, never new trusted-device cookies or bypass after a Store logout.
 const remembered=await otp.ctx.request.get(origin+'/auth/login',{maxRedirects:0});expect(remembered.status()).toBe(302);
 expect(new URL(remembered.headers().location!).searchParams.has('prompt')).toBe(false);
 await otp.page.goto(remembered.headers().location!);await admitted(otp.ctx,otp.page,staff);
 const another=await login(staff);await recovery(another.page,updated[1]!);await admitted(another.ctx,another.page,staff);
 const revoked=await write(a.ctx,'/users/'+staff.id+'/logout-everywhere',{},await proof(a.ctx,owner,'security:logout:'+staff.id,own.otpSecret));expect(revoked.status()).toBe(200);
 for(const context of [otp.ctx,another.ctx]){expect((await context.request.get(origin+'/api/v1/session')).status()).toBe(401);await context.close();}
 expect(await rest('/users/'+staff.subject+'/sessions')).toEqual([]);
 console.log('179.6 remembered SSO opt-in plus real Admin logout-everywhere revokes both stores');
 const beforePassword=await login(staff);await recovery(beforePassword.page,updated[2]!);await admitted(beforePassword.ctx,beforePassword.page,staff);
 const oldPassword=staff.password,newPassword=secret()+'A1!';
 expect((await write(a.ctx,'/users/'+staff.id+'/reset-password',{password:newPassword})).status()).toBe(200);
 expect((await beforePassword.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await beforePassword.ctx.close();expect(await rest('/users/'+staff.subject+'/sessions')).toEqual([]);
 const wrongPassword=await login(staff);await wrongPassword.page.locator('#kc-form-login').waitFor();expect((await wrongPassword.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await wrongPassword.ctx.close();
 staff.password=newPassword;
 const afterPassword=await login(staff);await recovery(afterPassword.page,updated[3]!);
 await afterPassword.page.locator('#password-new').waitFor();const permanentPassword=secret()+'A1!';await afterPassword.page.locator('#password-new').fill(permanentPassword);await afterPassword.page.locator('#password-confirm').fill(permanentPassword);
 await afterPassword.page.locator('#kc-passwd-update-form button[type=submit]:not([name=cancel-aia]),#kc-passwd-update-form input[type=submit]').first().click();staff.password=permanentPassword;await admitted(afterPassword.ctx,afterPassword.page,staff);
 expect((await write(a.ctx,'/users/'+staff.id+'/reset-mfa',{},await proof(a.ctx,owner,'security:mfa-reset:'+staff.id,own.otpSecret))).status()).toBe(200);
 expect((await afterPassword.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await afterPassword.ctx.close();expect(await rest('/users/'+staff.subject+'/sessions')).toEqual([]);
 expect((await rest('/users/'+staff.subject+'/credentials')).filter((c:{type:string})=>['otp','recovery-authn-codes'].includes(c.type))).toHaveLength(0);
 const reenroll=await login(staff);const newFactors=await enroll(reenroll.page,reenroll.ctx,staff);
 const disablePolicy=await write(a.ctx,'/security/staff-mfa',{required:false,expectedVersion:policy.version+1},await proof(a.ctx,owner,'security:mfa',own.otpSecret),'PUT');expect(disablePolicy.status()).toBe(200);
 expect((await rest('/users/'+staff.subject+'/credentials')).some((c:{type:string})=>c.type==='otp')).toBe(true);
 expect((await reenroll.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await reenroll.ctx.close();
 const inactive=await login(staff);await recovery(inactive.page,newFactors.values[0]!);await admitted(inactive.ctx,inactive.page,staff);
 expect((await write(a.ctx,'/users/'+staff.id+'/status',{active:false})).status()).toBe(200);
 expect((await inactive.ctx.request.get(origin+'/api/v1/session')).status()).toBe(401);await inactive.ctx.close();expect(await rest('/users/'+staff.subject+'/sessions')).toEqual([]);
 expect(await financialFingerprint()).toEqual(beforeMfa);
 console.log('179.6 native Admin password reset, MFA reset, policy disable retains credentials, inactive revocation');
 const audit=JSON.stringify(await db.selectFrom('audit_logs').select(['action','details']).execute());
 for(const credential of [...own.values,...enrolled.values,...updated,...newFactors.values,own.otpSecret,enrolled.otpSecret,newFactors.otpSecret,oldPassword,newPassword,...accounts.map(a=>a.password)])expect(audit.includes(credential)).toBe(false);
 await a.ctx.close();
},300000);
