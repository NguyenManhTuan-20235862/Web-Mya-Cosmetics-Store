import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {zipEntry} from '../xlsx-zip-fixture.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage179_parties_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,admin:string,warehouse:string,chai:string,hop:string,cash:string;
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object)=>app.inject({method,url:'/api/v1'+path,headers:{cookie:admin,origin},...(payload&&{payload})});
async function post(path:string,payload:object,status=200){
  const r=await call('POST',path,payload);
  expect(r.statusCode,path+' '+r.body).toBe(status);
  return r.json();
}
async function get(path:string){
  const r=await call('GET',path);
  expect(r.statusCode,path+' '+r.body).toBe(200);
  return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3182,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage179-parties-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'stage172',subject:randomUUID(),display_name:'Admin báo cáo thử',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();admin='mya_session='+token;
  await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600_000)}).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'ST172',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  chai=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  hop=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;

  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt mẫu',note:''},201)).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',holder:'Mẫu',name:'Ngân hàng mẫu',note:'',isDefault:true},201);
},120000);
afterAll(async()=>{
  vi.useRealTimers();await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

async function sku(code:string,price:string,unitId:string,cost?:string){
  const id=(await db.insertInto('products').values({sku:code,name:code,base_unit_id:unitId,sale_price_vnd:price}).returning('id').executeTakeFirstOrThrow()).id;
  if(cost!==undefined)await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID(),postedAt:new Date('2024-01-01T00:00:00Z')},
    [{lineId:randomUUID(),productId:id,quantityBase:20,unitCost:cost}]));
  return id;
}
const line=(productId:string,unitId:string,price:string,quantity=1)=>({productId,unitId,quantity,expectedFactor:1,expectedUnitPriceVnd:price});

const report=(kind:string,from:string,to=from,extra:object={})=>post('/reports/snapshots',{report:kind,from,to,...extra},201);
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
async function returnSale(invoiceId:string,value:string,lines:{invoiceLineId:string;quantity:number}[]){
  return post('/sales-returns',{invoiceId,requestId:randomUUID(),expectedValueVnd:value,confirmedSellable:true,reason:'Hàng mẫu còn tốt',lines});
}




const day=today(),previous=new Date(Date.parse(day.slice(0,7)+'-01T00:00:00Z')-86400000).toISOString().slice(0,10);
const atDay=async<T>(d:string,f:()=>Promise<T>)=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(d+'T10:00:00+07:00'));
 try{return await f();}finally{vi.useRealTimers();}
};
const customer=async(code:string,name=code)=>(await db.insertInto('customers').values({code,name,created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
const checkout=(customerId:string|undefined,total:string,lines:ReturnType<typeof line>[],extra:object={})=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,lines,...extra});
const stats=(snap:{projection:{stats:{label:string;value:string}[]}})=>snap.projection.stats.map(x=>x.value);
let cReturn:string,cActive:string,cOther:string,cEmpty:string,cDebt:string,p:string;

it('179.3 customer return-only period: prior 500000, return 200000, inactive and no-event customers, historical cost and margin N/A',async()=>{
 cReturn=await customer('179-KH01','Same name');cActive=await customer('179-KH02','Same name');cOther=await customer('179-KH03');cEmpty=await customer('179-KH04');
 p=await sku('179-CUST','100000',chai,'40000');
 const old=await atDay(previous,()=>checkout(cReturn,'500000',[line(p,chai,'100000',5)]));

 const detail=await get('/invoices/'+old.id);
 await returnSale(old.id,'200000',[{invoiceLineId:detail.lines[0].id,quantity:2}]);
 await db.updateTable('customers').set({name:'Renamed customer',active:false}).where('id','=',cReturn).execute();
 await db.updateTable('products').set({sale_price_vnd:'150000'}).where('id','=',p).execute();
 const costReceipt=await receiptDraft(await supplierCreate('179 cost source'),[{productId:p,quantity:10,unitPriceMinor:'60000'}]);
 await receiptPost(costReceipt);
 expect((await db.selectFrom('stock_balances').select('avg_cost').where('product_id','=',p).executeTakeFirstOrThrow()).avg_cost).not.toBe('40000.000000');
 const period={customerId:cReturn};
 expect(await report('CUSTOMER_SALES',previous,previous,period)).toMatchObject({count:1,totalVnd:'500000',rows:[{source:{kind:"customer",id:cReturn},amountVnd:'500000',values:['500000','0']}]});
 expect(await report('CUSTOMER_SALES',day,day,period)).toMatchObject({count:1,totalVnd:'-200000',rows:[{source:{kind:"customer",id:cReturn},label:'Renamed customer',values:['0','200000']}]});
 const profit=await report('CUSTOMER_PROFIT',day,day,period);
 expect(profit).toMatchObject({totalVnd:'-200000',rows:[{source:{kind:"customer",id:cReturn},values:['0','200000','-80000.000000','-120000.000000',null]}]});
 expect(stats(profit)).toContain('N/A');
 expect(await report('CUSTOMER_SALES',day,day,{customerId:cEmpty})).toMatchObject({count:0,totalVnd:'0'});
 expect((await report('CUSTOMER_SALES',day,day)).rows).not.toContainEqual(expect.objectContaining({source:{kind:"customer",id:cEmpty}}));
 expect(await report('CUSTOMER_GOODS',day,day,period)).toMatchObject({count:1,totalVnd:'-200000',rows:[{code:'179-CUST',values:[expect.stringContaining('179-KH01'),'Chai','0','0','2','200000','-2']}]});
});
it('179.3 customer sales: distinct ID, renamed inactive history, multiple units, exact net quantities, walk-in bucket and sale-date basis',async()=>{
 const product=await sku('179-CUST-MULTI','100000',chai,'40000');
 await db.insertInto('product_units').values({product_id:product,unit_id:hop,factor:2,direct_sale:true,sale_price_vnd:'200000'}).execute();
 const inv=await checkout(cActive,'400000',[line(product,chai,'100000',4)]);
 const d=await get('/invoices/'+inv.id);
 await returnSale(inv.id,'100000',[{invoiceLineId:d.lines[0].id,quantity:1}]);
 await checkout(cActive,'200000',[{...line(product,hop,'200000'),expectedFactor:2}]);
 await checkout(cOther,'100000',[line(product,chai,'100000')]);
 await db.updateTable('customers').set({name:'Same name'}).where('id','=',cOther).execute();
 for(let i=0;i<3;i++)await checkout(undefined,'100000',[line(product,chai,'100000')]);
 const all=await report('CUSTOMER_SALES',day);
 expect(all.rows.map((r:{amountVnd:string})=>r.amountVnd)).toEqual(['500000','300000','100000','-200000']);
 expect((await report('CUSTOMER_PROFIT',day)).top10).toHaveLength(4);
 expect(all.rows).toEqual(expect.arrayContaining([
  expect.objectContaining({source:{kind:"customer",id:cActive},label:'Same name',amountVnd:'500000'}),
  expect.objectContaining({source:{kind:"customer",id:cOther},label:'Same name',amountVnd:'100000'}),
  expect.objectContaining({source:{kind:"customer",id:cReturn},label:'Renamed customer',amountVnd:'-200000'})
 ]));
 expect(await report('CUSTOMER_SALES',day,day,{customerWalkIn:true})).toMatchObject({count:1,totalVnd:'300000'});
 expect((await db.selectFrom('customers').select('id').execute()).map(x=>x.id).sort()).toEqual([cReturn,cActive,cOther,cEmpty].sort());
 const f={customerId:cActive};
 expect(await report('CUSTOMER_GOODS',day,day,f)).toMatchObject({count:2,totalVnd:'500000',rows:expect.arrayContaining([
  expect.objectContaining({code:'179-CUST-MULTI',values:[expect.stringContaining('179-KH02'),'Chai','4','400000','1','100000','3']}),
  expect.objectContaining({code:'179-CUST-MULTI',values:[expect.stringContaining('179-KH02'),'Hộp','1','200000','0','0','1']})
 ])});
 await db.updateTable('products').set({active:false}).where('id','=',product).execute();
 expect((await report('CUSTOMER_GOODS',day,day,f)).totalVnd).toBe('500000');
 expect((await report('CUSTOMER_PROFIT',day,day,f)).totalVnd).toBe('500000');
 expect((await report('CUSTOMER_SALES',day,day,f)).totalVnd).toBe('500000');
 const onlyProfit=await customer('179-KH-PROFIT');
 const p2=await sku('179-CUST-PROFIT2','100000',chai,'60000');
 const inv2=await checkout(onlyProfit,'1200000',[line(p2,chai,'100000',12)]);
 await returnSale(inv2.id,'200000',[{invoiceLineId:(await get('/invoices/'+inv2.id)).lines[0].id,quantity:2}]);
 expect(await report('CUSTOMER_PROFIT',day,day,{customerId:onlyProfit})).toMatchObject({totalVnd:'1000000',rows:[{values:['1200000','200000','600000.000000','400000.000000','40.00']}]});
 const zero=await checkout(cEmpty,'100000',[line(p2,chai,'100000')]);
 await returnSale(zero.id,'100000',[{invoiceLineId:(await get('/invoices/'+zero.id)).lines[0].id,quantity:1}]);
 expect(await report('CUSTOMER_PROFIT',day,day,{customerId:cEmpty})).toMatchObject({totalVnd:'0',rows:[{values:['100000','100000','0.000000','0.000000',null]}]});
});
it('179.3 customer debt: opening invoice, actual payment allocation, booking deposit excluded from sales and signed canonical ledger',async()=>{
 cDebt=await customer('179-KH05');
 const product=await sku('179-CUST-DEBT','100000',chai,'30000');
 const opening=await atDay(previous,()=>checkout(cDebt,'300000',[line(product,chai,'100000',3)],{cashTenderVnd:'0',allowReceivable:true}));
 const invoice=await checkout(cDebt,'500000',[line(product,chai,'100000',5)],{cashTenderVnd:'0',allowReceivable:true});
 const receipt=await post('/customers/'+cDebt+'/debt/receipts',{requestId:randomUUID(),accountId:cash,amountVnd:'200000',confirmed:true,reason:'Synthetic debt receipt',allocations:[{invoiceId:opening.id,amountVnd:'50000'},{invoiceId:invoice.id,amountVnd:'100000'}]},201);
 expect(receipt.unappliedVnd).toBe('50000');
 const filter={customerId:cDebt};
 expect(await report('CUSTOMER_DEBT',day,day,filter)).toMatchObject({count:1,totalVnd:'600000',rows:[{id:cDebt,values:['300000','500000','200000']}]});
 expect((await get('/customers/'+cDebt+'/debt')).ledgerBalanceVnd).toBe('600000');
 expect((await report('CUSTOMER_SALES',day,day,filter)).totalVnd).toBe('500000');
 const b=await post('/bookings',{requestId:randomUUID(),customerId:cDebt,lines:[{productId:product,unitId:chai,quantity:1}]},201);
 await post('/bookings/'+b.id+'/open',{});
 const booking=await get('/bookings/'+b.id+'/deposits');
 await post('/bookings/'+b.id+'/deposits',{requestId:randomUUID(),expectedVersion:booking.version,accountId:cash,amountVnd:'10000',note:'Synthetic deposit',confirmed:true},201);
 expect((await report('CUSTOMER_SALES',day,day,filter)).totalVnd).toBe('500000');
 expect((await report('CUSTOMER_DEBT',day,day,filter)).totalVnd).toBe((await get('/customers/'+cDebt+'/debt')).ledgerBalanceVnd);
 const detail=await get('/invoices/'+invoice.id);
 expect(detail.receivableVnd).toBe('400000');
 await post('/cashbook/vouchers/'+receipt.voucherId+'/void',{requestId:randomUUID(),confirmed:true,reason:'Synthetic reversal'});
 expect(await report('CUSTOMER_DEBT',day,day,filter)).toMatchObject({totalVnd:'800000',rows:[{values:['300000','700000','200000']}]});
 expect((await get('/customers/'+cDebt+'/debt')).ledgerBalanceVnd).toBe('800000');
 const negative=await customer('179-KH-NEGATIVE');
 const negSku=await sku('179-KH-NEGATIVE','100000',chai,'10000');
 await atDay(previous,async()=>{
  const original=await checkout(negative,'200000',[line(negSku,chai,'100000',2)]);
  const detail=await get('/invoices/'+original.id);
  await returnSale(original.id,'200000',[{invoiceLineId:detail.lines[0].id,quantity:2}]);
 });
 expect(await report('CUSTOMER_DEBT',day,day,{customerId:negative})).toMatchObject({count:1,totalVnd:'-200000',rows:[{id:negative,values:['-200000','0','0']}]});
});


it('179.3 customer exchange 759000/39000/720000, shipping 30000 excluded and historic discount allocation',async()=>{
 const buyer=await customer('179-KH-EXCHANGE'),filter={customerId:buyer};
 const original=await sku('179-KH-EXCHANGE-OLD','759000',chai,'100000');
 const replacement=await sku('179-KH-EXCHANGE-NEW','39000',chai,'10000');
 const invoice=await atDay(previous,()=>checkout(buyer,'759000',[line(original,chai,'759000')]));
 const detail=await get('/invoices/'+invoice.id);
 const exchanged=await post('/sales-returns/exchange',{sourceKind:'POS',invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'759000',expectedDebtOffsetVnd:'0',expectedCreditVnd:'39000',expectedNewTotalVnd:'39000',cashTenderVnd:'0',bankVnd:'0',refundAccountId:cash,confirmed:true,reason:'Synthetic exchange',
  lines:[{invoiceLineId:detail.lines[0].id,quantity:1,sellable:true}],newLines:[line(replacement,chai,'39000')]});
 expect(exchanged).toMatchObject({returnValueVnd:'759000',creditVnd:'39000',refundDueVnd:'720000'});
 expect(await report('CUSTOMER_SALES',day,day,filter)).toMatchObject({totalVnd:'-720000',rows:[{values:['39000','759000'],source:{kind:'customer',id:buyer}}]});
 const delivery=await sku('179-KH-DELIVERY','100000',chai,'40000');
 await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:buyer,recipient:'Synthetic recipient',phone:'0900001790',address:'Synthetic address',shippingVnd:'30000',expectedTotalVnd:'130000',confirmed:true,lines:[line(delivery,chai,'100000')]});
 for(const mode of ['CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_GOODS','SALES_TIME'])expect((await report(mode,day,day,filter)).totalVnd,mode).toBe('-620000');
 expect(await report('CUSTOMER_PROFIT',day,day,filter)).toMatchObject({rows:[{values:['139000','759000',null,null,null]}]});
 const discountBuyer=await customer('179-KH-DISCOUNT');
 const a=await sku('179-CUST-DISC-A','100000',chai,'40000'),b=await sku('179-CUST-DISC-B','100000',chai,'40000');
 await checkout(discountBuyer,'199999',[line(a,chai,'100000'),line(b,chai,'100000')],{documentDiscount:{kind:'AMOUNT',value:'1'}});
 await db.updateTable('products').set({sale_price_vnd:'200000'}).where('id','in',[a,b]).execute();
 const discounted=await report('CUSTOMER_GOODS',day,day,{customerId:discountBuyer});
 expect(discounted).toMatchObject({totalVnd:'199999',count:2});
 expect(discounted.rows.map((r:{amountVnd:string})=>r.amountVnd).sort()).toEqual(['100000','99999']);
 expect(await report('CUSTOMER_SALES',day,day,{customerId:discountBuyer})).toMatchObject({totalVnd:'199999'});
});

const supplierCreate=async(name:string)=>(await post('/suppliers',{requestId:randomUUID(),name},201)).id as string;
const receiptDraft=(supplierId:string,lines:object[],extra:object={})=>post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId,lines,...extra},201);
const receiptPost=(d:{id:string;version:number},paidVnd?:string)=>post('/purchase-receipts/'+d.id+'/post',{expectedVersion:d.version,operationId:randomUUID(),...(paidVnd?{paidVnd,cashAccountId:cash}:{})});
const purchaseReturn=async(receiptId:string,quantity:number)=>{
 const source=await get('/purchase-return-sources/'+receiptId);
 const r=await post('/purchase-returns',{receiptId,requestId:randomUUID(),note:'Synthetic return',lines:[{receiptLineId:source.lines[0].id,quantity}]},201);
 await post('/purchase-returns/'+r.id+'/post',{expectedVersion:r.version,operationId:randomUUID()});
 return r;
};
const supplierMovement=(id:string,kind:string,expectedDebtVnd:string,amountVnd:string,extra:object={})=>post('/suppliers/'+id+'/debt',{requestId:randomUUID(),kind,expectedDebtVnd,amountVnd,reason:'Synthetic debt movement',confirmed:true,...extra});
const funds=async()=>(await sql<{amount:string}>`select coalesce(sum(amount_vnd),0)::text amount from cashbook_cash_entries where account_id=${cash}`.execute(db)).rows[0]!.amount;
let supPaid:string,supRefund:string,supGift:string;
it('179.4 supplier receipt 100000 paid 20000: draft exclusion, payment split, discount independent of purchase value',async()=>{
 supPaid=await supplierCreate('179-S paid');
 const product=await sku('179-SUP-PAID','100000',chai);
 await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:cash,direction:'receipt',amountVnd:'500000',note:'Synthetic fund',counterparty:'Synthetic',confirmed:true},201);
 const draft=await receiptDraft(supPaid,[{productId:product,quantity:5,unitPriceMinor:'20000'}]);
 const filter={supplierIds:[supPaid]};
 expect(await report('SUPPLIER_PURCHASES',day,day,filter)).toMatchObject({count:0,totalVnd:'0'});
 await receiptPost(draft,'20000');
 expect(await report('SUPPLIER_PURCHASES',day,day,filter)).toMatchObject({count:1,totalVnd:'100000',rows:[{id:supPaid,values:['100000','0']}]});
 expect(await report('SUPPLIER_DEBT',day,day,filter)).toMatchObject({totalVnd:'80000',rows:[{values:['0','100000','20000']}]});
 await supplierMovement(supPaid,'PAYMENT','80000','10000',{accountId:cash});
 await supplierMovement(supPaid,'PAYMENT','70000','5000',{accountId:cash});
 await supplierMovement(supPaid,'DISCOUNT','65000','5000');
 expect(await report('SUPPLIER_PURCHASES',day,day,filter)).toMatchObject({count:1,totalVnd:'100000'});
 expect(await report('SUPPLIER_DEBT',day,day,filter)).toMatchObject({totalVnd:'60000',rows:[{values:['0','100000','40000']}]});
 expect((await get('/suppliers/'+supPaid+'/debt')).debtVnd).toBe('60000');
});
it('179.4 supplier prior receipt 100000 current return 100000: cash refund 40000, debt offset 60000, signed report and canonical balance',async()=>{
 supRefund=await supplierCreate('179-S refund');
 const product=await sku('179-SUP-REF','100000',chai);
 const d=await atDay(previous,async()=>{
  const draft=await receiptDraft(supRefund,[{productId:product,quantity:1,unitPriceMinor:'100000'}]);
  await receiptPost(draft,'40000');return draft;
 });
 const filter={supplierIds:[supRefund]};
 expect(await report('SUPPLIER_PURCHASES',previous,previous,filter)).toMatchObject({count:1,totalVnd:'100000'});
 expect(await report('SUPPLIER_DEBT',day,day,filter)).toMatchObject({totalVnd:'60000',rows:[{values:['60000','0','0']}]});
 const before=await funds();
 const returned=await purchaseReturn(d.id,1);
 expect(await report('SUPPLIER_PURCHASES',day,day,filter)).toMatchObject({count:1,totalVnd:'-100000',rows:[{values:['0','100000']}]});
 expect(await report('SUPPLIER_DEBT',day,day,filter)).toMatchObject({totalVnd:'-40000',rows:[{values:['60000','0','100000']}]});
 await supplierMovement(supRefund,'REFUND','-40000','40000',{purchaseReturnId:returned.id,accountId:cash});
 expect(await report('SUPPLIER_DEBT',day,day,filter)).toMatchObject({totalVnd:'0',rows:[{values:['60000','40000','100000']}]});
 expect((await get('/suppliers/'+supRefund+'/debt')).debtVnd).toBe('0');
 expect(await funds()).toBe(String(BigInt(before)+40000n));
 expect(await report('SUPPLIER_GOODS',day,day,filter)).toMatchObject({count:1,totalVnd:'-100000',rows:[{values:[expect.any(String),'Chai','0','0','1','100000','-1']}]});

 expect(await report('SUPPLIER_PURCHASES',day,day,filter)).toMatchObject({count:1,totalVnd:'-100000'});

 expect(await report('SUPPLIER_DEBT',day,day,{supplierIds:[supPaid]})).toMatchObject({totalVnd:'60000'});
});
it('179.4 supplier zero-priced gift, odd whole receipt discount, different units and OR supplier filters',async()=>{
 supGift=await supplierCreate('179-S gift');
 const [product,gift]=await Promise.all([sku('179-SUP-MULTI','100000',chai),sku('179-SUP-GIFT','100000',chai)]);
 await db.insertInto('product_units').values({product_id:product,unit_id:hop,factor:2,direct_sale:true,sale_price_vnd:'200000'}).execute();
 const d=await receiptDraft(supGift,[{productId:product,unitId:chai,quantity:1,unitPriceMinor:'10000'},{productId:product,unitId:hop,quantity:1,unitPriceMinor:'20000'},{productId:gift,quantity:3,unitPriceMinor:'0'}],{discountValue:'1'});
 await receiptPost(d);
 const filter={supplierIds:[supGift]};
 const snap=await report('SUPPLIER_GOODS',day,day,filter);
 expect(snap).toMatchObject({totalVnd:'29999',count:3,rows:expect.arrayContaining([
  expect.objectContaining({code:'179-SUP-MULTI',values:[expect.any(String),'Chai','1','10000','0','0','1']}),
  expect.objectContaining({code:'179-SUP-MULTI',values:[expect.any(String),'Hộp','1','19999','0','0','1']}),
  expect.objectContaining({code:'179-SUP-GIFT',amountVnd:'0',values:[expect.any(String),'Chai','3','0','0','0','3']}),
 ])});
 expect(await report('SUPPLIER_PURCHASES',day,day,filter)).toMatchObject({totalVnd:'29999',count:1});
 expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).toEqual({on_hand:3});
 expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',gift).executeTakeFirstOrThrow()).toEqual({on_hand:3});
 expect(await report('SUPPLIER_PURCHASES',day,day,{supplierIds:[supPaid,supGift]})).toMatchObject({count:2,totalVnd:'129999'});
 const all=await report('SUPPLIER_PURCHASES',day,day);
 expect(all).toMatchObject({count:4,totalVnd:'629999'});
 expect(all.top10.map((r:{amountVnd:string})=>r.amountVnd)).toEqual(['600000','100000','29999','-100000']);
 expect(await report('SUPPLIER_PURCHASES',previous,previous,{supplierIds:[supPaid,supGift]})).toMatchObject({count:0,totalVnd:'0'});
 const tie=await supplierCreate('179-S tie');
 await receiptPost(await receiptDraft(tie,[{productId:gift,quantity:1,unitPriceMinor:'29999'}]));
 const tied=await report('SUPPLIER_PURCHASES',day,day,{supplierIds:[supGift,tie]});
 expect(tied.top10).toHaveLength(2);
 expect(tied.top10.map((r:{id:string})=>r.id)).toEqual([...tied.rows].sort((a:{code:string},b:{code:string})=>a.code.localeCompare(b.code,'vi')).map((r:{id:string})=>r.id));
 const exportSnap=await report('SUPPLIER_GOODS',day,day,filter);
 const csv=await call('POST','/reports/snapshots/'+exportSnap.id+'/export',{format:'csv'});
 expect(csv.statusCode).toBe(200);
 expect(csv.body).toContain('29999');
 expect(csv.body.split('\n').find((l:string)=>l.startsWith('"Nhà cung cấp",'))).toContain('179-S gift');
 const xlsx=await call('POST','/reports/snapshots/'+exportSnap.id+'/export',{format:'xlsx'});
 expect(xlsx.statusCode).toBe(200);
 expect(zipEntry(xlsx.rawPayload,'xl/worksheets/sheet1.xml')).toContain('<v>29999</v>');
});
it('179.3 AC-RCUST-011: four customers total 13189300 minus 2235000 equals 10954300',async()=>{
 const d=new Date(Date.parse(previous+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 await atDay(d,async()=>{
  for(const [i,price] of ['8734300','2000000','2235000','220000'].entries()){
   const id=await customer('179-FOUR-'+i),product=await sku('179-FOUR-'+i,price,chai,'1000');
   const invoice=await checkout(id,price,[line(product,chai,price)]);
   if(price==='2235000')await returnSale(invoice.id,price,[{invoiceLineId:(await get('/invoices/'+invoice.id)).lines[0].id,quantity:1}]);
  }
 });
 const snap=await report('CUSTOMER_SALES',d);
 expect(snap).toMatchObject({count:4,totalVnd:'10954300',filters:{from:d,to:d},projection:{stats:expect.arrayContaining([{label:'Doanh thu (VND)',value:'13189300'},{label:'Giá trị trả (VND)',value:'2235000'}])}});
 expect(snap.storeName).toBeTruthy();expect(Date.parse(snap.asOf)).toBeGreaterThan(0);
 expect(snap.rows.map((r:{amountVnd:string})=>r.amountVnd)).toEqual(['8734300','2000000','220000','0']);
});
it('179.3 AC-RCUST-014: sale stays on day A when paid on day B; booking, canceled booking and canceled delivery never count',async()=>{
 const buyer=await customer('179-KH-DAYS'),filter={customerId:buyer};
 const product=await sku('179-KH-DAYS','100000',chai,'40000');
 const sale=await atDay(previous,()=>checkout(buyer,'300000',[line(product,chai,'100000',3)],{cashTenderVnd:'0',allowReceivable:true}));
 await post('/customers/'+buyer+'/debt/receipts',{requestId:randomUUID(),accountId:cash,amountVnd:'300000',confirmed:true,reason:'Synthetic later payment',allocations:[{invoiceId:sale.id,amountVnd:'300000'}]},201);
 const lines=[{productId:product,unitId:chai,quantity:1}];
 const open=await post('/bookings',{requestId:randomUUID(),customerId:buyer,lines},201);await post('/bookings/'+open.id+'/open',{});
 const dropped=await post('/bookings',{requestId:randomUUID(),customerId:buyer,lines},201);await post('/bookings/'+dropped.id+'/cancel',{reason:'Synthetic cancel'});
 const delivery=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:buyer,recipient:'Synthetic recipient',phone:'0900001791',address:'Synthetic address',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[line(product,chai,'100000')]});
 await post('/delivery-invoices/'+delivery.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,reason:'Synthetic cancel',confirmed:true});
 for(const mode of ['CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_GOODS']){
  expect(await report(mode,previous,previous,filter),mode).toMatchObject({count:1,totalVnd:'300000'});
  expect(await report(mode,day,day,filter),mode).toMatchObject({count:0,totalVnd:'0'});
 }
 expect(await report('CUSTOMER_DEBT',day,day,filter)).toMatchObject({totalVnd:'0',rows:[{values:['300000','100000','400000']}]}); // The canceled delivery posts +100000 and -100000.
});
