// Only the generated synthetic trial project and test DB are accepted. Never point at existing customer trial data.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const dir=resolve('node_modules/.160compose-fixture'),env=parseEnv(readFileSync(resolve(dir,'trial.env'),'utf8')),project=readFileSync(resolve(dir,'project'),'utf8').trim();
if(!/^mya160compose[a-f0-9]{8}$/u.test(project)||env.TRIAL_DB_NAME!=='mya_160compose_test')throw Error('Only isolated trial compose fixture');
const dc=['compose','--project-name',project,'--env-file',resolve(dir,'trial.env'),'-f','infra/trial/compose.yaml','-f',resolve(dir,'override.json')];
const result=spawnSync('docker',[...dc,'exec','-T','postgres','psql','-U','trial','-d',env.TRIAL_DB_NAME,'-tAc',`select json_build_object('productId',(select id from products where sku='TRIAL-002'),'unitId',(select base_unit_id from products where sku='TRIAL-002'),'warehouseId',(select id from warehouses where active),'customerId',(select id from customers where code='TRIAL-KH1'),'supplierId',(select id from suppliers limit 1),'bankId',(select id from cashbook_cash_accounts where kind='BANK' and active))`],{encoding:'utf8',windowsHide:true});
if(result.status!==0)throw Error('Fixture source IDs query failed');const ids=JSON.parse(result.stdout.trim());
const origin='https://mya-trial.localhost:53160';
const require=createRequire(resolve('apps/server/package.json'));
const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP mya-trial.localhost 127.0.0.1,MAP mya-identity.localhost 127.0.0.1']});
try{
 for(const [role,password] of [['ADMIN',env.TRIAL_ADMIN_PASSWORD],['STAFF',env.TRIAL_STAFF_PASSWORD]]){
  const ctx=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   const page=await ctx.newPage();await page.goto(origin+'/auth/login',{timeout:90000});await page.locator('#username').fill(role==='ADMIN'?'trial-admin':'trial-staff');await page.locator('#password').fill(password);await page.locator('#kc-login').click();
   await page.waitForURL(origin+'/',{timeout:90000});
   await page.getByText('Bản dùng thử, dữ liệu mẫu',{exact:true}).waitFor({timeout:60000});
   const session=await page.evaluate(async()=>{const r=await fetch('/api/v1/session');return {status:r.status,body:await r.json()};});assert.equal(session.status,200);const data=session.body;assert.equal(data.role,role);assert.equal(data.trialMode,true);
   assert(data.enabledModules.includes('sales'));assert(data.enabledModules.includes('goods'));const cookie=(await ctx.cookies(origin)).find(c=>c.name==='mya_session');assert(cookie?.secure&&cookie.httpOnly);
   console.log('Actual Docker HTTPS web/Keycloak '+role+' secure login and trial banner: PASS');
   if(role!=='ADMIN')continue;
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
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
