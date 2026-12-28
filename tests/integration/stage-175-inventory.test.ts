import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const schema='stage175_inventory_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,warehouse:string,chai:string,hop:string,cash:string,supplier:string,category:string;

const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
async function post(path:string,payload:object,status=200){
 const r=await call('POST',path,payload);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function get(path:string){
 const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(200);return r.json();
}
async function session(role:'ADMIN'|'STAFF'){
 const id=(await db.insertInto('users').values({issuer:'stage175-inventory',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow()).id;
 const token=randomUUID();
 await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+1800000)}).execute();
 if(role==='STAFF')await db.insertInto('user_permissions').values(['report.daily.view','report.daily.money','report.daily.export','report.daily.print','product.view'].map(permission_code=>({user_id:id,permission_code}))).execute();
 return 'mya_session='+token;
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
 db=makeDb(url.href);await migrate(db,schema);
 const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3182,DATABASE_URL:url.href,
   OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage175-inventory-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
 admin=await session('ADMIN');staff=await session('STAFF');
 warehouse=(await db.insertInto('warehouses').values({code:'I175',name:'Kho mẫu 175'}).returning('id').executeTakeFirstOrThrow()).id;
 chai=(await post('/units',{name:'Chai'},201)).id;hop=(await post('/units',{name:'Hộp'},201)).id;
 supplier=(await post('/suppliers',{requestId:randomUUID(),name:'NCC kho 175'},201)).id;
 category=(await post('/catalog-settings/categories',{name:'Nhóm mặc định 175'},201)).id;
 cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
},120000);
afterAll(async()=>{vi.useRealTimers();await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const day=(offset=0)=>new Date(Date.now()+7*3600000+offset*86400000).toISOString().slice(0,10);
const at=async<T,>(timestamp:string,fn:()=>Promise<T>)=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(timestamp));
 try{return await fn();}finally{vi.useRealTimers();}
};
const report=(mode:string,from:string,to=from,extra:object={})=>post('/reports/snapshots',{report:mode,from,to,...extra},201);
const product=async(code:string,unitId:string,extra:object={})=>(await post('/products',{sku:code,name:'Hàng mẫu '+code,baseUnitId:unitId,categoryId:category,salePriceVnd:3000,...extra},201)).id as string;
async function opening(id:string,quantity:number,postedAt:string,unitCost?:string){
 return db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID(),postedAt:new Date(postedAt)},
   [{lineId:randomUUID(),productId:id,quantityBase:quantity,...(unitCost===undefined?{}:{unitCost})}]));
}
async function receipt(id:string,unitId:string,quantity:number,price:string){
 const draft=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:id,unitId,quantity,unitPriceMinor:price}]},201);
 return post('/purchase-receipts/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
}
const immutableState=async()=>Promise.all([
 db.selectFrom('stock_balances').selectAll().orderBy('warehouse_id').orderBy('product_id').execute(),
 db.selectFrom('stock_movements').selectAll().orderBy('id').execute(),
 db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute(),
]);
type Row={id:string;code:string;label:string;amountVnd:string|null;at:string;values:string[];source?:{kind:string;id:string}};

it('175.3: historical signed inventory at ledger cutoff, inactive and fractional cost; current total equals dashboard exactly',async()=>{
 const a=await product('I175-A',chai),b=await product('I175-B',hop),n=await product('I175-NEG',chai);
 const beforeDay=day(-3),later=day(-1),historical=day(-2),today=day();
 for(const [id,qty,cost] of [[a,2,'10.123456'],[b,1,'0.333333'],[n,-2,'10.125001']] as const)
  await opening(id,qty,beforeDay+'T10:00:00+07:00',cost);
 const business='/product-business-status/sku/'+b;
 const status=await get(business+'?active=false');
 const stopped=await call('PATCH',business,{version:status.version,active:false,confirmed:true});expect(stopped.statusCode,stopped.body).toBe(200);
 await at(later+'T10:00:00+07:00',()=>receipt(a,chai,1,'20'));
 const unchanged=await immutableState();
 const old=await report('GOODS_STOCK_VALUE',historical);
 expect(old).toMatchObject({totalVnd:'0.330243',count:3,rows:expect.arrayContaining([
  expect.objectContaining({code:'I175-A',amountVnd:'20.246912',values:['Chai','2','10.123456']}),
  expect.objectContaining({code:'I175-B',amountVnd:'0.333333',values:['Hộp','1','0.333333']}),
  expect.objectContaining({code:'I175-NEG',amountVnd:'-20.250002',values:['Chai','-2','10.125001']})
 ])});
 const current=await report('GOODS_STOCK_VALUE',today);
 expect(current.rows).toContainEqual(expect.objectContaining({code:'I175-A',amountVnd:'40.246911',values:['Chai','3','13.415637']}));
 const dash=await get('/dashboard/inventory');
 expect(current.totalVnd).toBe('20.330242');expect(current.totalVnd).toBe(dash.valueVnd);
 expect(current.projection.stats).toEqual(expect.arrayContaining([{label:'Tồn · Chai',value:'1'},{label:'Tồn · Hộp',value:'1'}]));
 const csv=await call('POST','/reports/snapshots/'+current.id+'/export',{format:'csv'});
 expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain('20.330242');
 const xlsx=await call('POST','/reports/snapshots/'+current.id+'/export',{format:'xlsx'});
 expect(xlsx.statusCode).toBe(200);expect(zipEntry(xlsx.rawPayload,'xl/worksheets/sheet1.xml')).toContain('<v>20.330242</v>');
 expect(await immutableState()).toEqual(unchanged);
});

it('175.3: unknown cost is N/A, zero stock remains zero, and future movement is excluded at asOf',async()=>{
 const unknown=await product('I175-UNKNOWN',chai),zero=await product('I175-ZERO',hop),future=await product('I175-FUTURE',chai);
 await opening(unknown,2,day(-1)+'T09:00:00+07:00');
 await opening(future,7,new Date(Date.now()+3600000).toISOString(),'123.000001');
 const missing=await report('GOODS_STOCK_VALUE',day(),day(),{sku:'I175-UNKNOWN'});
 expect(missing).toMatchObject({totalVnd:null,count:1,rows:[{code:'I175-UNKNOWN',amountVnd:null,values:['Chai','2',null]}]});
 expect(missing.projection.stats).toContainEqual({label:'SKU thiếu giá vốn',value:'1'});
 expect((await get('/dashboard/inventory')).valueVnd).toBeNull();
 for(const [code,id,unit] of [['I175-ZERO',zero,'Hộp'],['I175-FUTURE',future,'Chai']] as const){
  const r=await report('GOODS_STOCK_VALUE',day(),day(),{sku:code});
  expect(r).toMatchObject({totalVnd:'0.000000',count:1,rows:[{code,amountVnd:'0.000000',values:[unit,'0',null],source:{kind:'product',id}}]});
 }
 expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',future).executeTakeFirstOrThrow()).on_hand).toBe(7);
});

it('175.4: half-open VN period, same timestamp by version, converted unit and actual stocktake delta match stock card; sale return/quick return in next period',async()=>{
 const parent=(await db.insertInto('categories').values({name:'Nhóm kho 175'}).returning('id').executeTakeFirstOrThrow()).id;
 const child=(await db.insertInto('categories').values({name:'Con kho 175',parent_id:parent}).returning('id').executeTakeFirstOrThrow()).id;
 const id=await product('I175-MOVE',chai,{categoryId:child,unitSetup:{conversions:[{unitId:hop,factor:2,salePriceVnd:6000}]}});
 const prior=day(-2),period=day(-1),today=day();
 await opening(id,8,prior+'T23:59:59.999+07:00','1000');
 const [received,sold]=await at(period+'T00:00:00+07:00',async()=>{
   const r=await receipt(id,chai,2,'1000');
   const invoice=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'6000',cashTenderVnd:'6000',bankVnd:'0',confirmed:true,
     lines:[{productId:id,unitId:hop,quantity:1,expectedFactor:2,expectedUnitPriceVnd:'6000'}]});
   return [r,invoice] as const;
 });
 const counted=await at(period+'T10:00:00+07:00',async()=>{
  const draft=await post('/stocktakes',{requestId:randomUUID(),note:'Chênh lệch mẫu',lines:[{productId:id,actual:6,version:3}]},201);
  const preview=await post('/stocktakes/'+draft.id+'/balance-preview',{expectedVersion:draft.version});
  await post('/stocktakes/'+draft.id+'/balance',{expectedVersion:draft.version,previewToken:preview.previewToken,operationId:randomUUID()});
  await post('/bookings',{requestId:randomUUID(),lines:[{productId:id,unitId:chai,quantity:1}]},201);
  return draft;
 });
 const original=await get('/invoices/'+sold.id);
 const ret=await at(today+'T00:00:00+07:00',()=>post('/sales-returns',{invoiceId:sold.id,requestId:randomUUID(),expectedValueVnd:'6000',confirmedSellable:true,reason:'Mẫu trả nguyên vẹn',
   lines:[{invoiceLineId:original.lines[0].id,quantity:1}]}));
 const quickBody={requestId:randomUUID(),warehouseId:warehouse,accountId:cash,reason:'Trả nhanh mẫu',confirmed:true,expectedValueVnd:'500',
   lines:[{productId:id,unitId:chai,quantity:1,expectedFactor:1,unitRefundVnd:'500',sellable:true}]};
 const quick=await post('/sales-returns/quick',quickBody);
 const damaged=await post('/sales-returns/quick',{...quickBody,requestId:randomUUID(),reason:'Mẫu hỏng',lines:[{...quickBody.lines[0],sellable:false}]});
 const before=await immutableState(),filters={sku:'i175-move',categoryIds:[parent,child]};
 const summary=await report('GOODS_STOCK_MOVEMENT',period,period,filters);
 expect(summary).toMatchObject({totalVnd:null,count:1,projection:{money:false},rows:[{code:'I175-MOVE',values:['Chai','8','2','4','6']}]});
 expect(summary.projection.stats).toContainEqual({label:'Tồn cuối · Chai',value:'6'});
 const detail=await report('GOODS_STOCK_DETAIL',period,period,filters);
 expect(detail).toMatchObject({totalVnd:null,count:3,projection:{money:false},rows:[
  {code:received.code,source:{kind:'purchase-receipt',id:received.id},values:['Chai','Kho mẫu 175','Nhập hàng','2','8','2','0','10']},
  {code:sold.code,source:{kind:'invoice',id:sold.id},values:['Chai','Kho mẫu 175','Bán tại quầy','3','10','0','2','8']},
  {code:counted.code,source:{kind:'stocktake',id:counted.id},values:['Chai','Kho mẫu 175','Kiểm kho','4','8','0','2','6']},
 ]});
 expect(detail.rows[0].at).toBe(detail.rows[1].at);
 const card=await get('/products/'+id+'/stock-ledger') as {id:string;delta:number;before:number;after:number;occurredAt:string}[];
 for(const row of detail.rows as Row[]){
  const movement=card.find(x=>x.id===row.id);
  expect(movement).toMatchObject({delta:Number(row.values[5])-Number(row.values[6]),before:Number(row.values[4]),after:Number(row.values[7]),occurredAt:row.at});
 }
 const todaySummary=await report('GOODS_STOCK_MOVEMENT',today,today,filters);
 expect(todaySummary.rows).toMatchObject([{code:'I175-MOVE',values:['Chai','6','3','0','9']}]);
 const todayDetail=await report('GOODS_STOCK_DETAIL',today,today,filters);
 expect(todayDetail.rows.map((x:Row)=>x.code)).toEqual([ret.code,quick.code]);
 expect(todayDetail.rows.map((x:Row)=>x.code)).not.toContain(damaged.code);
 const csv=await call('POST','/reports/snapshots/'+todayDetail.id+'/export',{format:'csv'});
 expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain(quick.code);
 expect(await immutableState()).toEqual(before);
},120000);

it('175.3/4: Admin-only inventory reads and output; Staff daily report scope cannot access or export another snapshot',async()=>{
 for(const mode of ['GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL']){
  const r=await call('POST','/reports/snapshots',{report:mode,from:day(),to:day()},staff);expect(r.statusCode,r.body).toBe(403);
 }
 const snap=await report('GOODS_STOCK_VALUE',day(),day(),{sku:'I175-A'});
 expect((await call('GET','/reports/snapshots/'+snap.id,undefined,staff)).statusCode).toBe(404);
 expect((await call('POST','/reports/snapshots/'+snap.id+'/export',{format:'csv'},staff)).statusCode).toBe(404);
});

it('175.4: purchase return, pickup, carrier return and opening source identities stay aligned to stock ledger',async()=>{
 const id=await product('I175-TYPES',chai),today=day();
 await opening(id,2,new Date().toISOString(),'1000');
 const received=await receipt(id,chai,5,'1000');
 const source=await get('/purchase-return-sources/'+received.id);
 const draft=await post('/purchase-returns',{receiptId:received.id,requestId:randomUUID(),note:'Mẫu trả NCC',lines:[{receiptLineId:source.lines[0].id,quantity:1}]},201);
 const purchaseReturn=await post('/purchase-returns/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
 const buyer=await post('/customers',{requestId:randomUUID(),name:'Khách mẫu giao kho 175',primaryPhone:'0901750001'},201);
 const shipment=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:buyer.id,recipient:'Mẫu giao kho',phone:'0901750001',address:'Địa chỉ mẫu',
   shippingVnd:'0',expectedTotalVnd:'3000',confirmed:true,lines:[{productId:id,unitId:chai,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'3000'}]});
 const transition=(to:string,version:number,reason?:string)=>post('/shipments/'+shipment.id+'/transitions',{requestId:randomUUID(),to,expectedVersion:version,confirmed:true,...(reason?{reason}:{})});
 const prePickup=await report('GOODS_STOCK_DETAIL',today,today,{sku:'I175-TYPES'});
 expect(prePickup.count).toBe(3);expect(prePickup.rows.map((r:Row)=>r.code)).not.toContain(shipment.code);
 await transition('PICKING',1);await transition('PICKED_UP',2);await transition('IN_TRANSIT',3);await transition('RETURN_PENDING',4,'Thử chuyển hoàn');await transition('RETURNING',5);
 const detail=await get('/shipments/'+shipment.id);
 await post('/shipments/'+shipment.id+'/return',{requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id:detail.lines[0].id,good:1}]});
 const before=await immutableState();
 const summary=await report('GOODS_STOCK_MOVEMENT',today,today,{sku:'I175-TYPES'});
 expect(summary).toMatchObject({count:1,rows:[{code:'I175-TYPES',values:['Chai','0','8','2','6']}]});
 const rows=await report('GOODS_STOCK_DETAIL',today,today,{sku:'I175-TYPES'});
 const openingMove=await db.selectFrom('stock_movements').select(['id','document_id']).where('product_id','=',id).where('kind','=','OPENING').executeTakeFirstOrThrow();
 expect(rows).toMatchObject({count:5,rows:[
  {id:openingMove.id,code:'Tồn đầu kỳ',values:['Chai','Kho mẫu 175','Tồn đầu kỳ','1','0','2','0','2']},
  {code:received.code,source:{kind:'purchase-receipt',id:received.id}},
  {code:purchaseReturn.code,source:{kind:'purchase-return',id:draft.id},values:['Chai','Kho mẫu 175','Trả hàng nhập','3','7','0','1','6']},
  {code:shipment.code,source:{kind:'shipment',id:shipment.id},values:['Chai','Kho mẫu 175','Lấy hàng giao','4','6','0','1','5']},
  {code:shipment.code,source:{kind:'shipment',id:shipment.id},values:['Chai','Kho mẫu 175','Chuyển hoàn','5','5','1','0','6']}
 ]});
 expect(rows.rows[0]).not.toHaveProperty('source');
 const card=await get('/products/'+id+'/stock-ledger');
 expect(card.filter((r:{shipment?:{id:string}})=>r.shipment?.id===shipment.id)).toHaveLength(2);
 expect(await immutableState()).toEqual(before);
},120000);
it('175.3/4: enforced balance foreign key and unverified current ledger fails closed',async()=>{
 const id=await product('I175-BROKEN',chai);
 await opening(id,1,day(-1)+'T09:00:00+07:00','1000');
 await expect(db.deleteFrom('stock_balances').where('warehouse_id','=',warehouse).where('product_id','=',id).execute()).rejects.toThrow(/foreign key/i);
 // Deliberately inject a corrupt balance in this disposable test schema, not a
 // legitimate business operation; ensure the report does not conceal it.
 await db.updateTable('stock_balances').set({on_hand:2}).where('warehouse_id','=',warehouse).where('product_id','=',id).execute();
 try{
  for(const mode of ['GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL']){
   const r=await call('POST','/reports/snapshots',{report:mode,from:day(),to:day(),sku:'I175-BROKEN'});
   expect(r.statusCode,r.body).toBe(409);expect(r.json().code).toBe('REPORT_SOURCE_UNVERIFIED');
   expect(r.json().detail).toContain('I175-BROKEN');
  }
 }finally{await db.updateTable('stock_balances').set({on_hand:1}).where('warehouse_id','=',warehouse).where('product_id','=',id).execute();}
});
