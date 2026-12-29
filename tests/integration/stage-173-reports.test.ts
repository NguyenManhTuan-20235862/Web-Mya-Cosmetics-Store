import {customerDebtSummarySet,knownCustomerDebt} from '../../apps/server/src/modules/parties/customer-ledger-query.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {zipEntry} from '../xlsx-zip-fixture.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage173_reports_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,admin:string,warehouse:string,chai:string,hop:string,cash:string,supplier:string;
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
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage173-reports-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'stage172',subject:randomUUID(),display_name:'Admin báo cáo thử',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();admin='mya_session='+token;
  await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600_000)}).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'ST172',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  chai=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  hop=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  supplier=(await db.insertInto('suppliers').values({name:'NCC mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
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
const sale=(total:string,lines:ReturnType<typeof line>[])=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,lines});
const report=(kind:string,from:string,to=from,extra:object={})=>post('/reports/snapshots',{report:kind,from,to,...extra},201);
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
async function returnSale(invoiceId:string,value:string,lines:{invoiceLineId:string;quantity:number}[]){
  return post('/sales-returns',{invoiceId,requestId:randomUUID(),expectedValueVnd:value,confirmedSellable:true,reason:'Hàng mẫu còn tốt',lines});
}
type InvoiceLine={id:string;productId:string;sku:string;quantity:number;unitPriceVnd:string;unitName:string};



it('173.2: saved booking line before document discount, canceled booking excluded',async()=>{
  const product=await sku('173-BOOK','100000',chai,'40000');
  const create=()=>post('/bookings',{requestId:randomUUID(),documentDiscount:{kind:'AMOUNT',value:'10000'},lines:[{productId:product,unitId:chai,quantity:2,discount:{kind:'PERCENT',value:'10'}}]},201);
  const first=await create();
  const canceled=await create();
  await post('/bookings/'+canceled.id+'/cancel',{reason:'Mẫu hủy'});
  const result=await report('BOOKING_GOODS',today());
  expect(result).toMatchObject({totalVnd:'180000',count:1,rows:[{code:'173-BOOK',amountVnd:'180000'}]});
  expect((await report('BOOKING_GOODS',today(),today(),{bookingStatuses:['DRAFT']})).totalVnd).toBe('180000');
  expect(first.id).toBeTruthy();
  expect((await report('BOOKING_GOODS',today(),today(),{expectedFrom:today(),expectedTo:today()})).count).toBe(0);
});
it('173.3/5/6: customer, employee and sales net agree; original seller return and cost',async()=>{
  const a=await sku('173-SALE','100000',chai,'40000');
  const customer=(await db.insertInto('customers').values({code:'KH-173',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const inv=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'200000',cashTenderVnd:'200000',bankVnd:'0',confirmed:true,lines:[line(a,chai,'100000',2)]});
  await sale('100000',[line(a,chai,'100000')]);
  const invoiceLines=(await get('/invoices/'+inv.id)).lines as InvoiceLine[];
  await returnSale(inv.id,'100000',[{invoiceLineId:invoiceLines[0]!.id,quantity:1}]);
  const net=(await report('SALES_TIME',today())).totalVnd;
  expect(net).toBe('200000');
  for(const mode of ['CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS'])expect((await report(mode,today())).totalVnd,mode).toBe(net);
  expect((await report('CUSTOMER_SALES',today(),today(),{customerWalkIn:true}))).toMatchObject({count:1,totalVnd:'100000',rows:[{label:'Khách lẻ'}]});
  expect((await report('CUSTOMER_SALES',today())).rows).toEqual(expect.arrayContaining([expect.objectContaining({label:'Khách lẻ',amountVnd:'100000'}),expect.objectContaining({label:'Khách mẫu',amountVnd:'100000'})]));
  expect((await report('CUSTOMER_PROFIT',today())).projection.stats).toEqual(expect.arrayContaining([{label:'Giá vốn ròng (VND)',value:'80000.000000'},{label:'Lợi nhuận gộp (VND)',value:'120000.000000'}]));
  const debt=await report('CUSTOMER_DEBT',today(),today(),{customerId:customer});
  expect(debt.rows[0].values).toEqual(['0','200000','300000']);
  expect(debt.totalVnd).toBe((await get('/customers/'+customer+'/debt')).ledgerBalanceVnd);
  const snap=await report('EMPLOYEE_SALES',today());
  const csv=await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'csv'});
  expect(csv.statusCode,csv.body).toBe(200);
  expect(csv.body).toContain('200000');
});
it('173.4: receipt and purchase return value independent of supplier payment, ledger reconciles',async()=>{
  const p=await sku('173-NCC','50000',hop);
  const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:p,quantity:2,unitPriceMinor:'37000'}]},201);
  await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
  const source=await get('/purchase-return-sources/'+receipt.id);
  const draft=await post('/purchase-returns',{receiptId:receipt.id,requestId:randomUUID(),note:'Trả NCC mẫu',lines:[{receiptLineId:source.lines[0].id,quantity:1}]},201);
  await post('/purchase-returns/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
  for(const mode of ['SUPPLIER_PURCHASES','SUPPLIER_GOODS']) expect((await report(mode,today())).totalVnd,mode).toBe('37000');
  const before=await report('SUPPLIER_DEBT',today());
  expect(before.totalVnd).toBe('37000');
  await post('/suppliers/'+supplier+'/debt',{kind:'PAYMENT',requestId:randomUUID(),expectedDebtVnd:'37000',amountVnd:'10000',accountId:cash,confirmed:true,reason:'Thanh toán mẫu'});
  expect((await report('SUPPLIER_PURCHASES',today())).totalVnd).toBe('37000');
  expect((await report('SUPPLIER_DEBT',today())).totalVnd).toBe('27000');
  expect((await get('/suppliers/'+supplier+'/debt')).debtVnd).toBe('27000');
});

it('173.2: one completed booking, actual expected shipment date; no inventory or cash report writes',async()=>{
 const skuId=await sku('173-CONVERT','5000',chai,'1000');
 const c=await post('/customers',{requestId:randomUUID(),name:'Khách mẫu dự kiến giao',primaryPhone:'0901730001'},201);
 const e=await post('/employees',{requestId:randomUUID(),code:'NV-173-BOOK',displayName:'Nhân viên đặt mẫu'},201);
 const category=(await db.insertInto('categories').values({name:'Nhóm mẫu 173'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.updateTable('products').set({category_id:category}).where('id','=',skuId).execute();
 const first=await post('/bookings',{requestId:randomUUID(),customerId:c.id,sellerId:e.id,lines:[{productId:skuId,unitId:chai,quantity:2}]},201);
 await post('/bookings/'+first.id+'/open',{});
 const ready=(await get('/bookings?id='+first.id)).items[0];
 const future=new Date(Date.now()+3*86400000);
 const day=new Date(+future+7*3600000).toISOString().slice(0,10);
 await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:c.id,bookingId:first.id,expectedBookingVersion:ready.version,
   recipient:'Khách giao thử',phone:'0901730001',address:'Địa chỉ mẫu',expectedAt:future.toISOString(),shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines:[line(skuId,chai,'5000',2)]});
 await post('/bookings',{requestId:randomUUID(),customerId:c.id,sellerId:e.id,lines:[{productId:skuId,unitId:chai,quantity:1}]},201);
 const stock=()=>db.selectFrom('stock_movements').selectAll().orderBy('id').execute();
 const cashRows=()=>db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute();
 const before=await Promise.all([stock(),cashRows()]);
 const filter={customerId:c.id,sellerIds:[e.id],sku:'173-CONVERT',categoryIds:[category]};
 expect(await report('BOOKING_GOODS',today(),today(),filter)).toMatchObject({count:1,totalVnd:'15000',rows:[{code:'173-CONVERT',values:['Chai','3']}]});
 expect(await report('BOOKING_GOODS',today(),today(),{...filter,expectedFrom:day,expectedTo:day})).toMatchObject({count:1,totalVnd:'10000',rows:[{code:'173-CONVERT',values:['Chai','2']}]});
 expect(await report('BOOKING_GOODS',today(),today(),{...filter,bookingStatuses:['COMPLETED']})).toMatchObject({totalVnd:'10000'});
 expect(await report('BOOKING_GOODS',today(),today(),{...filter,bookingStatuses:['DRAFT']})).toMatchObject({totalVnd:'5000'});
 const opts=await get('/reports/filter-options?report=BOOKING_GOODS');
 expect(opts.customers).toContainEqual(expect.objectContaining({id:c.id}));
 expect(opts.sellers).toContainEqual(expect.objectContaining({id:e.id}));
 expect(await Promise.all([stock(),cashRows()])).toEqual(before);
});
it('173.5: duplicate seller names use distinct IDs; returned by admin attributed to originating seller; missing delivery cost stays N/A',async()=>{
 const p=await sku('173-SELLER','10000',chai,'1000');
 const [a,b]=await Promise.all(['NV-173-A','NV-173-B'].map(code=>post('/employees',{requestId:randomUUID(),code,displayName:'Trùng tên mẫu'},201)));
 const payload={warehouseId:warehouse,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line(p,chai,'10000')]};
 const inv=await post('/pos/checkout',{requestId:randomUUID(),sellerId:a.id,...payload});
 await post('/pos/checkout',{requestId:randomUUID(),sellerId:b.id,...payload});
 const old=await get('/invoices/'+inv.id);
 await returnSale(inv.id,'10000',[{invoiceLineId:old.lines[0].id,quantity:1}]);
 const scope={sellerIds:[a.id,b.id]};
 expect(await report('EMPLOYEE_SALES',today(),today(),scope)).toMatchObject({count:2,totalVnd:'10000',rows:expect.arrayContaining([
   expect.objectContaining({code:'NV-173-A',label:'Trùng tên mẫu',amountVnd:'0',values:['10000','10000']}),
   expect.objectContaining({code:'NV-173-B',label:'Trùng tên mẫu',amountVnd:'10000',values:['10000','0']})
 ])});
 expect(await report('EMPLOYEE_GOODS',today(),today(),{sellerIds:[a.id]})).toMatchObject({count:1,totalVnd:'0'});
 const c=await post('/customers',{requestId:randomUUID(),name:'Khách giao chưa xuất',primaryPhone:'0901730002'},201);
 await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:c.id,sellerId:a.id,recipient:'Mẫu',phone:'0901730002',address:'Địa chỉ mẫu',shippingVnd:'3000',expectedTotalVnd:'13000',confirmed:true,lines:[line(p,chai,'10000')]});
 const pending=await report('EMPLOYEE_PROFIT',today(),today(),{sellerIds:[a.id]});
 expect(pending).toMatchObject({totalVnd:'10000',rows:[{code:'NV-173-A',values:['20000','10000',null,null,null]}]});
 expect(pending.projection.stats).toContainEqual({label:'Giá vốn ròng (VND)',value:'N/A'});
 expect((await report('CUSTOMER_PROFIT',today(),today(),{customerId:c.id})).rows[0].values).toEqual(['10000','0',null,null,null]);
});
it('173.1: Staff with daily report viewing cannot query, export or enumerate any of eleven Admin modes',async()=>{
 const staff=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Staff báo cáo mẫu',role:'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;
 const token=randomUUID(); const cookie='mya_session='+token;
 await db.insertInto('sessions').values({user_id:staff,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 await db.insertInto('user_permissions').values(['report.daily.view','report.daily.view.others','report.daily.export','report.daily.print','report.daily.money','customer.view'].map(permission_code=>({user_id:staff,permission_code}))).execute();
 const modes=['BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS','SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS'];
 for(const mode of modes){
   const r=await app.inject({method:'POST',url:'/api/v1/reports/snapshots',headers:{cookie,origin},payload:{report:mode,from:today(),to:today()}});
   expect(r.statusCode,mode+' '+r.body).toBe(403);
   const opts=await app.inject({method:'GET',url:'/api/v1/reports/filter-options?report='+mode,headers:{cookie,origin}});
   expect(opts.statusCode,mode).toBe(403);
 }
 const snap=await report('BOOKING_GOODS',today());
 const foreign=await app.inject({method:'POST',url:'/api/v1/reports/snapshots/'+snap.id+'/export',headers:{cookie,origin},payload:{format:'csv'}});
 expect(foreign.statusCode).toBe(404);
 const daily=await app.inject({method:'GET',url:'/api/v1/reports/filter-options',headers:{cookie,origin}});
 expect(daily.statusCode).toBe(200);
 expect(daily.json()).not.toHaveProperty('suppliers');
});

it('173.3/4: period opening before day, independent ledger deltas, no activity balance and current profile match',async()=>{
 const c=await post('/customers',{requestId:randomUUID(),name:'Khách nợ đầu kỳ',primaryPhone:'0901730004'},201);
 const sup=await post('/suppliers',{requestId:randomUUID(),name:'NCC nợ đầu kỳ'},201);
 const p=await sku('173-OPENING','20000',chai,'10000'),q=await sku('173-OPENING-NCC','10000',hop);
 const yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(yesterday+'T10:00:00+07:00'));
 try{
  await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:c.id,expectedTotalVnd:'20000',cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,confirmed:true,lines:[line(p,chai,'20000')]});
  const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:sup.id,lines:[{productId:q,unitId:hop,quantity:2,unitPriceMinor:'8000'}]},201);
  await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
 }finally{vi.useRealTimers();}
 expect(await report('CUSTOMER_DEBT',today(),today(),{customerId:c.id})).toMatchObject({count:1,totalVnd:'20000',rows:[{values:['20000','0','0']}]});
 expect(await report('SUPPLIER_DEBT',today(),today(),{supplierIds:[sup.id]})).toMatchObject({count:1,totalVnd:'16000',rows:[{values:['16000','0','0']}]});
 await post('/customers/'+c.id+'/debt/receipts',{requestId:randomUUID(),accountId:cash,amountVnd:'5000',confirmed:true,reason:'Thu nợ mẫu'},201);
 await post('/suppliers/'+sup.id+'/debt',{requestId:randomUUID(),kind:'PAYMENT',expectedDebtVnd:'16000',amountVnd:'3000',accountId:cash,confirmed:true,reason:'Trả nợ mẫu'});
 expect(await report('CUSTOMER_DEBT',today(),today(),{customerId:c.id})).toMatchObject({count:1,totalVnd:'15000',rows:[{values:['20000','0','5000']}]});
 expect(await report('SUPPLIER_DEBT',today(),today(),{supplierIds:[sup.id]})).toMatchObject({count:1,totalVnd:'13000',rows:[{values:['16000','0','3000']}]});
 expect((await get('/customers/'+c.id+'/debt')).ledgerBalanceVnd).toBe('15000');
 expect((await get('/suppliers/'+sup.id+'/debt')).debtVnd).toBe('13000');
});

it('173.6: every report exports numeric total from the same retained snapshot; PDF/print available for all screens',async()=>{
 const modes=['BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS','SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS'];
 for(const mode of modes){
  const snap=await report(mode,today());
  expect(snap.count,mode).toBeGreaterThan(0);expect(snap.totalVnd,mode).not.toBeNull();
  const endpoint='/reports/snapshots/'+snap.id+'/export';
  const csv=await call('POST',endpoint,{format:'csv'});expect(csv.statusCode,mode).toBe(200);
  expect(csv.body.split(String.fromCharCode(10)).find(line=>line.startsWith('"Tổng",'))).toContain(','+snap.totalVnd);
  const excel=await call('POST',endpoint,{format:'xlsx'});expect(excel.statusCode,mode).toBe(200);
  const xml=zipEntry(excel.rawPayload,'xl/worksheets/sheet1.xml');
  expect(xml).toContain('Tổng');expect(xml).toMatch(new RegExp('<c r="D'+(snap.count+2)+'"[^>]*><v>'+snap.totalVnd+'</v></c>','u'));
  if(['BOOKING_GOODS','CUSTOMER_SALES','SUPPLIER_PURCHASES','EMPLOYEE_SALES'].includes(mode)){
   for(const format of ['pdf','print']){
    const pdf=await call('POST',endpoint,{format});expect(pdf.statusCode,mode+format).toBe(200);
    expect(pdf.rawPayload.subarray(0,4).toString()).toBe('%PDF');
   }
  }
 }
},120000);

it('173.5: sales made before the account was linked to an employee stay one seller, with one filter choice',async()=>{
 const p=await sku('173-LINKED','10000',chai,'1000');
 await sale('10000',[line(p,chai,'10000')]);
 const before=await report('EMPLOYEE_SALES',today(),today(),{sellerIds:[actor]});
 const e=await post('/employees',{requestId:randomUUID(),code:'NV-173-LINK',displayName:'Chủ shop mẫu'},201);
 await db.updateTable('employees').set({user_id:actor}).where('id','=',e.id).execute();
 await sale('10000',[line(p,chai,'10000')]);
 const expected=String(BigInt(before.totalVnd)+10000n);
 for(const mode of ['EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS','SALES_TIME','DAILY_SALES'])
  expect((await report(mode,today(),today(),{sellerIds:[e.id]})).totalVnd,mode).toBe(expected);
 const rows=(await report('EMPLOYEE_SALES',today())).rows as {code:string;label:string;amountVnd:string;source?:object}[];
 expect(rows.filter(r=>r.label==='Admin báo cáo thử')).toEqual([]);
 expect(rows.filter(r=>r.code==='NV-173-LINK')).toEqual([expect.objectContaining({label:'Chủ shop mẫu',amountVnd:expected,source:{kind:'employee',id:e.id}})]);
 const goods=await report('EMPLOYEE_GOODS',today(),today(),{sku:'173-LINKED'});
 expect(goods).toMatchObject({count:1,totalVnd:'20000'});
 for(const query of ['','?report=EMPLOYEE_SALES']){
  const {sellers}=await get('/reports/filter-options'+query) as {sellers:{id:string}[]};
  expect(sellers.filter(x=>x.id===actor),query).toEqual([]);
  expect(sellers.filter(x=>x.id===e.id),query).toHaveLength(1);
 }
});
it('173.2/4: every goods report finds a product without typing accents and treats wildcards as text',async()=>{
 const p=(await db.insertInto('products').values({sku:'173-KEM',name:'Kem dưỡng Đêm',base_unit_id:chai,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
 const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:p,quantity:5,unitPriceMinor:'3000'}]},201);
 await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
 await sale('10000',[line(p,chai,'10000')]);
 await post('/bookings',{requestId:randomUUID(),lines:[{productId:p,unitId:chai,quantity:1}]},201);
 for(const mode of ['GOODS_SALES','CUSTOMER_GOODS','EMPLOYEE_GOODS','BOOKING_GOODS','SUPPLIER_GOODS']){
  for(const term of ['kem duong dem','Kem dưỡng','173-kem'])expect((await report(mode,today(),today(),{sku:term})).count,mode+' '+term).toBe(1);
  expect((await report(mode,today(),today(),{sku:'kem%dem'})).count,mode).toBe(0);
 }
});


it('175.6: customer debt report shares full-history directory proof without widening period sums or including unrelated parties',async()=>{
 const prior=new Date(Date.now()-2*86400000),future=new Date(Date.now()+2*86400000);
 const makeCustomer=async(code:string)=>(await db.insertInto('customers').values({code,name:code,created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
 const good=await makeCustomer('DEBT175-VALID'),zero=await makeCustomer('DEBT175-ZERO'),futureOnly=await makeCustomer('DEBT175-FUTURE-ONLY');
 const badPos=await makeCustomer('DEBT175-UNBALANCED-POS'),badDelivery=await makeCustomer('DEBT175-MISSING-SHIPMENT');
 for(const customer of [good,badPos,badDelivery,futureOnly])await sql`insert into customer_debt_opening_balances(customer_id,amount_vnd,source_reference,as_of,imported_by)
  values (${customer},20000,'Synthetic debt proof fixture',${customer===futureOnly?future:prior},${actor})`.execute(db);
 const p=await sku('175-DEBT-PROOF','10000',chai,'1000');
 await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:zero,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line(p,chai,'10000')]});
 // These two disposable legacy sources have no settlement / shipment evidence.
 // They are AFTER the requested period, but still invalidate historical source proof.
 await db.insertInto('sales_pos_invoices').values({warehouse_id:warehouse,cash_account_id:null,created_by:actor,request_id:randomUUID(),input_hash:'test-unbalanced',code:'DEBT175-BROKEN-POS',
  total_vnd:'10000',completed_at:future,customer_id:badPos,customer_snapshot:JSON.stringify({id:badPos,code:'DEBT175-UNBALANCED-POS',name:'Broken POS'})}).execute();
 await sql`insert into delivery_invoices(code,warehouse_id,customer_id,customer_code,customer_name,created_by,request_id,input_hash,created_at,goods_vnd,shipping_vnd,total_vnd,cod_vnd,status)
  values ('DEBT175-BROKEN-DELIVERY',${warehouse},${badDelivery},'DEBT175-MISSING-SHIPMENT','Broken delivery',${actor},${randomUUID()},'test-no-shipment',${future},10000,0,10000,10000,'PROCESSING')`.execute(db);
 const proof=(await sql<{id:string;debt:string|null;scalar:string|null}>`select c.id,d.debt,(${knownCustomerDebt(sql`c.id`)})::text scalar
  from customers c join (${customerDebtSummarySet()}) d on d.id=c.id where c.id=any(${[good,zero,badPos,badDelivery,futureOnly]}::uuid[])`.execute(db)).rows;
 expect(proof).toHaveLength(5);
 expect(proof.every(r=>r.debt===r.scalar)).toBe(true);
 const expected=new Map([[good,'20000'],[zero,'0'],[badPos,null],[badDelivery,null],[futureOnly,'20000']]);
 for(const r of proof)expect(r.debt).toBe(expected.get(r.id));
 const broad=await report('CUSTOMER_DEBT',today());
 for(const [id,amountVnd,values] of [[good,'20000',['20000','0','0']],[zero,'0',['0','10000','10000']],[badPos,null,[null,null,null]],[badDelivery,null,[null,null,null]]] as const){
  const filtered=await report('CUSTOMER_DEBT',today(),today(),{customerId:id});
  expect(filtered).toMatchObject({count:1,rows:[{id,amountVnd,values}],totalVnd:amountVnd});
  expect(broad.rows).toContainEqual(expect.objectContaining({id,amountVnd,values}));
 }
 expect(broad.totalVnd).toBeNull();
 expect(broad.rows).not.toContainEqual(expect.objectContaining({id:futureOnly}));
 expect(await report('CUSTOMER_DEBT',today(),today(),{customerId:futureOnly})).toMatchObject({count:0,totalVnd:'0'});
});


it('175.6: supplier goods expands receipt line snapshots without duplicating quantities or inventing missing money',async()=>{
 const sup=await post('/suppliers',{requestId:randomUUID(),name:'Supplier 175 snapshot proof'},201);
 const [p,q,r]=await Promise.all(['175-RECEIPT-A','175-RECEIPT-B','175-RECEIPT-C'].map(code=>sku(code,'50000',chai)));
 const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:sup.id,lines:[
  {productId:p,unitId:chai,quantity:2,unitPriceMinor:'10000'},{productId:q,unitId:chai,quantity:3,unitPriceMinor:'20000'},
  {productId:r,unitId:chai,quantity:4,unitPriceMinor:'30000'}]},201);
 await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
 const filter={supplierIds:[sup.id]};
 const original=await report('SUPPLIER_GOODS',today(),today(),filter);
 expect(original).toMatchObject({count:3,totalVnd:'200000'});
 const {snapshot}=(await sql<{snapshot:{lines:{id:string;lineTotalMinor:string}[]}}>`select snapshot from documents where receipt_id=${receipt.id}`.execute(db)).rows[0]!;
 const lines=await db.selectFrom('purchase_receipt_lines').select(['id','product_id']).where('receipt_id','=',receipt.id).execute();
 const a=lines.find(l=>l.product_id===p)!.id,b=lines.find(l=>l.product_id===q)!.id;
 const duplicate=snapshot.lines.find(l=>l.id===a)!;
 // Corrupt only this disposable legacy print snapshot: a duplicate line and a missing line.
 const damaged={...snapshot,lines:[...snapshot.lines.filter(l=>l.id!==b),duplicate]};
 await db.updateTable('documents').set({snapshot:JSON.stringify(damaged)}).where('receipt_id','=',receipt.id).execute();
 try{
  const result=await report('SUPPLIER_GOODS',today(),today(),filter);
  expect(result).toMatchObject({count:3,totalVnd:null,rows:expect.arrayContaining([
   expect.objectContaining({code:'175-RECEIPT-A',amountVnd:null,values:[expect.any(String),'Chai','2',null,'0','0','2']}),
   expect.objectContaining({code:'175-RECEIPT-B',amountVnd:null,values:[expect.any(String),'Chai','3',null,'0','0','3']}),
   expect.objectContaining({code:'175-RECEIPT-C',amountVnd:'120000',values:[expect.any(String),'Chai','4','120000','0','0','4']})
  ])});
  expect(await db.selectFrom('documents').select('snapshot').where('receipt_id','=',receipt.id).executeTakeFirstOrThrow()).toEqual({snapshot:damaged});
 }finally{await db.updateTable('documents').set({snapshot:JSON.stringify(snapshot)}).where('receipt_id','=',receipt.id).execute();}
});

it('179.2/3/4: Admin lookup metadata by stable ID, old report payload and Staff scope unchanged',async()=>{
 const customer=await post('/customers',{requestId:randomUUID(),name:'Dang Mai 179',primaryPhone:'0901791234'},201);
 const supplier=await post('/suppliers',{requestId:randomUUID(),name:'Dang Lan 179',phone:'0911791234'},201);
 const p=await sku('179-OPTION','11000',chai,'1000');
 await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer.id,expectedTotalVnd:'11000',cashTenderVnd:'11000',bankVnd:'0',confirmed:true,lines:[line(p,chai,'11000')]});
 for(const mode of ['BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_DEBT','CUSTOMER_PROFIT','CUSTOMER_GOODS']){
  const opts=await get('/reports/filter-options?report='+mode);
  const selected=opts.customers.find((x:{id:string})=>x.id===customer.id);
  expect(selected.searchText).toContain('0901791234');expect(selected.searchText).toContain('Dang Mai 179');expect(selected.searchText).toContain(customer.code);
  expect(opts.suppliers.every((x:object)=>!('searchText' in x))).toBe(true);
 }
 for(const mode of ['SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS']){
  const opts=await get('/reports/filter-options?report='+mode);
  const selected=opts.suppliers.find((x:{id:string})=>x.id===supplier.id);
  expect(selected.searchText).toContain('0911791234');expect(selected.searchText).toContain('Dang Lan 179');expect(selected.searchText).toContain(supplier.code);
  expect(opts.customers.every((x:object)=>!('searchText' in x))).toBe(true);
 }
 const opts=await get('/reports/filter-options');
 expect(opts.customers.find((x:{id:string})=>x.id===customer.id)).toEqual({id:customer.id,label:'Dang Mai 179'});
 expect(opts).not.toHaveProperty('suppliers');
});
