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
  const prefix=randomUUID().slice(0,8);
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
  const result=await sql<{total:string;entries:number}>`select coalesce(sum(amount_vnd),0)::text total,count(*)::int entries from cashbook_cash_entries where invoice_id=${first.invoiceId} or return_id=${first.returnId}`.execute(db);
  expect(result.rows[0]).toEqual({total:String(BigInt(additional)-BigInt(refund)),entries:Number(additional!=='0')+Number(refund!=='0')});
  const rows=await db.selectFrom('stock_balances').select(['product_id','on_hand']).where('product_id','in',[oldProduct,newProduct]).execute();
  expect(rows.find(r=>r.product_id===oldProduct)?.on_hand).toBe(18);
  expect(rows.find(r=>r.product_id===newProduct)?.on_hand).toBe(20-Number(newValue)/100000);
},120000);

it('174.2 concurrent return allowance and atomic rollback; chained receipt provenance and damaged no stock',async()=>{
  const prefix=randomUUID().slice(0,8),a=await sku(prefix+'-OLD','Old sample','100000'),b=await sku(prefix+'-NEW','New sample','100000');
  const original=await sale(a,5,'100000','500000');
  const detail=await get('/invoices/'+original.id);
  const body={requestId:randomUUID(),sourceKind:'POS',invoiceId:original.id,expectedValueVnd:'300000',expectedDebtOffsetVnd:'0',
    expectedCreditVnd:'300000',expectedNewTotalVnd:'300000',cashTenderVnd:'0',bankVnd:'0',reason:'Exchange test',confirmed:true,
    lines:[{invoiceLineId:detail.lines[0].id,quantity:3,sellable:true}],
    newLines:[{productId:b,unitId:unit,quantity:3,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
  const bad=await call('POST','/sales-returns/exchange',{...body,newLines:[{...body.newLines[0],quantity:30}],expectedNewTotalVnd:'3000000',cashTenderVnd:'2700000'});
  expect(bad.statusCode).toBe(409);
  const pair=await Promise.all([call('POST','/sales-returns/exchange',body),call('POST','/sales-returns/exchange',{...body,requestId:randomUUID()})]);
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
  const product=await sku(randomUUID().slice(0,8)+'-QUICK','Quick sample','100000');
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
