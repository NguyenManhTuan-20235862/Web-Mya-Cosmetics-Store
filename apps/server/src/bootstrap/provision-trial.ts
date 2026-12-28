import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { config } from '../platform/config.js';

const env=config(), db=new URL(env.DATABASE_URL);
if(process.env.TRIAL_MODE!=='1'||db.hostname!=='postgres'||!/^\/mya_[a-z0-9_]+_(trial|test)$/u.test(db.pathname)||!env.OIDC_ISSUER.endsWith('/realms/mya-trial')||env.S3_ENDPOINT!=='http://storage:9000'||env.S3_BUCKET!=='trial-private')throw Error('Only isolated named customer trial Compose setup allowed');
const names=z.tuple([z.uuid(),z.uuid(),z.uuid()]).refine(values=>new Set(values).size===3).parse([process.env.TRIAL_ADMIN_SUBJECT,process.env.TRIAL_STAFF_SUBJECT,process.env.TRIAL_DELIVERY_SUBJECT]);
const passwords=z.tuple([z.string().min(15),z.string().min(15),z.string().min(15),z.string().min(15)]).refine(values=>new Set(values).size===4).parse([process.env.TRIAL_ADMIN_PASSWORD,process.env.TRIAL_STAFF_PASSWORD,process.env.TRIAL_DELIVERY_PASSWORD,process.env.TRIAL_KC_BOOTSTRAP_PASSWORD]);
const secrets=z.tuple([z.string().min(24),z.string().min(24),z.string().min(24),z.string().min(1)]).refine(values=>new Set(values).size===4)
  .parse([env.STAFF_CLIENT_SECRET,env.EXPORT_REAUTH_CLIENT_SECRET,env.EXPORT_EVENTS_CLIENT_SECRET,env.OIDC_CLIENT_SECRET]);
// "upgrade" adds the stage 178 security settings to the existing trial realm; it never changes accounts, passwords or Store permissions.
const upgrade=process.argv[2]==='upgrade';
if(process.argv.length>(upgrade?3:2))throw Error('Only the optional "upgrade" argument is supported');
const base='http://keycloak:8080',realm='mya-trial';
let token:string|undefined;
for(let i=0;i<60&&!token;i++){
  try{const r=await fetch(base+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:'trial-bootstrap',password:passwords[3]}),signal:AbortSignal.timeout(4000)});
  if(r.ok)token=(await r.json() as {access_token:string}).access_token;}catch{ /* Keycloak may still be starting. */ }
  if(!token)await new Promise(r=>setTimeout(r,1000));
}
if(!token)throw Error('Trial identity bootstrap unavailable');
const headers={authorization:'Bearer '+token,'content-type':'application/json'};
const existing=await fetch(base+'/admin/realms/'+realm,{headers});
if(upgrade?existing.status!==200:existing.status!==404)throw Error(upgrade?'No trial realm to upgrade':'Refusing to overwrite existing realm');
if(!upgrade){
const created=await fetch(base+'/admin/realms',{method:'POST',headers,body:JSON.stringify({realm,enabled:true,registrationAllowed:false,bruteForceProtected:true,passwordPolicy:'length(15)',
  loginTheme:'mya',internationalizationEnabled:true,supportedLocales:['vi'],defaultLocale:'vi',
  clients:[{clientId:env.OIDC_CLIENT_ID,secret:env.OIDC_CLIENT_SECRET,enabled:true,publicClient:false,standardFlowEnabled:true,directAccessGrantsEnabled:false,
    redirectUris:[env.APP_ORIGIN+'/auth/callback'],webOrigins:[env.APP_ORIGIN],attributes:{'pkce.code.challenge.method':'S256','post.logout.redirect.uris':env.APP_ORIGIN+'/'}}],
  users:names.map((id,i)=>({id,username:['trial-admin','trial-staff','trial-delivery'][i],enabled:true,firstName:i===0?'Quản trị':'Nhân viên',lastName:'mẫu',
    email:randomUUID()+'@example.invalid',emailVerified:true,credentials:[{type:'password',value:passwords[i],temporary:false}]}))})});
if(!created.ok)throw Error('Trial realm creation failed');
}
for(const subject of names){if(!(await fetch(base+'/admin/realms/'+realm+'/users/'+subject,{headers})).ok)throw Error('Trial identity subject mismatch');}
await configureSecurity();
process.stdout.write((upgrade?'Trial realm security upgraded':'Trial realm ready')+'; bucket is provisioned separately by storage-provision.\n');

// Idempotent. Every feature stays off in Store until the Admin turns it on; Remember Me stays off in Keycloak.
async function configureSecurity(){
  const rest=async(path:string,method='GET',body?:object)=>{
    const res=await fetch(base+'/admin/realms/'+realm+path,{method,headers,...(body&&{body:JSON.stringify(body)})});
    if(!res.ok)throw Error('Trial security setup failed: '+method+' '+path.replace(/[0-9a-f-]{36}/gu,':id')+' HTTP '+res.status);
    const text=await res.text();return text?JSON.parse(text):null;
  };
  type Row={id:string;alias?:string;name?:string;clientId?:string;providerId?:string};
  const flow='mya-native-mfa',cap=30*86400,flowPath='/authentication/flows/'+flow+'/executions';
  if(!(await rest('/authentication/flows') as Row[]).some(row=>row.alias===flow))await rest('/authentication/flows/browser/copy','POST',{newName:flow});
  const recovery=(await rest(flowPath) as Row[]).find(row=>row.providerId==='auth-recovery-authn-code-form');
  if(!recovery)throw Error('Keycloak recovery code form unavailable');
  await rest(flowPath,'PUT',{...recovery,requirement:'ALTERNATIVE'});
  for(const alias of ['CONFIGURE_TOTP','CONFIGURE_RECOVERY_AUTHN_CODES']){
    const path='/authentication/required-actions/'+alias;
    await rest(path,'PUT',{...await rest(path),enabled:true,defaultAction:false});
  }
  await rest('','PUT',{browserFlow:flow,ssoSessionIdleTimeoutRememberMe:cap,ssoSessionMaxLifespanRememberMe:cap});
  await rest('/events/config','PUT',{...await rest('/events/config'),eventsEnabled:true,eventsExpiration:cap,enabledEventTypes:['LOGIN','LOGIN_ERROR']});

  // Users imported with the realm miss its default role, without which Keycloak's own account page
  // (where a person registers a phone code) answers 401. It grants nothing in Store.
  const defaults=await rest('/roles/default-roles-'+realm);
  for(const subject of names)await rest('/users/'+subject+'/role-mappings/realm','POST',[defaults]);

  // Store treats a staff email as optional and keeps the name itself, so Keycloak must not demand them at first login.
  const profile=await rest('/users/profile') as {attributes:{name:string;required?:object}[]};
  await rest('/users/profile','PUT',{...profile,attributes:profile.attributes.map(({required,...row})=>
    ['email','firstName','lastName'].includes(row.name)||!required?row:{...row,required})});

  const common={enabled:true,publicClient:false,directAccessGrantsEnabled:false};
  const client=async(clientId:string,secret:string,settings:object)=>{
    const find=async()=>(await rest('/clients?clientId='+clientId) as Row[])[0];
    const old=await find();
    if(old)await rest('/clients/'+old.id,'PUT',{...old,...common,...settings,secret});
    else await rest('/clients','POST',{clientId,secret,...common,...settings});
    return (await find())!.id;
  };
  await client(env.EXPORT_REAUTH_CLIENT_ID!,secrets[1],{standardFlowEnabled:true,serviceAccountsEnabled:false,
    redirectUris:[env.APP_ORIGIN+'/auth/callback'],webOrigins:[env.APP_ORIGIN],attributes:{'pkce.code.challenge.method':'S256'}});
  const scopes=async()=>(await rest('/client-scopes') as Row[]).find(row=>row.name==='kc-admin-api');
  if(!await scopes())await rest('/client-scopes','POST',{name:'kc-admin-api',protocol:'openid-connect'});
  const scope=(await scopes())!.id,management=(await rest('/clients?clientId=realm-management') as Row[])[0]!.id;
  for(const [clientId,secret,roles] of [
    [env.STAFF_CLIENT_ID!,secrets[0],['manage-users','view-users','view-realm']],
    [env.EXPORT_EVENTS_CLIENT_ID!,secrets[2],['view-events']],
  ] as const){
    const id=await client(clientId,secret,{standardFlowEnabled:false,serviceAccountsEnabled:true,fullScopeAllowed:true});
    const account=await rest('/clients/'+id+'/service-account-user') as Row;
    await rest('/users/'+account.id+'/role-mappings/clients/'+management,'POST',await Promise.all(roles.map(role=>rest('/clients/'+management+'/roles/'+role))));
    await rest('/clients/'+id+'/default-client-scopes/'+scope,'PUT');
  }
}
