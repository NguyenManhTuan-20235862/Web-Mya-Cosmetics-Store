#!/usr/bin/env node
// Encrypted logical backup for Store + PostgreSQL-backed Keycloak + S3.
import assert from 'node:assert/strict';
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createReadStream,createWriteStream} from 'node:fs';
import {appendFile,lstat,mkdir,open,readdir,readFile,realpath,rename,rm,rmdir,writeFile} from 'node:fs/promises';
import {basename,dirname,isAbsolute,join,relative,resolve} from 'node:path';
import {Readable,PassThrough,Transform,Writable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require=createRequire(new URL('../apps/server/package.json',import.meta.url));
const {Client}=require('pg');
const {S3Client,ListObjectsV2Command,GetObjectCommand,PutObjectCommand,HeadBucketCommand,CreateBucketCommand}=require('@aws-sdk/client-s3');
const repo=resolve(fileURLToPath(new URL('..',import.meta.url)));
const archivePattern=/^mya-backup-\d{8}T\d{6}Z-[a-f0-9]{16}$/u;
const partPattern=/^(store|identity|manifest|object-\d{9})\.enc$/u;
const targetPattern=/^mya_restore_[a-z0-9_]{1,42}$/u;
const bucketPattern=/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/u;
const mode=process.argv[2];
let phase='configuration';

class SafetyError extends Error {}
function check(condition,message){if(!condition)throw new SafetyError(message);}
function inside(parent,child){const p=relative(parent,child);return !p||(!p.startsWith('..')&&!isAbsolute(p));}
function nameId(){return 'mya-backup-'+new Date().toISOString().replace(/[-:]/gu,'').slice(0,15)+'Z-'+randomBytes(8).toString('hex');}
function requirePart(name){check(partPattern.test(name),'invalid archive part');return name;}
const sha=()=>createHash('sha256');
function hashStream(){const hash=sha();let size=0;const stream=new Transform({transform(chunk,enc,callback){size+=chunk.length;hash.update(chunk);callback(null,chunk);}});return {stream,finish:()=>({size,sha256:hash.digest('hex')})};}
function sink(){return new Writable({write(_chunk,_enc,done){done();}});}
function auth(cipher,id,name){cipher.setAAD(Buffer.from('mya-backup-v1/'+id+'/'+requirePart(name)));}

async function encryptPart(dir,id,name,key,input){
  const file=join(dir,requirePart(name)), nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,nonce);
  auth(cipher,id,name);
  await writeFile(file,nonce,{flag:'wx',mode:0o600});
  const proof=hashStream();
  await pipeline(input,proof.stream,cipher,createWriteStream(file,{flags:'a'}));
  await appendFile(file,cipher.getAuthTag());
  // Finish each ciphertext before publishing the archive.
  const fh=await open(file,'r+');try{await fh.sync();}finally{await fh.close();}
  return proof.finish();
}
async function decryptPart(dir,id,name,key){
  const file=join(dir,requirePart(name)),stat=await lstat(file);
  check(stat.isFile()&&!stat.isSymbolicLink()&&stat.size>=28,'invalid encrypted part');
  const nonce=Buffer.alloc(12),tag=Buffer.alloc(16);
  const fh=await open(file,'r');try{
    await fh.read(nonce,0,12,0);await fh.read(tag,0,16,stat.size-16);
  }finally{await fh.close();}
  const cipher=createDecipheriv('aes-256-gcm',key,nonce);auth(cipher,id,name);cipher.setAuthTag(tag);
  const stream=new PassThrough();
  const source=stat.size===28?Readable.from([]):createReadStream(file,{start:12,end:stat.size-17});
  const done=pipeline(source,cipher,stream);done.catch(()=>{});
  return {stream,done};
}
async function verifyPart(dir,id,name,key,expected){
  const {stream,done}=await decryptPart(dir,id,name,key),proof=hashStream();
  await Promise.all([pipeline(stream,proof.stream,sink()),done]);
  assert.deepEqual(proof.finish(),expected,'archive part hash mismatch');
}
async function manifestFrom(dir,id,key){
  const {stream,done}=await decryptPart(dir,id,'manifest.enc',key),chunks=[];let size=0;
  try{for await(const chunk of stream){size+=chunk.length;check(size<=128*1024*1024,'manifest exceeds limit');chunks.push(chunk);}await done;}
  catch(error){stream.destroy();throw error;}
  const m=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  check(m.version===1&&m.id===id&&Array.isArray(m.objects)&&m.parts?.store&&m.parts?.identity,'invalid manifest');
  for(const [i,object] of m.objects.entries()){
    check(object.file===objectFile(i)&&typeof object.key==='string'&&object.key.length>0&&Number.isSafeInteger(object.size)&&object.size>=0&&/^[a-f0-9]{64}$/u.test(object.sha256),'invalid object manifest');
  }
  check(new Set(m.objects.map(o=>o.key)).size===m.objects.length,'duplicate object key');
  return m;
}
function objectFile(index){return 'object-'+String(index).padStart(9,'0')+'.enc';}

function pgUrl(url){
  const u=new URL(url);check(['postgres:','postgresql:'].includes(u.protocol)&&u.hostname&&u.username&&u.pathname.length>1,'invalid PostgreSQL connection');
  const database=decodeURIComponent(u.pathname.slice(1)),user=decodeURIComponent(u.username),password=decodeURIComponent(u.password);
  check(/^[a-zA-Z_][a-zA-Z0-9_]*$/u.test(database)&&user&&!u.hash,'invalid PostgreSQL database');
  check([...u.searchParams.keys()].every(k=>k==='sslmode'),'only sslmode connection parameter is supported');
  check(!u.searchParams.has('sslmode')||['disable','require','verify-ca','verify-full'].includes(u.searchParams.get('sslmode')),'invalid sslmode');
  return {database,u,env:{PGHOST:u.hostname,PGPORT:u.port||'5432',PGUSER:user,PGPASSWORD:password,PGDATABASE:database,PGSSLMODE:u.searchParams.get('sslmode')||'prefer',PGCONNECT_TIMEOUT:'15'}};
}
function pgChild(config,cmd,args,url){
  // Never put connection URI or password on the process command line. No raw stderr or environment in logs.
  const env={...process.env};
  for(const k of Object.keys(env))if(k.toUpperCase().startsWith('PG'))delete env[k];
  const child=spawn(config.pgBin?join(config.pgBin,cmd+(process.platform==='win32'?'.exe':'')):cmd,args,{env:{...env,...pgUrl(url).env},stdio:['pipe','pipe','pipe'],windowsHide:true});
  child.stderr.resume();child.stdin.on('error',()=>{});
  const done=new Promise((res,rej)=>{child.once('error',rej);child.once('close',code=>code===0?res():rej(new Error(cmd+' failed')));});
  done.catch(()=>{});
  return {child,done};
}
async function dump(config,dir,id,key,name,url){
  const {child,done}=pgChild(config,'pg_dump',['--format=custom','--no-owner','--no-acl','--no-password'],url);
  child.stdin.end();
  try{const proof=await encryptPart(dir,id,name,key,child.stdout);await done;return proof;}
  catch(error){child.kill();await done.catch(()=>{});throw error;}
}
async function restoreDump(config,dir,id,key,name,url){
  const {stream,done}=await decryptPart(dir,id,name,key);
  const p=pgChild(config,'pg_restore',['--no-owner','--no-acl','--single-transaction','--exit-on-error','--no-password','--dbname='+pgUrl(url).database],url);
  p.child.stdout.resume();
  try{await Promise.all([pipeline(stream,p.child.stdin),done,p.done]);}
  catch(error){stream.destroy();p.child.kill();await p.done.catch(()=>{});throw error;}
}
async function withPg(url,fn){
  const db=new Client({connectionString:url,connectionTimeoutMillis:15000});
  await db.connect();try{return await fn(db);}finally{await db.end();}
}
const ident=s=>'"'+s.replaceAll('"','""')+'"';
async function checkTarget(url){
  const {u,database}=pgUrl(url);
  check(targetPattern.test(database),'restore DB name must begin mya_restore_');
  const maintenance=new URL(u);maintenance.pathname='/postgres';
  await withPg(maintenance.href,async db=>{
    const res=await db.query('select 1 from pg_database where datname=$1',[database]);
    check(res.rowCount===0,'restore database already exists; no overwrite');
  });
}
async function createTarget(url){
  const {u,database}=pgUrl(url),maintenance=new URL(u);maintenance.pathname='/postgres';
  // CREATE DATABASE itself refuses a concurrent duplicate, with no destructive fallback.
  await withPg(maintenance.href,db=>db.query('create database '+ident(database)+' template template0'));
}
function safeStorage(storage){
  check(bucketPattern.test(storage.bucket)&&storage.region&&storage.accessKeyId&&storage.secretAccessKey,'invalid S3 configuration');
  const endpoint=new URL(storage.endpoint);
  check(['http:','https:'].includes(endpoint.protocol)&&!endpoint.username&&!endpoint.password&&!endpoint.search&&!endpoint.hash,'invalid S3 endpoint');
  return new S3Client({region:storage.region,endpoint:endpoint.href,forcePathStyle:true,
    credentials:{accessKeyId:storage.accessKeyId,secretAccessKey:storage.secretAccessKey},
    requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
}
async function listObjects(client,bucket){
  let cursor;const rows=[];
  do{
    const result=await client.send(new ListObjectsV2Command({Bucket:bucket,ContinuationToken:cursor}));
    for(const object of result.Contents??[]){check(typeof object.Key==='string'&&Number.isSafeInteger(object.Size),'invalid object listing');rows.push({key:object.Key,size:object.Size});}
    cursor=result.IsTruncated?result.NextContinuationToken:undefined;
    check(!result.IsTruncated||cursor,'incomplete object listing');
  }while(cursor);
  return rows.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
}
async function readObject(client,bucket,key){
  return client.send(new GetObjectCommand({Bucket:bucket,Key:key}));
}
async function fingerprintObject(client,bucket,key){
  const data=await readObject(client,bucket,key),proof=hashStream();
  await pipeline(data.Body,proof.stream,sink());return proof.finish();
}
async function checkBucket(client,bucket){
  check(/^mya-restore-[a-z0-9-]+$/u.test(bucket),'restore bucket name must begin mya-restore-');
  try{await client.send(new HeadBucketCommand({Bucket:bucket}));}
  catch(error){if(error.$metadata?.httpStatusCode===404)return;throw error;}
  throw new SafetyError('restore bucket already exists; no overwrite');
}
async function snapshot(url,kind){
  return withPg(url,async db=>{
    await db.query("begin isolation level repeatable read read only"); await db.query("set local time zone 'UTC'");
    try{
      const {rows:tables}=await db.query("select tablename from pg_tables where schemaname='public' order by tablename collate \"C\"");
      const counts={},hashes={};
      const databaseLocale=(await db.query('select pg_encoding_to_char(encoding) as encoding,datcollate,datctype,datlocprovider,datlocale from pg_database where datname=current_database()')).rows[0];
      for(const {tablename} of tables)counts[tablename]=(await db.query('select count(*)::text as n from public.'+ident(tablename))).rows[0].n;
      const required=kind==='identity'?['realm','user_entity','client']:['products','stock_balances','cashbook_cash_entries','customers','supplier_receipt_debt_entries','supplier_debt_operations','customer_debt_receipts','delivery_invoices'];
      check(required.every(t=>Object.hasOwn(counts,t)),'required database tables missing');
      // Hash every table, not just count rows: a changed password or a changed price can have identical row counts.
      for(const tablename of Object.keys(counts)){
        const {rows}=await db.query('select md5(string_agg(h,\'\' order by h)) as h from (select h,(row_number() over(order by h)-1)/10000 as chunk from (select md5(to_jsonb(t)::text) as h from public.'+ident(tablename)+' t) v) c group by chunk order by chunk');
        hashes[tablename]=sha().update(JSON.stringify(rows)).digest('hex');
      }
      if(kind==='identity')return {counts,hashes,databaseLocale};
      // Source totals, not a second debt-accounting implementation. Preserve every underlying balance/ledger row,
      // including debt openings, adjustments, returns, deposits, COD, refunds and reversals.
      const totals=(await db.query("select (select count(*)::text from products) as sku, (select coalesce(sum(on_hand),0)::text from stock_balances) as stock_units, (select coalesce(sum(on_hand*avg_cost),0)::text from stock_balances) as stock_value, (select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries) as cash_vnd, (select coalesce(sum(remaining_vnd),0)::text from customer_pos_debt_remaining) as pos_receivable_vnd, (select coalesce(sum(amount_vnd),0)::text from supplier_debt_ledger) as supplier_debt_vnd, (select coalesce(sum(amount_vnd),0)::text from customer_debt_opening_balances) as customer_opening_vnd, (select coalesce(sum(amount_vnd),0)::text from customer_debt_adjustments) as customer_adjustments_vnd, (select coalesce(sum(i.cod_vnd),0)::text from delivery_invoices i) as delivery_cod_vnd, (select coalesce(sum(gross_vnd),0)::text from delivery_cod_allocations) as cod_collected_vnd")).rows[0];
      return {counts,totals,hashes,databaseLocale};
    }finally{await db.query('rollback');}
  });
}

async function readConfig(configPath){
  const configFile=await realpath(configPath);check(!inside(repo,configFile),'config must be outside checkout');
  const config=JSON.parse(await readFile(configFile,'utf8'));
  const root=await realpath(config.backupRoot),keyPath=await realpath(config.keyFile);
  check(!inside(repo,root)&&!inside(root,keyPath)&&!inside(repo,keyPath),'backup directory and key must be separate and outside checkout');
  check(!inside(root,configFile),'config must be outside backup directory');
  const rootStat=await lstat(root),keyStat=await lstat(keyPath);
  check(rootStat.isDirectory()&&keyStat.isFile(),'invalid backup directory or key');
  if(process.platform!=='win32')check((keyStat.mode&0o077)===0&&(rootStat.mode&0o077)===0,'protect key and backup directory with owner-only permissions');
  const key=await readFile(keyPath);check(key.length===32,'key must be 32 random bytes');
  pgUrl(config.storeUrl);pgUrl(config.identityUrl);
  check(pgUrl(config.storeUrl).u.href!==pgUrl(config.identityUrl).u.href,'Store and Keycloak must use separate databases');
  check(config.storage&&typeof config.storage==='object','missing storage configuration');
  return {config,root,key};
}
async function retention(root,key,days,current){
  check(Number.isSafeInteger(days)&&days>=1&&days<=3650,'retentionDays must be an integer 1..3650');
  for(const entry of await readdir(root,{withFileTypes:true})){
    if(!entry.isDirectory()||entry.isSymbolicLink()||entry.name===current||!archivePattern.test(entry.name))continue;
    const dir=join(root,entry.name);
    check(await realpath(dir)===dir,'refuse linked archive');
    let m;
    // Unrecognized archives, including earlier key rotations, are never deleted.
    try{m=await manifestFrom(dir,entry.name,key);}catch{continue;}
    const created=new Date(m.createdAt).getTime();
    if(!Number.isFinite(created)||Date.now()-created<=days*86400000)continue;
    const allowed=new Set(['manifest.enc','store.enc','identity.enc',...m.objects.map(o=>o.file)]);
    const files=await readdir(dir,{withFileTypes:true});
    if(files.length!==allowed.size||files.some(f=>!f.isFile()||f.isSymbolicLink()||!allowed.has(f.name)))continue;
    // Only unlink authenticated archive's known regular files, never recursive deletion.
    for(const f of files)await rm(join(dir,f.name));
    await rmdir(dir);
  }
}
async function backup(configPath){
  const started=performance.now();
  const {config,root,key}=await readConfig(configPath);
  check(Number.isSafeInteger(config.retentionDays)&&config.retentionDays>=1&&config.retentionDays<=3650,'invalid retention');
  check(process.argv.includes('--quiesced'),'stop all writers (including Keycloak and workers), confirm --quiesced');
  const id=nameId(),partial=join(root,id+'.partial'),final=join(root,id);
  await mkdir(partial,{mode:0o700});
  const client=safeStorage(config.storage),bucket=config.storage.bucket;
  try{
    phase='source database snapshot';
    const store=await snapshot(config.storeUrl,'store'),identity=await snapshot(config.identityUrl,'identity');
    phase='database dumps';
    const parts={store:await dump(config,partial,id,key,'store.enc',config.storeUrl),identity:await dump(config,partial,id,key,'identity.enc',config.identityUrl)};
    phase='object backup';const listing=await listObjects(client,bucket),objects=[];
    for(const [index,object] of listing.entries()){
      const data=await readObject(client,bucket,object.key),file=objectFile(index);
      const proof=await encryptPart(partial,id,file,key,data.Body);
      check(proof.size===object.size,'object changed during backup');
      objects.push({...proof,file,key:object.key,contentType:data.ContentType??'application/octet-stream',
        ...(data.Metadata?{metadata:data.Metadata}:{}),...(data.CacheControl?{cacheControl:data.CacheControl}:{}),
        ...(data.ContentDisposition?{contentDisposition:data.ContentDisposition}:{})});
    }
    phase='quiesced source verification';
    assert.deepEqual(await listObjects(client,bucket),listing,'storage listing changed during backup');
    for(const o of objects)assert.deepEqual(await fingerprintObject(client,bucket,o.key),{size:o.size,sha256:o.sha256},'storage bytes changed during backup');
    assert.deepEqual(await snapshot(config.storeUrl,'store'),store,'Store changed during backup');
    assert.deepEqual(await snapshot(config.identityUrl,'identity'),identity,'Keycloak changed during backup');
    phase='archive verification';
    const manifest={version:1,id,createdAt:new Date().toISOString(),source:{storeDatabase:pgUrl(config.storeUrl).database,identityDatabase:pgUrl(config.identityUrl).database,bucket},parts,store,identity,objects};
    await encryptPart(partial,id,'manifest.enc',key,Readable.from([Buffer.from(JSON.stringify(manifest))]));
    await verifyPart(partial,id,'store.enc',key,parts.store);await verifyPart(partial,id,'identity.enc',key,parts.identity);
    for(const o of objects)await verifyPart(partial,id,o.file,key,{size:o.size,sha256:o.sha256});
    assert.deepEqual(await manifestFrom(partial,id,key),manifest);
    phase='atomic publication';
    await rename(partial,final);
    phase='retention';
    await retention(root,key,config.retentionDays,id);
    console.log(JSON.stringify({status:'backup-complete',archive:id,files:objects.length,backupSeconds:Math.round((performance.now()-started)/10)/100}));
  }finally{client.destroy();key.fill(0);}
}

async function restore(configPath,id){
  const started=performance.now(),{config,root,key}=await readConfig(configPath);
  check(archivePattern.test(id),'invalid backup ID');
  const dir=join(root,id);check(await realpath(dir)===dir,'refuse linked backup');
  phase='archive authentication';
  const manifest=await manifestFrom(dir,id,key),bucket=config.storage.bucket;
  check(pgUrl(config.storeUrl).database!==manifest.source.storeDatabase&&pgUrl(config.identityUrl).database!==manifest.source.identityDatabase&&bucket!==manifest.source.bucket,'target must differ from source');
  check(pgUrl(config.storeUrl).database!==pgUrl(config.identityUrl).database,'target database names must be distinct');
  await verifyPart(dir,id,'store.enc',key,manifest.parts.store);await verifyPart(dir,id,'identity.enc',key,manifest.parts.identity);
  for(const o of manifest.objects)await verifyPart(dir,id,o.file,key,{size:o.size,sha256:o.sha256});
  const client=safeStorage(config.storage);
  try{
    phase='fresh destination preflight';
    await checkTarget(config.storeUrl);await checkTarget(config.identityUrl);await checkBucket(client,bucket);
    phase='create new destinations';
    await createTarget(config.storeUrl);await createTarget(config.identityUrl);
    await client.send(new CreateBucketCommand({Bucket:bucket}));
    check((await listObjects(client,bucket)).length===0,'new bucket is not empty');
    phase='restore database dumps';
    await restoreDump(config,dir,id,key,'store.enc',config.storeUrl);await restoreDump(config,dir,id,key,'identity.enc',config.identityUrl);
    phase='restore objects';
    for(const object of manifest.objects){
      const {stream,done}=await decryptPart(dir,id,object.file,key);
      try{await Promise.all([client.send(new PutObjectCommand({Bucket:bucket,Key:object.key,Body:stream,ContentLength:object.size,ContentType:object.contentType,
        IfNoneMatch:'*',Metadata:object.metadata,CacheControl:object.cacheControl,ContentDisposition:object.contentDisposition})),done]);}
      catch(error){stream.destroy();throw error;}
    }
    phase='destination verification';
    assert.deepEqual(await snapshot(config.storeUrl,'store'),manifest.store);
    assert.deepEqual(await snapshot(config.identityUrl,'identity'),manifest.identity);
    const listed=await listObjects(client,bucket);
    assert.deepEqual(listed,manifest.objects.map(o=>({key:o.key,size:o.size})));
    for(const o of manifest.objects)assert.deepEqual(await fingerprintObject(client,bucket,o.key),{size:o.size,sha256:o.sha256});
    // Do not log balances, usernames, object keys, config URLs or raw tool stderr.
    console.log(JSON.stringify({status:'restore-verified',storeTables:Object.keys(manifest.store.counts).length,
      identityTables:Object.keys(manifest.identity.counts).length,skuCount:manifest.store.totals.sku,
      stockDebtCashMatch:true,objects:listed.length,restoreSeconds:Math.round((performance.now()-started)/10)/100}));
  }finally{client.destroy();key.fill(0);}
}
export {encryptPart,verifyPart,manifestFrom,retention};
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(mode==='backup'&&process.argv.length===5&&process.argv[4]==='--quiesced')await backup(process.argv[3]);
    else if(mode==='restore'&&process.argv.length===5)await restore(process.argv[3],process.argv[4]);
    else {phase='usage';throw new Error('invalid invocation');}
  }catch(error){
    // Raw driver exceptions may contain URLs, customer data or SQL. Only stage and safe code are emitted.
    const code=typeof error.code==='string'&&/^[A-Z0-9_]{1,40}$/u.test(error.code)?' ('+error.code+')':'';
    console.error('Mya backup/restore failed at '+phase+code+(error instanceof SafetyError?': '+error.message:'')+'. No successful result; see runbook. Existing destinations are never overwritten.');process.exitCode=1;
  }
}
