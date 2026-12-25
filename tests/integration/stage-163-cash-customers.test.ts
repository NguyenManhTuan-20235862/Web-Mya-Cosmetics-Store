import {knownCustomerDebt,customerDebtSummarySet} from '../../apps/server/src/modules/parties/customer-ledger-query.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {up as indexesUp,down as indexesDown} from '../../apps/server/migrations/109-customer-cash-directory-indexes.js';

const schema='stage163_cash_customers_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,storage:Storage,app:Awaited<ReturnType<typeof createApp>>;
let owner:Awaited<ReturnType<typeof account>>,other:Awaited<ReturnType<typeof account>>,staff:Awaited<ReturnType<typeof account>>;
let warehouse:string,cash:string,unit:string,product:string;
async function account(role:'ADMIN'|'STAFF',name:string){
 const {id}=await db.insertInto('users').values({role,issuer:'fixture',subject:randomUUID(),display_name:name}).returning('id').executeTakeFirstOrThrow();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
 return {id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'POST'|'PUT',url:string,payload?:object,actor=owner)=>app.inject({method,url:'/api/v1'+url,headers:{cookie:actor.cookie,origin},...(payload&&{payload})});
async function json(method:'GET'|'POST'|'PUT',path:string,payload?:object,status=200,actor=owner){const r=await call(method,path,payload,actor);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();}
const search=(body:object,actor=owner)=>json('POST','/customers/search',body,200,actor);
const itemIds=(body:{items:{id:string}[]})=>body.items.map(r=>r.id);
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated fixture DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage163-cash-customer-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
 owner=await account('ADMIN','Owner');other=await account('STAFF','Former creator');staff=await account('STAFF','Staff');
 warehouse=(await db.insertInto('warehouses').values({code:'S163CC',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
 cash=(await json('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture cash',note:''},201)).id;
 unit=(await db.insertInto('units').values({name:'Fixture Unit',normalized_name:'fixture unit'}).returning('id').executeTakeFirstOrThrow()).id;
 product=(await db.insertInto('products').values({sku:'S163CC-01',name:'Fixture product',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:20,unitCost:'2000'}]));
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

it('cash creator history, own stars, effective note, full filtered totals and selected/filtered exports preserve header KPIs',async()=>{
 const draft={accountId:cash,direction:'receipt',amountVnd:'100',note:'Batch original',counterparty:'Fixture',confirmed:true};
 const create=(note:string,actor=owner)=>json('POST','/cashbook/vouchers',{...draft,note,requestId:randomUUID()},201,actor);
 const a=await create('Batch original'),c=await create('Batch voided');
 await grant([...invoiceRights,'invoice.create','invoice.payment.collect'],other);
 const historicalCustomer=await createCustomer('OTHER-CASH-CUSTOMER',undefined,other.id,false);
 const invoice=await json('POST','/pos/checkout',sale(historicalCustomer,'10000',false),200,other);
 const b=await db.selectFrom('cashbook_cash_entries').select(['id','code']).where('invoice_id','=',invoice.id).executeTakeFirstOrThrow();
 await json('POST','/cashbook/vouchers/'+c.id+'/void',{requestId:randomUUID(),reason:'Fixture reversal',confirmed:true});
 await db.insertInto('sales_document_metadata').values({directory:'CASHBOOK',document_id:a.id,note:'=FORMULA fixture',version:1,updated_at:new Date()}).execute();
 await sql`insert into sales_list_stars(user_id,directory,document_id) values (${owner.id},'CASHBOOK',${a.id}),(${other.id},'CASHBOOK',${b.id})`.execute(db);
 expect((await call('GET','/cashbook/vouchers?starred=true',undefined,other)).statusCode).toBe(403);
 await db.updateTable('users').set({active:false}).where('id','=',other.id).execute();
 const base=await json('GET','/cashbook/vouchers');expect(base.totals).toMatchObject({balanceVnd:'10100'});
 // 169.1: status filters the same persisted cancellation projection used in list/export;
 // a reversal leg is listed with its cancelled original, never alone among posted vouchers.
 expect(base.defaultCashAccountId).toBe(cash);
 const posted=await json('GET','/cashbook/vouchers?accountId='+cash+'&status=POSTED');
 const voided=await json('GET','/cashbook/vouchers?accountId='+cash+'&status=CANCELLED');
 const scoped=await json('GET','/cashbook/vouchers?accountId='+cash);
 expect(itemIds(posted).sort()).toEqual([a.id,b.id].sort());expect(posted.items.every((row:{cancelled:boolean})=>!row.cancelled)).toBe(true);
 expect(voided.items).toHaveLength(2);expect(itemIds(voided)).toContain(c.id);expect(voided.items.map((row:{sourceKind:string})=>row.sourceKind)).toContain('REVERSAL');expect(voided.filteredTotals).toEqual({receivedVnd:'0',paidVnd:'0',netVnd:'0'});
 expect(posted.totals).toEqual(scoped.totals);expect(voided.totals).toEqual(scoped.totals);
 expect(posted.filteredTotals).toEqual(scoped.filteredTotals);
 const cancelledExport=await call('POST','/cashbook/vouchers/export',{scope:'filtered',format:'csv',filters:{accountId:cash,status:'CANCELLED'}});
 expect(cancelledExport.statusCode).toBe(200);expect(cancelledExport.body).toContain(c.code);expect(cancelledExport.body).toContain('Phiếu đảo');expect(cancelledExport.body).not.toContain(a.code);
 expect((await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[a.id],filters:{status:'CANCELLED'}})).statusCode).toBe(409);
 expect((await call('GET','/cashbook/vouchers?status=invalid')).statusCode).toBe(422);
 expect((await call('GET','/cashbook/vouchers?status=POSTED',undefined,staff)).statusCode).toBe(403);
 const filtered=await json('GET','/cashbook/vouchers?creatorIds='+owner.id+'&creatorIds='+other.id+'&pageSize=1');
 expect(filtered.total).toBe(4);expect(filtered.items).toHaveLength(1);expect(filtered.filteredTotals).toMatchObject({receivedVnd:'10100',paidVnd:'0',netVnd:'10100'});expect(filtered.totals).toEqual(base.totals);
 expect(filtered.creators).toContainEqual({id:other.id,name:'Former creator',active:false});
 const inactive=await json('GET','/cashbook/vouchers?creatorIds='+other.id);expect(itemIds(inactive)).toEqual([b.id]);expect(inactive.totals).toEqual(base.totals);expect(inactive.items[0]).toMatchObject({createdBy:other.id,starred:false});
 const starred=await json('GET','/cashbook/vouchers?starred=true&note=FORMULA');expect(itemIds(starred)).toEqual([a.id]);expect(starred.totals).toEqual(base.totals);
 expect(starred.items[0]).toMatchObject({note:'=FORMULA fixture',metadataVersion:1,starred:true});
 expect((await json('GET','/cashbook/vouchers?note=Batch%20original')).total).toBe(0);
 expect(itemIds(await json('GET','/cashbook/vouchers?q='+a.code+'&note=FORMULA'))).toEqual([a.id]);
 expect(itemIds(await json('GET','/cashbook/vouchers?q='+b.code+'&note=FORMULA'))).toEqual([]);
 expect((await db.selectFrom('cashbook_cash_entries').select('note').where('id','=',a.id).executeTakeFirstOrThrow()).note).toBe('Batch original');
 const filters={creatorIds:[owner.id,other.id],starred:true,note:'FORMULA'};
 const csv=await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[a.id],filters});expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain(a.code);expect(csv.body).not.toContain(b.code);expect(csv.body).toContain("'=FORMULA fixture");
 const xlsx=await call('POST','/cashbook/vouchers/export',{scope:'filtered',format:'xlsx',filters});expect(xlsx.statusCode).toBe(200);expect(xlsx.rawPayload.subarray(0,2).toString()).toBe('PK');
 expect((await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[a.id,b.id],filters})).statusCode).toBe(409);
 expect((await call('GET','/cashbook/vouchers?starred=true',undefined,staff)).statusCode).toBe(403);
 expect((await call('POST','/cashbook/vouchers/export',{scope:'filtered',format:'csv',filters},staff)).statusCode).toBe(403);
 await db.updateTable('sales_document_metadata').set({note:null,version:2}).where('directory','=','CASHBOOK').where('document_id','=',a.id).execute();
 expect((await json('GET','/cashbook/vouchers/'+a.id)).note).toBeNull();expect((await json('GET','/cashbook/vouchers?note=FORMULA')).total).toBe(0);
 expect((await json('GET','/cashbook/vouchers')).totals).toEqual(base.totals);
});

const createCustomer=async(code:string,email?:string,creator=owner.id,verified=true,openingVnd='0')=>{
 const {id}=await db.insertInto('customers').values({code,name:'Fixture '+code,email:email??null,created_by:creator}).returning('id').executeTakeFirstOrThrow();
 if(verified)await sql`insert into customer_debt_opening_balances(customer_id,amount_vnd,source_reference,as_of,imported_by) values (${id},${openingVnd},'Synthetic verified balance',now(),${owner.id})`.execute(db);
 return id;
};
const sale=(customerId:string,cashTenderVnd:string,allowReceivable:boolean,quantity=1)=>({requestId:randomUUID(),warehouseId:warehouse,customerId,expectedTotalVnd:String(10000*quantity),cashTenderVnd,bankVnd:'0',...(allowReceivable?{allowReceivable:true}:{}),confirmed:true,lines:[{productId:product,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
async function grant(rights:string[],account=staff){const path='/users/'+account.id+'/permissions';const {version}=await json('GET',path);await json('PUT',path,{version,permissions:rights});}
const invoiceRights=['customer.view','product.view','product.saleprice.view','invoice.view','finance.revenue.view'];

it('customer invoice/email/creator/star and signed debt filters use the same authorized facts for search/export, a missing opening balance is flagged and never hides debt',async()=>{
 const positive=await createCustomer('CC-POS','sample+pos@fixture.invalid');
 const negative=await createCustomer('CC-NEG','sample+neg@fixture.invalid');
 const zero=await createCustomer('CC-ZERO',undefined,other.id);
 const unknown=await createCustomer('CC-UNKNOWN',undefined,owner.id,false);
 const exactPositive=await createCustomer('CC-EXACT-POSITIVE',undefined,owner.id,true,'100000');
 const pos=await json('POST','/pos/checkout',sale(positive,'0',true));
 const paid=await json('POST','/pos/checkout',sale(negative,'100000',false,10));
 const line=(await json('GET','/invoices/'+paid.id)).lines[0].id;
 await json('POST','/sales-returns',{invoiceId:paid.id,requestId:randomUUID(),expectedValueVnd:'100000',confirmedSellable:true,reason:'Fixture return',lines:[{invoiceLineId:line,quantity:10}]});
 const delivered=await json('POST','/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:positive,confirmed:true,recipient:'Fixture',phone:'0901000110',address:'Fixture address',shippingVnd:'2000',expectedTotalVnd:'12000',lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
 expect((await json('GET','/customers/'+positive+'/debt')).ledgerBalanceVnd).toBe('22000');
 expect((await json('GET','/customers/'+negative+'/debt')).ledgerBalanceVnd).toBe('-100000');
 const selected=await search({q:'CC-',debtMinVnd:'-100000',debtMaxVnd:'22000',pageSize:10});
 expect(new Set(itemIds(selected))).toEqual(new Set([positive,negative,zero,unknown]));
 expect(selected.items).toContainEqual(expect.objectContaining({id:positive,debtVnd:'22000',debtOpeningVerified:true,email:'sample+pos@fixture.invalid'}));
 const unknownRow=(await search({q:'CC-UNKNOWN'})).items[0];expect(unknownRow).toMatchObject({id:unknown,debtVnd:'0',debtOpeningVerified:false});
 expect(itemIds(await search({q:'CC-',debtMinVnd:'0',debtMaxVnd:'0'})).sort()).toEqual([zero,unknown].sort());
 expect(itemIds(await search({debtMinVnd:'-100000',debtMaxVnd:'-100000'}))).toEqual([negative]);
 expect(itemIds(await search({debtMinVnd:'22000',debtMaxVnd:'22000'}))).toEqual([positive]);
 expect(itemIds(await search({debtMinVnd:'22001'}))).toEqual([exactPositive]);
 expect(new Set(itemIds(await search({q:'CC-',debtMinVnd:'-100000',debtMaxVnd:'0'})))).toEqual(new Set([negative,zero,unknown]));
 // Created in Store, no imported opening balance: the list must agree with the customer's ledger.
 const owing=await createCustomer('CC-NEW-OWING',undefined,owner.id,false);await json('POST','/pos/checkout',sale(owing,'0',true));
 expect((await json('GET','/customers/'+owing+'/debt')).ledgerBalanceVnd).toBe('10000');
 expect((await search({debtMinVnd:'1',debtMaxVnd:'10000'})).items).toMatchObject([{id:owing,debtVnd:'10000',debtOpeningVerified:false}]);
 expect((await call('POST','/customers/search',{debtMinVnd:'oops',debtMaxVnd:'0'})).statusCode).toBe(422);
 expect((await call('POST','/customers/search',{debtMinVnd:'1',debtMaxVnd:'0'})).statusCode).toBe(422);
 for(const code of [pos.code,delivered.invoiceCode])expect(itemIds(await search({invoiceCode:code}))).toEqual([positive]);
 expect(itemIds(await search({email:'SAMPLE+POS@FIXTURE.INVALID'}))).toEqual([positive]);
 expect(itemIds(await search({invoiceCode:pos.code,email:'sample+pos@fixture.invalid'}))).toEqual([positive]);
 expect(itemIds(await search({invoiceCode:pos.code,email:'sample+neg@fixture.invalid'}))).toEqual([]);
 expect(itemIds(await search({q:'CC-',creatorIds:[other.id]}))).toEqual([zero]);expect((await search({})).creators).toContainEqual({id:other.id,name:'Former creator',active:false});
 await sql`insert into sales_list_stars(user_id,directory,document_id) values (${owner.id},'CUSTOMER',${positive}),(${staff.id},'CUSTOMER',${negative})`.execute(db);
 expect(itemIds(await search({starred:true}))).toEqual([positive]);
 const filters={debtMinVnd:'22000',debtMaxVnd:'22000',invoiceCode:pos.code,starred:true};
 const csv=await call('POST','/customers/export',{scope:'filtered',format:'csv',filters});expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain('CC-POS');expect(csv.body).not.toMatch(/CC-NEG|fixture.invalid|22000/);
 const file=await call('POST','/customers/export',{scope:'selected',format:'xlsx',ids:[positive],filters});expect(file.statusCode).toBe(200);expect(file.rawPayload.subarray(0,2).toString()).toBe('PK');
 expect((await call('POST','/customers/export',{scope:'selected',format:'xlsx',ids:[negative],filters})).statusCode).toBe(409);
 await grant(['customer.view','customer.export']);
 expect(itemIds(await search({starred:true},staff))).toEqual([negative]);
 const basic=(await search({q:'CC-POS'},staff)).items[0];expect(basic).not.toHaveProperty('email');expect(basic).not.toHaveProperty('debtVnd');
 for(const filter of [{email:'sample+pos'},{invoiceCode:pos.code},{debtMinVnd:'0'}]){
   expect((await call('POST','/customers/search',filter,staff)).statusCode).toBe(403);
   expect((await call('POST','/customers/export',{scope:'filtered',format:'csv',filters:filter},staff)).statusCode).toBe(403);
 }
 await grant([...invoiceRights,'customer.export','customer.sensitive.view','invoice.create','invoice.payment.collect']);
 expect(itemIds(await search({email:'sample+pos'},staff))).toEqual([positive]);
 expect(itemIds(await search({invoiceCode:pos.code},staff))).toEqual([]);expect(itemIds(await search({invoiceCode:delivered.invoiceCode},staff))).toEqual([]);
 const mine=await json('POST','/pos/checkout',sale(zero,'10000',false),200,staff);expect(itemIds(await search({invoiceCode:mine.code},staff))).toEqual([zero]);
 await grant([...invoiceRights,'invoice.view.others','customer.export']);
 expect(itemIds(await search({invoiceCode:pos.code},staff))).toEqual([positive]);expect(itemIds(await search({invoiceCode:delivered.invoiceCode},staff))).toEqual([]);
 expect((await call('POST','/customers/search',{email:'sample+pos'},staff)).statusCode).toBe(403);
 expect((await call('POST','/customers/search',{debtMinVnd:'0'},staff)).statusCode).toBe(403);
});


it('directory indexes have reversible DDL and PostgreSQL chooses the debt source index for a selective real query',async()=>{
 const indexNames=['delivery_invoices_customer_time','customer_debt_adjustments_customer_time','cashbook_entries_creator_time','customers_creator_time'];
 const indexes=async()=> (await sql<{indexname:string}>`select indexname from pg_indexes where schemaname=${schema} and indexname=any(${indexNames}::text[])`.execute(db)).rows.map(r=>r.indexname).sort();
 expect(await indexes()).toEqual([...indexNames].sort());
 await indexesDown(db);expect(await indexes()).toEqual([]);await indexesUp(db);expect(await indexes()).toEqual([...indexNames].sort());
 // Synthetic distribution only: many unrelated adjustment sources, one requested customer.
 // EXPLAIN uses the actual planner, without forcing index scans.
 await db.transaction().execute(async trx=>{
  await sql`insert into customers(code,name,created_by) select 'PLAN-'||g,'Synthetic planner fixture',${owner.id} from generate_series(1,500) g`.execute(trx);
  await sql`insert into customer_debt_adjustments(customer_id,amount_vnd,reason,actor_id,posted_at)
    select c.id,1,'Synthetic planner fixture',${owner.id},now() from customers c cross join generate_series(1,20) g where c.code like 'PLAN-%'`.execute(trx);
  await sql`analyze customer_debt_adjustments`.execute(trx);
  const row=await trx.selectFrom('customers').select('id').where('code','=','PLAN-1').executeTakeFirstOrThrow();
  const plan=await sql`explain(analyze,format json) select sum(amount_vnd) from customer_debt_adjustments where customer_id=${row.id}`.execute(trx);
  expect(JSON.stringify(plan.rows)).toContain('customer_debt_adjustments_customer_time');
 });
});

it('broad grouped debt range and export match every scalar proof, distinguish invalid source from zero, and preserve Staff denial',async()=>{
  const broken=await createCustomer('CC-BROKEN-164',undefined,owner.id,true);
  // A deliberately unbalanced legacy fixture: invoice exists, but no tender/payment
  // or receivable evidence. Its amount must never become known debt or zero.
  await db.insertInto('sales_pos_invoices').values({warehouse_id:warehouse,cash_account_id:null,
    created_by:owner.id,request_id:randomUUID(),input_hash:'legacy-unbalanced',code:'LEGACY-164-BROKEN',
    total_vnd:'10000',completed_at:new Date(),customer_id:broken,customer_snapshot:JSON.stringify({id:broken,code:'CC-BROKEN-164',name:'Fixture broken'})}).execute();
  const result=await db.transaction().execute(async trx=>{
    await sql`set local jit=off`.execute(trx);
    return sql<{id:string;code:string;scalar:string|null;grouped:string|null}>`
      select c.id,c.code,(${knownCustomerDebt(sql`c.id`)})::text scalar,d.debt grouped from customers c
      join (${customerDebtSummarySet()}) d on d.id=c.id order by c.id
    `.execute(trx);
  });
  expect(result.rows.length).toBeGreaterThan(500);
  expect(result.rows.every(r=>r.scalar===r.grouped)).toBe(true);
  expect(result.rows.find(r=>r.id===broken)).toMatchObject({scalar:null,grouped:null});
  expect(result.rows.find(r=>r.code==='CC-POS')?.grouped).toBe('22000');
  expect(result.rows.find(r=>r.code==='CC-NEG')?.grouped).toBe('-100000');
  expect(result.rows.find(r=>r.code==='CC-UNKNOWN')?.grouped).toBe('0');
  // The unbalanced invoice has a raw ledger sum in this range, but must
  // still be excluded by the candidate-restricted proof.
  const positiveRange=await search({debtMinVnd:'10000',pageSize:100});
  const positiveIds=result.rows.filter(row=>row.scalar!==null&&BigInt(row.scalar)>=10000n).map(row=>row.id);
  expect(positiveRange.total).toBe(positiveIds.length);
  expect(itemIds(positiveRange).sort()).toEqual(positiveIds.sort());
  expect(itemIds(positiveRange)).not.toContain(broken);
  const filters={debtMinVnd:'0',debtMaxVnd:'20'};
  const expected=result.rows.filter(row=>row.scalar!==null&&BigInt(row.scalar)>=0n&&BigInt(row.scalar)<=20n);
  const page=await search({...filters,pageSize:10,page:20});
  expect(page.total).toBe(expected.length);
  const expectedById=new Map(expected.map(row=>[row.id,row.scalar]));
  expect(page.items.every((row:{id:string;debtVnd:string})=>expectedById.get(row.id)===row.debtVnd)).toBe(true);
  const csv=await call('POST','/customers/export',{scope:'filtered',format:'csv',filters});
  expect(csv.statusCode,csv.body).toBe(200);expect(csv.body.trimEnd().split(/\r?\n/u)).toHaveLength(expected.length+1);
  expect(csv.body).not.toContain('CC-BROKEN-164');expect(csv.body).toContain('CC-UNKNOWN');
  expect((await call('POST','/customers/search',filters,staff)).statusCode).toBe(403);
  expect((await call('POST','/customers/export',{scope:'filtered',format:'csv',filters},staff)).statusCode).toBe(403);
});
