// Actual real provider + Store HTTPS session acceptance; no browser/system trust changes.
import { randomUUID } from 'node:crypto';
import { spawn,spawnSync } from 'node:child_process';
import { mkdirSync,writeFileSync,readFileSync,existsSync,unlinkSync,rmdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { request } from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { makeDb } from '../../apps/server/src/platform/db.ts';
import { migrate } from '../../apps/server/src/platform/migrations.ts';
const u=new URL(process.env.TEST_DATABASE_URL??'');
if(u.hostname!=='127.0.0.1'||u.port!=='55432'||u.pathname!=='/mya_160https_test')throw Error('Only dedicated mya_160https_test DB may be created');
const name='mya160-login-'+randomUUID().slice(0,8),network=name+'-net',kc=name+'-kc',proxy=name+'-proxy',dir=resolve('node_modules','.'+name),caddy=resolve(dir,'Caddyfile'),ca=resolve(dir,'root.crt');
const realm='fixture-'+randomUUID().slice(0,8),issuer='https://localhost:58060/realms/'+realm,origin='https://localhost:53160',client='fixture-trial',secret=randomUUID(),bootstrap=randomUUID();
const subjects=[randomUUID(),randomUUID()],passwords=[randomUUID(),randomUUID()];
mkdirSync(dir);writeFileSync(caddy,`https://localhost:53160 {
  tls internal
  @backend path /api/* /auth/* /health/*
  handle @backend {
    reverse_proxy host.docker.internal:53161 {
      header_up X-Forwarded-For {http.request.remote.host}
      header_up X-Forwarded-Proto https
      header_up -Forwarded
    }
  }
  handle {
    respond "Disposable HTTPS login fixture"
  }
}
https://localhost:58060 {
  tls internal
  reverse_proxy ${kc}:8080 {
    header_up X-Forwarded-For {http.request.remote.host}
    header_up X-Forwarded-Proto https
  }
}
`);
const docker=(args)=>spawnSync('docker',args,{windowsHide:true,stdio:'ignore'}).status;
function must(args){if(docker(args)!==0)throw Error('Disposable docker step failed: '+args[0]);}
let networkMade=false,kcMade=false,proxyMade=false,dbMade=false,db,api,browser;
const until=async(fn,ms=120000)=>{for(const end=Date.now()+ms;Date.now()<end;){try{const value=await fn();if(value)return value;}catch{}await sleep(500);}throw Error('Fixture readiness timeout');};
try{
  must(['exec','mya-cosmetics-dev-postgres-1','createdb','-U','mya_dev','mya_160https_test']);dbMade=true;
  must(['network','create',network]);networkMade=true;
  must(['run','--rm','-d','--pull','never','--name',kc,'--network',network,'-e','KC_BOOTSTRAP_ADMIN_USERNAME=fixture-admin','-e','KC_BOOTSTRAP_ADMIN_PASSWORD='+bootstrap,'-e','KC_HOSTNAME=https://localhost:58060','-e','KC_PROXY_HEADERS=xforwarded','quay.io/keycloak/keycloak:26.8.2','start-dev']);kcMade=true;
  must(['run','--rm','-d','--pull','never','--name',proxy,'--network',network,'-p','127.0.0.1:53160:53160','-p','127.0.0.1:58060:58060','--mount','type=bind,source='+caddy+',target=/etc/caddy/Caddyfile,readonly','caddy:2']);proxyMade=true;
  await until(()=>{docker(['cp',proxy+':/data/caddy/pki/authorities/local/root.crt',ca]);return existsSync(ca);});
  const authority=readFileSync(ca);
  const http=(target,method='GET',body,headers={})=>new Promise((ok,bad)=>{
    const url=new URL(target);
    const req=request({hostname:'127.0.0.1',port:url.port,path:url.pathname+url.search,servername:'localhost',method,headers:{host:'localhost:'+url.port,...headers},ca:authority,timeout:30000},res=>{
      const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>ok({status:res.statusCode,body:Buffer.concat(chunks).toString()}));
    });req.on('timeout',()=>req.destroy(Error('timeout')));req.on('error',bad);if(body)req.write(body);req.end();
  });
  const adminToken=await until(async()=>{const res=await http('https://localhost:58060/realms/master/protocol/openid-connect/token','POST',new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:'fixture-admin',password:bootstrap}).toString(),{'content-type':'application/x-www-form-urlencoded'});return res.status===200&&JSON.parse(res.body).access_token;},300000);
  const created=await http('https://localhost:58060/admin/realms','POST',JSON.stringify({realm,enabled:true,registrationAllowed:false,bruteForceProtected:true,
    clients:[{clientId:client,enabled:true,secret,publicClient:false,standardFlowEnabled:true,redirectUris:[origin+'/auth/callback'],webOrigins:[origin],attributes:{'pkce.code.challenge.method':'S256'}}],
    users:subjects.map((id,i)=>({id,username:i===0?'sample-admin':'sample-staff',firstName:'Sample',lastName:i===0?'Admin':'Staff',enabled:true,email:randomUUID()+'@example.invalid',emailVerified:true,credentials:[{type:'password',value:passwords[i],temporary:false}]}))}),{authorization:'Bearer '+adminToken,'content-type':'application/json'});
  assert.equal(created.status,201,'Fixture realm create');
  db=makeDb(u.href);await migrate(db);
  await db.insertInto('users').values(subjects.map((subject,i)=>({issuer,subject,display_name:i===0?'Synthetic Admin':'Synthetic Staff',role:i===0?'ADMIN':'STAFF'}))).execute();
  const env={NODE_ENV:'test',DATABASE_URL:u.href,APP_ORIGIN:origin,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:client,OIDC_CLIENT_SECRET:secret,TRIAL_MODE:'1',
    API_HOST:'127.0.0.1',PORT:'53161',TRUSTED_PROXY_IPS:'127.0.0.1',S3_BUCKET:'fixture-160',NODE_EXTRA_CA_CERTS:ca,PINO_LEVEL:'silent',PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,TMP:process.env.TMP,USERPROFILE:process.env.USERPROFILE};
  api=spawn(process.execPath,['--import','tsx','src/bootstrap/api.ts'],{cwd:resolve('apps/server'),env,windowsHide:true,stdio:'ignore'});
  await until(async()=>api.exitCode===null&&(await http(origin+'/health/ready')).status===200);
  const {chromium}=createRequire(resolve('apps/server/package.json'))('playwright');browser=await chromium.launch({headless:true});
  for(const [index,role] of ['ADMIN','STAFF'].entries()){
    // Chromium only: scoped ephemeral browser context accepts fixture CA. Node Store and test HTTPS calls verify CA.
    const context=await browser.newContext({ignoreHTTPSErrors:true});
    try{
      const page=await context.newPage();await page.goto(origin+'/auth/login');
      await page.locator('#username').fill(index===0?'sample-admin':'sample-staff');await page.locator('#password').fill(passwords[index]);await page.locator('#kc-login').click();
      await page.waitForURL(origin+'/',{timeout:60000});
      const session=await context.request.get(origin+'/api/v1/session');
      assert.equal(session.status(),200);assert.equal((await session.json()).role,role);
      const cookie=(await context.cookies(origin)).find(c=>c.name==='mya_session');assert(cookie?.secure&&cookie.httpOnly);
      console.log('Real disposable Keycloak HTTPS '+role+' login: secure session verified');
    }finally{await context.close();}
  }
}finally{
  await browser?.close();if(api&&api.exitCode===null){api.kill();await new Promise(r=>api.once('exit',r));}
  await db?.destroy();if(proxyMade)docker(['rm','-f',proxy]);if(kcMade)docker(['rm','-f',kc]);if(networkMade)docker(['network','rm',network]);if(dbMade)docker(['exec','mya-cosmetics-dev-postgres-1','dropdb','-U','mya_dev','mya_160https_test']);
  for(const file of [caddy,ca])if(existsSync(file))unlinkSync(file);rmdirSync(dir);
}
