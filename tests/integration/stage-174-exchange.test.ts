import {renderPrintHtml,renderPrintPdf} from '../../apps/server/src/modules/documents/print-pdf.js';
import {reconcileCashbook} from '../../apps/server/src/modules/cashbook/reconciliation.js';
import {salesSummary} from '../../apps/server/src/modules/dashboard/revenue.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage174_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5298';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,warehouse:string,unit:string,customer:string,cookie:string,cash:string;
const call=(method:'GET'|'POST'|'PATCH'|'DELETE',url:string,payload?:object)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin},...(payload&&{payload})});
async function get(url:string){const r=await call('GET',url);expect(r.statusCode,r.body).toBe(200);return r.json();}
async function post(url:string,payload:object,status=200){const r=await call('POST',url,payload);expect(r.statusCode,r.body).toBe(status);return r.json();}
beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test');
  root=makeDb(u.href);await root.schema.createSchema(schema).execute();
  u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3198,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage174-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin mẫu',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
  cookie='mya_session='+token;
  warehouse=(await db.insertInto('warehouses').values({code:'R174',name:'Kho kiểm thử'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-174-R',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,name:string,price='10000',categoryId:string|null=null){
  const id=(await db.insertInto('products').values({sku:code,name,base_unit_id:unit,sale_price_vnd:price,category_id:categoryId}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:20,unitCost:'1000'}]));
  return id;
}
const sale=(productId:string,quantity:number,price:string,total:string,extra:object={})=>post('/pos/checkout',{
  requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,
  lines:[{productId,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:price}],...extra});
const returnItem=(invoiceId:string,invoiceLineId:string,quantity:number,value:string)=>post('/sales-returns',{
  requestId:randomUUID(),invoiceId,expectedValueVnd:value,confirmedSellable:true,reason:'Hàng mẫu nguyên vẹn',lines:[{invoiceLineId,quantity}]});
const report=(mode:string,extra:object={})=>{
  const day=Date.now()+7*3600000;
  return post('/reports/snapshots',{report:mode,from:new Date(day-86400000).toISOString().slice(0,10),to:new Date(day).toISOString().slice(0,10),...extra},201);
};

it.each([
  ['350000','150000','200000','150000','50000','0'],
  ['500000','0','200000','200000','0','100000'],
  ['500000','0','300000','300000','0','0'],
  ['0','300000','200000','0','200000','0'],
])('174.2 atomic exchange: old paid %s',async(paid,offset,newValue,credit,additional,refund)=>{
  const prefix=randomUUID().slice(0,8).toUpperCase();
  const oldProduct=await sku(prefix+'-OLD','Old sample','100000');
  const newProduct=await sku(prefix+'-NEW','New sample','100000');
  const invoice=await sale(oldProduct,5,'100000','500000',{cashTenderVnd:paid,...(paid!=='500000'&&{allowReceivable:true})});
  const detail=await get('/invoices/'+invoice.id);
  const body={requestId:randomUUID(),sourceKind:'POS',invoiceId:invoice.id,expectedValueVnd:'300000',expectedDebtOffsetVnd:offset,
    expectedCreditVnd:credit,expectedNewTotalVnd:newValue,cashTenderVnd:additional,bankVnd:'0',
    ...(refund!=='0'&&{refundAccountId:cash}),reason:'Exchange test',confirmed:true,
    lines:[{invoiceLineId:detail.lines[0].id,quantity:3,sellable:true}],
    newLines:[{productId:newProduct,unitId:unit,quantity:Number(newValue)/100000,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
  const first=await post('/sales-returns/exchange',body);
  expect(first).toMatchObject({returnValueVnd:'300000',debtOffsetVnd:offset,creditVnd:credit,additionalVnd:additional,refundDueVnd:refund});
  expect(await post('/sales-returns/exchange',body)).toEqual(first);
  expect((await call('POST','/sales-returns/exchange',{...body,reason:'Different reason'})).statusCode).toBe(409);
  const newInvoice=await get('/invoices/'+first.invoiceId);
  expect(newInvoice.totalVnd).toBe(newValue);
  expect(newInvoice).toMatchObject({paidVnd:additional,receivableVnd:'0',exchangeCreditVnd:credit});
  const snapshots=await db.selectFrom('print_documents').select(['snapshot','kind']).where('source_id','in',[first.invoiceId,first.returnId]).where('format','=','A4').execute();
  expect(snapshots.some(x=>x.kind==='POS_INVOICE'&&JSON.stringify(x.snapshot).includes(first.returnCode))).toBe(true);
  expect(snapshots.some(x=>x.kind==='SALES_RETURN'&&JSON.stringify(x.snapshot).includes(first.invoiceCode))).toBe(true);
  const result=await sql<{total:string;entries:number}>`select coalesce(sum(amount_vnd),0)::text total,count(*)::int entries from cashbook_cash_entries where invoice_id=${first.invoiceId} or return_id=${first.returnId}`.execute(db);
  expect(result.rows[0]).toEqual({total:String(BigInt(additional)-BigInt(refund)),entries:Number(additional!=='0')+Number(refund!=='0')});
  const rows=await db.selectFrom('stock_balances').select(['product_id','on_hand']).where('product_id','in',[oldProduct,newProduct]).execute();
  expect(rows.find(r=>r.product_id===oldProduct)?.on_hand).toBe(18);
  expect(rows.find(r=>r.product_id===newProduct)?.on_hand).toBe(20-Number(newValue)/100000);
},120000);

it('174.2 concurrent return allowance and atomic rollback; chained receipt provenance and damaged no stock',async()=>{
  const prefix=randomUUID().slice(0,8).toUpperCase(),a=await sku(prefix+'-OLD','Old sample','100000'),b=await sku(prefix+'-NEW','New sample','100000');
  const original=await sale(a,5,'100000','500000');
  const detail=await get('/invoices/'+original.id);
  const body={requestId:randomUUID(),sourceKind:'POS',invoiceId:original.id,expectedValueVnd:'300000',expectedDebtOffsetVnd:'0',
    expectedCreditVnd:'300000',expectedNewTotalVnd:'300000',cashTenderVnd:'0',bankVnd:'0',reason:'Exchange test',confirmed:true,
    lines:[{invoiceLineId:detail.lines[0].id,quantity:3,sellable:true}],
    newLines:[{productId:b,unitId:unit,quantity:3,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
  const bad=await call('POST','/sales-returns/exchange',{...body,newLines:[{...body.newLines[0],quantity:30}],expectedNewTotalVnd:'3000000',cashTenderVnd:'2700000'});
  expect(bad.statusCode).toBe(409);
  const secondActor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Staff second',role:'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;
  for(const permission_code of ['invoice.view','invoice.view.others','product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.create','invoice.payment.collect','sales_return.view','sales_return.create'])await db.insertInto('user_permissions').values({user_id:secondActor,permission_code}).execute();
  const secondToken=randomUUID();await db.insertInto('sessions').values({user_id:secondActor,token_hash:createHash('sha256').update(secondToken).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
  const pair=await Promise.all([call('POST','/sales-returns/exchange',body),app.inject({method:'POST',url:'/api/v1/sales-returns/exchange',headers:{cookie:'mya_session='+secondToken,origin},payload:{...body,requestId:randomUUID()}})]);
  expect(pair.map(r=>r.statusCode).sort()).toEqual([200,409]);
  const exchanged=pair.find(r=>r.statusCode===200)!.json();
  const next=await get('/invoices/'+exchanged.invoiceId);
  const damaged=await post('/sales-returns/exchange',{...body,requestId:randomUUID(),invoiceId:exchanged.invoiceId,expectedValueVnd:'200000',
    expectedCreditVnd:'100000',expectedNewTotalVnd:'100000',refundAccountId:cash,
    lines:[{invoiceLineId:next.lines[0].id,quantity:2,sellable:false}],
    newLines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}],reason:'Damaged item fixture'});
  expect(damaged.refundDueVnd).toBe('100000');
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',b).executeTakeFirstOrThrow()).on_hand).toBe(17);
  const old=await get('/invoices/'+damaged.invoiceId);
  const posted=await returnItem(damaged.invoiceId,old.lines[0].id,1,'100000');
  const options=await get('/sales-returns/'+posted.id+'/refund-options');
  expect(options.receipts).toHaveLength(1);
  expect(options.receipts[0].maxVnd).toBe('100000');
  await post('/sales-returns/'+posted.id+'/refunds',{requestId:randomUUID(),receiptId:options.receipts[0].receiptId,accountId:cash,amountVnd:'100000',reason:'Lineage refund test',confirmedDisbursed:true});
  expect((await get('/sales-returns/'+posted.id+'/refund-options')).remainingVnd).toBe('0');
},120000);

it('174.5 quick return validates price/reason, receives sellable units at current cost, damaged no stock, cash only once',async()=>{
  const product=await sku(randomUUID().slice(0,8).toUpperCase()+'-QUICK','Quick sample','100000');
  const body={requestId:randomUUID(),warehouseId:warehouse,accountId:cash,reason:'Quick return sample',confirmed:true,expectedValueVnd:'60000',
    lines:[{productId:product,unitId:unit,quantity:3,expectedFactor:1,unitRefundVnd:'20000',sellable:true}]};
  expect((await call('POST','/sales-returns/quick',{...body,reason:''})).statusCode).toBe(422);
  expect((await call('POST','/sales-returns/quick',{...body,lines:[{...body.lines[0],unitRefundVnd:undefined}]})).statusCode).toBe(422);
  const result=await post('/sales-returns/quick',body);
  expect(await post('/sales-returns/quick',body)).toEqual(result);
  const balance=await db.selectFrom('stock_balances').select(['on_hand','avg_cost']).where('product_id','=',product).executeTakeFirstOrThrow();
  expect(balance).toEqual({on_hand:23,avg_cost:'1000.000000'});
  const damaged=await post('/sales-returns/quick',{...body,requestId:randomUUID(),reason:'Damaged sample',lines:[{...body.lines[0],sellable:false}]});
  expect(damaged.id).not.toBe(result.id);
  expect(await db.selectFrom('stock_balances').select(['on_hand','avg_cost']).where('product_id','=',product).executeTakeFirstOrThrow()).toEqual(balance);
});

it('174.6 exact reports, real quỹ, reconciliation and damaged cost',async()=>{
  const sales=await report('SALES_TIME');
  const goods=await report('GOODS_SALES');
  const profit=await report('SALES_GROSS_PROFIT');
  const daily=await report('DAILY_SALES');
  const dailyGoods=await report('DAILY_GOODS');
  expect(sales.totalVnd).toBe('1880000');
  expect(goods.totalVnd).toBe(sales.totalVnd);
  expect(profit.totalVnd).toBe(sales.totalVnd);
  expect(daily.totalVnd).toBe(sales.totalVnd);
  expect(dailyGoods.totalVnd).toBe(sales.totalVnd);
  expect(profit.projection.stats).toContainEqual({label:'Giá vốn ròng (VND)',value:'19000.000000'});
  expect((await salesSummary(db,new Date(Date.now()+1000))).netVnd).toBe('1680000');
  const debt=await get('/customers/'+customer+'/debt');
  expect(debt).toMatchObject({ledgerBalanceVnd:'200000',receivableVnd:'200000'});
  const cashState=await reconcileCashbook(db);
  expect(cashState.ok,JSON.stringify(cashState.checks)).toBe(true);
  const list=await get('/sales-returns');
  const quick=list.items.find((r:{returnKind:string})=>r.returnKind==='QUICK_RETURN');
  expect(quick).toMatchObject({invoiceId:null,paidRefundVnd:'60000'});
  expect((await get('/sales-returns/'+quick.id)).lines).toHaveLength(1);
});
it('174.4 Staff only scoped return, cannot quick return or refund; Admin settles one PC',async()=>{
  const staffId=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Staff sample',role:'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID(),staffCookie='mya_session='+token;
  await db.insertInto('sessions').values({user_id:staffId,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  const staff=(method:'GET'|'POST',path:string,payload?:object)=>app.inject({method,url:'/api/v1'+path,headers:{cookie:staffCookie,origin},...(payload&&{payload})});
  expect((await staff('POST','/sales-returns/exchange',{})).statusCode).toBe(403);
  const permissions=['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.create','invoice.payment.collect','sales_return.view','sales_return.create'];
  for(const permission_code of permissions)await db.insertInto('user_permissions').values({user_id:staffId,permission_code}).execute();
  const prefix=randomUUID().slice(0,8).toUpperCase(),a=await sku(prefix+'-STAFF','Staff sample','100000');
  const foreign=await sale(a,1,'100000','100000');
  expect((await staff('GET','/sales-returns/exchange-source?sourceKind=POS&invoiceId='+foreign.id)).statusCode).toBe(404);
  const written=await staff('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'500000',cashTenderVnd:'500000',bankVnd:'0',confirmed:true,
    lines:[{productId:a,unitId:unit,quantity:5,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  expect(written.statusCode,written.body).toBe(200);
  const own=written.json(),detail=await get('/invoices/'+own.id);
  const body={requestId:randomUUID(),sourceKind:'POS',invoiceId:own.id,expectedValueVnd:'300000',expectedDebtOffsetVnd:'0',expectedCreditVnd:'200000',expectedNewTotalVnd:'200000',
    cashTenderVnd:'0',bankVnd:'0',confirmed:true,reason:'Staff sample return',lines:[{invoiceLineId:detail.lines[0].id,quantity:3,sellable:true}],
    newLines:[{productId:a,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
  expect((await staff('POST','/sales-returns/exchange',{...body,refundAccountId:cash})).statusCode).toBe(403);
  expect((await staff('POST','/sales-returns/quick',{})).statusCode).toBe(403);
  const quote=await staff('POST','/sales-returns/exchange-preview',{sourceKind:'POS',invoiceId:own.id,lines:body.lines,expectedValueVnd:'300000',expectedNewTotalVnd:'200000'});
  expect(quote.statusCode,quote.body).toBe(200);expect(quote.json()).toMatchObject({refundDueVnd:'100000',additionalVnd:'0'});
  const response=await staff('POST','/sales-returns/exchange',body);
  expect(response.statusCode,response.body).toBe(200);
  const result=response.json();
  expect(result.refundVoucherId).toBeNull();
  expect(await get('/sales-returns/'+result.returnId)).toMatchObject({pendingRefund:true,refundRemainingVnd:'100000'});
  expect((await staff('GET','/sales-returns/'+result.returnId)).json()).not.toHaveProperty('refundRemainingVnd');
  expect((await staff('POST','/sales-returns/exchanges/'+result.exchangeId+'/refund',{})).statusCode).toBe(403);
  const refund={requestId:randomUUID(),accountId:cash,reason:'Admin paid sample',confirmedDisbursed:true};
  const refundPath='/sales-returns/exchanges/'+result.exchangeId+'/refund';
  const paid=await post(refundPath,refund);
  expect(await post(refundPath,refund)).toEqual(paid);
  expect((await call('POST',refundPath,{...refund,requestId:randomUUID()})).statusCode).toBe(409);
  expect(await get('/sales-returns/'+result.returnId)).toMatchObject({pendingRefund:false,refundRemainingVnd:'0'});
  const second={...body,requestId:randomUUID(),expectedValueVnd:'200000',expectedCreditVnd:'200000',expectedNewTotalVnd:'300000',
    lines:[{...body.lines[0],quantity:2}],newLines:[{...body.newLines[0],quantity:3}]};
  expect((await staff('POST','/sales-returns/exchange',{...second,cashTenderVnd:'99999'})).statusCode).toBe(422);
  const deficit=await staff('POST','/sales-returns/exchange',{...second,cashTenderVnd:'100000'});
  expect(deficit.statusCode,deficit.body).toBe(200);
  expect(deficit.json()).toMatchObject({additionalVnd:'100000',refundDueVnd:'0'});
  const actual=await db.selectFrom('cashbook_cash_entries').select('amount_vnd').where('invoice_id','=',deficit.json().invoiceId).execute();
  expect(actual).toEqual([{amount_vnd:'100000'}]);
  // Staff may sell a clearance item below cost at the counter, so exchanging for it follows the same rule.
  const below=await sku(prefix+'-LOW','Below cost fixture','500');
  const latest=await get('/invoices/'+deficit.json().invoiceId);
  const cheap=await staff('POST','/sales-returns/exchange',{...body,requestId:randomUUID(),invoiceId:latest.id,expectedValueVnd:'100000',expectedCreditVnd:'500',expectedNewTotalVnd:'500',
    lines:[{invoiceLineId:latest.lines[0].id,quantity:1,sellable:true}],newLines:[{productId:below,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'500'}]});
  expect(cheap.statusCode,cheap.body).toBe(200);
  expect(cheap.json()).toMatchObject({creditVnd:'500',refundDueVnd:'99500',refundVoucherId:null});
},120000);

it('174.2 delivery exchange requires settled actual COD and returns from one verified source',async()=>{
  const bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'00123456',holder:'Fixture',name:'Bank sample',note:'',isDefault:true},201)).id;
  const prefix=randomUUID().slice(0,8).toUpperCase(),a=await sku(prefix+'-DEL','Delivery sample','100000');
  const shipment=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,recipient:'Fixture',phone:'0900000000',address:'Fixture',shippingVnd:'20000',expectedTotalVnd:'320000',confirmed:true,
    lines:[{productId:a,unitId:unit,quantity:3,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  for(const [state,version] of [['PICKING',1],['PICKED_UP',2],['IN_TRANSIT',3],['DELIVERED',4]] as const)
    await post('/shipments/'+shipment.id+'/transitions',{requestId:randomUUID(),to:state,expectedVersion:version,confirmed:true});
  const detail=await get('/shipments/'+shipment.id);
  const body={requestId:randomUUID(),sourceKind:'DELIVERY',invoiceId:shipment.invoiceId,expectedValueVnd:'200000',expectedDebtOffsetVnd:'0',expectedCreditVnd:'100000',
    expectedNewTotalVnd:'100000',cashTenderVnd:'0',bankVnd:'0',refundAccountId:bank,confirmed:true,reason:'Delivery exchange',lines:[{invoiceLineId:detail.lines[0].id,quantity:2,sellable:true}],
    newLines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
  expect((await call('POST','/sales-returns/exchange',body)).statusCode).toBe(409);
  await post('/delivery/cod',{rows:[{shipmentId:shipment.id,expectedVersion:5,netVnd:'320000',feeVnd:'0'}],reference:randomUUID(),requestId:randomUUID(),confirmed:true,accountId:bank});
  const result=await post('/sales-returns/exchange',body);
  expect(result).toMatchObject({creditVnd:'100000',additionalVnd:'0',refundDueVnd:'100000'});
  expect(await post('/sales-returns/exchange',body)).toEqual(result);
  const returned=await get('/sales-returns/'+result.returnId);
  expect(returned).toMatchObject({sourceKind:'DELIVERY',pendingRefund:false,paidRefundVnd:'100000',exchangeInvoiceId:result.invoiceId});
  expect((await reconcileCashbook(db)).ok).toBe(true);
  const options=await get('/shipments/'+shipment.id+'/sales-return-options');
  expect(options.returns.find((x:{id:string})=>x.id===result.returnId)).toMatchObject({exchangeId:result.exchangeId,pendingRefund:false});
  const before=await get('/customers/'+customer+'/debt');
  const quick=await post('/sales-returns/quick',{requestId:randomUUID(),warehouseId:warehouse,accountId:bank,reason:'Bank quick sample',confirmed:true,expectedValueVnd:'20000',
    lines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,unitRefundVnd:'20000',sellable:true}]});
  const voucher=await db.selectFrom('cashbook_cash_entries').select(['amount_vnd','account_id']).where('id','=',quick.voucherId).executeTakeFirstOrThrow();
  expect(voucher).toEqual({amount_vnd:'-20000',account_id:bank});
  expect((await get('/customers/'+customer+'/debt')).ledgerBalanceVnd).toBe(before.ledgerBalanceVnd);
},120000);

it('174.2 mixed real source allocations create exactly one refund voucher',async()=>{
  const bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'00123457',holder:'Fixture',name:'Bank sample 2',note:'',isDefault:false},201)).id;
  const a=await sku(randomUUID().slice(0,8).toUpperCase()+'-MIX','Mixed sample','100000');
  const invoice=await sale(a,5,'100000','500000',{cashTenderVnd:'250000',bankVnd:'250000',bankAccountId:bank});
  const detail=await get('/invoices/'+invoice.id);
  const result=await post('/sales-returns/exchange',{requestId:randomUUID(),sourceKind:'POS',invoiceId:invoice.id,expectedValueVnd:'500000',expectedDebtOffsetVnd:'0',
    expectedCreditVnd:'100000',expectedNewTotalVnd:'100000',cashTenderVnd:'0',bankVnd:'0',refundAccountId:cash,confirmed:true,reason:'Mixed source',
    lines:[{invoiceLineId:detail.lines[0].id,quantity:5,sellable:true}],newLines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  expect(result.refundDueVnd).toBe('400000');
  const legs=await db.selectFrom('sales_exchange_refund_sources').select(['amount_vnd']).where('voucher_id','=',result.refundVoucherId).execute();
  expect(legs.map(x=>x.amount_vnd).sort()).toEqual(['150000','250000']);
  const actual=await db.selectFrom('cashbook_cash_entries').select('amount_vnd').where('return_id','=',result.returnId).execute();
  expect(actual).toEqual([{amount_vnd:'-400000'}]);
});
it('174 migration: refuses rollback with actual exchange history and blocks receipt mutation',async()=>{
  const source=(await db.selectFrom('sales_exchange_credit_sources').selectAll().execute())[0]!;
  expect(source).toBeTruthy();
  await expect(sql`update cashbook_cash_entries set amount_vnd=amount_vnd+1 where id=${source.receipt_id}`.execute(db)).rejects.toThrow(/immutable/u);
  await expect(migrate(db,schema,'120_audit_client_ip')).rejects.toThrow(/history exists/u);
  expect((await db.selectFrom('sales_exchanges').select('id').execute()).length).toBeGreaterThan(0);
},120000);
it('174 AC-SRET-51: explicit exchange 759000 against 39000 gives exactly 720000 actual refund, no invented receipts',async()=>{
  const prefix=randomUUID().slice(0,8).toUpperCase(),a=await sku(prefix+'-759','Original sample','759000'),b=await sku(prefix+'-39','Replacement sample','39000');
  const original=await sale(a,1,'759000','759000');
  const detail=await get('/invoices/'+original.id);
  const result=await post('/sales-returns/exchange',{sourceKind:'POS',invoiceId:original.id,requestId:randomUUID(),expectedValueVnd:'759000',
    expectedDebtOffsetVnd:'0',expectedCreditVnd:'39000',expectedNewTotalVnd:'39000',cashTenderVnd:'0',bankVnd:'0',refundAccountId:cash,confirmed:true,reason:'AC-SRET-51 exchange sample',
    lines:[{invoiceLineId:detail.lines[0].id,quantity:1,sellable:true}],newLines:[{productId:b,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'39000'}]});
  expect(result).toMatchObject({returnValueVnd:'759000',creditVnd:'39000',refundDueVnd:'720000',additionalVnd:'0'});
  expect(await db.selectFrom('cashbook_cash_entries').select('amount_vnd').where('return_id','=',result.returnId).execute()).toEqual([{amount_vnd:'-720000'}]);
  expect(await db.selectFrom('cashbook_cash_entries').select('amount_vnd').where('invoice_id','=',result.invoiceId).execute()).toEqual([]);
});
it('174 DEC-174-003: ordinary damaged return reduces sale value without stock or cost reversal',async()=>{
  const a=await sku(randomUUID().slice(0,8).toUpperCase()+'-BAD','Damaged sample','100000');
  const invoice=await sale(a,2,'100000','200000');
  const detail=await get('/invoices/'+invoice.id);
  const body={requestId:randomUUID(),invoiceId:invoice.id,lines:[{invoiceLineId:detail.lines[0].id,quantity:1}],reason:'Damaged item sample',expectedValueVnd:'100000',confirmedSellable:false};
  expect((await call('POST','/sales-returns',body)).statusCode).toBe(422);
  const result=await post('/sales-returns',{...body,confirmedReceived:true});
  expect(result).toMatchObject({returnValueVnd:'100000',refundDueVnd:'100000'});
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',a).executeTakeFirstOrThrow()).on_hand).toBe(18);
  const options=await get('/invoices/'+invoice.id+'/sales-return-options');
  expect(options.lines[0].quantityRemaining).toBe(1);
  const profit=await report('SALES_GROSS_PROFIT',{customerId:customer});
  const matched=await get('/reports/snapshots/'+profit.id+'?find='+encodeURIComponent(result.code));
  expect(matched.rows.find((r:{id:string})=>r.id===result.id)).toMatchObject({amountVnd:'-100000',values:[null,null,'0.000000','-100000.000000',null]});
});
it('174.6 prints actual A4/K80 exchange pair and quick return with separated credit and real cash',async()=>{
  const exchanges=await db.selectFrom('sales_exchanges').select(['pos_return_id','new_invoice_id']).where('credit_vnd','=','150000').execute();
  const exchange=exchanges.find(x=>x.pos_return_id!==null)!;
  const invoice=await get('/invoices/'+exchange.new_invoice_id);
  const returned=await get('/sales-returns/'+exchange.pos_return_id);
  const quick=(await db.selectFrom('quick_sales_returns').select(['id','code']).where('return_value_vnd','=','60000').execute())[0]!;
  for(const format of ['A4','K80'] as const){
    for(const [kind,id,linked,label] of [['POS_INVOICE',invoice.id,returned.code,'Bù từ đổi hàng'],['SALES_RETURN',returned.id,invoice.code,'Bù hóa đơn mới'],['SALES_RETURN',quick.id,quick.code,'Tổng trả nhanh']] as const){
      const {snapshot}=await db.selectFrom('print_documents').select('snapshot').where('source_id','=',id).where('kind','=',kind).where('format','=',format).executeTakeFirstOrThrow();
      const html=renderPrintHtml(kind,format,snapshot);expect(html).toContain(linked);expect(html).toContain(label);
      const pdf=await renderPrintPdf(kind,format,snapshot);expect(Buffer.from(pdf).subarray(0,5).toString()).toBe('%PDF-');expect(pdf.byteLength).toBeGreaterThan(1000);
    }
  }
},120000);
it('175.5 thirteen revenue views and profit reconcile for exchange, damaged and quick returns',async()=>{
  const modes=['SALES_TIME','SALES_GROSS_PROFIT','GOODS_SALES','GOODS_PROFIT','DAILY_SALES','DAILY_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_GOODS','EMPLOYEE_SALES','SALES_EMPLOYEES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS'];
  const totals:Record<string,string>={};
  for(const mode of modes)totals[mode]=(await report(mode)).totalVnd;
  expect(totals).toEqual(Object.fromEntries(modes.map(mode=>[mode,totals.SALES_TIME])));
  // A quick return has no source invoice: walk-in customer, no seller.
  const walkIn=await report('CUSTOMER_SALES',{customerWalkIn:true});
  const quick=await db.selectFrom('quick_sales_returns').select(({fn})=>fn.sum<string>('return_value_vnd').as('total')).executeTakeFirstOrThrow();
  expect(walkIn.totalVnd).toBe('-'+quick.total);
  expect((await report('CUSTOMER_GOODS',{customerWalkIn:true})).totalVnd).toBe(walkIn.totalVnd);
  const seller=await report('EMPLOYEE_SALES'),alias=await report('SALES_EMPLOYEES');expect(alias.rows).toEqual(seller.rows);
  expect(alias.rows.find((r:{label:string})=>r.label==='Chưa xác định')?.values[1]).toBe(quick.total);
  const profit=await report('SALES_GROSS_PROFIT');
  for(const mode of ['GOODS_PROFIT','CUSTOMER_PROFIT','EMPLOYEE_PROFIT']){
    const compared=await report(mode);expect(compared.projection.stats.filter((s:{label:string})=>['Giá vốn ròng (VND)','Lợi nhuận gộp (VND)'].includes(s.label))).toEqual(profit.projection.stats.filter((s:{label:string})=>['Giá vốn ròng (VND)','Lợi nhuận gộp (VND)'].includes(s.label)));
  }
  const discount=await report('SALES_DISCOUNTS');expect(discount.totalVnd).toBe('0');
},120000);
it('174.3/5 return list keeps exchange links per page and the export names quick returns like the screen',async()=>{
  const list=await get('/sales-returns?pageSize=100');
  const links=await db.selectFrom('sales_exchanges as x').innerJoin('sales_pos_invoices as i','i.id','x.new_invoice_id').select(['x.id','x.pos_return_id','x.delivery_return_id','i.code']).execute();
  expect(links.length).toBeGreaterThan(5);
  for(const link of links)expect(list.items.find((r:{id:string})=>r.id===(link.pos_return_id??link.delivery_return_id))).toMatchObject({exchangeId:link.id,exchangeInvoiceCode:link.code});
  expect(list.items).toHaveLength(list.total);
  const first=await get('/sales-returns?pageSize=10'),second=await get('/sales-returns?pageSize=10&page=2');
  expect([...first.items,...second.items].map((r:{id:string})=>r.id)).toEqual(list.items.slice(0,20).map((r:{id:string})=>r.id));
  const file=await call('POST','/sales-returns/export',{format:'csv',scope:'filtered',filters:{}});
  expect(file.statusCode,file.body).toBe(200);
  const quick=list.items.filter((r:{returnKind:string})=>r.returnKind==='QUICK_RETURN');
  expect(quick.length).toBeGreaterThan(0);
  for(const row of quick)expect(file.body.split('\n').find(line=>line.includes(row.code))).toContain('"Trả nhanh"');
},120000);
