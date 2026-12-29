import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage179_employee_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,admin:string,warehouse:string,chai:string,hop:string,cash:string,bank:string;
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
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
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage179-employee-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'stage179',subject:randomUUID(),display_name:'Admin báo cáo thử',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();admin='mya_session='+token;
  await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600_000)}).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'ST179',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  chai=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  hop=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt mẫu',note:''},201)).id;
  bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',holder:'Mẫu',name:'Ngân hàng mẫu',note:'',isDefault:true},201)).id;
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




const employee=(code:string,displayName:string)=>post('/employees',{requestId:randomUUID(),code,displayName},201);
const customer=(phone:string)=>post('/customers',{requestId:randomUUID(),name:'Khách mẫu 179',primaryPhone:phone},201);
const sell=(sellerId:string,total:string,lines:ReturnType<typeof line>[],extra:object={})=>post('/pos/checkout',{
 requestId:randomUUID(),warehouseId:warehouse,sellerId,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,lines,...extra});
const period=(sellerIds:string[],mode='EMPLOYEE_SALES',day=today())=>report(mode,day,day,{sellerIds});
const previous=()=>new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
async function onDay<T>(day:string,task:()=>Promise<T>){
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(day+'T10:00:00+07:00'));
 try{return await task();}finally{vi.useRealTimers();}
}
it('179.5 REMP-02: exact two sellers 13,189,300 minus 2,235,000 equals 10,954,300',async()=>{
 const a=await employee('NV179-SHOP','shop'),b=await employee('NV179-HOANG','Hoàng');
 const p=await sku('179-FIX-A','8734300',chai,'100000'),q=await sku('179-FIX-B','2220000',chai,'100000'),r=await sku('179-FIX-R','2235000',chai,'100000');
 await sell(a.id,'8734300',[line(p,chai,'8734300')]);
 const invoice=await sell(b.id,'4455000',[line(q,chai,'2220000'),line(r,chai,'2235000')]);
 const detail=await get('/invoices/'+invoice.id);
 await returnSale(invoice.id,'2235000',[{invoiceLineId:detail.lines.find((x:{productId:string})=>x.productId===r).id,quantity:1}]);
 const snap=await period([a.id,b.id]);
 expect(snap).toMatchObject({count:2,totalVnd:'10954300',rows:[
  {code:a.code,label:'shop',amountVnd:'8734300',values:['8734300','0']},
  {code:b.code,label:'Hoàng',amountVnd:'2220000',values:['4455000','2235000']}
 ],projection:{stats:expect.arrayContaining([{label:'Doanh thu (VND)',value:'13189300'},{label:'Giá trị trả (VND)',value:'2235000'}])}});
});

it('179.5 REMP-04/05/06/07/18: original A 300k, three collections and B receives 100k next day',async()=>{
 const a=await employee('NV179-A','Người bán A'),b=await employee('NV179-B','Người nhận B'),c=await customer('0901790001');
 // B is the only owner account, linked to the employee receiving the return. A is the original seller.
 await db.updateTable('employees').set({user_id:actor}).where('id','=',b.id).execute();
 const p=await sku('179-COLLECT','100000',chai,'40000');
 const inv=await onDay(previous(),()=>sell(a.id,'300000',[line(p,chai,'100000',3)],{customerId:c.id,cashTenderVnd:'0',allowReceivable:true}));
 const first=await period([a.id,b.id],'EMPLOYEE_SALES',previous());
 expect(first).toMatchObject({count:1,totalVnd:'300000',rows:[{source:{kind:'employee',id:a.id},values:['300000','0']}]});
 for(const amount of ['100000','100000','100000']){
  const receipt=await post('/customers/'+c.id+'/debt/receipts',{requestId:randomUUID(),accountId:cash,amountVnd:amount,confirmed:true,reason:'Thu nợ mẫu'},201);
  expect(receipt.allocations).toEqual([{invoiceId:inv.id,amountVnd:amount}]);
  expect((await period([a.id,b.id],'EMPLOYEE_SALES',previous())).totalVnd).toBe('300000');
  expect((await period([a.id,b.id])).totalVnd).toBe('0');
 }
 expect((await get('/customers/'+c.id+'/debt')).ledgerBalanceVnd).toBe('0');
 const detail=await get('/invoices/'+inv.id);
 const ret=await call('POST','/sales-returns',{requestId:randomUUID(),invoiceId:inv.id,expectedValueVnd:'100000',confirmedSellable:true,reason:'B nhận trả mẫu',lines:[{invoiceLineId:detail.lines[0].id,quantity:1}]});
 expect(ret.statusCode,ret.body).toBe(200);
 expect(await get('/sales-returns/'+ret.json().id)).toMatchObject({sellerId:a.id});
 expect((await db.selectFrom('sales_pos_returns').select('created_by').where('id','=',ret.json().id).executeTakeFirstOrThrow()).created_by).toBe(actor);
 expect((await period([a.id,b.id],'EMPLOYEE_SALES',previous())).totalVnd).toBe('300000');
 expect(await period([a.id,b.id])).toMatchObject({count:1,totalVnd:'-100000',rows:[{source:{kind:'employee',id:a.id},values:['0','100000']}]});
 const together=await report('EMPLOYEE_SALES',previous(),today(),{sellerIds:[a.id,b.id]});
 expect(together).toMatchObject({count:1,totalVnd:'200000',rows:[{source:{kind:'employee',id:a.id},values:['300000','100000']}]});
 expect(await period([b.id])).toMatchObject({count:0,totalVnd:'0',rows:[]});
 expect(await period([a.id],'EMPLOYEE_PROFIT')).toMatchObject({totalVnd:'-100000',rows:[{values:['0','100000','-40000.000000','-60000.000000',null]}]});
 const sameDay=await sell(b.id,'100000',[line(p,chai,'100000')]);
 await returnSale(sameDay.id,'100000',[{invoiceLineId:(await get('/invoices/'+sameDay.id)).lines[0].id,quantity:1}]);
 expect(await period([b.id],'EMPLOYEE_PROFIT')).toMatchObject({totalVnd:'0',rows:[{values:['100000','100000','0.000000','0.000000',null]}]});
});

it('179.5 REMP-07/08/10: later COD, booking and cancelled delivery excluded, inactive seller remains in each mode',async()=>{
 const a=await employee('NV179-COD','NV COD nghỉ việc'),c=await customer('0901790002');
 const p=await sku('179-COD','100000',chai,'40000');
 const input=()=>({requestId:randomUUID(),warehouseId:warehouse,customerId:c.id,sellerId:a.id,recipient:'Mẫu',phone:'0901790002',address:'Mẫu',shippingVnd:'20000',expectedTotalVnd:'120000',confirmed:true,lines:[line(p,chai,'100000')]});
 const created=await onDay(previous(),async()=>{
  const s=await post('/delivery-invoices',input());
  for(const [to,expectedVersion] of [['PICKING',1],['PICKED_UP',2],['IN_TRANSIT',3],['DELIVERED',4]] as const)await post('/shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true});
  return s;
 });
 const draft=await post('/bookings',{requestId:randomUUID(),customerId:c.id,sellerId:a.id,lines:[{productId:p,unitId:chai,quantity:1}]},201);
 const opened=await post('/bookings',{requestId:randomUUID(),customerId:c.id,sellerId:a.id,lines:[{productId:p,unitId:chai,quantity:1}]},201);
 await post('/bookings/'+opened.id+'/open',{});
 const cancelled=await post('/delivery-invoices',input());
 await post('/delivery-invoices/'+cancelled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,reason:'Hủy thử',confirmed:true});
 expect(draft.id).toBeTruthy();
 expect(await period([a.id])).toMatchObject({count:0,totalVnd:'0',rows:[]});
 expect((await period([a.id],'EMPLOYEE_SALES',previous())).totalVnd).toBe('100000');
 await post('/delivery/cod',{rows:[{shipmentId:created.id,expectedVersion:5,netVnd:'115000',feeVnd:'5000'}],reference:randomUUID(),requestId:randomUUID(),confirmed:true,accountId:bank});
 expect((await get('/customers/'+c.id+'/debt')).ledgerBalanceVnd).toBe('0');
 const stopped=await post('/employees/'+a.id+'/status',{requestId:randomUUID(),expectedVersion:a.version,status:'INACTIVE'});
 expect(stopped.status).toBe('INACTIVE');
 for(const mode of ['EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS']){
  const options=await get('/reports/filter-options?report='+mode);
  expect(options.sellers).toContainEqual(expect.objectContaining({id:a.id}));
  expect(await period([a.id],mode,previous())).toMatchObject({count:1,totalVnd:'100000'});
  expect(await period([a.id],mode)).toMatchObject({count:0,totalVnd:'0',rows:[]});
 }
});

it('179.5 REMP-16/19/20: odd document discount, damaged return and distinct quantity units',async()=>{
 const a=await employee('NV179-DISCOUNT','NV giảm giá và hàng hỏng');
 const p=await sku('179-DISCOUNT-A','100000',chai,'40000');
 await db.insertInto('product_units').values({product_id:p,unit_id:hop,factor:2,direct_sale:true,sale_price_vnd:'100000'}).execute();
 const inv=await sell(a.id,'199999',[line(p,chai,'100000'),{...line(p,hop,'100000'),expectedFactor:2}],{documentDiscount:{kind:'AMOUNT',value:'1'}});
 expect(await period([a.id])).toMatchObject({totalVnd:'199999',rows:[{values:['199999','0']}]});
 const before=await period([a.id],'EMPLOYEE_GOODS');
 expect(before.rows).toHaveLength(2);
 expect(before.rows.map((x:{code:string;values:string[]})=>[x.code,x.values[1]])).toEqual(expect.arrayContaining([['179-DISCOUNT-A','Chai'],['179-DISCOUNT-A','Hộp']]));
 expect(before.rows.map((x:{amountVnd:string})=>x.amountVnd).sort()).toEqual(['100000','99999']);
 expect(before.projection.stats).toEqual(expect.arrayContaining([{label:'SL bán ròng · Chai',value:'1'},{label:'SL bán ròng · Hộp',value:'1'}]));
 expect(before.projection.quantityTop.map((x:{unit:string;quantity:string})=>[x.unit,x.quantity])).toEqual(expect.arrayContaining([['Chai','1'],['Hộp','1']]));
 const detail=await get('/invoices/'+inv.id);
 const returned=before.rows.find((x:{values:string[]})=>x.values[1]==='Chai').amountVnd;
 await post('/sales-returns',{requestId:randomUUID(),invoiceId:inv.id,lines:[{invoiceLineId:detail.lines.find((x:{unitName:string})=>x.unitName==='Chai').id,quantity:1}],reason:'Hàng hỏng mẫu',expectedValueVnd:returned,confirmedSellable:false,confirmedReceived:true});
 const net=String(199999n-BigInt(returned));
 expect(await period([a.id],'EMPLOYEE_PROFIT')).toMatchObject({count:1,totalVnd:net,rows:[{values:['199999',returned,'120000.000000',String(BigInt(net)-120000n)+'.000000',expect.any(String)]}]});
 expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',p).executeTakeFirstOrThrow()).on_hand).toBe(17);
});



it('179.5 REMP-24/25: preparing and abandoning print leaves stock, cash, debt and documents unchanged',async()=>{
 const a=await employee('NV179-PRINT','NV in mẫu');
 const p=await sku('179-PRINT','10000',chai,'4000');
 const c=await customer('0901790003');
 await sell(a.id,'10000',[line(p,chai,'10000')],{customerId:c.id});
 const {rows:tables}=await sql<{tablename:string}>`select tablename from pg_tables where schemaname=${schema} and
   (tablename ~ '^(stock_|cashbook_|sales_pos_|customer_debt_|supplier_.*debt_|purchase_receipts$|purchase_receipt_lines$|purchase_returns$|purchase_return_lines$|bookings$|booking_lines$|delivery_invoices$|shipments$|customers$|suppliers$|employees$|documents$)') order by tablename`.execute(db);
 const fingerprint=()=>Promise.all(tables.map(async({tablename})=>{
  const {rows}=await sql<{value:string}>`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]') value from ${sql.table(tablename)} r`.execute(db);
  return [tablename,rows[0]?.value];
 }));
 const before=await fingerprint();
 const snap=await period([a.id]);expect(snap.totalVnd).toBe('10000');
 const print=await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'print'});
 expect(print.statusCode).toBe(200);expect(print.rawPayload.subarray(0,4).toString()).toBe('%PDF');
 // No follow-up request is made after abandoning the prepared PDF.
 expect(await fingerprint()).toEqual(before);
 expect(await get('/reports/snapshots/'+snap.id)).toMatchObject({id:snap.id,count:1,totalVnd:'10000'});
 expect(await fingerprint()).toEqual(before);
});
