import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
const url=new URL(process.env.TEST_DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.pathname!=='/mya_delivery_browser_test')throw Error('Only the delivery browser fixture is allowed');
const env={...process.env,...parseEnv(readFileSync('.env.example','utf8')),DATABASE_URL:url.href,APP_ORIGIN:'http://localhost:5195',
  API_HOST:'127.0.0.1',PORT:'3095',NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',ENABLED_MODULES:'goods,stocktake,sales,reports',MYA_DELIVERY_E2E_SESSION:randomUUID(),MYA_DELIVERY_E2E_STAFF_SESSION:randomUUID()};
const start=(cwd,args,stdio='inherit')=>spawn(process.execPath,args,{cwd,env,stdio,windowsHide:true});
const finish=p=>new Promise((resolve,reject)=>{p.on('error',reject);p.on('exit',code=>resolve(code??1));});
if(await finish(start('apps/server',['--import','tsx','src/bootstrap/migrate.ts'],'ignore')))throw Error('Fixture migration failed');
const pg=createRequire(resolve('apps/server/package.json'))('pg');
const db=new pg.Client({connectionString:url.href});await db.connect();
try{
 const {rows:[actor]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','delivery','Admin giao hàng','ADMIN') returning id");
 await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
  [createHash('sha256').update(env.MYA_DELIVERY_E2E_SESSION).digest('hex'),actor.id]);
 const {rows:[staff]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','delivery-staff','Staff giao hàng','STAFF') returning id");
 env.MYA_DELIVERY_E2E_STAFF_ID=staff.id;
 await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
  [createHash('sha256').update(env.MYA_DELIVERY_E2E_STAFF_SESSION).digest('hex'),staff.id]);
 const {rows:[warehouse]}=await db.query("insert into warehouses(code,name) values('DEL-UI','Kho giao thử') returning id");
 await db.query("insert into cashbook_cash_accounts(kind,name,bank_code,bank_number,holder) values('BANK','Ngân hàng giao thử','VCB','0001234','Fixture')");
 const {rows:[unit]}=await db.query("insert into units(name,normalized_name) values('Hộp','hộp') returning id");
 const {rows:[item]}=await db.query("insert into products(sku,name,base_unit_id,sale_price_vnd) values('DEL-E2E','Hộp giao thử',$1,30000) returning id",[unit.id]);
 await db.query("insert into customers(code,name,created_by) values('KH-E2E','Khách giao thử',$1)",[actor.id]);
 await db.query("insert into employees(display_name) values('Nhân viên giao thử')");
 await db.query("insert into stock_balances(warehouse_id,product_id,on_hand,avg_cost) values($1,$2,4,15000)",[warehouse.id,item.id]);
}finally{await db.end();}
const servers=[start('apps/server',['--import','tsx','src/bootstrap/api.ts'],'ignore'),
  start('apps/web',['node_modules/vite/bin/vite.js','--configLoader','runner','--config','../../tests/fixtures/delivery-vite.config.ts'],'ignore')];
try{
 let ready=false;
 for(let i=0;i<80;i++){
  if(servers.some(p=>p.exitCode!==null))break;
  if(await fetch(env.APP_ORIGIN+'/health/ready',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false)){ready=true;break;}
  await sleep(450);
 }
 if(!ready)throw Error('Browser fixture unavailable');
 process.exitCode=await finish(start('.',['node_modules/@playwright/test/cli.js','test','--config','playwright.delivery.config.ts']));
}finally{for(const p of servers)if(p.exitCode===null)p.kill();}
