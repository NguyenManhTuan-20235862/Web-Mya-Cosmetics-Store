import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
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
});

