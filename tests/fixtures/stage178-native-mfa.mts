/** Opt-in destructive changes only in a fresh synthetic loopback realm. No secrets printed. */
import {strict as assert} from 'node:assert';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {chromium,type Page} from '@playwright/test';
import {keycloakStaffProvider} from '../../apps/server/src/modules/identity/staff-provider.js';

const base='http://127.0.0.1:58082',realm='mya-178-mfa-test-'+randomUUID().slice(0,8),adminUrl=base+'/admin/realms/'+realm;
const username=process.env.STAGE178_KC_ADMIN_USERNAME,password=process.env.STAGE178_KC_ADMIN_PASSWORD;
if(!username||!password)throw Error('Requires credentials for isolated Keycloak fixture');
const grant=await fetch(base+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username,password})});
if(!grant.ok)throw Error('Fixture admin token unavailable');
const token=(await grant.json()).access_token;
async function rest(path:string,method='GET',body?:object,root=adminUrl){
  const res=await fetch(root+path,{method,headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{})});
  if(!res.ok)throw Error('Fixture Admin API '+method+' '+path+' HTTP '+res.status);
  const text=await res.text();return text?JSON.parse(text):null;
}
const callback=createServer((_req,res)=>{res.writeHead(200,{'content-type':'text/plain','cache-control':'no-store'});res.end('Fixture callback received');});
await new Promise<void>(resolve=>callback.listen(0,'127.0.0.1',resolve));
const redirect='http://127.0.0.1:'+(callback.address() as AddressInfo).port+'/callback',client='mya-browser-fixture',service='mya-staff-fixture',secret=randomBytes(32).toString('hex'),staffSecret=randomBytes(22).toString('base64url')+'A1!';
const cap=30*86400;
await rest('','POST',{realm,enabled:true,sslRequired:'none',rememberMe:true,ssoSessionIdleTimeoutRememberMe:cap,ssoSessionMaxLifespanRememberMe:cap,
  registrationAllowed:false,eventsEnabled:true,eventsExpiration:3600},base+'/admin/realms');
await rest('/authentication/flows/browser/copy','POST',{newName:'mya-native-mfa'});
const flow=await rest('/authentication/flows/mya-native-mfa/executions');
const recovery=flow.find((entry:{providerId?:string})=>entry.providerId==='auth-recovery-authn-code-form');
assert(recovery);await rest('/authentication/flows/mya-native-mfa/executions','PUT',{...recovery,requirement:'ALTERNATIVE'});
for(const alias of ['CONFIGURE_TOTP','CONFIGURE_RECOVERY_AUTHN_CODES']){
  const action=await rest('/authentication/required-actions/'+alias);
  await rest('/authentication/required-actions/'+alias,'PUT',{...action,enabled:true,defaultAction:false});
}
await rest('','PUT',{browserFlow:'mya-native-mfa',rememberMe:true,ssoSessionIdleTimeoutRememberMe:cap,ssoSessionMaxLifespanRememberMe:cap});
await rest('/clients','POST',{clientId:client,enabled:true,publicClient:true,standardFlowEnabled:true,directAccessGrantsEnabled:false,redirectUris:[redirect]});
await rest('/clients','POST',{clientId:service,enabled:true,publicClient:false,secret,serviceAccountsEnabled:true,standardFlowEnabled:false,directAccessGrantsEnabled:false,fullScopeAllowed:true});
const serviceRow=(await rest('/clients?clientId='+service))[0];
const user=(await rest('/clients/'+serviceRow.id+'/service-account-user'));
const management=(await rest('/clients?clientId=realm-management'))[0];
const roles=await Promise.all(['manage-users','view-users','view-realm'].map(role=>rest('/clients/'+management.id+'/roles/'+role)));
await rest('/users/'+user.id+'/role-mappings/clients/'+management.id,'POST',roles);
if(!(await rest('/client-scopes')).some((entry:{name:string})=>entry.name==='kc-admin-api'))await rest('/client-scopes','POST',{name:'kc-admin-api',protocol:'openid-connect'});
const scope=(await rest('/client-scopes')).find((entry:{name:string})=>entry.name==='kc-admin-api');
await rest('/clients/'+serviceRow.id+'/default-client-scopes/'+scope.id,'PUT');
const native=keycloakStaffProvider({NODE_ENV:'test',OIDC_ISSUER:base+'/realms/'+realm,STAFF_CLIENT_ID:service,STAFF_CLIENT_SECRET:secret});
await native.nativeMfaReady!();
assert.equal(await native.nativeSsoReady!(),true);
await rest('','PUT',{ssoSessionMaxLifespanRememberMe:cap+1});
assert.equal(await native.nativeSsoReady!(),false);
await rest('','PUT',{ssoSessionMaxLifespanRememberMe:cap});
await rest('/users','POST',{username:'fixture-staff',enabled:true,firstName:'Sample',lastName:'Staff',email:'sample@example.invalid',emailVerified:true,
  credentials:[{type:'password',temporary:false,value:staffSecret}]});
const staff=(await rest('/users?username=fixture-staff&exact=true'))[0];
await native.setMfaRequired!(staff.id,true);
assert.deepEqual(await native.mfaStatus!(staff.id),{otp:false,recovery:false});
const registered=await rest('/users/'+staff.id);
assert(registered.requiredActions.includes('CONFIGURE_TOTP')&&registered.requiredActions.includes('CONFIGURE_RECOVERY_AUTHN_CODES'));

function totp(secretText:string,time=Date.now()){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,buffer=0;const out:number[]=[];
  for(const ch of secretText.toUpperCase().replace(/[^A-Z2-7]/g,'')){
    buffer=(buffer<<5)|alphabet.indexOf(ch);bits+=5;
    if(bits>=8){bits-=8;out.push((buffer>>bits)&255);}
  }
  const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(time/30000)));
  const hash=createHmac('sha1',Buffer.from(out)).update(counter).digest(),offset=hash[hash.length-1]!&15;
  return String((hash.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0');
}
const browser=await chromium.launch({headless:true});
function authorization(prompt=true){
  const verifier=randomBytes(32).toString('base64url'),url=new URL(base+'/realms/'+realm+'/protocol/openid-connect/auth');
  url.search=new URLSearchParams({client_id:client,redirect_uri:redirect,response_type:'code',scope:'openid',...(prompt?{prompt:'login'}:{}),state:randomUUID(),
    nonce:randomUUID(),code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
  return url.href;
}
async function login(remember=false){
  const context=await browser.newContext(),page=await context.newPage();
  page.setDefaultTimeout(15_000);

  await page.goto(authorization());
  await page.locator('#username').fill('fixture-staff');await page.locator('#password').fill(staffSecret);
  if(remember)await page.locator('#rememberMe').check();
  await page.locator('#kc-login').click();
  return {context,page};
}
async function completed(page:Page){
  await page.waitForURL(redirect+'?**');
  assert(new URL(page.url()).searchParams.has('code'),'OIDC authorization code must follow native authentication');
}
async function recoveryLogin(page:Page,code:string){
  await page.locator('#otp').waitFor();
  await page.locator('#try-another-way').click();
  await page.getByRole('button',{name:/Recovery Authentication Code/i}).click();
  await page.locator('#recoveryCodeInput').fill(code);
  await page.locator('#kc-login').click();
}
try{
  const enrollment=await login(true);
  await enrollment.page.locator('#totp').waitFor();
  await enrollment.page.locator('#mode-manual').click();
  const otpSecret=await enrollment.page.locator('#kc-totp-secret-key').innerText();
  await enrollment.page.locator('#totp').fill(totp(otpSecret));
  await enrollment.page.locator('#userLabel').fill('Sample phone');
  await enrollment.page.locator('#saveTOTPBtn').click();
  await enrollment.page.locator('#kc-recovery-codes-list li').first().waitFor();
  const code=(await enrollment.page.locator('#kc-recovery-codes-list li').first().innerText()).replace(/^\s*\d+:\s*/,'').trim();
  await enrollment.page.locator('#kcRecoveryCodesConfirmationCheck').check();
  await enrollment.page.locator('#saveRecoveryAuthnCodesBtn').click();
  await completed(enrollment.page);
  assert.deepEqual(await native.mfaStatus!(staff.id),{otp:true,recovery:true});
  assert((await rest('/users/'+staff.id+'/sessions')).length>0);
  await enrollment.page.goto(authorization(false));await completed(enrollment.page);
  // Explicit native logout revokes remembered SSO, including the existing browser cookie.
  await native.logoutEverywhere!(staff.id);assert.equal((await rest('/users/'+staff.id+'/sessions')).length,0);
  await enrollment.page.goto(authorization(false));await enrollment.page.locator('#password').waitFor();
  await enrollment.context.close();
  const first=await login();await recoveryLogin(first.page,code);await completed(first.page);await first.context.close();
  await native.logoutEverywhere!(staff.id);
  const replay=await login();await recoveryLogin(replay.page,code);
  await replay.page.waitForLoadState('load');
  assert.equal((await rest('/users/'+staff.id+'/sessions')).length,0,'Reused code must not establish any SSO session');
  const failed=await rest('/events?type=LOGIN_ERROR&user='+staff.id);
  assert(failed.some((event:{error?:string})=>!!event.error),'Native LOGIN_ERROR required after reused recovery code');
  assert(!replay.page.url().startsWith(redirect),'Reused recovery code must not issue authorization code');
  await replay.context.close();
  console.log('PASS native recovery single-use + remembered SSO revoked');
  // Verify native OTP on an ordinary login after required actions are completed.
  const normal=await login();await normal.page.locator('#otp').waitFor();
  const remain=30000-(Date.now()%30000);
  if(remain<3000)await new Promise(resolve=>setTimeout(resolve,remain+250));
  await normal.page.locator('#otp').fill(totp(otpSecret));await normal.page.locator('#kc-login').click();await completed(normal.page);await normal.context.close();
  assert((await rest('/users/'+staff.id+'/sessions')).length>0);
  await native.resetMfa!(staff.id);
  assert.deepEqual(await native.mfaStatus!(staff.id),{otp:false,recovery:false});
  assert.equal((await rest('/users/'+staff.id+'/sessions')).length,0);
  const reset=await rest('/users/'+staff.id);assert(reset.requiredActions.includes('CONFIGURE_TOTP')&&reset.requiredActions.includes('CONFIGURE_RECOVERY_AUTHN_CODES'));
  assert((await rest('/users/'+staff.id+'/credentials')).some((row:{type:string})=>row.type==='password'));
  const afterReset=await login();await afterReset.page.locator('#totp').waitFor();await afterReset.context.close();
  const settings=await rest('');assert.equal(settings.ssoSessionMaxLifespanRememberMe,cap);assert.equal(settings.ssoSessionIdleTimeoutRememberMe,cap);
  console.log('PASS native Keycloak 26.8.2: mandatory enrollment, OTP, one-use recovery, remembered-session revocation, reset/re-enroll and 30-day cap. Synthetic realm: '+realm);
}finally{await browser.close();await new Promise<void>(resolve=>callback.close(()=>resolve()));}
