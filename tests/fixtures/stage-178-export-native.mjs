import {createHash,randomBytes} from 'node:crypto';
import {chromium} from '@playwright/test';

// Run only against a disposable realm with a known fixture user, native
// browser login, a dedicated export client, and a view-events service client.
const issuer=new URL(process.env.MYA_EXPORT_NATIVE_ISSUER??'');
if(issuer.protocol!=='http:'||issuer.hostname!=='127.0.0.1'||!issuer.pathname.endsWith('/realms/mya-178-export-test'))
 throw Error('Only the isolated native export fixture realm is allowed');
const client=process.env.MYA_EXPORT_NATIVE_CLIENT,username=process.env.MYA_EXPORT_NATIVE_USERNAME,
 subject=process.env.MYA_EXPORT_NATIVE_SUBJECT,reader=process.env.MYA_EXPORT_NATIVE_READER,readerSecret=process.env.MYA_EXPORT_NATIVE_READER_SECRET,
 redirect=process.env.MYA_EXPORT_NATIVE_REDIRECT_URI;
if(!client||!username||!subject||!reader||!readerSecret||!redirect)throw Error('Provide fixture env; do not store credentials in source');
const target=new URL(redirect);
if(target.protocol!=='http:'||!['127.0.0.1','localhost'].includes(target.hostname)||target.pathname!=='/auth/callback')
 throw Error('Only the loopback fixture callback is allowed');
const start=Date.now(),verifier=randomBytes(32).toString('base64url'),state=randomBytes(24).toString('base64url');
const auth=new URL(issuer.href+'/protocol/openid-connect/auth');
auth.search=new URLSearchParams({client_id:client,redirect_uri:redirect,response_type:'code',scope:'openid',prompt:'login',
 code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',state});
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.goto(auth.href);
 for(let i=1;i<=5;i++){
  await page.locator('#username').fill(username);
  await page.locator('#password').fill('Wrong_fixture_'+randomBytes(24).toString('hex'));
  await page.locator('#kc-login').click();
  await page.locator('#kc-form-login').waitFor();
  console.log('Native wrong-password attempt '+i+' returned the login form.');
 }
}finally{await browser.close();}
const response=await fetch(issuer.href+'/protocol/openid-connect/token',{method:'POST',redirect:'error',
 body:new URLSearchParams({grant_type:'client_credentials',scope:'kc-admin-api',client_id:reader,client_secret:readerSecret})});
if(!response.ok)throw Error('Fixture reader token rejected: '+response.status);
const {access_token}=await response.json();
const events=new URL(issuer.href.replace('/realms/','/admin/realms/')+'/events');
events.search=new URLSearchParams({client,type:'LOGIN_ERROR',user:subject,dateFrom:new Date(start).toISOString().slice(0,10),first:'0',max:'501'});
const result=await fetch(events,{redirect:'error',headers:{Authorization:'Bearer '+access_token}});
if(!result.ok)throw Error('Fixture event query rejected: '+result.status);
const failures=(await result.json()).filter(e=>e.time>=start&&e.type==='LOGIN_ERROR'&&e.error==='invalid_user_credentials'&&e.userId===subject&&e.clientId===client);
if(failures.length!==5||new Set(failures.map(e=>e.id)).size!==5||failures.some(e=>typeof e.id!=='string'||!e.id))
 throw Error('Expected five uniquely identified, scoped native wrong-password events.');
console.log('Native evidence: 5/5 LOGIN_ERROR invalid_user_credentials; exact subject/client and unique event IDs.');

