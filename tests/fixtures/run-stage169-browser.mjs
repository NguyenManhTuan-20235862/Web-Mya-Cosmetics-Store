// Stage 169: mutations only through actual browser controls, no APIRequestContext/fetch.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,realpathSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {resolve,basename,dirname} from 'node:path';
import {parseEnv} from 'node:util';
import {chromium,expect} from '@playwright/test';

// Verification of the README-built, named sample project (no alternate setup script).
// The caller provides only the protected env file; all identity and DB guards remain.
const readmeEnvIndex=process.argv.indexOf('--readme-env');
const readme=readmeEnvIndex!==-1;
const conversionPrint=process.argv.includes('--conversion-print');
assert.ok(!conversionPrint||readme,'Conversion print requires the README-built trial');
const fixture=readme?null:realpathSync(resolve('node_modules/.164security-fixture'));
if(fixture){assert.equal(basename(fixture),'.164security-fixture');assert.equal(basename(dirname(fixture)),'node_modules');}
const envFile=readme?realpathSync(resolve(process.argv[readmeEnvIndex+1])):resolve(fixture,'trial.env');
const env=parseEnv(readFileSync(envFile,'utf8')),project=readme?'mya-store-trial':readFileSync(resolve(fixture,'project'),'utf8').trim();
const store=new URL(env.TRIAL_STORE_ORIGIN),identity=new URL(env.TRIAL_IDENTITY_ORIGIN);
if(readme){
 assert.equal(env.TRIAL_DB_NAME,'mya_store_trial');
 assert.equal(store.origin,'https://mya-trial.localhost:53160');
 assert.equal(identity.origin,'https://mya-identity.localhost:53160');
 assert.equal(env.TRIAL_TLS,'internal');
}else{
 assert.match(project,/^mya164security[a-f0-9]{8}$/u);
 assert.equal(env.TRIAL_DB_NAME,'mya_164security_test');
 assert.equal(store.origin,'https://mya-trial-164.localhost:53163');
 assert.equal(identity.origin,'https://mya-identity-164.localhost:53163');
}
assert.equal(env.TRIAL_HTTPS_BIND,'127.0.0.1');
const compose=['compose','--project-name',project,'--env-file',envFile,'-f','infra/trial/compose.yaml',...(readme?[]:['-f',resolve(fixture,'override.json')])];
function docker(args){
 const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:60000});
 if(r.status!==0)throw Error('Isolated trial read failed');
 return r.stdout.trim();
}
const api=docker([...compose,'ps','-q','api']);
assert.match(api,/^[0-9a-f]{12,64}$/u);
assert.equal(docker(['inspect','--format','{{index .Config.Labels "com.docker.compose.project"}}',api]),project);
const sqlRead=statement=>JSON.parse(docker([...compose,'exec','-T','postgres','psql','-U','trial','-d',env.TRIAL_DB_NAME,'-tAc','begin read only; '+statement+'; rollback;']).split(/\r?\n/u).find(x=>x.startsWith('{'))??'null');
const initialMarker=sqlRead("select json_build_object('ready',(select count(*) from trial_fixture_marker where state='READY'),'products',(select count(*) from products),'customers',(select count(*) from customers),'synthetic',not exists(select 1 from products where sku not like 'TRIAL-%') and not exists(select 1 from customers where code not like 'TRIAL-%'"+(conversionPrint?" and primary_phone is distinct from '0000000066'":"")+" ))");
assert.deepEqual(initialMarker,{ready:1,products:40,customers:conversionPrint?11:10,synthetic:true});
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
const resultFile=process.argv[2];assert.ok(resultFile,'Provide synthetic result JSON path');
const stage170Print=process.argv.includes('--stage170-print');
const results=[],pdfs=[],start=proof();
let finalReport;
const verifyLedger=p=>{assert.equal(p.stock,p.ledger);assert.equal(p.badStock,0);assert.equal(Object.values(p.funds).reduce((n,v)=>n+BigInt(v),0n),BigInt(p.cash));};
const delta=(after,before,k,n)=>assert.equal(BigInt(after[k])-BigInt(before[k]),BigInt(n),k+' delta');
verifyLedger(start);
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
const report=async(p,mode,action)=>{
 const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/v1/reports/snapshots')&&r.request().method()==='POST',{timeout:60000}),action()]);
 assert.equal(r.status(),201);const data=await r.json();assert.equal(data.filters.report,mode);
 return {total:data.totalVnd,count:data.count,projection:data.projection,rows:data.rows};
};
const run=async(id,p,work)=>{
 const before=proof();let status='Đạt',detail='';
 try{detail=await work(before)??'';}catch(e){status='Vướng';detail=String(e.stack??e).slice(0,1300);try{await p.screenshot({path:resultFile+'.step-'+id+'.png'});detail+=' | Màn: '+(await p.locator('main').innerText({timeout:1000})).slice(0,250);}catch{/* screenshot is optional */}}
 const after=proof();verifyLedger(after);results.push({id,status,detail,before,after});
 console.log('SCENARIO '+JSON.stringify({id,status,detail}));
 writeFileSync(resultFile,JSON.stringify({start,results,pdfs,end:after},null,2));
};
async function downloadPdf(page,section,kind,format='A4'){
 const ctx=page.context(),existing=new Set(ctx.pages());
 let resolveDownload;
 const downloaded=new Promise(resolve=>{resolveDownload=resolve;});
 const onDownload=d=>resolveDownload({download:d});
 const onNew=p=>p.on('download',onDownload);
 page.on('download',onDownload);ctx.on('page',onNew);
 try{
  const link=section.getByRole('link',{name:'Mở PDF '+format,exact:true});
  await expect(link).toBeVisible({timeout:90000});
  const response=ctx.waitForEvent('response',{predicate:r=>/\/api\/v1\/print-documents\/[^/]+\/pdf$/u.test(r.url()),timeout:30000}).then(r=>({response:r}));
  await link.click();
  const event=await Promise.race([downloaded,response]);
  let body;
  if(event.download){
   body=readFileSync(await event.download.path());
  }else{
   const r=event.response;assert.equal(r.status(),200);assert.match(r.headers()['content-type']??'',/application\/pdf/u);
   try{body=await r.body();}catch{
    const download=await Promise.race([downloaded,new Promise((_,reject)=>setTimeout(()=>reject(Error('No readable PDF response or download')),10000))]);
    body=readFileSync(await download.download.path());
   }
  }
  assert.equal(body.subarray(0,5).toString(),'%PDF-');assert.ok(body.length>100);
  if(stage170Print||conversionPrint)writeFileSync(resolve('test-results',(conversionPrint?'stage171-converted-':'stage170-native-')+kind+'-'+format+'.pdf'),body);
  pdfs.push({kind,format,status:'Đạt',bytes:body.length,...(conversionPrint?{sha256:createHash('sha256').update(body).digest('hex')}: {})});
 }catch(e){pdfs.push({kind,format,status:'Vướng',detail:String(e.message??e).split(/\r?\n/u)[0].slice(0,180)});}
 finally{ctx.off('page',onNew);page.off('download',onDownload);for(const p of ctx.pages())if(!existing.has(p))await p.close().catch(()=>{});}
}
const posSku=async(p)=>{await p.getByLabel('Hàng hóa (F3)',{exact:true}).fill('TRIAL-001');await p.getByRole('button',{name:/^TRIAL-001.*Hộp/u}).click();};
const dashboard=async p=>{
 const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/v1/dashboard/sales')&&r.request().method()==='GET',{timeout:60000}),open(p,'/')]);
 assert.equal(r.status(),200);await expect(p.getByText('Doanh thu thực thu',{exact:true})).toBeVisible();return r.json();
};
if(process.argv.includes('--login-only')){
 assert.ok(readme,'Login-only mode is for the README rebuild');
 try{
  for(const role of ['admin','staff','delivery']){
   const p=await login(role);
   console.log('REBUILD_LOGIN '+role+' PASS');
   await p.context().close();
  }
  assert.deepEqual(proof(),start);
  writeFileSync(resultFile,JSON.stringify({roles:['admin','staff','delivery'],start,end:proof(),status:'Đạt'},null,2));
 }finally{await browser.close();}
 process.exit(0);
}
// Independent continuation of the 15-scenario README trial. Actual booking -> its own invoice.
// The local operator observes native Print/Cancel before signaling the ignored marker file;
// the script then reopens that same invoice, downloads the same PDF and verifies business rows.
if(conversionPrint){
 const previous=JSON.parse(readFileSync(resolve('test-results','stage171-trial-first.json'),'utf8'));
 assert.equal(previous.results.length,15);
 assert.ok(previous.results.every(r=>r.status==='Đạt'));
 assert.deepEqual(start,previous.end);
 const code=previous.results.find(r=>r.id==='03')?.detail;
 assert.match(code,/^DH\d+$/u);
 const rows=()=>sqlRead("select json_build_object('booking',(select row_to_json(b) from bookings b where code='"+code+"'),'invoiceCount',(select count(*) from sales_pos_invoices),'voucherCount',(select count(*) from cashbook_cash_entries),'movements',(select count(*) from stock_movements),'stock',(select coalesce(sum(on_hand),0)::text from stock_balances),'funds',(select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries),'posDebt',(select coalesce(sum(amount_vnd),0)::text from sales_pos_receivables),'supplierDebt',(select coalesce(sum(amount_vnd),0)::text from supplier_debt_ledger),'invoice',(select row_to_json(i) from sales_pos_invoices i join bookings b on b.completed_invoice_id=i.id where b.code='"+code+"'))");
 const before=rows();assert.equal(before.booking.status,'OPEN');assert.equal(before.invoice,null);
 const p=await login('admin');
 try{
  await open(p,'/orders/bookings?id='+before.booking.id);
  await p.getByRole('button',{name:'Lập hóa đơn',exact:true}).click();
  await p.getByRole('button',{name:'Xác nhận hóa đơn',exact:true}).click();
  const status=p.getByRole('status').filter({hasText:/Đã ghi hóa đơn HD\d+/u});
  await expect(status).toBeVisible();
  await expect(p.getByRole('heading',{name:code+' · Đã lập hóa đơn'})).toBeVisible();
  const saved=rows();
  assert.equal(saved.booking.status,'COMPLETED');assert.equal(saved.booking.completed_invoice_id,saved.invoice.id);
  assert.equal(saved.invoiceCount,before.invoiceCount+1);assert.equal(saved.voucherCount,before.voucherCount+1);
  assert.equal(saved.movements,before.movements+1);assert.equal(BigInt(saved.funds)-BigInt(before.funds),BigInt(saved.invoice.total_vnd));
  assert.equal(saved.posDebt,before.posDebt);assert.equal(saved.supplierDebt,before.supplierDebt);
  const inspect=async(kind)=>{
   await open(p,'/orders/invoices'); 
   await p.getByLabel('Mã hóa đơn').fill(saved.invoice.code);await p.getByRole('button',{name:saved.invoice.code,exact:true}).click();
   await expect(p.getByRole('link',{name:'In A4',exact:true})).toBeVisible();
   await p.getByRole('link',{name:'In A4',exact:true}).click();
   await downloadPdf(p,p.getByRole('region',{name:'Bản in PDF'}),kind);
   assert.equal(pdfs.at(-1)?.status,'Đạt');
   assert.deepEqual(rows(),saved);
  };
  await inspect('FIRST');
  const marker=resolve('test-results','stage171-native-cancel-observed');
  assert.ok(!existsSync(marker),'Refuse stale native observation marker');
  writeFileSync(resultFile,JSON.stringify({status:'awaiting native Cancel',code,invoiceCode:saved.invoice.code,invoiceId:saved.invoice.id,before,saved,pdfs},null,2));
  console.log('NATIVE_CANCEL_READY '+saved.invoice.code);
  for(let i=0;i<600&&!existsSync(marker);i++)await delay(1000);
  assert.ok(existsSync(marker),'Native Cancel was not observed by operator');
  assert.equal(readFileSync(marker,'utf8').trim(),saved.invoice.code);
  assert.deepEqual(rows(),saved);
  await inspect('REPRINT');
  assert.equal(pdfs[0].sha256,pdfs[1].sha256);
  writeFileSync(resultFile,JSON.stringify({status:'Đạt (native Cancel observed; reopen same PDF)',code,invoiceCode:saved.invoice.code,invoiceId:saved.invoice.id,before,saved,after:rows(),pdfs},null,2));
  console.log('CONVERSION_REPRINT PASS '+saved.invoice.code);
 }finally{await browser.close();}
 process.exit(0);
}
let staff,admin,delivery,hd,shipment,returned,booking,receiptId,reportBefore,dashboardBefore;
try{
 staff=await login('staff');admin=await login('admin');delivery=await login('delivery');
 try{dashboardBefore=await dashboard(admin);reportBefore=await report(admin,'DAILY_SALES',()=>open(admin,'/reports'));}catch(e){console.error('Baseline report unavailable; primary scenarios still attempted.');}
 await run('01',staff,async before=>{
  await open(staff,'/orders/pos');await posSku(staff);
  await staff.getByLabel('Tiền mặt khách đưa').fill('100000');
  await staff.getByLabel('Xác nhận khoản tiền đã nhận').check();
  await staff.getByRole('button',{name:'Ghi nhận hóa đơn',exact:true}).click();
  const saved=staff.getByRole('status').filter({hasText:'Đã lưu HD'});await expect(saved).toBeVisible();hd=(await saved.textContent()).match(/HD[\w-]+/u)?.[0];assert.ok(hd);
  delta(proof(),before,'stock',-1);delta(proof(),before,'cash',100000);
  return hd;
 });
 await run('02',staff,async before=>{
  await open(staff,'/orders/pos');await posSku(staff);
  await staff.getByLabel('Khách hàng (F4)').fill('Khách mẫu thử 169');await expect(staff.getByText('Khách lẻ',{exact:true})).toBeVisible();
  await staff.getByRole('button',{name:'Thêm khách',exact:true}).click();
  let form=staff.getByRole('dialog',{name:'Thêm khách nhanh'});
  await form.getByLabel('Tên khách hàng').fill('Khách mẫu thử 169');
  await form.getByLabel('Điện thoại chính').fill('0000000066');
  await form.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await expect(form).toHaveCount(0);await expect(staff.locator('.pos-chosen')).toContainText('Khách mẫu thử 169');
  await expect(staff.getByLabel('Số lượng',{exact:true})).toHaveValue('1');
  await staff.getByRole('button',{name:'Thêm khách',exact:true}).click();form=staff.getByRole('dialog',{name:'Thêm khách nhanh'});
  await form.getByLabel('Tên khách hàng').fill('Khách mẫu trùng 166');await form.getByLabel('Điện thoại chính').fill('0000000066');
  await form.getByRole('button',{name:'Lưu hồ sơ'}).click();await expect(form.getByRole('alert')).toContainText('Số điện thoại đã được dùng');
  await form.getByRole('button',{name:/Khách mẫu thử 169/}).click();await expect(form).toHaveCount(0);
  await expect(staff.locator('.pos-chosen')).toContainText('Khách mẫu thử 169');await expect(staff.getByLabel('Số lượng',{exact:true})).toHaveValue('1');
  delta(proof(),before,'customers',1);delta(proof(),before,'stock',0);delta(proof(),before,'cash',0);
  return 'Tạo 1 khách, cảnh báo trùng, chọn lại khách, giỏ còn 1 hộp.';
 });
 await run('03',staff,async before=>{
  await open(staff,'/orders/bookings');await staff.getByRole('button',{name:'Lập phiếu đặt'}).click();
  await staff.getByPlaceholder('Tìm theo SKU hoặc tên hàng').fill('TRIAL-001');await staff.getByRole('button',{name:'Tìm hàng',exact:true}).click();
  await staff.getByRole('button',{name:/^Thêm TRIAL-001/u}).click();
  await staff.getByLabel('Mã, tên hoặc điện thoại khách hàng').fill('TRIAL-KH1');await staff.getByRole('button',{name:'Tìm khách',exact:true}).click();
  await staff.getByRole('button',{name:/TRIAL-KH1.*Khách mẫu A/u}).click();
  await staff.getByLabel('Ghi chú',{exact:true}).fill('Phiếu thử 166');await staff.getByRole('button',{name:'Lưu phiếu tạm'}).click();
  const h=staff.getByRole('heading',{name:/DH\d+ · Phiếu tạm/});await expect(h).toBeVisible();booking=(await h.textContent()).match(/DH\d+/u)?.[0];assert.ok(booking);
  await staff.getByRole('button',{name:'Mở phiếu đặt',exact:true}).click();await expect(staff.getByRole('heading',{name:booking+' · Phiếu đặt mở'})).toBeVisible();
  delta(proof(),before,'bookings',1);delta(proof(),before,'stock',0);delta(proof(),before,'cash',0);return booking;
 });
 await run('04',delivery,async before=>{
  await open(staff,'/orders/pos');await expect(staff.getByRole('link',{name:'Vận đơn',exact:true})).toHaveCount(0);
  await open(delivery,'/orders/shipments');await delivery.getByRole('link',{name:'Bán giao hàng',exact:true}).click();
  await posSku(delivery);await delivery.getByLabel('Khách hàng (F4)').fill('TRIAL-KH1');
  await delivery.getByRole('button',{name:/TRIAL-KH1.*Khách mẫu A/u}).click();
  await delivery.getByLabel('Người nhận',{exact:true}).fill('Người nhận mẫu 169');await delivery.getByLabel('Điện thoại nhận').fill('0000000066');
  await delivery.getByLabel('Địa chỉ giao').fill('Địa chỉ mẫu thử 169');await delivery.getByLabel('Phí giao hàng',{exact:true}).fill('20000');
  await delivery.getByLabel('Xác nhận lập hóa đơn và vận đơn Chờ xử lý').check();await delivery.getByRole('button',{name:'Lập hóa đơn giao hàng'}).click();
  const saved=delivery.getByRole('status').filter({hasText:'Đã lập'});await expect(saved).toContainText('Vận đơn VD');
  shipment=(await saved.textContent()).match(/VD\d+/u)?.[0];assert.ok(shipment);delta(proof(),before,'stock',0);
  await open(delivery,'/orders/shipments');await delivery.getByRole('button',{name:shipment,exact:true}).click();
  for(const state of ['Đang lấy hàng','Đã lấy hàng','Đang giao hàng','Giao thành công']){
   await delivery.getByLabel('Hành động').selectOption({label:state});await delivery.getByLabel('Xác nhận cập nhật').check();await delivery.getByRole('button',{name:'Lưu trạng thái'}).click();
   await expect(delivery.getByRole('heading',{name:shipment+' · '+state})).toBeVisible();delta(proof(),before,'stock',state==='Đang lấy hàng'?0:-1);
  }
  delta(proof(),before,'shipping',1);delta(proof(),before,'cash',0);return shipment;
 });
 await run('05',admin,async before=>{
  assert.ok(shipment,'No created shipment');await open(admin,'/orders/delivery/cod');
  await admin.getByRole('button',{name:new RegExp('^'+shipment+' ')}).click();
  await admin.getByLabel('Tài khoản nhận').selectOption({label:'Ngân hàng mẫu'});
  await admin.getByLabel('Tham chiếu đối soát').fill('COD-MAU-169');
  await admin.getByLabel('Tiền thực vào quỹ '+shipment).fill('115000');await admin.getByLabel('Phí hãng đã trừ '+shipment).fill('5000');
  await admin.getByLabel('Xác nhận đã thực nhận các khoản trên').check();await admin.getByRole('button',{name:'Ghi COD vào Sổ quỹ'}).click();
  await expect(admin.getByRole('status').filter({hasText:'Đã ghi nhận COD'})).toBeVisible();
  delta(proof(),before,'cash',115000);delta(proof(),before,'stock',0);return shipment+' gộp 120.000, phí 5.000.';
 });
 await run('06',delivery,async before=>{
  assert.ok(shipment);await open(delivery,'/orders/shipments');await delivery.getByRole('button',{name:shipment,exact:true}).click();
  const section=delivery.getByRole('region',{name:'Trả hàng của đơn giao'});await section.getByRole('spinbutton').fill('1');
  await section.getByLabel('Lý do nhận trả').fill('Trả hàng mẫu 169');await section.getByLabel('Đã nhận và xác nhận hàng còn bán được').check();
  await section.getByRole('button',{name:'Ghi nhận hàng trả'}).click();const status=section.getByRole('status').filter({hasText:'Đã ghi phiếu'});
  await expect(status).toBeVisible();returned=(await status.textContent()).match(/TH[\w-]+/u)?.[0]??(await status.textContent()).replace('Đã ghi phiếu ','').replace(/\.$/u,'');assert.ok(returned);
  delta(proof(),before,'stock',1);delta(proof(),before,'cash',0);delta(proof(),before,'returns',1);
  await expect(section.getByRole('button',{name:'Ghi phiếu chi'})).toHaveCount(0);return returned;
 });
 await run('07',admin,async before=>{
  assert.ok(shipment&&returned);await open(admin,'/orders/shipments');await admin.getByRole('button',{name:shipment,exact:true}).click();
  const details=admin.locator('details').filter({hasText:returned});await details.locator('summary').click();
  await details.getByLabel('Nguồn hoàn').selectOption({index:1});await details.getByLabel('Quỹ thực chi').selectOption({label:'Ngân hàng mẫu'});
  await details.getByLabel('Số tiền đã hoàn (VND)').fill('100000');await details.getByLabel('Lý do hoàn').fill('Hoàn tiền mẫu 169');
  await details.getByRole('checkbox').check();await details.getByRole('button',{name:'Ghi phiếu chi'}).click();await expect(details.getByText(/Còn phải hoàn 0/u)).toBeVisible();
  delta(proof(),before,'cash',-100000);delta(proof(),before,'stock',0);return returned;
 });
 await run('08',admin,async before=>{
  await open(admin,'/customers');await admin.getByRole('button',{name:'TRIAL-KH1',exact:true}).click();
  const debt=admin.getByRole('region',{name:'Công nợ và lịch sử mua trả'});await debt.getByRole('button',{name:'Thu nợ',exact:true}).click();
  await debt.getByLabel('Số tiền thu').fill('20000');await debt.getByLabel('Lý do').fill('Thu nợ mẫu 169');const fund=debt.locator('select').first();await expect(fund.locator('option',{hasText:'Quỹ mẫu'})).toHaveCount(1,{timeout:10000});await fund.selectOption({label:'Quỹ mẫu'});
  admin.once('dialog',async dialog=>{assert.equal(dialog.message(),'Xác nhận ghi công nợ?');await dialog.accept();});
  await debt.getByRole('button',{name:'Xác nhận',exact:true}).click();await expect(debt.getByRole('button',{name:'Thu nợ',exact:true})).toBeEnabled();
  await expect(debt.getByText('50.000',{exact:false}).first()).toBeVisible();
  delta(proof(),before,'cash',20000);delta(proof(),before,'customerDebt',-20000);return 'Thu 20.000đ từ nợ POS.';
 });
 await run('09',admin,async before=>{
  await open(admin,'/warehouse/receipts/new');await admin.getByRole('searchbox',{name:'Tìm SKU, tên hoặc mã vạch'}).fill('TRIAL-001');
  await admin.getByRole('button',{name:/^TRIAL-001/u}).first().click();
  await admin.getByLabel('Số lượng 1',{exact:true}).fill('2');await admin.getByLabel('Đơn giá 1 (₫)',{exact:true}).fill('50000');
  await admin.getByRole('button',{name:'Chọn nhà cung cấp',exact:true}).click();await admin.getByLabel('Tìm nhà cung cấp').fill('Nhà cung cấp mẫu A');
  await admin.getByRole('button',{name:/Nhà cung cấp mẫu A/u}).click();
  await admin.getByRole('button',{name:'Hoàn thành',exact:true}).click();const dialog=admin.getByRole('dialog');
  await dialog.getByLabel('Tiền trả ngay (₫)').fill('0');const posting=admin.waitForResponse(r=>/\/api\/v1\/purchase-receipts\/[^/]+\/post$/u.test(r.url())&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Xác nhận nhập kho'}).click();const posted=await posting;assert.equal(posted.status(),200);receiptId=new URL(posted.url()).pathname.split('/').at(-2);await expect(dialog).toHaveCount(0);
  delta(proof(),before,'stock',2);delta(proof(),before,'supplierDebt',100000);delta(proof(),before,'cash',0);return 'Nhập 2 hộp × 50.000đ, chưa trả NCC.';
 });
 await run('10',admin,async before=>{
  await open(admin,'/inventory/stocktakes?new=1');await admin.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'}).fill('TRIAL-001');
  await admin.getByRole('button',{name:'Tìm SKU',exact:true}).click();await admin.getByRole('button',{name:/^TRIAL-001/u}).click();
  await admin.getByRole('spinbutton',{name:'Thực tế TRIAL-001',exact:true}).fill(String(BigInt(before.sku)+1n));
  await admin.getByRole('textbox',{name:'Ghi chú',exact:true}).fill('Kiểm mẫu 169');await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  const stockDetail=admin.getByRole('region',{name:'Chi tiết phiếu kiểm kho'});await expect(stockDetail.getByText('Phiếu tạm',{exact:true})).toBeVisible();const heading=stockDetail.getByRole('heading',{name:/^KK\d+$/u});await expect(heading).toBeVisible();const code=(await heading.textContent()).match(/KK\d+/u)?.[0];
  await admin.getByRole('button',{name:'Cân bằng kho',exact:true}).click();await admin.getByRole('button',{name:'Xác nhận cân bằng',exact:true}).click();await expect(stockDetail.getByRole('heading',{name:code,exact:true})).toBeVisible();await expect(stockDetail.getByText('Đã cân bằng',{exact:true})).toBeVisible();
  delta(proof(),before,'stock',1);delta(proof(),before,'cash',0);return code;
 });
 await run('11',admin,async before=>{
  await open(admin,'/cashbook');const clear=admin.getByRole('button',{name:'Xóa bộ lọc',exact:true});await expect(clear).toBeVisible();const all=admin.waitForResponse(r=>{const u=new URL(r.url());return u.pathname==='/api/v1/cashbook/vouchers'&&!u.searchParams.has('accountIds')&&!u.searchParams.has('accountId')&&!u.searchParams.has('from')&&!u.searchParams.has('status')&&r.status()===200;});await clear.click();await all;const strip=admin.getByRole('region',{name:'Danh sách phiếu thu chi'}).locator('dl[aria-label="Số theo quỹ và kỳ"]');
  await expect(strip).toBeVisible();const v=await strip.locator('dd').allTextContents();
  const amount=x=>BigInt(x.replace(/[^0-9-]/gu,'')||'0');
  assert.equal(amount(v[0])+amount(v[1])-((amount(v[2])<0n)?-amount(v[2]):amount(v[2])),amount(v[3]));assert.equal(amount(v[3]),BigInt(before.cash));return v.join(' / ');
 });
 await run('12',admin,async()=>{
  const sales=await report(admin,'DAILY_SALES',()=>open(admin,'/reports'));
  const goods=await report(admin,'DAILY_GOODS',()=>admin.getByLabel('Nội dung').selectOption('DAILY_GOODS'));
  const cash=await report(admin,'DAILY_CASH',()=>admin.getByLabel('Nội dung').selectOption('DAILY_CASH'));
  // Sale-date report and real receipts deliberately have different bases.
  assert.equal(BigInt(sales.total)-BigInt(reportBefore.total),100000n);
  const after=await dashboard(admin);
  assert.equal(BigInt(after.receivedVnd)-BigInt(dashboardBefore.receivedVnd),220000n);
  assert.equal(BigInt(after.refundedVnd)-BigInt(dashboardBefore.refundedVnd),100000n);
  assert.equal(BigInt(after.netVnd)-BigInt(dashboardBefore.netVnd),120000n);
  assert.equal(BigInt(cash.total),BigInt(proof().cash));
  return JSON.stringify({salesBefore:reportBefore.total,sales:sales.total,goodsCount:goods.count,cashTotal:cash.total,dashboardBefore:dashboardBefore.netVnd,dashboardAfter:after.netVnd});
 });
 await run('13',admin,async before=>{
  // Set up a special price by actual Admin UI. No request bypass.
  await open(admin,'/settings/goods/price-lists');const listName='Giá mẫu 169';
  await admin.getByLabel('Tên bảng giá',{exact:true}).fill(listName);await admin.getByLabel('Áp dụng',{exact:true}).check();await admin.getByRole('button',{name:'Tạo bảng giá',exact:true}).click();
  const list=admin.getByRole('row').filter({has:admin.getByRole('rowheader',{name:listName,exact:true})});await expect(list).toBeVisible();await list.getByRole('button',{name:'Xem mặt hàng',exact:true}).click();
  const items=admin.getByRole('region',{name:'Mặt hàng bảng '+listName});await items.getByLabel('SKU hoặc tên hàng').fill('TRIAL-001');await items.getByRole('button',{name:'Lọc mặt hàng',exact:true}).click();
  const target=items.getByRole('row').filter({hasText:'TRIAL-001'}).filter({has:admin.getByRole('cell',{name:'Hộp',exact:true})});await target.getByRole('button',{name:'Thêm theo giá chung',exact:true}).click();
  const price=admin.getByRole('textbox',{name:'Giá riêng TRIAL-001 · Hộp',exact:true});
  await expect(price).toHaveValue('100.000');await price.fill('120000');
  await price.locator('xpath=ancestor::tr').getByRole('button',{name:'Lưu giá',exact:true}).click();
  await expect(admin.getByText('Đã lưu giá riêng cho TRIAL-001.',{exact:true})).toBeVisible();
  await open(admin,'/orders/pos');await posSku(admin);
  const pricePicker=admin.getByLabel('Bảng giá');const listOption=pricePicker.locator('option').filter({hasText:listName});await expect(listOption).toBeAttached();const listId=await listOption.getAttribute('value');assert.ok(listId);
  const compare=admin.getByRole('dialog',{name:'So sánh bảng giá'});
  await pricePicker.selectOption(listId);await expect(compare).toBeVisible();
  await expect(compare).toContainText('100.000');await expect(compare).toContainText('120.000');
  await compare.getByRole('button',{name:'Hủy',exact:true}).click();
  await expect(admin.getByLabel('Số lượng',{exact:true})).toHaveValue('1');delta(proof(),before,'stock',0);delta(proof(),before,'cash',0);
  await pricePicker.selectOption(listId);await compare.getByRole('button',{name:'Xác nhận đổi bảng giá',exact:true}).click();
  await expect(compare).toHaveCount(0);await expect(admin.getByLabel('Số lượng',{exact:true})).toHaveValue('1');
  await admin.getByLabel('Tiền mặt khách đưa').fill('120000');await admin.getByLabel('Xác nhận khoản tiền đã nhận').check();await admin.getByRole('button',{name:'Ghi nhận hóa đơn',exact:true}).click();
  await expect(admin.getByRole('status').filter({hasText:'Đã lưu HD'})).toBeVisible();
  delta(proof(),before,'stock',-1);delta(proof(),before,'cash',120000);delta(proof(),before,'customerDebt',0);return 'Hủy giữ giỏ, đổi giá 100.000→120.000, ghi hóa đơn thật.';
 });
 await run('14',admin,async before=>{
  assert.match(receiptId??'',/^[a-f0-9-]{36}$/u);await open(admin,'/warehouse/receipts?receipt='+receiptId);
  await admin.getByRole('region',{name:'Chi tiết phiếu nhập'}).getByRole('link',{name:'Trả hàng từ phiếu này',exact:true}).click();
  await admin.getByRole('button',{name:/^TRIAL-001/u}).first().click();
  await admin.getByRole('spinbutton',{name:'Số lượng trả TRIAL-001',exact:true}).fill('1');
  await expect(admin.getByLabel('Tổng thành tiền dự kiến',{exact:true})).toContainText('50.000');
  delta(proof(),before,'stock',0);delta(proof(),before,'supplierDebt',0);
  await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  const detail=admin.getByRole('region',{name:'Chi tiết phiếu trả'});
  await detail.getByRole('button',{name:'Hoàn thành',exact:true}).click();
  const dlg=admin.getByRole('dialog');await expect(dlg).toContainText('50.000');
  await dlg.getByRole('button',{name:'Xác nhận trả hàng',exact:true}).click();
  await expect(detail.getByText('Đã trả hàng',{exact:true})).toBeVisible();
  delta(proof(),before,'stock',-1);delta(proof(),before,'supplierDebt',-50000);delta(proof(),before,'cash',0);return 'Trả hàng nhập 1×50k đúng preview, nợ NCC−50k.';
 });
 await run('15',admin,async before=>{
  await open(admin,'/inventory/stocktakes?new=1');const group=admin.getByLabel('Nhóm hàng tìm SKU',{exact:true});
  await expect(group.locator('option').nth(1)).toBeAttached();await group.selectOption({label:'Chăm sóc da mẫu'});
  await admin.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'}).fill('TRIAL-001');
  await admin.getByRole('button',{name:'Tìm SKU',exact:true}).click();
  await admin.getByRole('button',{name:/^TRIAL-001/u}).click();
  await admin.getByRole('spinbutton',{name:'Thực tế TRIAL-001',exact:true}).fill(before.sku);
  await expect(admin.getByText('Kiểm gần đây',{exact:true})).toBeVisible();
  await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  const stockDetail=admin.getByRole('region',{name:'Chi tiết phiếu kiểm kho'});await expect(stockDetail.getByText('Phiếu tạm',{exact:true})).toBeVisible();const heading=stockDetail.getByRole('heading',{name:/^KK\d+$/u});await expect(heading).toBeVisible();const code=(await heading.textContent()).match(/KK\d+/u)?.[0];
  await admin.getByRole('button',{name:'Cân bằng kho',exact:true}).click();await admin.getByRole('button',{name:'Xác nhận cân bằng',exact:true}).click();await expect(stockDetail.getByRole('heading',{name:code,exact:true})).toBeVisible();await expect(stockDetail.getByText('Đã cân bằng',{exact:true})).toBeVisible();
  delta(proof(),before,'stock',0);delta(proof(),before,'cash',0);delta(proof(),before,'supplierDebt',0);return code+' : lọc nhóm, kiểm đúng tồn, không đổi ledger.';
 });
 const finalSales=await report(admin,'DAILY_SALES',()=>open(admin,'/reports'));
 const finalCash=await report(admin,'DAILY_CASH',()=>admin.getByLabel('Nội dung').selectOption('DAILY_CASH'));
 const finalDashboard=await dashboard(admin), reconciled=proof();
 assert.equal(BigInt(finalSales.total)-BigInt(reportBefore.total),220000n);
 assert.equal(BigInt(finalCash.total),BigInt(reconciled.cash));
 assert.equal(BigInt(finalDashboard.netVnd)-BigInt(dashboardBefore.netVnd),240000n);
 delta(reconciled,start,'stock',0);delta(reconciled,start,'cash',255000);delta(reconciled,start,'customerDebt',-20000);delta(reconciled,start,'supplierDebt',50000);
 finalReport={sales:finalSales.total,cash:finalCash.total,dashboard:finalDashboard.netVnd,stockDifference:String(BigInt(reconciled.stock)-BigInt(reconciled.ledger)),cashDifference:String(BigInt(finalCash.total)-BigInt(reconciled.cash)),debtExpected:'-20000 POS / +50000 NCC'};
 if(hd){
  await open(staff,'/orders/invoices');await staff.getByLabel('Mã hóa đơn').fill(hd);await staff.getByRole('button',{name:hd,exact:true}).click();
  await staff.getByRole('link',{name:'In A4',exact:true}).click();await downloadPdf(staff,staff.getByRole('region',{name:'Bản in PDF'}),'POS_INVOICE');
 }
 if(shipment){
  await open(delivery,'/orders/shipments');await delivery.getByRole('button',{name:shipment,exact:true}).click();
  await downloadPdf(delivery,delivery.getByRole('region',{name:'Bản in vận đơn'}),'SHIPMENT');
  await downloadPdf(delivery,delivery.getByRole('region',{name:'Bản in hóa đơn giao hàng'}),'DELIVERY_INVOICE');
  if(returned){const details=delivery.locator('details').filter({hasText:returned});await details.locator('summary').click();await downloadPdf(delivery,details,'DELIVERY_SALES_RETURN');}
 }
 if(stage170Print){
  const beforePrint=proof();
  // Actual saved sources from the preceding 15 scenarios, not a synthetic preview.
  const docs=sqlRead("select json_build_object('booking',(select id from bookings where code='"+booking+"'),'receipt',(select id from cashbook_cash_entries where customer_debt_receipt_id is not null order by posted_at desc limit 1))");
  assert.match(docs.booking,/^[a-f0-9-]{36}$/u);assert.match(docs.receipt,/^[a-f0-9-]{36}$/u);
  await open(admin,'/orders/bookings?id='+docs.booking);
  await downloadPdf(admin,admin.getByRole('region',{name:'Bản in PDF'}),'BOOKING');
  await open(admin,'/cashbook?id='+docs.receipt);
  await downloadPdf(admin,admin.getByRole('region',{name:'Bản in PDF'}),'CASH_RECEIPT');
  assert.deepEqual(proof(),beforePrint);
 }
}catch(e){console.error('TRIAL_BLOCKER'+String(e.message??e).split(/\r?\n/u)[0].slice(0,200));}
finally{
 const end=proof();verifyLedger(end);
 writeFileSync(resultFile,JSON.stringify({start,results,pdfs,end,reportBefore,finalReport},null,2));await browser.close();
}
if(results.length!==15||results.some(r=>r.status!=='Đạt')||pdfs.length!==(stage170Print?6:4)||pdfs.some(p=>p.status!=='Đạt')||!finalReport)process.exitCode=1;
