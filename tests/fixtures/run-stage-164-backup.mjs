// Explicit disposable Docker-only rehearsal; never connects to dev, trial, staging or production.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,readFile,readdir,realpath,rm,writeFile,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join,resolve,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import {makeDb,sql} from '../../apps/server/src/platform/db.ts';
import {migrate} from '../../apps/server/src/platform/migrations.ts';
import {Storage} from '../../apps/server/src/platform/storage.ts';
import {uploadProductImage,replaceProductImages,readProductImage} from '../../apps/server/src/modules/catalog/product-images.ts';
import {testPng} from '../product-image-fixture.ts';

const require=createRequire(new URL('../../apps/server/package.json',import.meta.url));
const {S3Client,CreateBucketCommand,ListObjectsV2Command,HeadBucketCommand}=require('@aws-sdk/client-s3');
const {Client}=require('pg');
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const tag=randomBytes(5).toString('hex'),prefix='mya164backup-'+tag;
const storeDb='mya_backup_'+tag+'_test',identityDb='mya_identity_'+tag+'_test';
const destStore='mya_restore_store_'+tag+'_test',destIdentity='mya_restore_identity_'+tag+'_test';
const fixtureRoot=await mkdtemp(join(await realpath(tmpdir()),'mya164backup-'));
const backupRoot=join(fixtureRoot,'archives'),keyFile=join(fixtureRoot,'key.bin'),sourceConfig=join(fixtureRoot,'source.json'),targetConfig=join(fixtureRoot,'target.json');
const pgPassword=randomBytes(24).toString('hex'),s3Access=randomBytes(12).toString('hex'),s3Secret=randomBytes(24).toString('hex'),adminPassword=randomBytes(24).toString('hex');
const network=prefix+'-net',sourceBucket='mya-backup-'+tag,targetBucket='mya-restore-'+tag;
const containers=[];let netCreated=false;let currentPhase='setup';
async function command(executable,args,{env={},allowFailure=false}={}){
  const child=spawn(executable,args,{cwd:root,env:{...process.env,...env},stdio:['ignore','pipe','pipe'],windowsHide:true});
  let output='',errors='';child.stdout.on('data',chunk=>{if(output.length<1000000)output+=chunk;});child.stderr.on('data',chunk=>{if(errors.length<1000000)errors+=chunk;});
  const code=await new Promise((res,rej)=>{child.once('error',rej);child.once('close',res);});
  if(code!==0&&!allowFailure){const safe=errors.split(/\r?\n/u).find(line=>line.startsWith('Mya backup/restore failed at '));throw new Error(safe||basename(executable)+' failed in '+currentPhase);}
  return {code,output:output.trim()};
}
async function docker(args,options){return command('docker',args,options);}
async function start(suffix,image,internalPort,env,extra=[],args=[]){
  const name=prefix+'-'+suffix;
  await docker(['run','--pull','never','-d','--name',name,'--label','mya.fixture=stage164backup','--network',network,
    ...(internalPort?['-p','127.0.0.1::'+internalPort]:[]),...Object.keys(env).flatMap(k=>['--env',k]),...extra,image,...args],{env});
  containers.push(name);
  if(!internalPort)return {name};
  const address=(await docker(['port',name,internalPort+'/tcp'])).output;
  assert.match(address,/^127\.0\.0\.1:\d+$/u);return {name,port:Number(address.split(':')[1])};
}
async function waitFor(fn,ms=120000){
  const end=Date.now()+ms;
  while(Date.now()<end){try{const result=await fn();if(result)return result;}catch{/* startup */}await sleep(500);}
  throw new Error('fixture service timeout in '+currentPhase);
}
async function pg(url,fn){const client=new Client({connectionString:url,connectionTimeoutMillis:3000});await client.connect();try{return await fn(client);}finally{await client.end();}}
async function cli(mode,config,idOrFlag,expected=true){
  const result=await command(process.execPath,['scripts/store-backup.mjs',mode,config,idOrFlag],{allowFailure:!expected});
  if(expected)return JSON.parse(result.output);
  assert.notEqual(result.code,0);return result;
}
function targetConfigFor(base,storeName,idName,bucket){
  return {...base,storeUrl:new URL(storeName,base.storeUrl).href,identityUrl:new URL(idName,base.identityUrl).href,storage:{...base.storage,bucket}};
}
async function writeConfig(path,value){await writeFile(path,JSON.stringify(value),{mode:0o600});}
async function repairImageFixture(config,env){
  const db=makeDb(config.storeUrl),store=new Storage(env);
  try{
    const {id:actor}=await db.selectFrom('users').select('id').where('role','=','ADMIN').executeTakeFirstOrThrow();
    const {id:product}=await db.selectFrom('products').select('id').orderBy('sku').executeTakeFirstOrThrow();
    const bytes=testPng();
    const {id}=await uploadProductImage(db,store,actor,bytes);
    await db.transaction().execute(trx=>replaceProductImages(trx,actor,product,[id]));
    return {id,bytes};
  }finally{await db.destroy();store.destroy();}
}
async function checkImage(config,env,image){
  const db=makeDb(config.storeUrl),storage=new Storage(env);
  try{
    const file=await readProductImage(db,storage,image.id,true);
    assert.deepEqual(Buffer.from(await file.body.transformToByteArray()),image.bytes);
  }finally{await db.destroy();storage.destroy();}
}
try{
  await mkdir(backupRoot,{mode:0o700});await writeFile(keyFile,randomBytes(32),{mode:0o600});
  await docker(['network','create','--label','mya.fixture=stage164backup',network]);netCreated=true;
  currentPhase='start isolated PostgreSQL and RustFS';
  const postgres=await start('pg','postgres:18.4-bookworm',5432,{POSTGRES_USER:'fixture',POSTGRES_PASSWORD:pgPassword,POSTGRES_DB:storeDb},['--network-alias','pg']);
  const pgBase='postgresql://fixture:'+pgPassword+'@127.0.0.1:'+postgres.port+'/';
  const storeUrl=pgBase+storeDb,identityUrl=pgBase+identityDb;
  await waitFor(()=>pg(storeUrl,async db=>(await db.query('select 1')).rowCount===1));
  await pg(storeUrl,db=>db.query('create database "'+identityDb+'" template template0'));
  const s3=await start('s3','rustfs/rustfs:1.0.6',9000,{RUSTFS_ACCESS_KEY:s3Access,RUSTFS_SECRET_KEY:s3Secret,RUSTFS_CONSOLE_ENABLE:'false'});
  const s3Endpoint='http://127.0.0.1:'+s3.port;
  const storage={endpoint:s3Endpoint,region:'us-east-1',bucket:sourceBucket,accessKeyId:s3Access,secretAccessKey:s3Secret};
  const client=new S3Client({region:storage.region,endpoint:storage.endpoint,forcePathStyle:true,credentials:{accessKeyId:s3Access,secretAccessKey:s3Secret},requestChecksumCalculation:'WHEN_REQUIRED'});
  await waitFor(async()=>{try{await client.send(new CreateBucketCommand({Bucket:sourceBucket}));return true;}catch{return false;}});
  const idpEnv={KC_DB:'postgres',KC_DB_URL:'jdbc:postgresql://pg:5432/'+identityDb,KC_DB_USERNAME:'fixture',KC_DB_PASSWORD:pgPassword,
    KC_BOOTSTRAP_ADMIN_USERNAME:'backup-fixture-admin',KC_BOOTSTRAP_ADMIN_PASSWORD:adminPassword};
  currentPhase='initialize real Keycloak';
  const kc=await start('kc','quay.io/keycloak/keycloak:26.8.2',8080,idpEnv,[],['start-dev']);
  const issuer='http://127.0.0.1:'+kc.port;
  await waitFor(async()=>{const r=await fetch(issuer+'/realms/master/.well-known/openid-configuration');return r.ok;});
  async function access(base){
    const response=await fetch(base+'/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:idpEnv.KC_BOOTSTRAP_ADMIN_USERNAME,password:adminPassword})});
    assert.equal(response.status,200);return (await response.json()).access_token;
  }
  const headers={authorization:'Bearer '+await access(issuer),'content-type':'application/json'};
  const realm='backup-fixture';
  const realmCreate=await fetch(issuer+'/admin/realms',{method:'POST',headers,body:JSON.stringify({realm,enabled:true,users:[{username:'fixture-admin',enabled:true},{username:'fixture-staff',enabled:true},{username:'fixture-z-delivery',enabled:true}],clients:[{clientId:'fixture-web',enabled:true,publicClient:true}]})});
  assert.equal(realmCreate.status,201);
  const usersResponse=await fetch(issuer+'/admin/realms/'+realm+'/users',{headers});assert.equal(usersResponse.status,200);
  const sourceSubjects=(await usersResponse.json()).map(user=>({username:user.username,id:user.id})).sort((a,b)=>a.username.localeCompare(b.username));
  assert.equal(sourceSubjects.length,3);
  currentPhase='migrate and seed actual Store sample transactions';
  const db=makeDb(storeUrl);try{await migrate(db);}finally{await db.destroy();}
  const env={NODE_ENV:'test',TRIAL_MODE:'1',ENABLED_MODULES:'goods,stocktake,sales,reports',DATABASE_URL:storeUrl,
    OIDC_ISSUER:issuer+'/realms/'+realm,OIDC_CLIENT_ID:'fixture-web',OIDC_CLIENT_SECRET:randomBytes(16).toString('hex'),
    TRIAL_ADMIN_SUBJECT:sourceSubjects[0].id,TRIAL_STAFF_SUBJECT:sourceSubjects[1].id,TRIAL_DELIVERY_SUBJECT:sourceSubjects[2].id,
    S3_ENDPOINT:s3Endpoint,S3_REGION:'us-east-1',S3_BUCKET:sourceBucket,S3_ACCESS_KEY:s3Access,S3_SECRET_KEY:s3Secret,PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  await command(process.execPath,['--import',pathToFileURL(require.resolve('tsx')).href,'apps/server/src/bootstrap/seed-trial.ts'],{env});
  const source={backupRoot,keyFile,retentionDays:3,storeUrl,identityUrl,storage};
  const image=await repairImageFixture(source,env);
  const target=targetConfigFor(source,destStore,destIdentity,targetBucket);
  await writeConfig(sourceConfig,source);await writeConfig(targetConfig,target);
  // Quiesce real Keycloak. The Store seeder/API is stopped already.
  await docker(['stop',kc.name]);currentPhase='encrypted backup';
  const rehearsalStarted=performance.now();
  const backup=await cli('backup',sourceConfig,'--quiesced');assert.equal(backup.status,'backup-complete');assert.equal(backup.files,1);
  const archive=join(backupRoot,backup.archive);
  const names=(await readdir(archive)).sort();assert.deepEqual(names,['identity.enc','manifest.enc','object-000000000.enc','store.enc']);
  for(const filename of names)assert.ok(!(await readFile(join(archive,filename))).includes(Buffer.from('fixture-admin')));
  currentPhase='tampered ciphertext and wrong key rejection';
  const part=join(archive,'object-000000000.enc'),original=await readFile(part),tampered=Buffer.from(original);
  tampered[12]^=1;await writeFile(part,tampered);
  await cli('restore',targetConfig,backup.archive,false);
  await writeFile(part,original);
  const wrongKey=join(fixtureRoot,'wrong-key.bin');await writeFile(wrongKey,randomBytes(32),{mode:0o600});
  const wrongKeyConfig=join(fixtureRoot,'wrong-key.json');await writeConfig(wrongKeyConfig,{...target,keyFile:wrongKey});
  await cli('restore',wrongKeyConfig,backup.archive,false);
  await pg(storeUrl,async db=>{assert.equal((await db.query('select count(*)::text as n from pg_database where datname=any($1)',[[destStore,destIdentity]])).rows[0].n,'0');});
  await assert.rejects(client.send(new HeadBucketCommand({Bucket:targetBucket})),error=>error.$metadata?.httpStatusCode===404);
  currentPhase='restore into newly created DBs and bucket';
  const restoreStarted=performance.now();
  const restored=await cli('restore',targetConfig,backup.archive);assert.equal(restored.status,'restore-verified');assert.equal(restored.stockDebtCashMatch,true);assert.equal(restored.objects,1);
  assert.equal(restored.skuCount,'40');assert.ok(restored.restoreSeconds<1800);
  currentPhase='verify restored image via real Store module and prove no overwrite';
  await checkImage(target,{...env,DATABASE_URL:target.storeUrl,S3_BUCKET:target.storage.bucket},image);
  await cli('restore',targetConfig,backup.archive,false);
  // Destination DBs fresh, but existing bucket must still fail before DB creation.
  const bucketCollision=targetConfigFor(source,'mya_restore_other_store_'+tag+'_test','mya_restore_other_id_'+tag+'_test',targetBucket);
  const bucketConfig=join(fixtureRoot,'collision.json');await writeConfig(bucketConfig,bucketCollision);
  await cli('restore',bucketConfig,backup.archive,false);
  await pg(storeUrl,async db=>{assert.equal((await db.query('select count(*)::text as n from pg_database where datname like $1',['mya_restore_other_%'])).rows[0].n,'0');});
  assert.equal((await client.send(new ListObjectsV2Command({Bucket:sourceBucket}))).Contents.length,1);
  await checkImage(source,env,image);
  currentPhase='start restored Keycloak and compare real identity';
  const kcRestored=await start('restored-kc','quay.io/keycloak/keycloak:26.8.2',8080,{...idpEnv,KC_DB_URL:'jdbc:postgresql://pg:5432/'+destIdentity},[],['start-dev']);
  const restoredIssuer='http://127.0.0.1:'+kcRestored.port;
  await waitFor(async()=>{const r=await fetch(restoredIssuer+'/realms/'+realm+'/.well-known/openid-configuration');return r.ok;});
  const restoredUsers=await fetch(restoredIssuer+'/admin/realms/'+realm+'/users',{headers:{authorization:'Bearer '+await access(restoredIssuer)}});
  assert.equal(restoredUsers.status,200);
  assert.deepEqual((await restoredUsers.json()).map(user=>({username:user.username,id:user.id})).sort((a,b)=>a.username.localeCompare(b.username)),sourceSubjects);
  client.destroy();
  const restoreAndStartupSeconds=Math.round((performance.now()-restoreStarted)/10)/100;assert.ok(restoreAndStartupSeconds<1800);
  const rehearsalSeconds=Math.round((performance.now()-rehearsalStarted)/10)/100;assert.ok(rehearsalSeconds<1800);
  console.log('ST164_BACKUP '+JSON.stringify({...restored,backupSeconds:backup.backupSeconds,restoreAndStartupSeconds,rehearsalSeconds,physicalStorage:true,keycloakRealLogin:true,authenticatedTamperDenied:true,wrongKeyDenied:true,repeatedRestoreDenied:true,bucketCollisionDenied:true,sourceUntouched:true,restoredImageBytes:true}));
}catch(error){
  // Never expose configuration/secrets or raw child logs. Assertions contain only synthetic fixture status.
  console.error('Stage 164 backup fixture failed at '+currentPhase+': '+(error.name==='AssertionError'?'assertion':error.code??error.message.split('\n')[0].replace(/postgres(?:ql)?:\/\/\S+/gu,'[redacted]')));
  process.exitCode=1;
}finally{
  for(const name of containers.reverse()){
    const label=await docker(['inspect','--format','{{index .Config.Labels "mya.fixture"}}',name],{allowFailure:true});
    if(label.code===0&&label.output==='stage164backup'&&name.startsWith(prefix+'-'))await docker(['rm','-f','-v',name],{allowFailure:true});
  }
  if(netCreated){
    const label=await docker(['network','inspect','--format','{{index .Labels "mya.fixture"}}',network],{allowFailure:true});
    if(label.code===0&&label.output==='stage164backup')await docker(['network','rm',network],{allowFailure:true});
  }
  const actual=await realpath(fixtureRoot);
  assert.equal(actual,fixtureRoot);assert.equal(dirname(actual),await realpath(tmpdir()));assert.ok(basename(actual).startsWith('mya164backup-'));
  assert.ok(!(await lstat(actual)).isSymbolicLink());await rm(actual,{recursive:true});
}
