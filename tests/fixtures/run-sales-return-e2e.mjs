import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';

const url=new URL(process.env.TEST_DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.pathname!=='/mya_returns_browser_test') throw Error('Only the sales return browser fixture is allowed');
const env={...process.env,...parseEnv(readFileSync('.env.example','utf8')),DATABASE_URL:url.href,APP_ORIGIN:'http://localhost:5196',
  API_HOST:'127.0.0.1',PORT:'3096',NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',ENABLED_MODULES:'goods,stocktake,sales,reports',MYA_RETURN_E2E_SESSION:randomUUID()};
const start=(cwd,args,stdio='inherit')=>spawn(process.execPath,args,{cwd,env,stdio,windowsHide:true});
const finish=p=>new Promise((resolve,reject)=>{p.on('error',reject);p.on('exit',code=>resolve(code??1));});
if(await finish(start('apps/server',['--import','tsx','src/bootstrap/migrate.ts'],'ignore'))) throw Error('Fixture migration failed');
const pg=createRequire(resolve('apps/server/package.json'))('pg');
const db=new pg.Client({connectionString:url.href});await db.connect();
try {
  const {rows:[actor]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','sales-return','Admin trả hàng','ADMIN') returning id");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
    [createHash('sha256').update(env.MYA_RETURN_E2E_SESSION).digest('hex'),actor.id]);
  const {rows:[warehouse]}=await db.query("insert into warehouses(code,name) values('RET-UI','Kho trả thử') returning id");
  await db.query("insert into cashbook_cash_accounts(kind,warehouse_id,name) values('CASH',$1,'Tiền mặt thử')",[warehouse.id]);
  const {rows:[unit]}=await db.query("insert into units(name,normalized_name) values('Hộp','hộp') returning id");
  const {rows:[item]}=await db.query("insert into products(sku,name,base_unit_id,sale_price_vnd) values('RET-E2E','Son thử',$1,30000) returning id",[unit.id]);
  await db.query("insert into stock_balances(warehouse_id,product_id,on_hand,avg_cost) values($1,$2,4,15000)",[warehouse.id,item.id]);
}finally{await db.end();}
const servers=[start('apps/server',['--import','tsx','src/bootstrap/api.ts'],'ignore'),
  start('apps/web',['node_modules/vite/bin/vite.js','--configLoader','runner','--config','../../tests/fixtures/sales-return-vite.config.ts'],'ignore')];
try {
  let ready=false;
  for(let i=0;i<80;i++){
    if(servers.some(p=>p.exitCode!==null))break;
    if(await fetch(env.APP_ORIGIN+'/health/ready',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false)){ready=true;break;}
    await sleep(450);
  }
  if(!ready)throw Error('Browser fixture unavailable');
  process.exitCode=await finish(start('.',['node_modules/@playwright/test/cli.js','test','--config','playwright.sales-return.config.ts',...process.argv.slice(2)]));
}finally{for(const p of servers)if(p.exitCode===null)p.kill();}
