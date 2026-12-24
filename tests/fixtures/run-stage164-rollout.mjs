// Rehearse incremental module rollout and rollback only on the generated trial fixture.
// Run after the security/screenshot workflow finishes; no business mutation.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';

const dir=resolve('node_modules/.164security-fixture'),envFile=resolve(dir,'trial.env'),override=resolve(dir,'override.json');
const project=readFileSync(resolve(dir,'project'),'utf8').trim(),env=parseEnv(readFileSync(envFile,'utf8'));
const origin='https://mya-trial-164.localhost:53163',dbName='mya_164security_test';
if(!/^mya164security[a-f0-9]{8}$/u.test(project)||env.TRIAL_DB_NAME!==dbName||env.TRIAL_STORE_ORIGIN!==origin||
   env.TRIAL_HTTPS_BIND!=='127.0.0.1'||env.TRIAL_HTTPS_PORT!=='53163'||env.TRIAL_IDENTITY_ORIGIN!=='https://mya-identity-164.localhost:53163')
  throw Error('Refusing non-disposable trial');
const images=JSON.parse(readFileSync(override,'utf8'));
if(Object.keys(images).join()!=='services'||Object.keys(images.services).sort().join()!=='api,migrate,provision,seed,web,worker'||
   Object.entries(images.services).some(([name,value])=>JSON.stringify(value)!==JSON.stringify({image:'mya164-security-'+(name==='worker'?'worker':name==='web'?'web':'api')+':local'})))
  throw Error('Refusing unexpected fixture override');
const dc=['compose','--project-name',project,'--env-file',envFile,'-f','infra/trial/compose.yaml','-f',override];
const toggle=resolve(dir,'module-rehearsal.json');
if(existsSync(toggle))throw Error('Rehearsal override exists; inspect prior run first');
const docker=(args,title)=>{
  const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,stdio:'pipe',timeout:120000});
  if(r.status!==0)throw Error(title+' failed (detail suppressed)');
  return r.stdout.trim();
};
const sql=q=>docker([...dc,'exec','-T','postgres','psql','-U','trial','-d',dbName,'-tAc',q],'Sample DB query');
const postgres=docker([...dc,'ps','-q','postgres'],'Trial PostgreSQL identity');
if(!postgres||docker(['inspect','-f','{{index .Config.Labels "com.docker.compose.project"}}',postgres],'Trial project label')!==project)
  throw Error('Refusing non-trial database');
if(sql("select state from trial_fixture_marker where singleton")!=='READY')throw Error('Not READY synthetic trial');
const proof=()=>JSON.parse(sql("select json_build_object('sku',(select count(*) from products),'stock',(select coalesce(sum(on_hand),0) from stock_balances),'movements',(select count(*) from stock_movements),'bookings',(select count(*) from bookings),'POS',(select count(*) from sales_pos_invoices),'delivery',(select count(*) from delivery_invoices),'debt',(select coalesce(sum(remaining_vnd),0)::text from customer_pos_debt_remaining),'cash',(select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries),'cashEntries',(select count(*) from cashbook_cash_entries),'originOrders',(select count(*) from origin_order_mappings))"));
const before=proof(),begin=performance.now(),require=createRequire(resolve('apps/server/package.json'));
const {chromium}=require('playwright'),browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP mya-trial-164.localhost 127.0.0.1,MAP mya-identity-164.localhost 127.0.0.1']});
const ctx=await browser.newContext({ignoreHTTPSErrors:true}); // isolated internal trial CA; no OS trust change.
let changed=false,page,step='login';
const all=['goods','stocktake','sales','reports'];
const paths=['/api/v1/product-catalog','/api/v1/stocktakes','/api/v1/bookings','/api/v1/reports/filter-options','/api/v1/settings/origin'];
// Chromium resolves the private .localhost domains. APIRequestContext uses Node DNS
// on Windows and may print session cookies on request errors, so do not use it.
const get=(path,noCookie=false)=>page.evaluate(async({path,noCookie})=>{
  const response=await fetch(path,{credentials:noCookie?'omit':'same-origin',signal:AbortSignal.timeout(5000)});
  const modules=path==='/api/v1/session'&&response.ok?(await response.json()).enabledModules:undefined;
  if(path!=='/api/v1/session')await response.body?.cancel();
  return {status:response.status,modules};
},{path,noCookie});
async function ready(){
  for(let i=0;i<90;i++){
    try{if((await get('/health/ready')).status===200)return;}catch{/* container recreation */}
    await sleep(1000);
  }
  throw Error('Trial API readiness timeout');
}
async function check(modules,machineEnabled){
  await ready();
  const session=await get('/api/v1/session');assert.equal(session.status,200);
  assert.deepEqual(session.modules,modules);
  for(const [i,path] of paths.entries()){
    const module=[...all,'origin'][i],r=await get(path);
    assert.equal(r.status,modules.includes(module)?200:404,'Module '+module+' route visibility mismatch');
  }
  const machine=await get('/api/v1/integration/origin/catalog',true);
  assert.equal(machine.status,machineEnabled?401:modules.includes('origin')?503:404,'Machine API must require flag and auth');
  assert.deepEqual(proof(),before,'Read-only rollout changed business proof');
  console.log('Trial modules '+(modules.join(',')||'(off)')+', machine flag '+(machineEnabled?'on':'off')+': PASS');
}
async function setModules(modules,machine=false){
  step='modules '+(modules.join(',')||'(off)');
  const environment={ENABLED_MODULES:modules.join(','),...(machine?{ORIGIN_INTEGRATION_ENABLED:'1'}:{})};
  writeFileSync(toggle,JSON.stringify({services:{api:{environment},worker:{environment}}}),{mode:0o600});
  changed=true;
  docker([...dc,'-f',toggle,'config','--quiet'],'Compose override check');
  docker([...dc,'-f',toggle,'up','-d','--no-deps','--force-recreate','api','worker'],'Sample app recreation');
  await check(modules,machine);
}
try{
  page=await ctx.newPage();
  await page.goto(origin+'/auth/login',{timeout:90000});await page.locator('#username').fill('trial-admin');
  await page.locator('#password').fill(env.TRIAL_ADMIN_PASSWORD);await page.locator('#kc-login').click();
  await page.waitForURL(origin+'/',{timeout:90000});
  await check(all,false);
  await setModules([]);
  for(let n=1;n<=all.length;n++)await setModules(all.slice(0,n));
  await setModules([...all,'origin']);
  await setModules([...all,'origin'],true); // no real Origin or client; auth must remain denied.
  await setModules([]); // fail-closed rollback rehearsal.
}catch(error){
  // No Playwright URL, cookies, headers or body in logs. Assertion messages use only status/module/proof.
  throw Error('Trial rollout '+step+' failed: '+(error?.name==='AssertionError'?error.message:error?.name??'Unknown'));
}finally{
  try{
    if(changed){
      docker([...dc,'up','-d','--no-deps','--force-recreate','api','worker'],'Restore original trial module config');
      await check(all,false);
      if(existsSync(toggle))unlinkSync(toggle);
    }
  }finally{await ctx.close();await browser.close();}
}
console.log('Sample-only module activation/rollback + exact business proof: PASS '+Math.round(performance.now()-begin)+'ms. Same images; previous-image rollback not tested.');
