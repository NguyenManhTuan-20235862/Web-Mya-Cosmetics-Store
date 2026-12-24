import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { CreateBucketCommand,HeadBucketCommand,S3Client } from '@aws-sdk/client-s3';
import { config } from '../platform/config.js';

const env=config(), db=new URL(env.DATABASE_URL);
if(process.env.TRIAL_MODE!=='1'||db.hostname!=='postgres'||!/^\/mya_[a-z0-9_]+_(trial|test)$/u.test(db.pathname)||!env.OIDC_ISSUER.endsWith('/realms/mya-trial')||env.S3_ENDPOINT!=='http://storage:9000'||env.S3_BUCKET!=='trial-private')throw Error('Only isolated named customer trial Compose setup allowed');
const names=z.tuple([z.uuid(),z.uuid()]).refine(([a,b])=>a!==b).parse([process.env.TRIAL_ADMIN_SUBJECT,process.env.TRIAL_STAFF_SUBJECT]);
const passwords=z.tuple([z.string().min(15),z.string().min(15),z.string().min(15)]).refine(values=>new Set(values).size===3).parse([process.env.TRIAL_ADMIN_PASSWORD,process.env.TRIAL_STAFF_PASSWORD,process.env.TRIAL_KC_BOOTSTRAP_PASSWORD]);
const base='http://keycloak:8080',realm='mya-trial';
let token:string|undefined;
for(let i=0;i<60&&!token;i++){
  try{const r=await fetch(base+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:'trial-bootstrap',password:passwords[2]}),signal:AbortSignal.timeout(4000)});
  if(r.ok)token=(await r.json() as {access_token:string}).access_token;}catch{ /* Keycloak may still be starting. */ }
  if(!token)await new Promise(r=>setTimeout(r,1000));
}
if(!token)throw Error('Trial identity bootstrap unavailable');
const headers={authorization:'Bearer '+token,'content-type':'application/json'};
const existing=await fetch(base+'/admin/realms/'+realm,{headers});
if(existing.status!==404)throw Error('Refusing to overwrite existing realm');
const storage=new S3Client({endpoint:env.S3_ENDPOINT,region:env.S3_REGION,forcePathStyle:true,credentials:{accessKeyId:env.S3_ACCESS_KEY!,secretAccessKey:env.S3_SECRET_KEY!}});
try{
  let absent=false;
  try{await storage.send(new HeadBucketCommand({Bucket:env.S3_BUCKET}));}catch(error){absent=error instanceof Error&&['NotFound','NoSuchBucket'].includes(error.name);}
  if(!absent)throw Error('Refusing existing or unverified sample bucket');
  const created=await fetch(base+'/admin/realms',{method:'POST',headers,body:JSON.stringify({realm,enabled:true,registrationAllowed:false,bruteForceProtected:true,passwordPolicy:'length(15)',
    loginTheme:'mya',internationalizationEnabled:true,supportedLocales:['vi'],defaultLocale:'vi',
    clients:[{clientId:env.OIDC_CLIENT_ID,secret:env.OIDC_CLIENT_SECRET,enabled:true,publicClient:false,standardFlowEnabled:true,directAccessGrantsEnabled:false,
      redirectUris:[env.APP_ORIGIN+'/auth/callback'],webOrigins:[env.APP_ORIGIN],attributes:{'pkce.code.challenge.method':'S256','post.logout.redirect.uris':env.APP_ORIGIN+'/'}}],
    users:names.map((id,i)=>({id,username:i===0?'trial-admin':'trial-staff',enabled:true,firstName:i===0?'Quản trị':'Nhân viên',lastName:'mẫu',
      email:randomUUID()+'@example.invalid',emailVerified:true,credentials:[{type:'password',value:passwords[i],temporary:false}]}))})});
  if(!created.ok)throw Error('Trial realm creation failed');
  for(const subject of names){if(!(await fetch(base+'/admin/realms/'+realm+'/users/'+subject,{headers})).ok)throw Error('Trial identity subject mismatch');}
  await storage.send(new CreateBucketCommand({Bucket:env.S3_BUCKET}));
  process.stdout.write('Trial realm and private synthetic bucket ready.\n');
}finally{storage.destroy();}
