import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';

const url=new URL(process.env.TEST_DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.pathname!=='/mya_employee_browser_test') throw Error('Only the disposable employee browser database is allowed');
const kc='http://127.0.0.1:58022';
const employeeRealm='fixture-employee-'+randomUUID().slice(0,8);
const credentials=readFileSync('node_modules/.emp-fixture-admin','utf8');
if(!/^[a-f0-9-]{36}$/i.test(credentials))throw Error('Use the disposable employee fixture admin');
const appOrigin='http://localhost:5197';
async function freshToken() {
const deadline=Date.now()+180_000;
while(Date.now()<deadline){
  const response=await fetch(kc+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({
    grant_type:'password',client_id:'admin-cli',username:'emp-fixture-admin',password:credentials,
  }),signal:AbortSignal.timeout(1600)}).catch(()=>null);
  if(response?.ok)return (await response.json()).access_token;
  await sleep(600);
}
throw Error('Disposable Keycloak is unavailable');
}
let token=await freshToken();
async function admin(path,method='GET',body) {
  const response=await fetch(kc+'/admin/realms'+path,{method,headers:{authorization:'Bearer '+token,
    ...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Fixture Keycloak '+method+' '+path+' returned '+response.status);
  return response.status===200?await response.json():null;
}
const webSecret=randomUUID(),serviceSecret=randomUUID();
const root='/'+employeeRealm;
await admin('','POST',{realm:employeeRealm,enabled:true,registrationAllowed:false,sslRequired:'NONE',bruteForceProtected:true,passwordPolicy:'length(15)',
  clients:[
    {clientId:'employee-web-fixture',enabled:true,secret:webSecret,publicClient:false,standardFlowEnabled:true,
      redirectUris:[appOrigin+'/auth/callback'],webOrigins:[appOrigin],attributes:{'pkce.code.challenge.method':'S256','post.logout.redirect.uris':appOrigin+'/'}},
    {clientId:'employee-admin-fixture',enabled:true,secret:serviceSecret,publicClient:false,serviceAccountsEnabled:true,standardFlowEnabled:false,fullScopeAllowed:true},
  ]});
const profile=await admin(root+'/users/profile');
for(const field of profile.attributes){
  if(['firstName','lastName','email'].includes(field.name))delete field.required;
}
await admin(root+'/users/profile','PUT',profile);
const [service]=await admin(root+'/clients?clientId=employee-admin-fixture');
const [management]=await admin(root+'/clients?clientId=realm-management');
const serviceUser=await admin(root+'/clients/'+service.id+'/service-account-user');
let scope=(await admin(root+'/client-scopes')).find(row=>row.name==='kc-admin-api');
if(!scope){
  await admin(root+'/client-scopes','POST',{name:'kc-admin-api',protocol:'openid-connect'});
  scope=(await admin(root+'/client-scopes')).find(row=>row.name==='kc-admin-api');
}
if(!scope)throw Error('Fixture admin scope missing');
await admin(root+'/clients/'+service.id+'/default-client-scopes/'+scope.id,'PUT');
const manage=await admin(root+'/clients/'+management.id+'/roles/manage-users');
const view=await admin(root+'/clients/'+management.id+'/roles/view-users');
await admin(root+'/users/'+serviceUser.id+'/role-mappings/clients/'+management.id,'POST',[manage,view]);

const env={...process.env,...parseEnv(readFileSync('.env.example','utf8')),DATABASE_URL:url.href,APP_ORIGIN:appOrigin,
  API_HOST:'127.0.0.1',PORT:'3092',NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',ENABLED_MODULES:'goods,stocktake,sales,reports',OIDC_ISSUER:kc+'/realms/'+employeeRealm,
  OIDC_CLIENT_ID:'employee-web-fixture',OIDC_CLIENT_SECRET:webSecret,STAFF_CLIENT_ID:'employee-admin-fixture',STAFF_CLIENT_SECRET:serviceSecret,
  MYA_EMPLOYEE_E2E_SESSION:randomUUID(),MYA_STAGE60_STAFF:randomUUID(),MYA_STAGE61_DISPOSABLE:'1'};
env.MYA_STAGE60_OWNER=env.MYA_EMPLOYEE_E2E_SESSION;
const start=(cwd,args,stdio='inherit')=>spawn(process.execPath,args,{cwd,env,stdio,windowsHide:true});
const finish=child=>new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>resolve(code??1));});
if(await finish(start('apps/server',['--import','tsx','src/bootstrap/migrate.ts'],'ignore')))throw Error('Fixture migration failed');
const pg=createRequire(resolve('apps/server/package.json'))('pg');
const db=new pg.Client({connectionString:url.href});await db.connect();
try {
  const {rows:[actor]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','employee-browser','Chủ shop thử','ADMIN') returning id");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
    [createHash('sha256').update(env.MYA_EMPLOYEE_E2E_SESSION).digest('hex'),actor.id]);
  const {rows:[staff]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','directory-staff','ĐỖ HẢI','STAFF') returning id");
  await db.query("insert into employees(user_id,display_name) values($1,'Hồ sơ Hồng')",[staff.id]);
  await db.query("insert into users(issuer,subject,display_name,role,active) values('fixture','directory-former','Tài khoản cũ','STAFF',false)");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",[createHash('sha256').update(env.MYA_STAGE60_STAFF).digest('hex'),staff.id]);
}finally{await db.end();}
const children=[start('apps/server',['--import','tsx','src/bootstrap/api.ts'],'inherit'),
  start('apps/web',['node_modules/vite/bin/vite.js','--configLoader','runner','--config','../../tests/fixtures/employee-vite.config.ts'],'inherit')];
try{
  let ready=false;
  for(const deadline=Date.now()+180_000;Date.now()<deadline;){
    if(children.some(child=>child.exitCode!==null))break;
    if(await fetch(appOrigin+'/health/ready',{signal:AbortSignal.timeout(1600)}).then(r=>r.ok).catch(()=>false)){ready=true;break;}
    await sleep(450);
  }
  if(!ready)throw Error('Employee browser fixture unavailable');
  process.exitCode=await finish(start('.',['node_modules/@playwright/test/cli.js','test','--config','playwright.employee.config.ts']));
}finally{
  for(const child of children)if(child.exitCode===null)child.kill();
  token=await freshToken();
  await admin(root,'DELETE');
}
