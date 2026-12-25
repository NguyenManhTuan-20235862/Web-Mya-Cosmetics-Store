// Stage 166: mutations only through actual browser controls, no APIRequestContext/fetch.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,basename,dirname} from 'node:path';
import {parseEnv} from 'node:util';
import {chromium,expect} from '@playwright/test';

const fixture=realpathSync(resolve('node_modules/.164security-fixture'));
assert.equal(basename(fixture),'.164security-fixture');
assert.equal(basename(dirname(fixture)),'node_modules');
const envFile=resolve(fixture,'trial.env'),override=resolve(fixture,'override.json');
const env=parseEnv(readFileSync(envFile,'utf8')),project=readFileSync(resolve(fixture,'project'),'utf8').trim();
const store=new URL(env.TRIAL_STORE_ORIGIN),identity=new URL(env.TRIAL_IDENTITY_ORIGIN);
assert.match(project,/^mya164security[a-f0-9]{8}$/u);
assert.equal(env.TRIAL_DB_NAME,'mya_164security_test');
assert.equal(store.origin,'https://mya-trial-164.localhost:53163');
assert.equal(identity.origin,'https://mya-identity-164.localhost:53163');
assert.equal(env.TRIAL_HTTPS_BIND,'127.0.0.1');
const compose=['compose','--project-name',project,'--env-file',envFile,'-f','infra/trial/compose.yaml','-f',override];
function docker(args){
 const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:60000});
 if(r.status!==0)throw Error('Isolated trial read failed');
 return r.stdout.trim();
}
const api=docker([...compose,'ps','-q','api']);
assert.match(api,/^[0-9a-f]{12,64}$/u);
assert.equal(docker(['inspect','--format','{{index .Config.Labels "com.docker.compose.project"}}',api]),project);
const sqlRead=statement=>JSON.parse(docker([...compose,'exec','-T','postgres','psql','-U','trial','-d',env.TRIAL_DB_NAME,'-tAc','begin read only; '+statement+'; rollback;']).split(/\r?\n/u).find(x=>x.startsWith('{'))??'null');
const proof=()=>sqlRead(`select json_build_object(
 'stock',(select coalesce(sum(on_hand),0)::text from stock_balances),
 'ledger',(select coalesce(sum(delta),0)::text from stock_movements),
 'badStock',(select count(*) from stock_balances b where b.on_hand<>(select coalesce(sum(m.delta),0) from stock_movements m where m.product_id=b.product_id and m.warehouse_id=b.warehouse_id)),
 'sku',(select coalesce(sum(b.on_hand),0)::text from stock_balances b join products p on p.id=b.product_id where p.sku='TRIAL-001'),
 'cash',(select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries),
 'funds',(select coalesce(json_object_agg(name,amount),'{}'::json) from (select a.name,coalesce(sum(e.amount_vnd),0)::text amount from cashbook_cash_accounts a left join cashbook_cash_entries e on e.account_id=a.id group by a.id) f),
 'customerDebt',(select (coalesce((select sum(d.amount_vnd) from sales_pos_receivables d),0)-coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0)-coalesce((select sum(p.debt_offset_vnd) from sales_pos_return_postings p),0))::text),
 'supplierDebt',(select coalesce(sum(amount_vnd),0)::text from supplier_debt_ledger),
 'customers',(select count(*) from customers),'bookings',(select count(*) from bookings),
 'shipping',(select count(*) from shipments),'returns',(select count(*) from delivery_sales_returns),'stocktakes',(select count(*) from stocktakes))`);

const prior=JSON.parse(readFileSync(process.argv[2],'utf8')),out=process.argv[3];assert.ok(out);
const before=proof();assert.equal(sqlRead("select json_build_object('ready',count(*)) from trial_fixture_marker where state='READY'").ready,1);
for(const key of ['stock','cash','customerDebt','supplierDebt'])assert.equal(before[key],prior.end[key]);
const verify=p=>{assert.equal(p.stock,p.ledger);assert.equal(p.badStock,0);assert.equal(Object.values(p.funds).reduce((n,v)=>n+BigInt(v),0n),BigInt(p.cash));};
verify(before);
const results=[];
const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP '+store.hostname+' 127.0.0.1,MAP '+identity.hostname+' 127.0.0.1']});
const open=async(page,path)=>page.goto(store.origin+path,{timeout:90000});
const login=async(role)=>{
 const ctx=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:1440,height:900},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await ctx.route('**/*',route=>[store.origin,identity.origin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
 const p=await ctx.newPage();p.setDefaultTimeout(15000);
 await open(p,'/auth/login');await p.locator('#username').waitFor({timeout:90000});
 await p.locator('#username').fill(role==='staff'?'trial-staff':role==='delivery'?'trial-delivery':'trial-admin');
 await p.locator('#password').fill(env[role==='staff'?'TRIAL_STAFF_PASSWORD':role==='delivery'?'TRIAL_DELIVERY_PASSWORD':'TRIAL_ADMIN_PASSWORD']);
 await p.locator('#kc-login').click();await p.waitForURL(store.origin+'/',{timeout:90000});
 await expect(p.getByText('Bản dùng thử, dữ liệu mẫu',{exact:true})).toBeVisible({timeout:60000});return p;
};

try{
 const admin=await login('admin'),staff=await login('staff'),delivery=await login('delivery');
 const last=process.argv.includes('--last');const inactiveOnly=process.argv.includes('--inactive-only');
 for(const [file,method] of inactiveOnly?[['./stage166-stock-inactive-manual.mjs','runStockInactiveManual']]:last?[
 ['./stage166-goods-retry.mjs','runGoodsRetry'],
 ['./stage166-stock-inactive-manual.mjs','runStockInactiveManual']
 ]:[
 ['./stage166-goods-retry.mjs','runGoodsRetry'],
 ['./stage166-purchase-retry.mjs','runPurchaseRetry'],
 ['./stage166-stock-retry.mjs','runStockRetry']
 ]){
  try{
   const rows=await (await import(file))[method]({admin,staff,delivery,store,proof,...(last&&method==='runGoodsRetry'?{only:['HH42']}:{})});
   results.push(...rows);
   console.log('MANUAL_RETRY '+JSON.stringify(rows));
  }catch(e){results.push({keys:[method],status:'Vướng',detail:String(e.message??e).split(/\r?\n/u)[0].slice(0,200)});}
  const after=proof();verify(after);
  for(const key of ['stock','cash','customerDebt','supplierDebt'])assert.equal(after[key],before[key],key+' changed during manual retry');
  writeFileSync(out,JSON.stringify({results,end:after},null,2));
 }
}finally{await browser.close();}
if(results.some(r=>r.status!=='Đạt'))process.exitCode=1;
