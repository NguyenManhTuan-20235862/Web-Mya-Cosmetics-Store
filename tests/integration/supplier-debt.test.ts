import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {createPurchaseReturnDraft} from '../../apps/server/src/modules/receiving/purchase-return-draft.js';
import {postPurchaseReturn} from '../../apps/server/src/modules/purchase-returns/return-post.js';
import {previewWorkspaceReceipt} from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrations} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postWorkspaceReceipt} from '../../apps/server/src/modules/receiving/receipt-workspace-post.js';
import {createManualVoucher} from '../../apps/server/src/modules/cashbook/workflow.js';
import type {Config} from '../../apps/server/src/platform/config.js';
const namespace='supplier_debt_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let supplier:string,actor:string,fund:string,bank:string,warehouse:string,product:string,unit:string,adminCookie:string,staffCookie:string;
const origin='http://localhost:5173';
async function login(role:'ADMIN'|'STAFF'){
 const u=await db.insertInto('users').values({issuer:'test',subject:randomUUID(),role,display_name:role}).returning('id').executeTakeFirstOrThrow();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:u.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 if(role==='STAFF')await db.insertInto('user_permissions').values({user_id:u.id,permission_code:'supplier.view'}).execute();
 return {id:u.id,cookie:'mya_session='+token};
}
async function receipt(code:string,workspace:boolean,paidVnd?:string,cashAccountId?:string){
 const row=await db.insertInto('purchase_receipts').values({code,status:'DRAFT',warehouse_id:warehouse,supplier_id:supplier,supplier_name:'NCC',note:'',created_by:actor,completed_at:null,workspace}).returning('id').executeTakeFirstOrThrow();
 const line=await db.insertInto('purchase_receipt_lines').values({receipt_id:row.id,product_id:product,sku_snapshot:'DEBT-SKU',name_snapshot:'SKU',quantity:1,unit_price_minor:'100',unit_id:unit,unit_name:'Cái',position:1}).returning('id').executeTakeFirstOrThrow();
 if(workspace)await postWorkspaceReceipt(db,row.id,{id:actor,editOthers:true,viewOthers:true,pay:true,bank:true},{expectedVersion:1,operationId:randomUUID(),...(paidVnd?{paidVnd,cashAccountId}: {})});
 else{
  await db.transaction().execute(trx=>postStock(trx,{kind:'RECEIPT',warehouseId:warehouse,documentId:row.id},[{lineId:line.id,productId:product,quantityBase:1,netAmountVnd:'100'}]));
  await db.updateTable('purchase_receipts').set({status:'COMPLETED',completed_at:new Date('2025-01-01')}).where('id','=',row.id).execute();
  await db.insertInto('documents').values({receipt_id:row.id,status:'PENDING',snapshot:JSON.stringify({totalMinor:'100'}),object_key:null,sha256:null}).execute();
 }
 return row.id;
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL??'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated test database allowed');
 root=makeDb(url.href);await root.schema.createSchema(namespace).execute();url.searchParams.set('options','-c search_path='+namespace);db=makeDb(url.href);
 for(const [name,m] of Object.entries(migrations)){if(name==='067_supplier_debt_ledger')break;await db.transaction().execute(trx=>m.up(trx as unknown as Parameters<typeof m.up>[0]));}
 const admin=await login('ADMIN');actor=admin.id;adminCookie=admin.cookie;staffCookie=(await login('STAFF')).cookie;
 supplier=(await db.insertInto('suppliers').values({name:'NCC thử'}).returning('id').executeTakeFirstOrThrow()).id;
 warehouse=(await db.insertInto('warehouses').values({code:'DEBT',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow()).id;
 unit=(await db.insertInto('units').values({name:'Cái',normalized_name:'cái'}).returning('id').executeTakeFirstOrThrow()).id;
 product=(await db.insertInto('products').values({sku:'DEBT-SKU',name:'SKU',base_unit_id:unit}).returning('id').executeTakeFirstOrThrow()).id;
 fund=(await sql<{id:string}>`insert into cashbook_cash_accounts(warehouse_id,name) values(${warehouse},'Quỹ tiền mặt') returning id`.execute(db)).rows[0]!.id;
 bank=(await sql<{id:string}>`insert into cashbook_cash_accounts(kind,name,bank_code,bank_number,holder) values('BANK','Quỹ bank','VCB','00001','Test') returning id`.execute(db)).rows[0]!.id;
 const old=await receipt('PN-LEGACY',false);
 const before=await db.selectFrom('documents').select('snapshot').where('receipt_id','=',old).executeTakeFirstOrThrow();
 const stock=await db.selectFrom('stock_balances').selectAll().execute();expect(stock).toMatchObject([{product_id:product,on_hand:1}]);
 for(const [name,m] of Object.entries(migrations)){if(name<'067_supplier_debt_ledger')continue;await db.transaction().execute(trx=>m.up(trx as unknown as Parameters<typeof m.up>[0]));}
 expect(await db.selectFrom('documents').select('snapshot').where('receipt_id','=',old).executeTakeFirstOrThrow()).toEqual(before);
 expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual(stock);
 await receipt('PN-NEW',true);
 for(const accountId of [fund,bank])await createManualVoucher(db,actor,{requestId:randomUUID(),confirmed:true,amountVnd:'1000',note:'Fixture',accountId,direction:'receipt',counterparty:'Fixture'});
 const env:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:'http://localhost/test',OIDC_CLIENT_ID:'test',OIDC_CLIENT_SECRET:'test',S3_REGION:'us-east-1',S3_BUCKET:'unused-debt',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(env);app=await createApp(env,db,storage);await app.init();
});
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(namespace).ifExists().cascade().execute();await root.destroy();}});
const url=()=>'/api/v1/suppliers/'+supplier+'/debt';
const get=(path=url(),cookie=adminCookie)=>app.inject({method:'GET',url:path,headers:{cookie}});
const post=(body:object,cookie=adminCookie)=>app.inject({method:'POST',url:url(),payload:body,headers:{cookie,origin}});
it('shows legacy purchase amount but never invents old debt or verified opening; enforces Admin',async()=>{
 const r=await get();expect(r.statusCode,r.body).toBe(200);expect(r.json()).toMatchObject({debtVnd:'100',grossVnd:'200',openingVerified:false,legacyUnverified:true});
 expect((await get(url(),staffCookie)).statusCode).toBe(403);
 expect((await get(url(),'' )).statusCode).toBe(401);
 const finance=await get('/api/v1/supplier-finance?pageSize=1&from=2025-01-01&to=2025-01-31');
 expect(finance.statusCode,finance.body).toBe(200);expect(finance.json().totals).toMatchObject({grossVnd:'100',debtVnd:'100'});
});
it('SUP-AC18: finance column order, period-consistent CSV, permissions and finance toggles do not change ledger', async()=>{
 const prefs='/api/v1/supplier-list-columns', files='/api/v1/suppliers/export';
 const save=(columns:string[],cookie=adminCookie)=>app.inject({method:'PUT',url:prefs,payload:{columns},headers:{cookie,origin}});
 const before=await db.selectFrom('supplier_debt_ledger').selectAll().execute();
 const filtered={from:'2025-01-01',to:'2025-01-31'};
 expect((await get(prefs)).json().columns).toEqual(expect.arrayContaining(['grossVnd','netVnd','debtVnd']));
 expect((await save(['debtVnd','name','grossVnd'])).json()).toEqual({columns:['debtVnd','name','grossVnd']});
 expect((await get(prefs)).json()).toEqual({columns:['debtVnd','name','grossVnd']});
 expect((await save(['debtVnd'],staffCookie)).statusCode).toBe(403);
 const exported=await app.inject({method:'POST',url:files,payload:{format:'csv',scope:'selected',ids:[supplier],filters:filtered},headers:{cookie:adminCookie,origin}});
 expect(exported.statusCode,exported.body).toBe(200);
 expect(exported.body).toContain('"Nợ ghi nhận","Tên nhà cung cấp","Tổng mua"');
 expect(exported.body).toContain('100,"NCC thử",100');
 expect((await get('/api/v1/supplier-finance?from=2025-01-01&to=2025-01-31')).json().totals).toMatchObject({grossVnd:'100',netVnd:'100',debtVnd:'100'});
 expect((await save(['name','netVnd'])).json()).toEqual({columns:['name','netVnd']});
 expect(await db.selectFrom('supplier_debt_ledger').selectAll().execute()).toEqual(before);
});
it('SUP-AC23–32: partial and full cash/bank payment, no replay or overpayment, adjustments and discount, filtered balance',async()=>{
 const input={kind:'PAYMENT',amountVnd:'30',expectedDebtVnd:'100',accountId:fund,requestId:randomUUID(),reason:'Trả nợ',confirmed:true};
 const r=await post(input);expect(r.statusCode,r.body).toBe(200);expect(r.json().balanceVnd).toBe('70');
 expect((await post(input)).json()).toEqual(r.json());
 expect((await post({...input,amountVnd:'31'})).statusCode).toBe(409);
 expect((await post({...input,requestId:randomUUID(),amountVnd:'71',expectedDebtVnd:'70'})).statusCode).toBe(422);
 expect((await post({...input,requestId:randomUUID(),expectedDebtVnd:'100'})).statusCode).toBe(409);
 expect((await post({...input,requestId:randomUUID(),amountVnd:'0',expectedDebtVnd:'70'})).statusCode).toBe(422);
 expect((await post({...input,requestId:randomUUID(),amountVnd:'-1',expectedDebtVnd:'70'})).statusCode).toBe(422);
 const adj={kind:'ADJUSTMENT',amountVnd:'5',expectedDebtVnd:'70',reason:'Bổ sung',confirmed:true,requestId:randomUUID(),direction:'increase'};
 expect((await post({...adj,reason:''})).statusCode).toBe(422);expect((await post({...adj,confirmed:false})).statusCode).toBe(422);
 expect((await post(adj)).json().balanceVnd).toBe('75');
 expect((await post({...adj,amountVnd:'3',expectedDebtVnd:'75',direction:'decrease',requestId:randomUUID()})).json().balanceVnd).toBe('72');
 const disc={kind:'DISCOUNT',amountVnd:'1',expectedDebtVnd:'72',reason:'Chiết khấu',confirmed:true,requestId:randomUUID()};
 expect((await post(disc)).json().balanceVnd).toBe('71');
 expect((await post({...disc,amountVnd:'72',expectedDebtVnd:'71',requestId:randomUUID()})).statusCode).toBe(422);
 expect((await post({...input,amountVnd:'71',expectedDebtVnd:'71',accountId:bank,requestId:randomUUID()})).json().balanceVnd).toBe('0');
 const balance=await get(url()+'?kind=PAYMENT');expect(balance.json().items.map((x:{balanceVnd:string})=>x.balanceVnd)).toEqual(['0','70']);
 const ledger=await sql<{n:number;amount:string}>`select count(*)::int n,sum(amount_vnd)::text amount from supplier_debt_ledger where supplier_id=${supplier}`.execute(db);expect(ledger.rows[0]).toEqual({n:6,amount:'0'});
 const vouchers=await sql<{n:number;amount:string}>`select count(*)::int n,sum(amount_vnd)::text amount from cashbook_cash_entries where entry_kind='SUPPLIER_PAYMENT'`.execute(db);expect(vouchers.rows[0]).toEqual({n:2,amount:'-101'});
});
it('149.3: unpaid, partial and full bank receipts then purchase return and referenced manual refund reconcile',async()=>{
 const owner={id:actor,role:'ADMIN' as const};
 for(const paid of [0,30,100]){
  const id=await receipt('PN-REFUND-'+paid,true,paid?String(paid):undefined,paid?bank:undefined);
  const line=await db.selectFrom('purchase_receipt_lines').select('id').where('receipt_id','=',id).executeTakeFirstOrThrow();
  expect((await get()).json().debtVnd).toBe(String(100-paid));
  const draft=await createPurchaseReturnDraft(db,owner,{requestId:randomUUID(),receiptId:id,note:'',lines:[{receiptLineId:line.id,quantity:1,note:''}]});
  await postPurchaseReturn(db,owner,draft.id,{expectedVersion:draft.version,operationId:randomUUID()});
  expect((await get()).json().debtVnd).toBe(String(-paid));
  if(!paid)continue;
  const refund={kind:'REFUND',amountVnd:String(paid),expectedDebtVnd:String(-paid),purchaseReturnId:draft.id,accountId:bank,reason:'NCC hoàn tiền',confirmed:true,requestId:randomUUID()};
  expect((await post({...refund,purchaseReturnId:randomUUID()})).statusCode).toBe(422);
  expect((await post({...refund,amountVnd:String(paid+1)})).statusCode).toBe(422);
  const result=await post(refund);expect(result.statusCode,result.body).toBe(200);expect(result.json().balanceVnd).toBe('0');
  expect((await post(refund)).json()).toEqual(result.json());
  expect((await post({...refund,expectedDebtVnd:'0',requestId:randomUUID()})).statusCode).toBe(422);
 }
 const vouchers=await sql<{n:number;amount:string}>`select count(*)::int n,sum(amount_vnd)::text amount from cashbook_cash_entries where entry_kind='SUPPLIER_REFUND'`.execute(db);
 expect(vouchers.rows[0]).toEqual({n:2,amount:'130'});
 const balance=await sql<{amount:string}>`select sum(amount_vnd)::text amount from cashbook_cash_entries where account_id=${bank}`.execute(db);
 expect(balance.rows[0]!.amount).toBe('929');
});
it('bank preview only in fixture, refuses depleted bank atomically',async()=>{
 const id=await receipt('PN-BANK-CHECK',false);
 // Legacy fixture stays untouched; new draft on the same supplier demonstrates insufficient bank.
 const draft=await db.insertInto('purchase_receipts').values({code:'PN-BANK-DRAFT',status:'DRAFT',warehouse_id:warehouse,supplier_id:supplier,supplier_name:'NCC',note:'',created_by:actor,completed_at:null,workspace:true}).returning('id').executeTakeFirstOrThrow();
 await db.insertInto('purchase_receipt_lines').values({receipt_id:draft.id,product_id:product,sku_snapshot:'DEBT-SKU',name_snapshot:'SKU',quantity:1,unit_price_minor:'100',unit_id:unit,unit_name:'Cái',position:1}).execute();
 const scope={id:actor,editOthers:true,viewOthers:true,pay:true};
 expect((await previewWorkspaceReceipt(db,draft.id,scope,1)).cashAccounts).not.toContainEqual(expect.objectContaining({id:bank}));
 expect((await previewWorkspaceReceipt(db,draft.id,{...scope,bank:true},1)).cashAccounts).toContainEqual(expect.objectContaining({id:bank}));
 const empty=(await sql<{id:string}>`insert into cashbook_cash_accounts(kind,name,bank_code,bank_number,holder) values('BANK','Empty','VCB','00002','Test') returning id`.execute(db)).rows[0]!.id;
 await expect(postWorkspaceReceipt(db,draft.id,{...scope,bank:true},{expectedVersion:1,operationId:randomUUID(),paidVnd:'50',cashAccountId:empty})).rejects.toMatchObject({code:'RECEIPT_CASH_INSUFFICIENT'});
 expect(await db.selectFrom('purchase_receipts').select('status').where('id','=',draft.id).executeTakeFirstOrThrow()).toEqual({status:'DRAFT'});
 expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',draft.id).execute()).toEqual([]);
 expect(await db.selectFrom('documents').select('id').where('receipt_id','=',id).execute()).toHaveLength(1);
});


const cashVoid=(id:string,input:object,cookie=adminCookie)=>app.inject({method:'POST',url:'/api/v1/cashbook/vouchers/'+id+'/void',payload:input,headers:{cookie,origin}});
const supplierVoid=(operationId:string,input:object,cookie=adminCookie)=>app.inject({method:'POST',url:url()+'/'+operationId+'/void',payload:input,headers:{cookie,origin}});
const reversalInput=()=>({requestId:randomUUID(),confirmed:true,reason:'Ghi nhầm phiếu'});
it('151.4 source-only repayment reversal restores debt and exactly one cash voucher, blocks duplicate and erroneous direct cashbook void',async()=>{
 const {rows:[payment]}=await sql<{id:string;voucher:string}>`select o.id,c.id as voucher from supplier_debt_operations o join cashbook_cash_entries c on c.supplier_debt_operation_id=o.id
   where o.supplier_id=${supplier} and o.kind='PAYMENT' and o.amount_vnd=-30`.execute(db);
 const request=reversalInput();
 expect((await cashVoid(payment!.voucher,request)).json().code).toBe('CASH_SOURCE_ONLY');
 expect((await supplierVoid(payment!.id,request,staffCookie)).statusCode).toBe(403);
 const result=await supplierVoid(payment!.id,request);expect(result.statusCode,result.body).toBe(200);expect(result.json().amountVnd).toBe('30');
 expect((await supplierVoid(payment!.id,request)).json()).toEqual(result.json());
 expect((await supplierVoid(payment!.id,reversalInput())).statusCode).toBe(409);
 expect((await get()).json().debtVnd).toBe('30');
 const ledger=(await get(url()+'?kind=REVERSAL')).json();
 expect(ledger.items[0]).toMatchObject({amountVnd:'30',balanceVnd:'30',kind:'REVERSAL',voidable:false});
 expect((await get(url()+'?kind=PAYMENT')).json().items).toContainEqual(expect.objectContaining({id:payment!.id,cancelled:true,voidable:false}));
 const cash=await get('/api/v1/cashbook/vouchers/'+payment!.voucher);expect(cash.json()).toMatchObject({cancelled:true});
 expect((await get('/api/v1/cashbook/reconciliation')).json().checks.brokenReversals).toBe(0);
});
it('151.4 refund reversal from cashbook restores negative supplier debt, reopens return credit, preserves source and rolls back insufficient fund',async()=>{
 const {rows:[refund]}=await sql<{id:string;voucher:string;source:string}>`select o.id,c.id as voucher,o.purchase_return_id as source from supplier_debt_operations o
   join cashbook_cash_entries c on c.supplier_debt_operation_id=o.id where o.kind='REFUND' and o.amount_vnd=100`.execute(db);
 const before=await db.selectFrom('purchase_returns').selectAll().where('id','=',refund!.source).executeTakeFirstOrThrow();
 const {rows:[b]}=await sql<{amount:string}>`select sum(amount_vnd)::text as amount from cashbook_cash_entries where account_id=${bank}`.execute(db);
 await createManualVoucher(db,actor,{requestId:randomUUID(),confirmed:true,amountVnd:(BigInt(b!.amount)-10n).toString(),note:'Quỹ thử thiếu tiền',accountId:bank,direction:'expense',counterparty:'Fixture'});
 const request=reversalInput();
 expect((await cashVoid(refund!.voucher,request)).json().code).toBe('CASH_BALANCE_INSUFFICIENT');
 expect((await get()).json().debtVnd).toBe('30');
 expect((await get('/api/v1/cashbook/vouchers/'+refund!.voucher)).json().cancelled).toBe(false);
 await createManualVoucher(db,actor,{requestId:randomUUID(),confirmed:true,amountVnd:'100',note:'Bổ sung tiền thử',accountId:bank,direction:'receipt',counterparty:'Fixture'});
 const result=await cashVoid(refund!.voucher,request);expect(result.statusCode,result.body).toBe(200);expect(result.json().amountVnd).toBe('-100');
 expect((await cashVoid(refund!.voucher,request)).json()).toEqual(result.json());
 expect((await cashVoid(refund!.voucher,reversalInput())).statusCode).toBe(409);
 const state=(await get()).json();expect(state.debtVnd).toBe('-70');
 expect(state.refundSources).toContainEqual(expect.objectContaining({id:refund!.source,remainingVnd:'100'}));
 expect(await db.selectFrom('purchase_returns').selectAll().where('id','=',refund!.source).executeTakeFirstOrThrow()).toEqual(before);
 const check=await get('/api/v1/cashbook/reconciliation');expect(check.statusCode,check.body).toBe(200);expect(check.json().checks.brokenReversals).toBe(0);
});
it('DB rejects detached supplier reversal or direct modifications to original debt/cash',async()=>{
 const {rows:[source]}=await sql<{op:string;voucher:string}>`select o.id as op,c.id as voucher from supplier_debt_operations o join cashbook_cash_entries c on c.supplier_debt_operation_id=o.id
   where o.kind='PAYMENT' and o.amount_vnd=-71`.execute(db);
 await expect(sql`update supplier_debt_operations set reason='changed' where id=${source!.op}`.execute(db)).rejects.toMatchObject({code:'23514'});
 await expect(sql`update cashbook_cash_entries set note='changed' where id=${source!.voucher}`.execute(db)).rejects.toMatchObject({code:'23514'});
 await expect(sql`insert into supplier_debt_operations(supplier_id,code,kind,amount_vnd,actor_id,posted_at,reason,account_id,reverses_id)
   values(${supplier},'DETACHED','REVERSAL',71,${actor},now(),'detached',${bank},${source!.op})`.execute(db)).rejects.toMatchObject({code:'23514'});
 await expect(sql`insert into supplier_debt_operations(supplier_id,code,kind,amount_vnd,actor_id,posted_at,reason,account_id,reverses_id)
   values(${supplier},'WRONG','REVERSAL',70,${actor},now(),'wrong',${bank},${source!.op})`.execute(db)).rejects.toMatchObject({code:'23514'});
 // Simulate an integrated schema containing the customer source column, rolled back after the guard rejection.
 await expect(db.transaction().execute(async trx=>{
   await sql`alter table cashbook_cash_entries add column if not exists customer_debt_receipt_id uuid`.execute(trx);
   const op=randomUUID();
   await sql`insert into supplier_debt_operations(id,supplier_id,code,kind,amount_vnd,actor_id,posted_at,reason,account_id,reverses_id)
     values(${op},${supplier},'CROSS-SOURCE','REVERSAL',71,${actor},now(),'wrong source',${bank},${source!.op})`.execute(trx);
   await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,reverses_id,supplier_debt_operation_id,customer_debt_receipt_id)
     values(${bank},'CROSS-SOURCE',71,${actor},now(),'REVERSAL','Fixture','wrong source',${source!.voucher},${op},${randomUUID()})`.execute(trx);
 })).rejects.toMatchObject({code:'23514',message:'Supplier voucher cannot also link customer debt'});
 expect((await get()).json().debtVnd).toBe('-70');
});
it('bank catalogue is available before provisioning and only supports VietQR codes',async()=>{
 const accounts='/api/v1/cashbook/accounts';
 const before=(await get(accounts)).json().banks;
 expect(before).toEqual(expect.arrayContaining(['ACB','BIDV','VCB']));
 const input={requestId:randomUUID(),kind:'BANK',name:'Quỹ nội bộ',note:'',bankCode:'acb',bankNumber:'000111',holder:'Test',isDefault:false};
 const created=await app.inject({method:'POST',url:accounts,payload:input,headers:{cookie:adminCookie,origin}});
 expect(created.statusCode,created.body).toBe(201);
 const after=(await get(accounts)).json();
 expect(after.banks).toEqual(before);
 expect(after.accounts).toContainEqual(expect.objectContaining({id:created.json().id,bankCode:'ACB',bankNumber:'000111'}));
 expect((await app.inject({method:'POST',url:accounts,payload:{...input,requestId:randomUUID(),bankCode:'TESTCODE'},headers:{cookie:adminCookie,origin}})).statusCode).toBe(422);
});
