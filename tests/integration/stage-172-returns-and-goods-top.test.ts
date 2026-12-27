import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='report172_returns_'+randomUUID().replaceAll('-','');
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
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'reports-172-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin mẫu',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
  cookie='mya_session='+token;
  warehouse=(await db.insertInto('warehouses').values({code:'R172',name:'Kho kiểm thử'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-172-R',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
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

it('172.3 AC-RSALES-029 AC-RGOODS-025: two returns, exact fractional net, replayed refund once, and DEC-CXL-001 cancellation rejected',async()=>{
  const product=await sku('RET172-FRAC','Chai mẫu phần lẻ');
  const invoice=await sale(product,3,'10000','26999',{documentDiscount:{kind:'AMOUNT',value:'1'},lines:[
    {productId:product,unitId:unit,quantity:3,expectedFactor:1,expectedUnitPriceVnd:'10000',discount:{kind:'PERCENT',value:'10'}}]});
  const detail=await get('/invoices/'+invoice.id);
  expect(detail).toMatchObject({totalVnd:'26999',lines:[{quantity:3,netVnd:'26999'}]});
  const r1=await returnItem(invoice.id,detail.lines[0].id,1,'9000');
  const r2=await returnItem(invoice.id,detail.lines[0].id,2,'17999');
  expect(r1).toMatchObject({returnValueVnd:'9000',debtOffsetVnd:'0',refundDueVnd:'9000'});
  expect(r2).toMatchObject({returnValueVnd:'17999',debtOffsetVnd:'0',refundDueVnd:'17999'});
  const before=await report('SALES_RETURNS',{customerId:customer});
  expect(before).toMatchObject({count:2,totalVnd:'26999',rows:expect.arrayContaining([
    expect.objectContaining({id:r1.id,amountVnd:'9000',values:['0','0','9000',expect.any(String)]}),
    expect.objectContaining({id:r2.id,amountVnd:'17999',values:['0','0','17999',expect.any(String)]})])});
  for(const r of [r1,r2]){
    const path='/sales-returns/'+r.id;
    const opts=await get(path+'/refund-options');
    const refund={requestId:randomUUID(),receiptId:opts.receipts[0].receiptId,accountId:cash,amountVnd:r.returnValueVnd,reason:'Hoàn mẫu',confirmedDisbursed:true};
    const paid=await post(path+'/refunds',refund);
    expect(await post(path+'/refunds',refund)).toEqual(paid);
  }
  const financialState=async()=>{
    const cashEntries=await db.selectFrom('cashbook_cash_entries').select(['id','amount_vnd','return_id']).orderBy('id').execute();
    const stock=await db.selectFrom('stock_balances').select(['product_id','on_hand','avg_cost']).where('product_id','=',product).execute();
    const movements=await db.selectFrom('stock_movements').select(['id','delta','unit_cost']).where('product_id','=',product).orderBy('id').execute();
    return {cashEntries,stock,movements};
  };
  const settled=await financialState();
  expect(settled.cashEntries.map(r=>r.amount_vnd).sort()).toEqual(['-17999','-9000','26999']);
  expect(settled.stock[0]).toMatchObject({on_hand:20});
  expect(settled.movements.map(m=>m.delta).sort((a,b)=>a-b)).toEqual([-3,1,2,20]);
  // DEC-CXL-001: completed returns have no cancel/delete path; invalid direct requests may not alter money or inventory.
  for(const r of [r1,r2]){
    const path='/sales-returns/'+r.id;
    const payload={requestId:randomUUID(),expectedVersion:1,reason:'Không được hủy chứng từ đã trả',confirmed:true};
    expect((await call('POST',path+'/cancel',payload)).statusCode).toBe(404);
    expect((await call('DELETE',path)).statusCode).toBe(404);
  }
  expect(await financialState()).toEqual(settled);
  const sales=await report('SALES_TIME',{customerId:customer});
  expect(sales).toMatchObject({count:3,totalVnd:'0',rows:expect.arrayContaining([
    expect.objectContaining({id:invoice.id,amountVnd:'26999'}),
    expect.objectContaining({id:r1.id,amountVnd:'-9000'}),
    expect.objectContaining({id:r2.id,amountVnd:'-17999'})])});
  const returns=await report('SALES_RETURNS',{customerId:customer});
  expect(returns).toMatchObject({count:2,totalVnd:'26999',rows:expect.arrayContaining([
    expect.objectContaining({id:r1.id,amountVnd:'9000',values:['0','9000','0',expect.any(String)]}),
    expect.objectContaining({id:r2.id,amountVnd:'17999',values:['0','17999','0',expect.any(String)]})])});
  const goods=await report('GOODS_SALES',{sku:'RET172-FRAC'});
  expect(goods).toMatchObject({count:1,totalVnd:'0',rows:[{code:'RET172-FRAC',amountVnd:'0',values:['Chai','3','26999','3','-26999']}]});
  expect(await financialState()).toEqual(settled);
},120000);

it('172.3 AC-RGOODS-025: real zero-price item returns without dividing by zero or fabricating refund',async()=>{
  const product=await sku('RET172-FREE','Chai mẫu tặng','0');
  const invoice=await sale(product,1,'0','0');
  const detail=await get('/invoices/'+invoice.id);
  const r=await returnItem(invoice.id,detail.lines[0].id,1,'0');
  expect(r).toMatchObject({returnValueVnd:'0',debtOffsetVnd:'0',refundDueVnd:'0'});
  const goods=await report('GOODS_SALES',{sku:'RET172-FREE'});
  expect(goods).toMatchObject({count:1,totalVnd:'0',rows:[{code:'RET172-FREE',amountVnd:'0',values:['Chai','1','0','1','0']}]});
  const movements=await db.selectFrom('stock_movements').select('delta').where('product_id','=',product).execute();
  expect(movements.reduce((sum,m)=>sum+m.delta,0)).toBe(20);
  const refundCount=await db.selectFrom('cashbook_cash_entries').select('id').where('return_id','=',r.id).execute();
  expect(refundCount).toEqual([]);
});

it('172.3 AC-RGOODS-013 AC-RGOODS-016 AC-RGOODS-018: overlapping parent/child category scope, ungrouped row and stable two Top projections',async()=>{
  const parent=(await db.insertInto('categories').values({name:'Nhóm cha thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const child=(await db.insertInto('categories').values({name:'Nhóm con thử',parent_id:parent}).returning('id').executeTakeFirstOrThrow()).id;
  const a=await sku('TOP172-A','Chai A','10000',child),b=await sku('TOP172-B','Chai B','10000',child),
    c=await sku('TOP172-C','Chai C','10000',parent),d=await sku('TOP172-D','Chai D');
  // New catalog writes only accept one category; the null category is a supported legacy fixture, not a new multi-category feature.
  for(const body of [{categoryId:[parent,child]},{categoryIds:[parent,child]}]){
    expect((await call('PATCH','/products/'+a,body)).statusCode).toBe(422);
  }
  expect(await db.selectFrom('products').select('category_id').where('id','=',a).executeTakeFirstOrThrow()).toEqual({category_id:child});
  for(const [productId,qty] of [[a,2],[b,2],[c,1],[d,3]] as const)await sale(productId,qty,'10000',String(qty*10000));
  const all=await report('GOODS_SALES',{sku:'TOP172',groupBy:'SKU'});
  expect(all).toMatchObject({count:4,totalVnd:'80000'});
  expect(all.rows).toEqual([
    expect.objectContaining({code:'TOP172-D',amountVnd:'30000',values:['Chai','3','30000','0','0']}),
    expect.objectContaining({code:'TOP172-A',amountVnd:'20000',values:['Chai','2','20000','0','0']}),
    expect.objectContaining({code:'TOP172-B',amountVnd:'20000',values:['Chai','2','20000','0','0']}),
    expect.objectContaining({code:'TOP172-C',amountVnd:'10000',values:['Chai','1','10000','0','0']})]);
  const refresh=await report('GOODS_SALES',{sku:'TOP172',groupBy:'SKU'});
  expect(refresh.top10).toEqual(all.top10);
  expect(refresh.projection.quantityTop).toEqual(all.projection.quantityTop);
  expect(all.top10.map((row:{amountVnd:string})=>row.amountVnd)).toEqual(['30000','20000','20000','10000']);
  expect(all.projection.quantityTop).toEqual([
    {label:'TOP172-D · Chai D',unit:'Chai',quantity:'3'},{label:'TOP172-A · Chai A',unit:'Chai',quantity:'2'},
    {label:'TOP172-B · Chai B',unit:'Chai',quantity:'2'},{label:'TOP172-C · Chai C',unit:'Chai',quantity:'1'}]);
  // Current contract models one category per SKU. The same child's events are reached through both selected ancestor and child,
  // but never counted twice. The multi-category representative remains gated, not invented as a second assignment.
  const overlapping=await report('GOODS_SALES',{sku:'TOP172',groupBy:'SKU',categoryIds:[parent,child]});
  expect(overlapping).toMatchObject({count:3,totalVnd:'50000'});
  expect(overlapping.rows.map((r:{code:string})=>r.code)).toEqual(['TOP172-A','TOP172-B','TOP172-C']);
  expect(overlapping.top10).toEqual(all.top10.filter((r:{label:string})=>!r.label.includes('TOP172-D')));
  expect(overlapping.projection.quantityTop).toEqual(all.projection.quantityTop.slice(1));
  const grouped=await report('GOODS_SALES',{sku:'TOP172',groupBy:'GROUP'});
  expect(grouped).toMatchObject({count:3,totalVnd:'80000',rows:[
    expect.objectContaining({label:'Nhóm con thử',amountVnd:'40000',values:['Chai','4','40000','0','0']}),
    expect.objectContaining({label:'Chưa nhóm',amountVnd:'30000',values:['Chai','3','30000','0','0']}),
    expect.objectContaining({label:'Nhóm cha thử',amountVnd:'10000',values:['Chai','1','10000','0','0']})]});
  expect(grouped.projection.quantityTop).toEqual([
    {label:'Nhóm con thử',unit:'Chai',quantity:'4'},{label:'Chưa nhóm',unit:'Chai',quantity:'3'},{label:'Nhóm cha thử',unit:'Chai',quantity:'1'}]);
  const childOnly=await report('GOODS_SALES',{sku:'TOP172',groupBy:'GROUP',categoryIds:[child]});
  expect(childOnly).toMatchObject({count:1,totalVnd:'40000',top10:[expect.objectContaining({label:'Nhóm con thử',unit:'Chai',amountVnd:'40000'})],
    projection:{quantityTop:[{label:'Nhóm con thử',unit:'Chai',quantity:'4'}]}});
  const ledger=(await sql<{total:string}>`select sum(delta)::text total from stock_movements where product_id=any(${[a,b,c,d]}::uuid[])`.execute(db)).rows[0]!;
  expect(ledger.total).toBe('72');
});
