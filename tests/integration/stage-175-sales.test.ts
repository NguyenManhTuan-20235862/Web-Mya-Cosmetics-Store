import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage175_sales_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5299';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,warehouse:string,unit:string,customer:string,cookie:string;
const call=(method:'GET'|'POST'|'PATCH'|'DELETE',url:string,payload?:object)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin},...(payload&&{payload})});
async function get(url:string){const r=await call('GET',url);expect(r.statusCode,r.body).toBe(200);return r.json();}
async function post(url:string,payload:object,status=200){const r=await call('POST',url,payload);expect(r.statusCode,r.body).toBe(status);return r.json();}
beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test');
  root=makeDb(u.href);await root.schema.createSchema(schema).execute();
  u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3199,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage175-sales-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin mẫu',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
  cookie='mya_session='+token;
  warehouse=(await db.insertInto('warehouses').values({code:'R175',name:'Kho kiểm thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201);
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-175-R',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
},120000);
afterAll(async()=>{vi.useRealTimers();await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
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

const stat=(s:{projection:{stats:{label:string;value:string}[]}},label:string)=>s.projection.stats.find(x=>x.label===label)?.value;
const rowBy=(s:{rows:{id:string;code:string;values:unknown[]}[]},id:string)=>s.rows.find(r=>r.id===id);
it('175.1 AC-RSALES-025/026/027: exact line/header discount, no double allocation, sale-day source and zero denominator',async()=>{
  const a=await sku('175-A','Gross A','1000000'),b=await sku('175-B','Gross B','1000000');
  const e=await post('/employees',{requestId:randomUUID(),code:'NV-175-A',displayName:'Trùng tên'},201);
  const other=await post('/employees',{requestId:randomUUID(),code:'NV-175-B',displayName:'Trùng tên'},201);
  const inv=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,sellerId:e.id,expectedTotalVnd:'4500000',cashTenderVnd:'4500000',bankVnd:'0',confirmed:true,
    documentDiscount:{kind:'AMOUNT',value:'300000'},lines:[{productId:a,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'1000000',discount:{kind:'AMOUNT',value:'200000'}},{productId:b,unitId:unit,quantity:3,expectedFactor:1,expectedUnitPriceVnd:'1000000'}]});
  const result=await report('SALES_DISCOUNTS',{sellerId:e.id});
  expect(result).toMatchObject({count:1,totalVnd:'500000'});
  expect(rowBy(result,inv.id)?.values).toEqual(['5000000','200000','300000','4500000','10.00']);
  const free=await sku('175-FREE','Free sample','0');
  const zero=await sale(free,1,'0','0',{sellerId:other.id});
  expect(rowBy(await report('SALES_DISCOUNTS',{sellerId:other.id}),zero.id)?.values).toEqual(['0','0','0','0',null]);
  const promo=await sku('175-PROMO','Selected price sample','100000');
  const list=(await db.insertInto('sale_price_lists').values({name:'Ưu đãi mẫu',active:true,starts_at:new Date(Date.now()-86400000),ends_at:new Date(Date.now()+86400000),created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('sale_price_overrides').values({price_list_id:list,product_id:promo,unit_id:unit,price_vnd:'80000'}).execute();
  const discounted=await sale(promo,1,'80000','80000',{sellerId:other.id,priceListId:list});
  expect(rowBy(await report('SALES_DISCOUNTS',{sellerId:other.id}),discounted.id)?.values).toEqual(['80000','0','0','80000','0.00']);
  const delivery=()=>post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,sellerId:e.id,recipient:'Fixture',phone:'0900000000',address:'Fixture',shippingVnd:'20000',expectedTotalVnd:'920000',confirmed:true,documentDiscount:{kind:'AMOUNT',value:'100000'},lines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'1000000'}]});
  const delivered=await delivery(),canceled=await delivery();await post('/delivery-invoices/'+canceled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Cancelled sample'});
  const del=await report('SALES_DISCOUNTS',{saleMethod:'DELIVERY',sellerId:e.id});
  expect(del).toMatchObject({count:1,totalVnd:'100000'});expect(rowBy(del,delivered.invoiceId)?.values).toEqual(['1000000','0','100000','900000','10.00']);
  const cmp=await report('SALES_DISCOUNTS',{sellerId:e.id});
  expect(cmp.totalVnd).toBe('600000');expect(stat(cmp,'Tổng giảm giá (VND)')).toBe('600000');expect(stat(cmp,'Tỷ lệ giảm (%)')).toBe('10.00');
  const csv=await call('POST','/reports/snapshots/'+cmp.id+'/export',{format:'csv'});expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain('500000');
  const source=(await get('/invoices/'+inv.id)).lines.find((l:{productId:string})=>l.productId===a);
  // A return is its own event, not another discount. 1 returned unit of net 1,687,500 -> 843,750.
  await returnItem(inv.id,source.id,1,'843750');
  const after=await report('SALES_DISCOUNTS',{sellerId:e.id});expect(after.totalVnd).toBe(cmp.totalVnd);expect(after.rows).toEqual(cmp.rows);
  const employee=await report('EMPLOYEE_SALES');const alias=await report('SALES_EMPLOYEES');
  expect(alias.rows).toEqual(employee.rows);expect(alias.projection).toEqual(employee.projection);expect(alias.totalVnd).toBe(employee.totalVnd);expect(alias.top10).toEqual(employee.top10);
  expect(alias.rows.filter((r:{label:string})=>r.label==='Trùng tên')).toHaveLength(2);
  const scoped=await report('SALES_EMPLOYEES',{sellerId:e.id}),expected=await report('EMPLOYEE_SALES',{sellerId:e.id});expect(scoped.rows).toEqual(expected.rows);
},120000);

it('175.2 GOODS_PROFIT shares document proof and historical signed cost; groups and filters, missing pickup cost N/A',async()=>{
  const a=await sku('175-PROFIT-A','Profit A','100000'),b=await sku('175-PROFIT-B','Profit B','200000');
  const inv=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'500000',cashTenderVnd:'500000',bankVnd:'0',confirmed:true,
    lines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'},{productId:b,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'200000'}]});
  const detail=await get('/invoices/'+inv.id),l=detail.lines.find((x:{productId:string})=>x.productId===b);
  await returnItem(inv.id,l.id,1,'200000');
  const supplier=(await db.insertInto('suppliers').values({name:'NCC mẫu đổi giá vốn'}).returning('id').executeTakeFirstOrThrow()).id;
  const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:a,unitId:unit,quantity:20,unitPriceMinor:'9000'}]},201);
  await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
  const goods=await report('GOODS_PROFIT',{sku:'175-PROFIT'});expect(goods.totalVnd).toBe('300000');
  expect(stat(goods,'Giá vốn ròng (VND)')).toBe('2000.000000');expect(stat(goods,'Lợi nhuận gộp (VND)')).toBe('298000.000000');
  const one=await report('GOODS_PROFIT',{sku:'175-PROFIT-B'});expect(one.totalVnd).toBe('200000');expect(stat(one,'Giá vốn ròng (VND)')).toBe('1000.000000');
  const grouped=await report('GOODS_PROFIT',{sku:'175-PROFIT',groupBy:'GROUP'});expect(grouped.totalVnd).toBe(goods.totalVnd);expect(grouped.count).toBe(1);expect(stat(grouped,'Giá vốn ròng (VND)')).toBe('2000.000000');
  const pending=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,recipient:'Fixture',phone:'0900000000',address:'Fixture',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,lines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  const missing=await report('GOODS_PROFIT',{sku:'175-PROFIT'});expect(missing.totalVnd).toBe('400000');expect(stat(missing,'Giá vốn ròng (VND)')).toBe('N/A');expect(stat(missing,'Lợi nhuận gộp (VND)')).toBe('N/A');
  const file=await call('POST','/reports/snapshots/'+missing.id+'/export',{format:'csv'});expect(file.body).toContain('1 đơn giao chưa lấy hàng');
  // N/A must say why: one order is still waiting for pickup, so no stock cost exists yet.
  const waiting=(r:{projection:{notes:string[]}})=>r.projection.notes.filter(n=>n.includes('đơn giao chưa lấy hàng'));
  expect(waiting(goods)).toEqual([]);
  expect(waiting(missing)).toEqual(['1 đơn giao chưa lấy hàng nên chưa có giá vốn; lợi nhuận liên quan hiện N/A đến khi lấy hàng.']);
  expect(waiting(await report('GOODS_PROFIT',{sku:'175-PROFIT-B'}))).toEqual([]);
  for(const mode of ['SALES_GROSS_PROFIT','CUSTOMER_PROFIT'])expect(waiting(await report(mode,{customerId:customer})),mode).toHaveLength(1);
  expect(waiting(await report('EMPLOYEE_PROFIT'))).toHaveLength(1);
  expect(waiting(await report('SALES_TIME'))).toEqual([]);
  expect(pending.id).toBeTruthy();const gross=await report('SALES_GROSS_PROFIT'),all=await report('GOODS_PROFIT');expect(all.totalVnd).toBe(gross.totalVnd);expect(stat(all,'Giá vốn ròng (VND)')).toBe(stat(gross,'Giá vốn ròng (VND)'));
},120000);
it('175.1/2 damaged legacy fixture: no inferred discount or SKU value if source proof is missing',async()=>{
  const a=await sku('175-PROOF-LEGACY-A','Legacy A','100000'),b=await sku('175-PROOF-LEGACY-B','Legacy B','100000');
  const zero=await sale(a,1,'100000','100000');
  const discounted=await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'180000',cashTenderVnd:'180000',bankVnd:'0',confirmed:true,documentDiscount:{kind:'AMOUNT',value:'20000'},
    lines:[{productId:a,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'},{productId:b,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  // Deliberately construct unavailable legacy provenance ONLY in this isolated test schema.
  await db.transaction().execute(async trx=>{await sql`set local session_replication_role=replica`.execute(trx);
    await sql`update sales_pos_invoices set pricing_snapshot=null where id in (${zero.id},${discounted.id})`.execute(trx);
  });
  let r=await report('SALES_DISCOUNTS',{customerId:customer});
  const first=await get('/reports/snapshots/'+r.id+'?find='+encodeURIComponent(zero.code));
  const missing=await get('/reports/snapshots/'+r.id+'?find='+encodeURIComponent(discounted.code));
  expect(rowBy(first,zero.id)?.values).toEqual(['100000','0','0','100000','0.00']);
  expect(rowBy(missing,discounted.id)?.values).toEqual(['200000',null,null,'180000',null]);expect(missing.rows[0].amountVnd).toBeNull();expect(r.totalVnd).toBeNull();
  // Change a different SKU on the source document; even filtering only A must
  // fail closed because the entire immutable document value no longer matches.
  await db.transaction().execute(async trx=>{await sql`set local session_replication_role=replica`.execute(trx);await sql`update sales_pos_invoice_lines set net_vnd=net_vnd-1 where invoice_id=${discounted.id} and product_id=${b}`.execute(trx);});
  r=await report('GOODS_PROFIT',{sku:'175-PROOF-LEGACY-A'});expect(r.totalVnd).toBeNull();expect(stat(r,'Giá vốn ròng (VND)')).toBe('N/A');
},120000);

it('177.7 AC-RSALES-034/036 and AC-RGOODS-029/031: exact seller rank, inactive original seller, goods profit and signed margin',async()=>{
 const a=await post('/employees',{requestId:randomUUID(),code:'NV-177-A',displayName:'Trùng tên 177'},201);
 const b=await post('/employees',{requestId:randomUUID(),code:'NV-177-B',displayName:'Trùng tên 177'},201);
 const productA=(await db.insertInto('products').values({sku:'R177-PROFIT-A',name:'Hàng lợi nhuận mẫu A',base_unit_id:unit,sale_price_vnd:'1000000'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID(),postedAt:new Date(Date.now()-3*86400000)},[{lineId:randomUUID(),productId:productA,quantityBase:4,unitCost:'650000'}]));
 const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10),yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
 let productB:string,oldInvoice:{id:string};
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(yesterday+'T10:00:00+07:00'));
 try{productB=await sku('R177-PROFIT-B','Hàng lợi nhuận mẫu B','1000000');oldInvoice=await sale(productB,1,'1000000','1000000',{sellerId:b.id});}finally{vi.useRealTimers();}
 const first=await sale(productA,1,'1000000','1000000',{sellerId:a.id});
 const g=await report('GOODS_PROFIT',{from:today,to:today,sku:'R177-PROFIT-A'});
 expect(g).toMatchObject({count:1,totalVnd:'1000000',rows:[{code:'R177-PROFIT-A',values:['Chai','1','1000000','0','0','650000.000000','350000.000000','35.00']}]});
 expect(stat(g,'Lợi nhuận gộp (VND)')).toBe('350000.000000');expect(g.top10[0].amountVnd).toBe('350000.000000');
 const second=await sale(productA,1,'1000000','1000000',{sellerId:a.id});
 const old=await get('/invoices/'+oldInvoice!.id);await returnItem(oldInvoice!.id,old.lines[0].id,1,'1000000');
 const employee=await get('/employees/'+b.id);await post('/employees/'+b.id+'/status',{requestId:randomUUID(),status:'INACTIVE',expectedVersion:employee.version});
 const rank=await report('SALES_EMPLOYEES',{from:today,to:today,sellerIds:[a.id,b.id]});
 expect(rank).toMatchObject({count:2,totalVnd:'1000000',rows:[{code:'NV-177-A',amountVnd:'2000000'},{code:'NV-177-B',amountVnd:'-1000000'}]});
 expect(rank.top10.map((r:{amountVnd:string})=>r.amountVnd)).toEqual(['2000000','-1000000']);
 expect((await get('/reports/filter-options?report=SALES_EMPLOYEES')).sellers).toContainEqual(expect.objectContaining({id:b.id}));
 const negative=await report('GOODS_PROFIT',{from:today,to:today,sku:'R177-PROFIT-B'});expect(negative.totalVnd).toBe('-1000000');expect(stat(negative,'Tỷ suất gộp (%)')).toBe('N/A');
 const firstDetail=await get('/invoices/'+first.id);await returnItem(first.id,firstDetail.lines[0].id,1,'1000000');
 const secondDetail=await get('/invoices/'+second.id);await returnItem(second.id,secondDetail.lines[0].id,1,'1000000');
 const zero=await report('GOODS_PROFIT',{from:today,to:today,sku:'R177-PROFIT-A'});expect(zero.totalVnd).toBe('0');expect(stat(zero,'Tỷ suất gộp (%)')).toBe('N/A');
},120000);
