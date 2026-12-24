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
if(stage164){
 const ca=resolve(dir,'root.crt');
 const copy=spawnSync('docker',[...dc,'cp','proxy:/data/caddy/pki/authorities/local/root.crt',ca],{encoding:'utf8',windowsHide:true});
 if(copy.status!==0)throw Error('Export of trial public CA failed');
 const checkHealth=()=>new Promise((resolveHealth,reject)=>{
   const req=httpsRequest({hostname:'127.0.0.1',port:53163,servername:'mya-trial-164.localhost',headers:{host:'mya-trial-164.localhost:53163'},
     path:'/health/ready',ca:readFileSync(ca),timeout:15000},res=>{res.resume();res.on('end',()=>resolveHealth(res.statusCode));});
   req.on('timeout',()=>req.destroy(Error('HTTPS health timeout')));req.on('error',reject);req.end();
 });
 let status;
 for(let attempt=0;attempt<60&&status!==200;attempt++){try{status=await checkHealth();}catch{ /* Startup only; success still requires CA verification. */ }if(status!==200)await sleep(1000);}
 assert.equal(status,200);
 console.log('Local Caddy HTTPS health: public CA certificate and hostname verified (no TLS bypass).');
}
const require=createRequire(resolve('apps/server/package.json'));
const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,args:[stage164?'--host-resolver-rules=MAP mya-trial-164.localhost 127.0.0.1,MAP mya-identity-164.localhost 127.0.0.1':'--host-resolver-rules=MAP mya-trial.localhost 127.0.0.1,MAP mya-identity.localhost 127.0.0.1']});
try{
 for(const [role,password] of [['ADMIN',env.TRIAL_ADMIN_PASSWORD],['STAFF',env.TRIAL_STAFF_PASSWORD]]){
  const ctx=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   const violations=[];
   if(stage164){
    await ctx.exposeBinding('recordCspViolation', (_source,directive)=>{violations.push(directive);});
    await ctx.addInitScript(storeOrigin=>{
      if(location.origin===storeOrigin)document.addEventListener('securitypolicyviolation',event=>window.recordCspViolation(event.effectiveDirective));
    },origin);
   }
   const page=await ctx.newPage();if(stage164){page.setDefaultTimeout(60_000);page.setDefaultNavigationTimeout(90_000);}
   await page.goto(origin+'/auth/login',{timeout:90000});await page.locator('#username').fill(role==='ADMIN'?'trial-admin':'trial-staff');await page.locator('#password').fill(password);await page.locator('#kc-login').click();
   await page.waitForURL(origin+'/',{timeout:90000});
   await page.getByText('Bản dùng thử, dữ liệu mẫu',{exact:true}).waitFor({timeout:60000});
   const session=await page.evaluate(async()=>{const r=await fetch('/api/v1/session');return {status:r.status,body:await r.json()};});assert.equal(session.status,200);const data=session.body;assert.equal(data.role,role);assert.equal(data.trialMode,true);
   assert(data.enabledModules.includes('sales'));assert(data.enabledModules.includes('goods'));const cookie=(await ctx.cookies(origin)).find(c=>c.name==='mya_session');assert(cookie?.secure&&cookie.httpOnly&&cookie.sameSite==='Lax');
   if(stage164){
    const web=await ctx.request.get(origin+'/'),headers=web.headers();assert.equal(web.status(),200);
    assert(headers['content-security-policy'].includes("frame-ancestors 'self'"));
    assert(headers['content-security-policy'].includes("script-src 'self'"));
    assert.equal(headers['x-frame-options'],'SAMEORIGIN');
    const preflight=await ctx.request.fetch(origin+'/api/v1/products',{method:'OPTIONS',headers:{origin:'https://untrusted.invalid','access-control-request-method':'POST'}});
    assert.equal(preflight.headers()['access-control-allow-origin'],undefined);
    assert.equal((await ctx.request.get(origin+'/api/v1/session',{headers:{origin:'https://untrusted.invalid'}})).headers()['access-control-allow-origin'],undefined);
   }
   console.log('Actual Docker HTTPS web/Keycloak '+role+' secure login and trial banner: PASS');
   if(role!=='ADMIN'){assert.deepEqual(violations,[]);continue;}
   async function call(method,path,body){const r=await page.evaluate(async({method,path,body})=>{const result=await fetch('/api/v1'+path,{method,...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});return {ok:result.ok,status:result.status,body:await result.json().catch(()=>({}))};},{method,path,body});if(!r.ok)throw Error(method+' '+path.split('?')[0]+' HTTP '+r.status+' '+(r.body.code??''));return r.body;}
   const get=p=>call('GET',p),post=(p,b)=>call('POST',p,b),stock=async()=>Number((await get('/products/'+ids.productId+'/stock-ledger'))[0].after);
   const before=await stock(),cashBefore=BigInt((await get('/cashbook/vouchers')).totals.balanceVnd);
   const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10),report=()=>post('/reports/snapshots',{report:'DAILY_SALES',from:day,to:day});
   const reportBefore=BigInt((await report()).totalVnd);
   const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:ids.supplierId,lines:[{productId:ids.productId,quantity:5,unitPriceMinor:'50000'}]});
   assert.equal((await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()})).status,'COMPLETED');assert.equal(await stock(),before+5);
   const line={productId:ids.productId,unitId:ids.unitId,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'};
   const pos=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:ids.warehouseId,expectedTotalVnd:'100000',cashTenderVnd:'100000',bankVnd:'0',confirmed:true,lines:[line]});assert(pos);assert.equal(await stock(),before+4);
   const shipment=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:ids.warehouseId,customerId:ids.customerId,recipient:'Sample receiver',phone:'0900000000',address:'Sample address',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]});
   let version=1;for(const to of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'])await post('/shipments/'+shipment.id+'/transitions',{requestId:randomUUID(),expectedVersion:version++,confirmed:true,to});assert.equal(await stock(),before+3);
   await post('/delivery/cod',{requestId:randomUUID(),accountId:ids.bankId,confirmed:true,reference:'Fixture COD',rows:[{shipmentId:shipment.id,expectedVersion:version,netVnd:'100000',feeVnd:'0'}]});
   const options=await get('/shipments/'+shipment.id+'/sales-return-options');const returned=await post('/shipments/'+shipment.id+'/sales-returns',{requestId:randomUUID(),reason:'Synthetic return',confirmedSellable:true,expectedValueVnd:'100000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
   const refund=await get('/delivery-sales-returns/'+returned.id+'/refund-options');await post('/delivery-sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:refund.receipts.find(x=>x.kind==='COD').receiptId,accountId:ids.bankId,amountVnd:'100000',reason:'Sample refund',confirmedDisbursed:true});
   assert.equal(await stock(),before+4);assert.equal(BigInt((await get('/cashbook/vouchers')).totals.balanceVnd),cashBefore+100000n);assert.equal(BigInt((await report()).totalVnd),reportBefore+100000n);
   console.log('Actual HTTPS session REST journey receipt → POS → delivery/COD → delivered return/refund → reconciled inventory/cash/report: PASS');
   await page.goto(origin+'/orders/pos');await page.getByLabel('Hàng hóa (F3)',{exact:true}).waitFor();
   console.log('Actual production POS web route opened: PASS');
   if(stage164){
    // Verify worker -> restricted object principal -> authorized PDF stream, not just the in-memory template.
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
      const file=await ctx.request.get(origin+'/api/v1/print-documents/'+document.id+'/pdf');
      assert.equal(file.status(),200);assert((await file.body()).subarray(0,5).equals(Buffer.from('%PDF-')));
    }
    console.log('Actual A4/K80 print worker and scoped private object download: PASS');

    // Upload via the actual web component; render both blob preview and the stored logo.
    // PNG is a deterministic synthetic 1x1 image (known valid fixture).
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
    const saved=await ctx.request.get(origin+'/api/v1/settings/store-profile/logo');
    assert.equal(saved.status(),200);assert((await saved.body()).equals(png));
    await panel.getByRole('button',{name:'Gỡ logo',exact:true}).click();
    await panel.getByRole('button',{name:'Xác nhận gỡ logo'}).click();
    await panel.getByText('Mya',{exact:true}).waitFor();
    assert.equal((await ctx.request.get(origin+'/api/v1/settings/store-profile/logo')).status(),404);
    console.log('Actual HTTPS logo upload, blob preview, stored image and deletion: PASS');
    // Browser navigates the same-origin iframe (native PDF viewer) through CSP.
    const pdfResponse=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/A4/pdf')&&r.status()===200);
    await page.goto(origin+'/settings/print');
    const frame=page.locator('iframe.print-settings-preview');await frame.waitFor();
    const pdf=await pdfResponse;assert(pdf.headers()['content-type'].includes('application/pdf'));
    assert(pdf.headers()['content-security-policy'].includes("frame-ancestors 'self'"));
    assert((await pdf.body()).subarray(0,5).equals(Buffer.from('%PDF-')));
    const reportPage='/reports';await page.goto(origin+reportPage);
    const downloadButton=page.getByRole('button',{name:'Xuất CSV',exact:true});await downloadButton.waitFor({timeout:60000});
    const downloaded=page.waitForEvent('download');await downloadButton.click();
    const file=await downloaded;assert.equal(await file.failure(),null);assert(file.suggestedFilename().endsWith('.csv'));
    assert.deepEqual(violations,[]);
    // An independent opaque-origin document must not embed the Store.
    const external=await ctx.newPage();
    try{
      const blocked=external.waitForEvent('console',{predicate:message=>/frame-ancestors|X-Frame-Options/iu.test(message.text()),timeout:30_000});
      await external.setContent('<iframe src="'+origin+'/"></iframe>');
      await blocked;
      assert(!external.frames().some(f=>f.url()===origin+'/'));
    }finally{await external.close();}
    console.log('Actual HTTPS PDF iframe, CSV download, Store CSP violations zero, foreign iframe blocked and Store CORS denied: PASS');
    const owed=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:ids.warehouseId,customerId:ids.customerId,
      expectedTotalVnd:'100000',cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,confirmed:true,lines:[line]});
    assert(owed.id);
    const pendingCod=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:ids.warehouseId,customerId:ids.customerId,
      recipient:'Người nhận mẫu chưa đối soát',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line]});
    let pendingVersion=1;for(const to of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'])await post('/shipments/'+pendingCod.id+'/transitions',{requestId:randomUUID(),expectedVersion:pendingVersion++,confirmed:true,to});
    console.log('Generated one synthetic receivable and unsettled COD for read-only guide screenshots.');
   }
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
