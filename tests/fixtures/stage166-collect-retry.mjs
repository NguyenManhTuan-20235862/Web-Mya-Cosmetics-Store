// Retry a UI locator failure on the SAME disposable Stage 166 fixture.
// A completed collection is never submitted again; check the actual ledger first.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import {chromium,expect} from '@playwright/test';

const fixture=realpathSync(resolve('node_modules/.164security-fixture'));
const envFile=resolve(fixture,'trial.env'),override=resolve(fixture,'override.json');
const env=parseEnv(readFileSync(envFile,'utf8')),project=readFileSync(resolve(fixture,'project'),'utf8').trim();
const store=new URL(env.TRIAL_STORE_ORIGIN),identity=new URL(env.TRIAL_IDENTITY_ORIGIN);
assert.match(project,/^mya164security[a-f0-9]{8}$/u);
assert.equal(env.TRIAL_DB_NAME,'mya_164security_test');
assert.equal(store.origin,'https://mya-trial-164.localhost:53163');
assert.equal(identity.origin,'https://mya-identity-164.localhost:53163');
assert.equal(env.TRIAL_HTTPS_BIND,'127.0.0.1');
const dc=['compose','--project-name',project,'--env-file',envFile,'-f','infra/trial/compose.yaml','-f',override];
function docker(args){
 const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:60000});
 if(r.status!==0)throw Error('Trial read failed');return r.stdout.trim();
}
const api=docker([...dc,'ps','-q','api']);assert.match(api,/^[0-9a-f]{12,64}$/u);
assert.equal(docker(['inspect','--format','{{index .Config.Labels "com.docker.compose.project"}}',api]),project);
const proof=()=>JSON.parse(docker([...dc,'exec','-T','postgres','psql','-U','trial','-d',env.TRIAL_DB_NAME,'-tAc',
 "begin read only; select json_build_object('ready',(select count(*) from trial_fixture_marker where state='READY'),'stock',(select coalesce(sum(on_hand),0)::text from stock_balances),'ledger',(select coalesce(sum(delta),0)::text from stock_movements),'badStock',(select count(*) from stock_balances b where b.on_hand<>(select coalesce(sum(m.delta),0) from stock_movements m where m.product_id=b.product_id and m.warehouse_id=b.warehouse_id)),'cash',(select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries),'customerDebt',(select (coalesce((select sum(d.amount_vnd) from sales_pos_receivables d),0)-coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0)-coalesce((select sum(p.debt_offset_vnd) from sales_pos_return_postings p),0))::text),'supplierDebt',(select coalesce(sum(amount_vnd),0)::text from supplier_debt_ledger)); rollback;"
 ]).split(/\r?\n/u).find(x=>x.startsWith('{')));
const prior=JSON.parse(readFileSync(process.argv[2],'utf8')),out=process.argv[3];assert.ok(out);
const previous=prior.results.find(r=>r.id==='08');assert.equal(previous.status,'Vướng');
assert.equal(previous.before.customerDebt,previous.after.customerDebt);
assert.equal(previous.before.cash,previous.after.cash);
const init=proof();assert.equal(init.ready,1);
assert.equal(init.customerDebt,previous.before.customerDebt);
assert.equal(init.cash,prior.end.cash);
assert.equal(init.stock,init.ledger);assert.equal(init.badStock,0);
const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP '+store.hostname+' 127.0.0.1,MAP '+identity.hostname+' 127.0.0.1']});
const ctx=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:1440,height:900},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
await ctx.route('**/*',route=>[store.origin,identity.origin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
const p=await ctx.newPage();p.setDefaultTimeout(15000);
const open=path=>p.goto(store.origin+path,{timeout:60000});
const results=[];
const run=async(id,work)=>{
 const before=proof();let status='Đạt',detail='';
 try{detail=await work(before);}catch(e){status='Vướng';detail=String(e.message??e).slice(0,500);await p.screenshot({path:out+'.'+id+'.png'}).catch(()=>{});}
 const after=proof();assert.equal(after.stock,after.ledger);assert.equal(after.badStock,0);
 results.push({id,status,detail,before,after});console.log('RETRY '+JSON.stringify({id,status,detail}));writeFileSync(out,JSON.stringify({results,end:after},null,2));
};
const dash=async()=>{
 const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/v1/dashboard/sales')&&r.request().method()==='GET',{timeout:60000}),open('/')]);
 assert.equal(r.status(),200);return r.json();
};
const report=async(mode,act)=>{
 const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/v1/reports/snapshots')&&r.request().method()==='POST',{timeout:60000}),act()]);
 assert.equal(r.status(),201);const data=await r.json();assert.equal(data.filters.report,mode);return data;
};
try{
 await open('/auth/login');await p.locator('#username').fill('trial-admin');await p.locator('#password').fill(env.TRIAL_ADMIN_PASSWORD);await p.locator('#kc-login').click();await p.waitForURL(store.origin+'/',{timeout:90000});
 await expect(p.getByText('Bản dùng thử, dữ liệu mẫu',{exact:true})).toBeVisible();
 const beforeDash=await dash();
 await run('08',async before=>{
  await open('/customers');await p.getByRole('button',{name:'TRIAL-KH1',exact:true}).click();
  const debt=p.getByRole('region',{name:'Công nợ và lịch sử mua trả'});await debt.getByRole('button',{name:'Thu nợ',exact:true}).click();
  await debt.getByLabel('Số tiền thu').fill('20000');await debt.getByLabel('Lý do').fill('Thu nợ mẫu 166');
  const fund=debt.locator('select').first();await expect(fund.locator('option',{hasText:'Quỹ mẫu'})).toHaveCount(1,{timeout:10000});
  console.log('FUND_OPTIONS '+JSON.stringify(await fund.locator('option').allTextContents()));
  await fund.selectOption({label:'Quỹ mẫu'});
  p.once('dialog',async dialog=>{assert.equal(dialog.message(),'Xác nhận ghi công nợ?');await dialog.accept();});
  await debt.getByRole('button',{name:'Xác nhận',exact:true}).click();
  await expect(debt.getByText(/Đã thu nợ PT/u)).toBeVisible();
  const after=proof();assert.equal(BigInt(after.cash)-BigInt(before.cash),20000n);assert.equal(BigInt(after.customerDebt)-BigInt(before.customerDebt),-20000n);assert.equal(after.stock,before.stock);return 'UI thu nợ 20.000đ vào Quỹ mẫu.';
 });
 await run('11',async before=>{
  await open('/cashbook');const strip=p.getByRole('region',{name:'Danh sách phiếu thu chi'}).locator('dl[aria-label="Số theo quỹ và kỳ"]');await expect(strip).toBeVisible();
  const v=await strip.locator('dd').allTextContents();const amount=x=>BigInt(x.replace(/[^0-9-]/gu,'')||'0');
  assert.equal(amount(v[0])+amount(v[1])-amount(v[2]),amount(v[3]));assert.equal(amount(v[3]),BigInt(before.cash));return v.join(' / ');
 });
 await run('12',async()=>{
  const sales=await report('DAILY_SALES',()=>open('/reports'));const goods=await report('DAILY_GOODS',()=>p.getByLabel('Nội dung').selectOption('DAILY_GOODS'));const cash=await report('DAILY_CASH',()=>p.getByLabel('Nội dung').selectOption('DAILY_CASH'));
  const after=await dash();assert.equal(BigInt(sales.totalVnd)-BigInt(prior.reportBefore.total),100000n);
  assert.equal(BigInt(after.receivedVnd)-BigInt(beforeDash.receivedVnd),20000n);assert.equal(after.refundedVnd,beforeDash.refundedVnd);assert.equal(BigInt(after.netVnd)-BigInt(beforeDash.netVnd),20000n);
  assert.equal(BigInt(cash.totalVnd),BigInt(proof().cash));
  return JSON.stringify({saleDateBefore:prior.reportBefore.total,saleDateAfter:sales.totalVnd,goodsRows:goods.count,cash:cash.totalVnd,dashboardBefore:beforeDash.netVnd,dashboardAfter:after.netVnd});
 });
}finally{await browser.close();}
if(results.some(r=>r.status!=='Đạt')||results.length!==3)process.exitCode=1;

