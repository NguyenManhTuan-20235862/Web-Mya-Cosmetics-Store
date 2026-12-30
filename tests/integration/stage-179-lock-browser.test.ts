import {createHash,randomUUID} from 'node:crypto';
import {spawn,type ChildProcess} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {chromium,expect as pwExpect,type Browser} from '@playwright/test';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

// Opt-in: real Chromium, Vite, Fastify, PostgreSQL. No request interception or shared trial DB.
const run=process.env.TEST_179_LOCK_BROWSER==='1';
const schema='stage179_lock_'+randomUUID().replaceAll('-','');
const origin='http://127.0.0.1:51979',apiPort=30979,token=randomUUID(),cutoff='2000-12-01';
const lockedMessage='Giao dịch thuộc kỳ đã khóa sổ. Không được sửa hoặc hủy chứng từ.';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,browser:Browser,vite:ChildProcess;
let cash:string,staffToken:string;
beforeAll(async()=>{
 if(!run)return;
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback *_test DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);
 await migrate(db,schema);
 const env:Config={NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:apiPort,
  ENABLED_MODULES:'goods,stocktake,sales,reports',DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',
  S3_REGION:'us-east-1',S3_BUCKET:'stage179-lock-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(env);app=await createApp(env,db,storage);await app.listen(apiPort,'127.0.0.1');
 for(const role of ['ADMIN','STAFF'] as const){
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role+' mẫu',role}).returning('id').executeTakeFirstOrThrow();
  const session=role==='ADMIN'?token:randomUUID();if(role==='STAFF')staffToken=session;
  await db.insertInto('sessions').values({token_hash:createHash('sha256').update(session).digest('hex'),user_id:id,expires_at:new Date(Date.now()+1200_000)}).execute();
 }
 const {id:warehouse}=await db.insertInto('warehouses').values({code:'LOCK179',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow();
 const res=await app.inject({method:'POST',url:'/api/v1/cashbook/accounts',headers:{origin,cookie:'mya_session='+token},payload:{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''}});
 expect(res.statusCode,res.body).toBe(201);cash=res.json().id;
 const actor=await db.selectFrom('users').select('id').where('role','=','ADMIN').executeTakeFirstOrThrow();
 const {id:unit}=await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow();
 const {id:product}=await db.insertInto('products').values({sku:'LOCK-179',name:'Son mẫu',base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow();
 const {id:customer}=await db.insertInto('customers').values({code:'KH-L179',name:'Khách mẫu',created_by:actor.id}).returning('id').executeTakeFirstOrThrow();
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'1000'}]));
 const sale=await app.inject({method:'POST',url:'/api/v1/pos/checkout',headers:{origin,cookie:'mya_session='+token},payload:{requestId:randomUUID(),confirmed:true,warehouseId:warehouse,customerId:customer,expectedTotalVnd:'20000',cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000'}]}});
 expect(sale.statusCode,sale.body).toBe(200);
 vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--configLoader','runner','--config','../../tests/fixtures/stage-179-lock-vite.config.ts'],{cwd:'apps/web',stdio:'inherit',windowsHide:true});
 let ready=false;for(const deadline=Date.now()+120_000;Date.now()<deadline;){if(vite.exitCode!==null)break;if(await fetch(origin+'/health/ready',{signal:AbortSignal.timeout(1000)}).then(r=>r.ok).catch(()=>false)){ready=true;break;}await sleep(250);}
 expect(ready,'fixture Vite/real API available').toBe(true);
 browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),headless:true});
},180000);
afterAll(async()=>{
 await browser?.close();if(vite&&vite.exitCode===null){const done=new Promise<void>(resolve=>vite.once('exit',()=>resolve()));vite.kill();await done;}
 await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const books=async()=>Promise.all(['cashbook_cash_entries','cashbook_voucher_accounting','sales_document_metadata','stock_movements','stock_balances','customer_debt_receipts','customer_debt_allocations','sales_pos_receivables','supplier_debt_operations','supplier_receipt_debt_entries','supplier_purchase_return_debt_entries'].map(table=>sql`select to_jsonb(t) from ${sql.table(table)} t order by to_jsonb(t)::text`.execute(db).then(result=>result.rows)));

it.skipIf(!run)('179.7 AC-SET-LOCK-01/04/08 real Admin confirmation, stale visible edit and posted cash voucher cancel rejected, no ledger delta',async()=>{
 const ctx=await browser.newContext({viewport:{width:1440,height:900}});await ctx.addCookies([{name:'mya_session',value:token,url:origin}]);
 const page=await ctx.newPage(),settings=await ctx.newPage();
 try{
  const staff=await browser.newContext();try{
   await staff.addCookies([{name:'mya_session',value:staffToken,url:origin}]);
   const denied=await staff.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin},data:{enabled:true,lockDate:cutoff,expectedVersion:1}});
   expect(denied.status()).toBe(403);
   const staffPage=await staff.newPage();await staffPage.goto(origin+'/settings/security');await pwExpect(staffPage).toHaveURL(/\/$/);await pwExpect(staffPage.getByRole('heading',{name:'Khóa sổ và bảo mật'})).toHaveCount(0);
  }finally{await staff.close();}
  const call=(path:string,data:object)=>ctx.request.post(origin+'/api/v1'+path,{headers:{origin},data});
  const created=await call('/cashbook/vouchers',{requestId:randomUUID(),confirmed:true,accountId:cash,direction:'receipt',amountVnd:'100000',note:'Phiếu mẫu',counterparty:'Khách mẫu'});
  expect(created.status(),await created.text()).toBe(201);const voucher=await created.json();
  await sql`update cashbook_cash_entries set posted_at='2000-11-30T16:59:59Z'::timestamptz where id=${voucher.id}`.execute(db);
  await page.goto(origin+'/cashbook?id='+voucher.id);await pwExpect(page.getByRole('heading',{name:'Phiếu thu '+voucher.code})).toBeVisible();
  await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();
  const editor=page.getByRole('dialog',{name:/^Sửa phiếu thu/i}),edit=editor.getByLabel('Hạch toán kết quả kinh doanh');await pwExpect(edit).toBeChecked();await edit.uncheck();
  const save=editor.getByRole('button',{name:'Lưu',exact:true});await pwExpect(save).toBeEnabled(); // Form open while unlocked.
  await settings.goto(origin+'/settings/security');
  const toggle=settings.getByLabel('Bật khóa sổ'),date=settings.getByLabel('Ngày khóa'),lock=settings.getByRole('button',{name:'Lưu khóa sổ'});
  await toggle.check();await pwExpect(lock).toBeDisabled();await pwExpect(date).toHaveAttribute('max',new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
  await date.fill('9999-12-31');await pwExpect(lock).toBeDisabled();
  const invalid=await ctx.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin},data:{enabled:true,lockDate:'9999-12-31',expectedVersion:1}});
  expect(invalid.status()).toBe(422);
  const noDate=await ctx.request.patch(origin+'/api/v1/settings/period-lock',{headers:{origin},data:{enabled:true,lockDate:null,expectedVersion:1}});
  expect(noDate.status()).toBe(422);
  await date.fill(cutoff);await lock.click();
  const confirm=settings.getByRole('dialog',{name:'Khóa chứng từ trước ngày 01/12/2000?'});await pwExpect(confirm).toBeVisible();
  await pwExpect(confirm).toContainText('kể cả Admin');
  const current=()=>ctx.request.get(origin+'/api/v1/settings/period-lock').then(r=>r.json());
  expect(await current()).toEqual({enabled:false,lockDate:null,version:1});
  await confirm.getByRole('button',{name:'Khóa sổ',exact:true}).click();
  await pwExpect(settings.getByText('Khóa trước ngày 01/12/2000',{exact:true})).toBeVisible();
  expect(await current()).toEqual({enabled:true,lockDate:cutoff,version:2});
  const before=await books();expect(before[0]!.length).toBeGreaterThan(0);expect(before[3]!.length).toBeGreaterThan(0);expect(before[7]!.length).toBeGreaterThan(0);
  const rejected=page.waitForResponse(r=>r.url().endsWith('/accounting')&&r.request().method()==='PATCH');await save.click();
  const response=await rejected;expect(response.status()).toBe(409);expect(await response.json()).toMatchObject({code:'PERIOD_LOCKED'});
  await pwExpect(editor.getByRole('alert').filter({hasText:lockedMessage})).toBeVisible();expect(await books()).toEqual(before);
  await edit.check();await editor.getByRole('button',{name:'Bỏ qua',exact:true}).click();await pwExpect(editor).toHaveCount(0);
  // Same Admin, original committed document. Real cancellation POST must reject.
  await page.getByRole('button',{name:'Hủy',exact:true}).click();const voiding=page.getByRole('dialog',{name:'Hủy phiếu',exact:true});
  await voiding.getByLabel('Lý do hủy').fill('Hủy chứng từ mẫu đã khóa');
  const cancellation=page.waitForResponse(r=>r.url().endsWith('/void')&&r.request().method()==='POST');
  await voiding.getByRole('button',{name:'Đồng ý hủy'}).click();const cancel=await cancellation;
  expect(cancel.status()).toBe(409);expect(await cancel.json()).toMatchObject({code:'PERIOD_LOCKED'});
  await pwExpect(voiding.getByRole('alert').filter({hasText:lockedMessage})).toBeVisible();expect(await books()).toEqual(before);
  // Retry with same idempotency request key; no side effects or duplicate reversal.
  const retry=await ctx.request.post(cancel.url(),{headers:{origin},data:cancel.request().postDataJSON()});expect(retry.status()).toBe(409);
  expect(await books()).toEqual(before);
  await page.reload();await pwExpect(page.getByRole('heading',{name:'Phiếu thu '+voucher.code})).toBeVisible();await pwExpect(page.getByText('Có hạch toán',{exact:true})).toBeVisible();
  expect(await books()).toEqual(before);
 }finally{await ctx.close();}
},120000);
