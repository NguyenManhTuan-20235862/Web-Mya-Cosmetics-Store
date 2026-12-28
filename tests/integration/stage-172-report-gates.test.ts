import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='report_gate172_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,cash:string,warehouse:string,unit:string,product:string,replacement:string,customer:string;
const call=(method:'GET'|'POST',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
async function api(method:'GET'|'POST',path:string,payload?:object,status=200,cookie=admin){
  const reply=await call(method,path,payload,cookie);
  expect(reply.statusCode,path+' '+reply.body).toBe(status);
  return reply.json();
}
async function session(role:'ADMIN'|'STAFF'){
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600_000)}).execute();
  return {id,cookie:'mya_session='+token};
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture-only',S3_REGION:'us-east-1',S3_BUCKET:'report-gate172-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  const a=await session('ADMIN'),b=await session('STAFF');admin=a.cookie;staff=b.cookie;
  // Reports are allowed, but Staff has no product/invoice or cashbook grants.
  await db.insertInto('user_permissions').values(['report.daily.view','report.daily.view.others'].map(permission_code=>({user_id:b.id,permission_code}))).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'GATE172',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await api('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'GATE-759',name:'Hàng mẫu trả',base_unit_id:unit,sale_price_vnd:'759000'}).returning('id').executeTakeFirstOrThrow()).id;
  replacement=(await db.insertInto('products').values({sku:'GATE-39',name:'Hàng mẫu bán riêng',base_unit_id:unit,sale_price_vnd:'39000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'GATE-KH',name:'Khách mẫu',created_by:a.id}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [product,replacement].map(productId=>({lineId:randomUUID(),productId,quantityBase:10,unitCost:'10000'}))));
},120000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const day=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const reportBody=(report:string)=>({report,from:day(),to:day()});
const snap=(report:string,cookie=admin)=>api('POST','/reports/snapshots',reportBody(report),201,cookie);
const line=(productId:string,price:string)=>({productId,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:price});
const sellBody=(productId:string,price:string)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:price,cashTenderVnd:price,bankVnd:'0',confirmed:true,lines:[line(productId,price)]});
const fingerprint=async()=>{
  const tables=['stock_balances','stock_movements','sales_pos_invoices','sales_pos_invoice_lines','sales_pos_returns','sales_pos_return_lines','sales_pos_return_postings','cashbook_cash_entries'] as const;
  return Promise.all(tables.map(async table=>({table,value:(await sql<{v:string}>`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]') v from ${sql.table(table)} r`.execute(db)).rows[0]!.v})));
};

it('172.3 AC-REPORT-002: permitted receipt and expense stay posted in cashbook, with no separate financial report',async()=>{
  const post=async(direction:'receipt'|'expense',amountVnd:string)=>api('POST','/cashbook/vouchers',{requestId:randomUUID(),
    accountId:cash,direction,categoryId:direction==='receipt'?'OTHER_RECEIPT':'OTHER_EXPENSE',amountVnd,confirmed:true,counterparty:'Người mẫu',note:'Thu chi thử'},201);
  const income=await post('receipt','100000'),out=await post('expense','25000');
  expect([income.amountVnd,out.amountVnd]).toEqual(['100000','-25000']);
  const before=await fingerprint();
  const data=await snap('DAILY_CASH');
  expect(data.totalVnd).toBe('75000');
  for(const item of [income,out]){
    expect(data.rows).toContainEqual(expect.objectContaining({id:item.id,amountVnd:item.amountVnd,source:{kind:'cash-voucher',id:item.id}}));
    expect(await api('GET','/cashbook/vouchers/'+item.id)).toMatchObject({id:item.id,amountVnd:item.amountVnd});
  }
  expect((await call('POST','/reports/snapshots',reportBody('FINANCIAL'))).statusCode).toBe(422);
  expect((await call('GET','/reports/financial')).statusCode).toBe(404);
  expect(await fingerprint()).toEqual(before);
});

it('172.3/174 AC-REPORT-041 AC-RSALES-030 AC-RGOODS-006: reject unsupported fields and never infer settlement from separate sales',async()=>{
  const old=await api('POST','/pos/checkout',sellBody(product,'759000'));
  const detail=await api('GET','/invoices/'+old.id);
  const body={requestId:randomUUID(),invoiceId:old.id,expectedValueVnd:'759000',confirmedSellable:true,reason:'Mẫu trả hàng',lines:[{invoiceLineId:detail.lines[0].id,quantity:1}]};
  // An independent replacement sale is not an exchange settlement. Unsupported fields cannot post a combined operation.
  const prior=await fingerprint();
  for(const extra of [{exchangeLines:[line(replacement,'39000')]},{exchangeValueVnd:'39000',netRefundVnd:'720000'}]){
    expect((await call('POST','/sales-returns',{...body,...extra})).statusCode).toBe(422);
  }
  // DEC-174-001 opens only the explicit exchange contract; a legacy request still cannot post anything.
  expect((await call('POST','/sales-returns/exchange',{...body,exchangeLines:[line(replacement,'39000')]})).statusCode).toBe(422);
  expect((await call('POST','/pos/checkout',{...sellBody(replacement,'39000'),vatVnd:'3900'})).statusCode).toBe(422);
  expect((await call('POST','/pos/checkout',{...sellBody(replacement,'39000'),lines:[{...line(replacement,'39000'),unitId:undefined}]})).statusCode).toBe(422);
  expect(await fingerprint()).toEqual(prior);
  const returned=await api('POST','/sales-returns',body);
  const separate=await api('POST','/pos/checkout',sellBody(replacement,'39000'));
  const posted=await fingerprint();
  for(const report of ['DAILY_SALES','DAILY_GOODS','SALES_RETURNS','GOODS_SALES']){
    for(const extra of [{vat:true},{includeVat:true},{exchange:true},{goodsType:'PRODUCT'},{productType:'PRODUCT'},{unitId:unit}]){
      expect((await call('POST','/reports/snapshots',{...reportBody(report),...extra})).statusCode).toBe(422);
    }
    const data=await snap(report);
    const csv=await call('POST','/reports/snapshots/'+data.id+'/export',{format:'csv'});
    expect(csv.statusCode).toBe(200);
    expect(csv.body).not.toMatch(/\bVAT\b|Hàng đổi|Loại hàng|720[.,]?000/u);
    expect(data.projection.columns.map((c:{label:string})=>c.label).join(' ')).not.toMatch(/\bVAT\b|Hàng đổi|Loại hàng/u);
    if(report==='DAILY_SALES')expect(data.rows).toEqual(expect.arrayContaining([expect.objectContaining({id:old.id,amountVnd:'759000'}),expect.objectContaining({id:returned.id,amountVnd:'-759000'}),expect.objectContaining({id:separate.id,amountVnd:'39000'})]));
    if(report==='SALES_RETURNS')expect(data.rows).toEqual([expect.objectContaining({id:returned.id,amountVnd:'759000',values:expect.arrayContaining(['0','759000'])})]);
    if(report==='GOODS_SALES')expect(data.rows).toEqual(expect.arrayContaining([expect.objectContaining({code:'GATE-759',amountVnd:'0',values:['Hộp','1','759000','1','-759000']}),expect.objectContaining({code:'GATE-39',amountVnd:'39000'})]));
  }
  expect((await db.selectFrom('cashbook_cash_entries').select('amount_vnd').where('return_id','=',returned.id).execute())).toEqual([]);
  expect(await fingerprint()).toEqual(posted);
});

it('172.3 AC-RGOODS-021: daily goods report grants no product access; full goods report and product deep link denied to Staff',async()=>{
  await api('POST','/pos/checkout',sellBody(product,'759000'));
  const ownerPage=await snap('DAILY_GOODS');
  expect(ownerPage.rows.some((r:{values:string[]})=>r.values.includes('GATE-759'))).toBe(true);
  const staffPage=await snap('DAILY_GOODS',staff);
  expect(staffPage.totalVnd).toBeNull();
  expect(staffPage.rows.length).toBeGreaterThan(0);
  expect(staffPage.rows.every((r:{source?:unknown;amountVnd:string|null})=>r.source===undefined&&r.amountVnd===null)).toBe(true);
  expect((await call('POST','/reports/snapshots',reportBody('GOODS_SALES'),staff)).statusCode).toBe(403);
  for(const route of ['/products','/product-catalog','/products/'+product+'/forecast','/products/'+product+'/units']){
    expect((await call('GET',route,undefined,staff)).statusCode).toBe(403);
  }
  const ownerGoods=await snap('GOODS_SALES');
  expect(ownerGoods.rows.some((r:{code:string;source?:unknown})=>r.code==='GATE-759'&&r.source===undefined)).toBe(true);
  expect((await call('GET','/reports/snapshots/'+ownerGoods.id,undefined,staff)).statusCode).toBe(404);
});

it('172.3 AC-REPORT-041: pending delivery contributes only evidenced amount and leaves unposted cost unknown',async()=>{
  const delivery=await api('POST','/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,
    recipient:'Người nhận mẫu',phone:'0900000012',address:'Địa chỉ mẫu',shippingVnd:'5000',expectedTotalVnd:'44000',confirmed:true,lines:[line(replacement,'39000')]});
  const before=await fingerprint();
  const goods=await api('POST','/reports/snapshots',{...reportBody('DAILY_GOODS'),sku:'GATE-39'},201);
  const pending=goods.rows.find((r:{source?:{id:string}})=>r.source?.id===delivery.id);
  expect(pending).toMatchObject({amountVnd:'39000',values:['GATE-39','Hàng mẫu bán riêng','1',null]});
  expect(goods.projection.stats).toEqual(expect.arrayContaining([{label:'Giá vốn ròng (VND)',value:'N/A'},{label:'Lợi nhuận gộp (VND)',value:'N/A'}]));
  const csv=await call('POST','/reports/snapshots/'+goods.id+'/export',{format:'csv'});
  expect(csv.statusCode).toBe(200);expect(csv.body).toContain('N/A');
  expect(await fingerprint()).toEqual(before);
});
