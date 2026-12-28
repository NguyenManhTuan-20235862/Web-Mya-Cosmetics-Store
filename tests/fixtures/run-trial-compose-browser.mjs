// Only the generated synthetic trial project and test DB are accepted. Never point at existing customer trial data.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { request as httpsRequest } from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
const stage164=process.argv.includes('--stage164');
const dir=resolve(stage164?'node_modules/.164security-fixture':'node_modules/.160compose-fixture'),env=parseEnv(readFileSync(resolve(dir,'trial.env'),'utf8')),project=readFileSync(resolve(dir,'project'),'utf8').trim();
if(!(stage164?/^mya164security[a-f0-9]{8}$/u:/^mya160compose[a-f0-9]{8}$/u).test(project)||env.TRIAL_DB_NAME!==(stage164?'mya_164security_test':'mya_160compose_test'))throw Error('Only isolated trial compose fixture');
const dc=['compose','--project-name',project,'--env-file',resolve(dir,'trial.env'),'-f','infra/trial/compose.yaml','-f',resolve(dir,'override.json')];
const result=spawnSync('docker',[...dc,'exec','-T','postgres','psql','-U','trial','-d',env.TRIAL_DB_NAME,'-tAc',`select json_build_object('productId',(select id from products where sku='TRIAL-002'),'unitId',(select base_unit_id from products where sku='TRIAL-002'),'warehouseId',(select id from warehouses where active),'customerId',(select id from customers where code='TRIAL-KH1'),'supplierId',(select id from suppliers limit 1),'bankId',(select id from cashbook_cash_accounts where kind='BANK' and active))`],{encoding:'utf8',windowsHide:true});
if(result.status!==0)throw Error('Fixture source IDs query failed');const ids=JSON.parse(result.stdout.trim());
const origin=stage164?env.TRIAL_STORE_ORIGIN:'https://mya-trial.localhost:53160';
if(stage164&&(origin!=='https://mya-trial-164.localhost:53163'||env.TRIAL_IDENTITY_ORIGIN!=='https://mya-identity-164.localhost:53163'))throw Error('Unexpected stage164 trial origin');
const ca=resolve(dir,'root.crt');
function verifiedNodeRequest(path,method='GET',headers={}){
 return new Promise((resolveResponse,reject)=>{
  const req=httpsRequest({hostname:'127.0.0.1',port:53163,servername:'mya-trial-164.localhost',headers:{host:'mya-trial-164.localhost:53163',...headers},method,path,ca:readFileSync(ca),timeout:15000},res=>{res.resume();res.on('end',()=>resolveResponse({status:res.statusCode,headers:res.headers}));});
  req.on('timeout',()=>req.destroy(Error('HTTPS probe timeout')));req.on('error',reject);req.end();
 });
}
if(stage164){
 const copy=spawnSync('docker',[...dc,'cp','proxy:/data/caddy/pki/authorities/local/root.crt',ca],{encoding:'utf8',windowsHide:true});
 if(copy.status!==0)throw Error('Export of trial public CA failed');
 const checkHealth=async()=>(await verifiedNodeRequest('/health/ready')).status;
 let status;
 for(let attempt=0;attempt<60&&status!==200;attempt++){try{status=await checkHealth();}catch{ /* Startup only; success still requires CA verification. */ }if(status!==200)await sleep(1000);}
 assert.equal(status,200);
 console.log('Local Caddy HTTPS health: public CA certificate and hostname verified (no TLS bypass).');
}
const require=createRequire(resolve('apps/server/package.json'));
const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,args:[stage164?'--host-resolver-rules=MAP mya-trial-164.localhost 127.0.0.1,MAP mya-identity-164.localhost 127.0.0.1':'--host-resolver-rules=MAP mya-trial.localhost 127.0.0.1,MAP mya-identity.localhost 127.0.0.1']});
let phase='browser startup';
try{
 for(const [role,password,username] of [['ADMIN',env.TRIAL_ADMIN_PASSWORD,'trial-admin'],['STAFF',env.TRIAL_STAFF_PASSWORD,'trial-staff'],['STAFF',env.TRIAL_DELIVERY_PASSWORD,'trial-delivery']]){
  const ctx=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   const violations=[];
   if(stage164){
    await ctx.exposeBinding('recordCspViolation', (_source,directive)=>{violations.push(directive);});
    await ctx.addInitScript(storeOrigin=>{
      if(location.origin===storeOrigin)document.addEventListener('securitypolicyviolation',event=>window.recordCspViolation(event.effectiveDirective));
    },origin);
   }
   phase=role+' login';
   const page=await ctx.newPage();
   const browserFetch=(path,init={},mode='headers')=>page.evaluate(async({path,init,mode})=>{const r=await fetch(path,init);return {status:r.status,headers:Object.fromEntries(r.headers),body:mode==='bytes'?Array.from(new Uint8Array(await r.arrayBuffer())):mode==='text'?await r.text():null};},{path,init,mode});
   if(stage164){page.setDefaultTimeout(60_000);page.setDefaultNavigationTimeout(90_000);}
   await page.goto(origin+'/auth/login',{timeout:90000});await page.locator('#username').fill(username);await page.locator('#password').fill(password);await page.locator('#kc-login').click();
   await page.waitForURL(origin+'/',{timeout:90000});
   await page.getByText('Bản dùng thử, dữ liệu mẫu',{exact:true}).waitFor({timeout:60000});
   const session=await page.evaluate(async()=>{const r=await fetch('/api/v1/session');return {status:r.status,body:await r.json()};});assert.equal(session.status,200);const data=session.body;assert.equal(data.role,role);assert.equal(data.trialMode,true);
   assert(data.enabledModules.includes('sales'));assert(data.enabledModules.includes('goods'));const cookie=(await ctx.cookies(origin)).find(c=>c.name==='mya_session');assert(cookie?.secure&&cookie.httpOnly&&cookie.sameSite==='Lax');
   if(stage164){
    phase=role+' CSP/cookie and CORS';
    const web=await browserFetch('/',{},'text'),headers=web.headers;assert.equal(web.status,200);
    assert(headers['content-security-policy'].includes("frame-ancestors 'self'"));
    assert(headers['content-security-policy'].includes("script-src 'self'"));
    assert.equal(headers['x-frame-options'],'SAMEORIGIN');
    const asset=web.body.match(/src="(\/assets\/[^"]+\.js)"/u)?.[1];
    assert(asset);
    const js=await browserFetch(asset);
    assert.equal(js.status,200);
    assert.equal(js.headers['content-security-policy'],headers['content-security-policy']);
    assert(js.headers['cache-control'].includes('immutable'));
    // A CA-verified Node request can set a foreign Origin without sending any session cookie.
    const preflight=await verifiedNodeRequest('/api/v1/products','OPTIONS',{origin:'https://untrusted.invalid','access-control-request-method':'POST'});
    assert.equal(preflight.headers['access-control-allow-origin'],undefined);
    assert.equal((await verifiedNodeRequest('/api/v1/session','GET',{origin:'https://untrusted.invalid'})).headers['access-control-allow-origin'],undefined);
   }
   console.log('Actual Docker HTTPS web/Keycloak '+role+' secure login and trial banner: PASS');
   if(role!=='ADMIN'){
      const delivery=username==='trial-delivery';
      assert.equal(data.permissions.includes('shipment.create'),delivery);
      assert.equal(data.permissions.includes('sales_return.create'),delivery);
      if(!delivery&&stage164){
        phase='165 Staff quick customer browser and booking';
        await page.goto(origin+'/orders/pos');
        await page.getByRole('button',{name:'Thêm khách',exact:true}).click();
        const dialog=page.getByRole('dialog');
        await dialog.getByLabel('Tên khách hàng').fill('Khách thử nhanh');
        await dialog.getByLabel('Điện thoại chính').fill('0000000099');
        await dialog.getByRole('button',{name:'Lưu hồ sơ'}).click();
        await dialog.waitFor({state:'hidden'});
        await page.getByText(/Khách thử nhanh/).waitFor();
        const booking=await page.evaluate(async({ids,requestId})=>{
          const r=await fetch('/api/v1/bookings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId,customerId:ids.customerId,lines:[{productId:ids.productId,unitId:ids.unitId,quantity:1}]})});
          return {status:r.status,body:await r.json()};
        },{ids,requestId:randomUUID()});
        assert.equal(booking.status,201);assert(booking.body.id);
        console.log('Actual Staff quick customer browser click and booking HTTP creation: PASS');
      }
      if(delivery){
        await page.goto(origin+'/orders/shipments');
        await page.getByRole('heading',{name:'Vận đơn',exact:true}).waitFor();
      }
      assert.deepEqual(violations,[]);continue;
   }
   if(stage164){
    phase='structured request log';
    const requestId=randomUUID(), marker='stage164-private-'+randomUUID();
    const denied=await browserFetch('/api/'+marker+'?q='+marker,{headers:{'x-request-id':requestId}});
    assert.equal(denied.status,404);
    let completed=[];
    for(let attempt=0;attempt<20&&!completed.length;attempt++){
      const logs=spawnSync('docker',[...dc,'logs','--no-color','--no-log-prefix','--tail','500','api','proxy','web'],{encoding:'utf8',windowsHide:true});
      if(logs.status!==0)throw Error('Unable to verify sanitized trial logs');
      assert(!logs.stdout.includes(marker)&&!logs.stderr.includes(marker));
      completed=logs.stdout.split(/\r?\n/u).flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}})
        .filter(row=>row.msg==='HTTP request completed'&&row.requestId===requestId);
      if(!completed.length)await sleep(250);
    }
    assert.equal(completed.length,1);assert.equal(completed[0].route,'unmatched');assert.equal(completed[0].status,404);
    assert(Number.isFinite(completed[0].durationMs));
    console.log('Actual trial API/proxy/web logs: one sanitized 404 request completion, no raw path/query marker.');
   }
   async function call(method,path,body){const r=await page.evaluate(async({method,path,body})=>{const result=await fetch('/api/v1'+path,{method,...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});return {ok:result.ok,status:result.status,body:await result.json().catch(()=>({}))};},{method,path,body});if(!r.ok)throw Error(method+' '+path.split('?')[0]+' HTTP '+r.status+' '+(r.body.code??''));return r.body;}
   const get=p=>call('GET',p),post=(p,b)=>call('POST',p,b),stock=async()=>Number((await get('/products/'+ids.productId+'/stock-ledger'))[0].after);
   phase='receipt/POS/delivery/return ledger reconciliation';
   const before=await stock(),cashBefore=BigInt((await get('/cashbook/vouchers')).totals.balanceVnd);
   const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10),report=()=>post('/reports/snapshots',{report:'DAILY_SALES',from:day,to:day});
   const reportBefore=BigInt((await report()).totalVnd);
   const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:ids.supplierId,lines:[{productId:ids.productId,quantity:5,unitPriceMinor:'50000'}]});
   assert.equal((await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()})).status,'COMPLETED');assert.equal(await stock(),before+5);
   const line={productId:ids.productId,unitId:ids.unitId,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'};
   const pos=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:ids.warehouseId,expectedTotalVnd:'100000',cashTenderVnd:'100000',bankVnd:'0',confirmed:true,lines:[line]});assert(pos);assert.equal(await stock(),before+4);
   const shipment=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:ids.warehouseId,customerId:ids.customerId,recipient:'Sample receiver',phone:'0900000000',address:'Sample address',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]});
   let version=1;for(const to of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'])await post('/shipments/'+shipment.id+'/transitions',{requestId:randomUUID(),expectedVersion:version++,confirmed:true,to});assert.equal(await stock(),before+3);
   await post('/delivery/cod',{requestId:randomUUID(),accountId:ids.bankId,confirmed:true,reference:'Fixture COD '+randomUUID().slice(0,8),rows:[{shipmentId:shipment.id,expectedVersion:version,netVnd:'100000',feeVnd:'0'}]});
   const options=await get('/shipments/'+shipment.id+'/sales-return-options');const returned=await post('/shipments/'+shipment.id+'/sales-returns',{requestId:randomUUID(),reason:'Synthetic return',confirmedSellable:true,expectedValueVnd:'100000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
   const refund=await get('/delivery-sales-returns/'+returned.id+'/refund-options');await post('/delivery-sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:refund.receipts.find(x=>x.kind==='COD').receiptId,accountId:ids.bankId,amountVnd:'100000',reason:'Sample refund',confirmedDisbursed:true});
   assert.equal(await stock(),before+4);assert.equal(BigInt((await get('/cashbook/vouchers')).totals.balanceVnd),cashBefore+100000n);assert.equal(BigInt((await report()).totalVnd),reportBefore+100000n);
   console.log('Actual HTTPS session REST journey receipt → POS → delivery/COD → delivered return/refund → reconciled inventory/cash/report: PASS');
   phase='POS browser route';
   await page.goto(origin+'/orders/pos');await page.getByLabel('Hàng hóa (F3)',{exact:true}).waitFor();
   console.log('Actual production POS web route opened: PASS');
   if(stage164){
    // Verify worker -> restricted object principal -> authorized PDF stream, not just the in-memory template.
    phase='real print worker and object PDF stream';
    let documents=[];
    for(let attempt=0;attempt<180;attempt++){
      documents=await get('/print-documents/source/POS_INVOICE/'+pos.id);
      if(documents.length===2&&documents.every(document=>document.status==='READY'))break;
      if(documents.some(document=>document.status==='FAILED'))throw Error('Actual POS print worker failed');
      await sleep(1000);
    }
    assert.equal(documents.length,2);
    assert(documents.every(document=>document.status==='READY'));
    for(const document of documents){
      const file=await browserFetch('/api/v1/print-documents/'+document.id+'/pdf',{},'bytes');
      assert.equal(file.status,200);assert(Buffer.from(file.body).subarray(0,5).equals(Buffer.from('%PDF-')));
    }
    console.log('Actual A4/K80 print worker and scoped private object download: PASS');

    // Upload via the actual web component; render both blob preview and the stored logo.
    // PNG is a deterministic synthetic 1x1 image (known valid fixture).
    phase='logo browser upload and remove';
    const {testPng}=await import('../product-image-fixture.ts'),png=testPng();
    await page.goto(origin+'/settings/store-profile');
    const panel=page.getByRole('region',{name:'Logo cửa hàng'});
    await panel.getByLabel('Tệp logo cửa hàng').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:png});
    const preview=panel.getByRole('img',{name:'Logo xem trước'});
    await preview.waitFor();
    await preview.evaluate(img=>img.decode());assert(await preview.evaluate(img=>img.naturalWidth>0));
    const uploaded=page.waitForResponse(r=>r.request().method()==='PUT'&&new URL(r.url()).pathname==='/api/v1/settings/store-profile/logo');
    await panel.getByRole('button',{name:'Lưu logo',exact:true}).click();
    assert((await uploaded).ok());
    const saved=await browserFetch('/api/v1/settings/store-profile/logo',{},'bytes');
    assert.equal(saved.status,200);assert(Buffer.from(saved.body).equals(png));
    await panel.getByRole('button',{name:'Gỡ logo',exact:true}).click();
    await panel.getByRole('button',{name:'Xác nhận gỡ logo'}).click();
    await panel.getByText('Mya',{exact:true}).waitFor();
    assert.equal((await browserFetch('/api/v1/settings/store-profile/logo')).status,404);
    console.log('Actual HTTPS logo upload, blob preview, stored image and deletion: PASS');
    // Browser navigates the same-origin iframe (native PDF viewer) through CSP.
    phase='PDF template iframe navigation';
    const pdfResponse=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/A4/pdf')&&r.status()===200);
    await page.goto(origin+'/settings/print',{waitUntil:'domcontentloaded'});
    const frame=page.locator('iframe.print-settings-preview');await frame.waitFor();
    phase='PDF template iframe response';
    const pdf=await pdfResponse;assert(pdf.headers()['content-type'].includes('application/pdf'));
    assert(pdf.headers()['content-security-policy'].includes("frame-ancestors 'self'"));
    assert.equal(await frame.getAttribute('src'),new URL(pdf.url()).pathname);
    // Chromium's native PDF viewer can consume the navigation response before
    // DevTools exposes its body. Verify actual bytes in a same-origin fetch instead.
    phase='PDF template bytes';
    let template;
    for(let attempt=0;attempt<10;attempt++){
      template=await browserFetch(new URL(pdf.url()).pathname,{},'bytes');
      if(template.status!==429)break;
      await sleep(300);
    }
    assert.equal(template.status,200);assert(Buffer.from(template.body).subarray(0,5).equals(Buffer.from('%PDF-')));
    phase='CSV browser download';
    const reportPage='/reports';await page.goto(origin+reportPage);
    await page.getByRole('button',{name:'Xuất tệp, in',exact:true}).click();
    const downloadButton=page.getByRole('button',{name:'Xuất CSV',exact:true});await downloadButton.waitFor({timeout:60000});
    const downloaded=page.waitForEvent('download');await downloadButton.click();
    const file=await downloaded;assert.equal(await file.failure(),null);assert(file.suggestedFilename().endsWith('.csv'));
    assert.deepEqual(violations,[]);
    // An independent opaque-origin document must not embed the Store.
    phase='foreign iframe blocking';
    const external=await ctx.newPage();
    try{
      const blocked=external.waitForEvent('console',{predicate:message=>/frame-ancestors|X-Frame-Options/iu.test(message.text()),timeout:30_000});
      await external.setContent('<iframe src="'+origin+'/"></iframe>');
      await blocked;
      assert(!external.frames().some(f=>f.url()===origin+'/'));
    }finally{await external.close();}
    console.log('Actual HTTPS PDF iframe, CSV download, Store CSP violations zero, foreign iframe blocked and Store CORS denied: PASS');
    phase='synthetic debt and pending COD guide data';
    const owed=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:ids.warehouseId,customerId:ids.customerId,
      expectedTotalVnd:'100000',cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,confirmed:true,lines:[line]});
    assert(owed.id);
    const pendingCod=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:ids.warehouseId,customerId:ids.customerId,
      recipient:'Người nhận mẫu chưa đối soát',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]});
    let pendingVersion=1;for(const to of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'])await post('/shipments/'+pendingCod.id+'/transitions',{requestId:randomUUID(),expectedVersion:pendingVersion++,confirmed:true,to});
    console.log('Generated one synthetic receivable and unsettled COD for read-only guide screenshots.');
    phase='165 debt collection and stocktake';
    const balanceBefore=BigInt((await get('/cashbook/vouchers')).totals.balanceVnd);
    const debtBefore=BigInt((await get('/customers/'+ids.customerId+'/debt')).receivableVnd);
    await post('/customers/'+ids.customerId+'/debt/receipts',{requestId:randomUUID(),accountId:ids.bankId,amountVnd:'10000',reason:'Synthetic collect',confirmed:true,allocations:[{invoiceId:owed.id,amountVnd:'10000'}]});
    assert.equal(BigInt((await get('/customers/'+ids.customerId+'/debt')).receivableVnd),debtBefore-10000n);
    assert.equal(BigInt((await get('/cashbook/vouchers')).totals.balanceVnd),balanceBefore+10000n);
    const sku=(await get('/stocktake-products?q=TRIAL-002')).find(x=>x.id===ids.productId);assert(sku);
    const check=await post('/stocktakes',{requestId:randomUUID(),note:'Synthetic stocktake',lines:[{productId:sku.id,version:sku.version,actual:sku.onHand-1}]});
    const stockPreview=await post('/stocktakes/'+check.id+'/balance-preview',{expectedVersion:check.version});
    assert(stockPreview.canBalance&&stockPreview.previewToken);
    const counted=await post('/stocktakes/'+check.id+'/balance',{expectedVersion:check.version,previewToken:stockPreview.previewToken,operationId:randomUUID()});
    assert.equal(counted.status,'BALANCED');assert.equal(await stock(),sku.onHand-1);
    console.log('Actual HTTPS debt collection, stocktake and fund reconciliation: PASS');
   }
  }finally{await ctx.close();}
 }
 if(stage164){
  phase='runtime credential literal audit';
  const credentials=Object.keys(env).filter(key=>/PASSWORD|SECRET|ACCESS_KEY/u.test(key));
  assert.equal(credentials.length,13);
  for(const service of ['api','worker','web','proxy','postgres','keycloak','storage']){
   const logs=spawnSync('docker',[...dc,'logs','--no-color','--no-log-prefix',service],
     {encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});
   if(logs.status!==0)throw Error('Could not verify synthetic service logs');
   for(const key of credentials){
    // Never output the value or the matching log line, even on failure.
    assert(!(logs.stdout+logs.stderr).includes(env[key]));
   }
  }
  console.log('Seven real trial service logs checked against thirteen generated credential fields: zero literal matches.');
 }
}catch(error){
 if(!stage164)throw error;
 // Playwright diagnostics may contain session cookies. Never print its raw exception,
 // assertion values, request metadata or call log, even for disposable credentials.
 const http=String(error?.message??'').match(/HTTP (\d{3}) ([A-Z_]+)\b/u);
 const kind=error?.code==='ERR_ASSERTION'?'assertion':error?.name==='TimeoutError'?'timeout':'error';
 console.error('Stage164 browser smoke failed at '+phase+' ('+kind+(http?' '+http[0]:'')+').');
 process.exitCode=1;
}finally{await browser.close();}
