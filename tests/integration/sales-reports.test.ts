import {readSalesReport} from '../../apps/server/src/modules/reports/sales.js';
import type {ReportInput} from '../../apps/server/src/modules/reports/contract.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='sales154_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,actor:string,warehouse:string,bank:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(url:string,payload:object,status=200) {
  const r=await call('POST',url,payload);
  expect(r.statusCode,r.body).toBe(status);
  return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test')) throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'pos-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');
  warehouse=(await db.insertInto('warehouses').values({code:'POS104',name:'Kho POS thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201);
  bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'POS-01',barcode:'000001',name:'Son Đỏ %',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-POS-104',name:'Hồ Khánh',primary_phone:'0912345678',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:18,unitCost:'2000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const sale=(extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'10000',
  cashTenderVnd:'10000',bankVnd:'0',confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}],...extra});


it('sales-date modes reconcile allocated payment, historical gross profit, return value and missing delivery cost',async()=>{
 const invoice=await post('/pos/checkout',sale({customerId:customer,expectedTotalVnd:'20000',cashTenderVnd:'5000',allowReceivable:true,lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000'}]}));
 const line=(await call('GET','/invoices/'+invoice.id)).json().lines[0];
 const returned=await post('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),lines:[{invoiceLineId:line.id,quantity:1}],reason:'Fixture return',expectedValueVnd:'10000',confirmedSellable:true});
 expect(returned).toMatchObject({debtOffsetVnd:'10000',refundDueVnd:'0'});
 const at=new Date(Date.now()+1000),day=new Date(+at+7*3600000).toISOString().slice(0,10);
 const report=async(mode:string,extra:object={})=>readSalesReport(db,{id:actor,role:'ADMIN'}, {report:mode,from:day,to:day,...extra} as unknown as ReportInput,at);
 const time=await report('SALES_TIME',{customerId:customer});
 expect(time.rows).toContainEqual(expect.objectContaining({id:invoice.id,amountVnd:'20000',values:['5000','5000']}));
 expect(time.rows).toContainEqual(expect.objectContaining({id:returned.id,amountVnd:'-10000'}));
 const historical=await report('SALES_GROSS_PROFIT',{customerId:customer});
 expect(historical.rows).toContainEqual(expect.objectContaining({id:invoice.id,values:['5000','5000','4000.000000','16000.000000','80.00']}));
 expect(historical.rows).toContainEqual(expect.objectContaining({id:returned.id,values:[null,null,'-2000.000000','-8000.000000',null]}));
 expect(historical.stats).toContainEqual({label:'Lợi nhuận gộp (VND)',value:'8000.000000'});
 expect((await report('SALES_RETURNS',{customerId:customer})).rows).toEqual([expect.objectContaining({id:returned.id,amountVnd:'10000',values:['10000','0','0',expect.any(String)]})]);
 expect((await report('SALES_TIME',{customerId:randomUUID()})).rows).toEqual([]);
 await post('/customers/'+customer+'/debt/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'5000',confirmed:true,reason:'Fixture repayment'},201);
 const paidAfter=await readSalesReport(db,{id:actor,role:'ADMIN'},{report:'SALES_TIME',from:day,to:day} as unknown as ReportInput,new Date(Date.now()+1000));
 expect(paidAfter.rows).toContainEqual(expect.objectContaining({id:invoice.id,amountVnd:'20000',values:['10000','0']}));
 expect((await report('SALES_TIME',{creatorIds:[actor],saleMethod:'DELIVERY'})).rows).toEqual([]);
 await expect(readSalesReport(db,{id:actor,role:'STAFF',permissions:['report.daily.view','report.daily.money']},{report:'SALES_GROSS_PROFIT',from:day,to:day} as unknown as ReportInput,at)).rejects.toMatchObject({status:403});
 const delivery=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,recipient:'Fixture',phone:'0900000000',address:'Fixture',shippingVnd:'2000',expectedTotalVnd:'12000',confirmed:true,lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
 // Fresh as-of includes the invoice but no PICKUP cost. Do not substitute catalogue or average cost.
 const after=new Date(Date.now()+1000);
 const missing=await readSalesReport(db,{id:actor,role:'ADMIN'},{report:'SALES_GROSS_PROFIT',from:day,to:day} as unknown as ReportInput,after);
 expect(missing.rows).toContainEqual(expect.objectContaining({id:delivery.invoiceId,amountVnd:'10000',values:['0','10000',null,null,null]}));
 expect(missing.stats).toContainEqual({label:'Lợi nhuận gộp (VND)',value:'N/A'});
});
