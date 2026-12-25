import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { config } from '../platform/config.js';

const env=config(), db=new URL(env.DATABASE_URL);
if(process.env.TRIAL_MODE!=='1'||db.hostname!=='postgres'||!/^\/mya_[a-z0-9_]+_(trial|test)$/u.test(db.pathname)||!env.OIDC_ISSUER.endsWith('/realms/mya-trial')||env.S3_ENDPOINT!=='http://storage:9000'||env.S3_BUCKET!=='trial-private')throw Error('Only isolated named customer trial Compose setup allowed');
const names=z.tuple([z.uuid(),z.uuid(),z.uuid()]).refine(values=>new Set(values).size===3).parse([process.env.TRIAL_ADMIN_SUBJECT,process.env.TRIAL_STAFF_SUBJECT,process.env.TRIAL_DELIVERY_SUBJECT]);
const passwords=z.tuple([z.string().min(15),z.string().min(15),z.string().min(15),z.string().min(15)]).refine(values=>new Set(values).size===4).parse([process.env.TRIAL_ADMIN_PASSWORD,process.env.TRIAL_STAFF_PASSWORD,process.env.TRIAL_DELIVERY_PASSWORD,process.env.TRIAL_KC_BOOTSTRAP_PASSWORD]);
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
if(existing.status!==404)throw Error('Refusing to overwrite existing realm');
const created=await fetch(base+'/admin/realms',{method:'POST',headers,body:JSON.stringify({realm,enabled:true,registrationAllowed:false,bruteForceProtected:true,passwordPolicy:'length(15)',
  loginTheme:'mya',internationalizationEnabled:true,supportedLocales:['vi'],defaultLocale:'vi',
  clients:[{clientId:env.OIDC_CLIENT_ID,secret:env.OIDC_CLIENT_SECRET,enabled:true,publicClient:false,standardFlowEnabled:true,directAccessGrantsEnabled:false,
    redirectUris:[env.APP_ORIGIN+'/auth/callback'],webOrigins:[env.APP_ORIGIN],attributes:{'pkce.code.challenge.method':'S256','post.logout.redirect.uris':env.APP_ORIGIN+'/'}}],
  users:names.map((id,i)=>({id,username:['trial-admin','trial-staff','trial-delivery'][i],enabled:true,firstName:i===0?'Quản trị':'Nhân viên',lastName:'mẫu',
    email:randomUUID()+'@example.invalid',emailVerified:true,credentials:[{type:'password',value:passwords[i],temporary:false}]}))})});
if(!created.ok)throw Error('Trial realm creation failed');
for(const subject of names){if(!(await fetch(base+'/admin/realms/'+realm+'/users/'+subject,{headers})).ok)throw Error('Trial identity subject mismatch');}
process.stdout.write('Trial realm ready; bucket is provisioned separately by storage-provision.\n');
