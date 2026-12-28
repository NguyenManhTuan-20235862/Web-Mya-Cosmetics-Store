// Reproducible, disposable stage164 HTTPS trial. All credentials are generated.
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync, rmdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';

const dir=resolve('node_modules/.164security-fixture'), envFile=resolve(dir,'trial.env'),
  projectFile=resolve(dir,'project'), overrideFile=resolve(dir,'override.json');
const override={services:{api:{image:'mya164-security-api:local'},worker:{image:'mya164-security-worker:local'},
  migrate:{image:'mya164-security-api:local'},provision:{image:'mya164-security-api:local'},
  seed:{image:'mya164-security-api:local'},web:{image:'mya164-security-web:local'}}};
const origins={TRIAL_STORE_ORIGIN:'https://mya-trial-164.localhost:53163',TRIAL_IDENTITY_ORIGIN:'https://mya-identity-164.localhost:53163',
  TRIAL_STORE_DOMAIN:'mya-trial-164.localhost',TRIAL_IDENTITY_DOMAIN:'mya-identity-164.localhost',
  TRIAL_HTTPS_PORT:'53163',TRIAL_HTTPS_BIND:'127.0.0.1',TRIAL_TLS:'internal',TRIAL_DB_NAME:'mya_164security_test'};
const mode=process.argv[2];
if(mode==='prepare'){
  if(existsSync(dir))throw Error('Fixture already exists. Inspect it or use cleanup; never overwrite.');
  mkdirSync(dir);
  const env={...origins,TRIAL_ADMIN_SUBJECT:randomUUID(),TRIAL_STAFF_SUBJECT:randomUUID(),TRIAL_DELIVERY_SUBJECT:randomUUID()};
  for(const name of ['TRIAL_DB_PASSWORD','TRIAL_KC_BOOTSTRAP_PASSWORD','TRIAL_OIDC_SECRET',
    'TRIAL_STAFF_CLIENT_SECRET','TRIAL_EXPORT_CLIENT_SECRET','TRIAL_EVENTS_CLIENT_SECRET',
    'TRIAL_S3_ADMIN_SECRET_KEY','TRIAL_S3_SECRET_KEY',
    'TRIAL_ADMIN_PASSWORD','TRIAL_STAFF_PASSWORD','TRIAL_DELIVERY_PASSWORD'])env[name]=randomUUID().replaceAll('-','');
  env.TRIAL_S3_ADMIN_ACCESS_KEY='admin-'+randomUUID().replaceAll('-','').slice(0,12);
  env.TRIAL_S3_ACCESS_KEY='app-'+randomUUID().replaceAll('-','').slice(0,12);
  writeFileSync(envFile,Object.entries(env).map(([k,v])=>k+'='+v).join('\n')+'\n',{mode:0o600});
  writeFileSync(projectFile,'mya164security'+randomUUID().slice(0,8)+'\n');
  writeFileSync(overrideFile,JSON.stringify(override,null,2)+'\n');
  console.log('Prepared isolated stage164 trial; no Docker actions yet.');
}else{
  if(!['build','start','cleanup'].includes(mode))throw Error('Specify prepare | build | start | cleanup');
  const project=readFileSync(projectFile,'utf8').trim(), env=parseEnv(readFileSync(envFile,'utf8'));
  if(!/^mya164security[a-f0-9]{8}$/u.test(project)||Object.entries(origins).some(([key,value])=>env[key]!==value))throw Error('Not a disposable stage164 fixture');
  // No user-edited mounts or external volumes: exact expected service image-only override.
  const actual=JSON.parse(readFileSync(overrideFile,'utf8'));
  if(Object.keys(actual).join()!=='services'||Object.keys(actual.services).sort().join()!==Object.keys(override.services).sort().join()||
    Object.entries(override.services).some(([name,value])=>JSON.stringify(actual.services[name])!==JSON.stringify(value)))throw Error('Unexpected trial override');
  const dc=['compose','--project-name',project,'--env-file',envFile,'-f','infra/trial/compose.yaml','-f',overrideFile];
  const docker=(args,inherit=false)=>spawnSync('docker',args,{windowsHide:true,encoding:'utf8',stdio:inherit?'inherit':'pipe',timeout:600_000});
  const must=(args,title,inherit=false)=>{const result=docker(args,inherit);if(result.status!==0)throw Error(title+' failed (details suppressed to avoid credentials)');return result;};
  must([...dc,'config','--quiet'],'Config');
  if(mode==='build'){
    for(const service of ['api','worker','web'])must([...dc,'build',service],'Image build '+service,true);
  }else if(mode==='start'){
    // Bootstrap is deliberately one-shot, never reuse a partially provisioned project.
    const existing=must(['ps','-a','--filter','label=com.docker.compose.project='+project,'--format','{{.Names}}'],'Existing project check').stdout.trim();
    const volumes=must(['volume','ls','--filter','label=com.docker.compose.project='+project,'--format','{{.Name}}'],'Existing volume check').stdout.trim();
    if(existing||volumes)throw Error('Refusing existing trial project; inspect and cleanup only if synthetic.');
    must([...dc,'up','-d','--wait','postgres','keycloak','storage','proxy'],'Start sample dependencies');
    let caReady=false;
    for(let i=0;i<90&&!caReady;i++){
      caReady=docker([...dc,'exec','-T','proxy','sh','-c','cp /data/caddy/pki/authorities/local/root.crt /ca/root.crt && chmod 644 /ca/root.crt']).status===0;
      if(!caReady)await sleep(1000);
    }
    if(!caReady)throw Error('Private trial CA unavailable');
    for(const service of ['migrate','storage-provision'])must([...dc,'--profile','setup','run','--rm',service],service);
    // Compose's running state does not mean the Keycloak master realm is ready.
    // A cold JVM under load can exceed the provisioning token retry window.
    let identityReady=false;
    for(let i=0;i<180&&!identityReady;i++){
      const health=docker([...dc,'exec','-T','keycloak','bash','-ec',
        'exec 3<>/dev/tcp/127.0.0.1/8080; printf "GET /realms/master/.well-known/openid-configuration HTTP/1.0\\r\\n\\r\\n" >&3; IFS= read -r -t 3 response <&3; [[ "$response" == *" 200 "* ]]']);
      identityReady=health.status===0;
      if(!identityReady)await sleep(1000);
    }
    if(!identityReady)throw Error('Sample Keycloak master realm not ready');
    for(const service of ['provision','seed'])must([...dc,'--profile','setup','run','--rm',service],service);
    must([...dc,'up','-d','api','worker','web'],'Start sample Store');
    console.log('Stage164 synthetic HTTPS fixture running on loopback 53163.');
  }else{
    // Only generated synthetic project. No unrelated Docker containers or volumes.
    const rows=must(['volume','ls','--filter','label=com.docker.compose.project='+project,'--format','{{.Name}}'],'Volume check').stdout.trim().split(/\r?\n/u).filter(Boolean);
    if(rows.some(name=>!new RegExp('^'+project+'_(db|identity|objects|tls|public_ca)$','u').test(name)))throw Error('Refusing unexpected project volume');
    must([...dc,'down','-v'],'Synthetic fixture cleanup');
    for(const file of [envFile,projectFile,overrideFile,resolve(dir,'root.crt')])if(existsSync(file))unlinkSync(file);
    rmdirSync(dir);
    console.log('Synthetic stage164 trial removed.');
  }
}
