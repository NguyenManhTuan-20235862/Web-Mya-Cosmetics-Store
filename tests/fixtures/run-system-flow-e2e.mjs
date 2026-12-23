import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const url = new URL(process.env.TEST_DATABASE_URL);
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== '55432' ||
  url.pathname !== '/mya_system_browser_test' || url.username !== 'mya_dev')
  throw Error('Only the disposable local system browser fixture is allowed');
const token = randomUUID();
const env = { ...process.env, ...parseEnv(readFileSync('.env.example', 'utf8')), DATABASE_URL: url.href,
  APP_ORIGIN: 'http://localhost:5198', API_HOST: '127.0.0.1', PORT: '3098',
  NODE_ENV: 'test', LOCAL_POS_FIXTURE: '1',ENABLED_MODULES:'goods,stocktake,sales,reports', MYA_SYSTEM_E2E_SESSION: token, S3_BUCKET: 'mya-system-browser-fixture' };
const start = (cwd,args,stdio='inherit') => spawn(process.execPath,args,{cwd,env,stdio,windowsHide:true});
const finish = p => new Promise((done,reject) => {p.on('error',reject);p.on('exit',code=>done(code??1));});
const health = async () => fetch(env.APP_ORIGIN+'/health/ready',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false);
if (await health()) throw Error('System fixture port already occupied');
if (await finish(start('apps/server',['--import','tsx','src/bootstrap/migrate.ts'],'ignore'))) throw Error('Fixture migration failed');
const pg=createRequire(resolve('apps/server/package.json'))('pg');
const db=new pg.Client({connectionString:url.href});await db.connect();
try {
  const {rows:[actor]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','system','Admin system fixture','ADMIN') returning id");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
    [createHash('sha256').update(token).digest('hex'),actor.id]);
  const {rows:[warehouse]}=await db.query("insert into warehouses(code,name) values('SYS','Kho fixture') returning id");
  await db.query("insert into cashbook_cash_accounts(kind,warehouse_id,name) values('CASH',$1,'Cash fixture')",[warehouse.id]);
  await db.query("insert into cashbook_cash_accounts(kind,name,bank_code,bank_number,holder) values('BANK','Bank fixture','VCB','0001234','Fixture')");
  const {rows:[unit]}=await db.query("insert into units(name,normalized_name) values('Hop','hop') returning id");
  await db.query("insert into products(sku,name,base_unit_id,sale_price_vnd) values('SYS-E2E','System fixture',$1,30000)",[unit.id]);
  await db.query("insert into customers(code,name,created_by) values('KH-SYS-E2E','Customer fixture',$1)",[actor.id]);
  // Stock and money are NOT seeded: the test posts a real receipt against the fixture.
} finally {await db.end();}
const servers=[start('apps/server',['--import','tsx','src/bootstrap/api.ts']),
  start('apps/web',['node_modules/vite/bin/vite.js','--configLoader','runner','--config','../../tests/fixtures/system-flow-vite.config.ts'])];
const report=resolve('test-results/system-flow-report.json');rmSync(report,{force:true});
try {
  let ready=false;
  for(const deadline=Date.now()+180_000;Date.now()<deadline;){if(servers.some(p=>p.exitCode!==null))break;if(await health()){ready=true;break;}await sleep(450);}
  if(!ready)throw Error('System browser fixture unavailable');
  if(await finish(start('.',['node_modules/@playwright/test/cli.js','test','--config','playwright.system-flow.config.ts'])))throw Error('System flow failed');
  const {stats}=JSON.parse(readFileSync(report,'utf8'));
  if(stats.expected!==1||stats.skipped||stats.unexpected||stats.flaky)throw Error('System flow must pass with no skips');
  const verify = new pg.Client({connectionString:url.href}); await verify.connect();
  try {
    const {rows:[check]}=await verify.query(`select
      (select coalesce(sum(amount_vnd),0)::text from supplier_debt_ledger) as supplier_debt,
      (select coalesce(sum(amount_vnd),0)::text from supplier_purchase_return_debt_entries) as supplier_returns,
      (select on_hand from stock_balances where product_id=(select id from products where sku='SYS-E2E')) as stock,
      (select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries) as cash,
      (select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries where delivery_sales_return_id is not null) as cod_refund,
      (select coalesce(sum(net_vnd),0)::text from delivery_sales_return_lines) as cod_return_value`);
    if(check.supplier_debt!=='150000'||check.supplier_returns!=='0'||check.stock!==9||check.cash!=='25000'||check.cod_refund!=='-27000'||check.cod_return_value!=='27000')
      throw Error('System fixture final debt, stock and cash did not reconcile');
  } finally {await verify.end();}
  console.log('System flow: 1/1 passed, 0 skipped; stock=9, supplier debt=150000, cash=25000, COD return/refund=27000');
} finally {for(const p of servers)if(p.exitCode===null)p.kill();}
