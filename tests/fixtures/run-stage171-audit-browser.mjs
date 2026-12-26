// Real browser acceptance on a fresh, isolated synthetic database. No production services.
import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
const url = new URL(process.env.TEST_DATABASE_URL);
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== '55517' ||
    url.pathname !== '/mya_171_audit_test' || url.username !== 'mya_dev') throw Error('Only stage 171 audit disposable local database allowed');
const env = {...process.env, ...parseEnv(readFileSync('.env.example','utf8')),
  DATABASE_URL:url.href, APP_ORIGIN:'http://localhost:5197', API_HOST:'127.0.0.1', PORT:'32917', NODE_ENV:'test',
  LOCAL_POS_FIXTURE:'1', ENABLED_MODULES:'goods,stocktake,sales,reports', S3_ENDPOINT:'http://127.0.0.1:59117',
  S3_BUCKET:'mya-171-audit-fixture', S3_ACCESS_KEY:process.env.AUDIT_STORAGE_ACCESS_KEY, S3_SECRET_KEY:process.env.AUDIT_STORAGE_SECRET_KEY,
  MYA_171_AUDIT_ADMIN:randomUUID(), MYA_171_AUDIT_SECOND:randomUUID(), MYA_171_AUDIT_STAFF:randomUUID(), PINO_LEVEL:'warn'};
if(!env.S3_ACCESS_KEY||!env.S3_SECRET_KEY)throw Error('Set isolated synthetic storage credentials outside Git');
const start=(cwd,args,stdio='inherit')=>spawn(process.execPath,args,{cwd,env,stdio,windowsHide:true});
const finish=p=>new Promise((done,reject)=>{p.on('error',reject);p.on('exit',code=>done(code??1));});
const health=async()=>fetch(env.APP_ORIGIN+'/health/ready',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false);
const occupied=port=>new Promise(resolve=>{const s=createConnection({port,host:'127.0.0.1'}); s.setTimeout(2000);const done=value=>{s.destroy();resolve(value);};s.once('connect',()=>done(true));s.once('error',()=>done(false));s.once('timeout',()=>done(true));});
if(await occupied(5197)||await occupied(32917))throw Error('Stage171 audit fixture port occupied');
const pg=createRequire(resolve('apps/server/package.json'))('pg');
const db=new pg.Client({connectionString:url.href});await db.connect();
try {
  const {rows:[check]}=await db.query("select count(*)::int as count from information_schema.tables where table_schema='public'");
  if(check.count!==0)throw Error('Stage171 audit fixture DB is not empty; refuse reseeding');
}finally{await db.end();}
if(await finish(start('apps/server',['--import','tsx','src/bootstrap/migrate.ts'])))throw Error('Migration failed');
const sdk=createRequire(resolve('apps/server/package.json'))('@aws-sdk/client-s3');
const client=new sdk.S3Client({endpoint:env.S3_ENDPOINT,region:'us-east-1',forcePathStyle:true,credentials:{accessKeyId:env.S3_ACCESS_KEY,secretAccessKey:env.S3_SECRET_KEY}});
try{try{await client.send(new sdk.HeadBucketCommand({Bucket:env.S3_BUCKET}));}catch(e){if(e.$metadata?.httpStatusCode!==404)throw e;await client.send(new sdk.CreateBucketCommand({Bucket:env.S3_BUCKET}));}}finally{client.destroy();}
const seed=new pg.Client({connectionString:url.href});await seed.connect();
try{
  const createUser=async(role,token)=>{
    const {rows:[u]}=await seed.query("insert into users(issuer,subject,display_name,role) values('stage171-audit', $1,$2,$3) returning id",[token,'Mẫu '+role,role]);
    await seed.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '45 minutes')",[createHash('sha256').update(token).digest('hex'),u.id]);
    return u.id;
  };
  await createUser('ADMIN',env.MYA_171_AUDIT_ADMIN);
  const second=await createUser('STAFF',env.MYA_171_AUDIT_SECOND);
  await seed.query("insert into user_permissions(user_id,permission_code) select $1, unnest($2::text[])",[second,['customer.view','shipment.view','shipment.view.others','invoice.view','customer.sensitive.view','product.view','product.saleprice.view','finance.revenue.view']]);
  const staff=await createUser('STAFF',env.MYA_171_AUDIT_STAFF);
  await seed.query("insert into user_permissions(user_id,permission_code) select $1, unnest($2::text[])",[staff,['customer.view','invoice.view','invoice.create','invoice.payment.collect','product.view','product.saleprice.view','finance.revenue.view']]);
  const {rows:[warehouse]}=await seed.query("insert into warehouses(code,name) values('ST171-AUDIT','Kho mẫu 171 audit') returning id");
  await seed.query("insert into cashbook_cash_accounts(kind,warehouse_id,name) values('CASH',$1,'Quỹ mẫu 171 audit')",[warehouse.id]);
}finally{await seed.end();}
const servers=[start('apps/server',['--import','tsx','src/bootstrap/api.ts']),start('apps/web',['node_modules/vite/bin/vite.js','--bypass-lock','--configLoader','runner','--config','../../tests/fixtures/stage171-audit-vite.config.ts'])];
try{
  let ready=false;
  for(const deadline=Date.now()+180000;Date.now()<deadline;){if(servers.some(p=>p.exitCode!==null))break;if(await health()){ready=true;break;}await sleep(450);}
  if(!ready)throw Error('Stage171 audit fixture unavailable');
  const result=await finish(start('.',['tests/fixtures/stage171-audit-browser.mjs',process.argv[2]??'test-results/stage171-audit-browser.json']));
  if(result)throw Error('Stage171 audit browser acceptance failed');
}finally{for(const server of servers)if(server.exitCode===null)server.kill();}
