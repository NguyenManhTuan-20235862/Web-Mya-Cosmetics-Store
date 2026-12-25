import {createHash,randomUUID} from 'node:crypto';
import {inflateRawSync} from 'node:zlib';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='goods166_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:Awaited<ReturnType<typeof account>>,warehouse:string,category:string,bottle:string,pack:string,caseUnit:string;
async function account(role:'ADMIN'|'STAFF',codes:string[]=[]){
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
  if(codes.length)await db.insertInto('user_permissions').values(codes.map(permission_code=>({user_id:id,permission_code}))).execute();
  return {id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'POST'|'PUT'|'PATCH',path:string,payload?:object,user=admin)=>app.inject({
  method,url:'/api/v1'+path,headers:{cookie:user.cookie,origin},...(payload&&{payload})
});
async function json(method:'GET'|'POST'|'PUT'|'PATCH',path:string,payload?:object,status=200,user=admin){
  const response=await call(method,path,payload,user);expect(response.statusCode,response.body).toBe(status);return response.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'goods166-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  admin=await account('ADMIN');
  warehouse=(await db.insertInto('warehouses').values({code:'G166',name:'Kho thu'}).returning('id').executeTakeFirstOrThrow()).id;
  await json('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quy thu',note:''},201);
  category=(await json('POST','/catalog-settings/categories',{name:'Nhom G166'},201)).id;
  bottle=(await json('POST','/units',{name:'Chai G166'},201)).id;
  pack=(await json('POST','/units',{name:'Loc G166'},201)).id;
  caseUnit=(await json('POST','/units',{name:'Thung G166'},201)).id;
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const product=(sku:string,extra:object={})=>json('POST','/products',{sku,name:sku,categoryId:category,baseUnitId:bottle,salePriceVnd:10000,...extra},201);
const balance=async(id:string)=>db.selectFrom('stock_balances').selectAll().where('product_id','=',id).executeTakeFirstOrThrow();
const movements=(id:string)=>db.selectFrom('stock_movements').selectAll().where('product_id','=',id).orderBy('balance_version').execute();
async function receive(id:string,quantity:number,price='2000'){
  const draft=await json('POST','/purchase-receipts',{supplier:'NCC G166',lines:[{productId:id,unitId:bottle,quantity,unitPriceMinor:price}]},201);
  await json('POST','/purchase-receipts/'+draft.id+'/complete',{});return draft.id;
}
const checkout=(id:string,unitId=bottle,quantity=1,factor=1,price='10000',extra:object={})=>{
  const money=String(BigInt(price)*BigInt(quantity));
  return {requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:money,cashTenderVnd:money,bankVnd:'0',confirmed:true,
    lines:[{productId:id,unitId,quantity,expectedFactor:factor,expectedUnitPriceVnd:price}],...extra};
};
const picker=(q:string,listId?:string)=>'/pos/items?warehouseId='+warehouse+'&q='+encodeURIComponent(q)+(listId?'&priceListId='+listId:'');
async function count(id:string,actual:number){
  const {version}=await balance(id);
  const draft=await json('POST','/stocktakes',{requestId:randomUUID(),note:'G166',lines:[{productId:id,version,actual}]},201);
  const input={expectedVersion:1};
  const preview=await json('POST','/stocktakes/'+draft.id+'/balance-preview',input);
  expect(preview.canBalance,JSON.stringify(preview)).toBe(true);
  await json('POST','/stocktakes/'+draft.id+'/balance',{...input,previewToken:preview.previewToken,operationId:randomUUID()});
  return db.selectFrom('stocktakes').select(['id','code','final_snapshot']).where('id','=',draft.id).executeTakeFirstOrThrow();
}

it('PRD-AC-10/11 and AC-PRICE-24 stop sales while receiving/counting, keep source permissions and unchanged-count audit, then reactivate without rewriting history',async()=>{
  const sku='G166-LIFECYCLE';
  const refused=await call('POST','/products',{sku:'G166-POSITIVE',name:'G166-POSITIVE',categoryId:category,baseUnitId:bottle,salePriceVnd:10000,onHand:1});
  // Legacy single-product schema strips unknown keys rather than persisting a fake opening balance.
  expect(refused.statusCode,refused.body).toBe(201);
  expect(refused.json()).toMatchObject({onHand:0});
  expect(await movements(refused.json().id)).toEqual([]);
  expect(await db.selectFrom('stock_balances').select('product_id').where('product_id','=',refused.json().id).execute()).toEqual([]);
  const created=await product(sku);
  const {id}=created;expect(created).toMatchObject({onHand:0,minStock:5,maxStock:999999999});
  expect(await movements(id)).toEqual([]);
  const receiptId=await receive(id,8);
  const invoice=await json('POST','/pos/checkout',checkout(id));
  const oldInvoice=await json('GET','/invoices/'+invoice.id);
  const oldReceipt=await json('GET','/purchase-receipts/'+receiptId);
  const changePath='/product-business-status/sku/'+id;
  const stop=await json('GET',changePath+'?active=false');
  await json('PATCH',changePath,{version:stop.version,active:false,confirmed:true});
  expect((await json('GET',picker(sku))).items).toEqual([]);
  const beforeRejected=await balance(id);
  const rejected=await call('POST','/pos/checkout',checkout(id));
  expect(rejected.statusCode,rejected.body).toBe(409);
  expect(await balance(id)).toEqual(beforeRejected);
  // The real receiving workspace must accept stopped SKUs under purchase rights.
  const buyer=await account('STAFF',['purchase.view','purchase.create','purchase.complete','supplier.view']);
  const found=await json('GET','/receipt-workspace-products?q='+sku,undefined,200,buyer);
  expect(found).toMatchObject([{id,active:false,units:[{id:bottle,referencePrice:null}]}]);
  const supplierId=(await db.insertInto('suppliers').values({name:'NCC workspace G166'}).returning('id').executeTakeFirstOrThrow()).id;
  const imported=await json('POST','/receipt-import/preview',{lines:[{row:2,code:sku,quantity:2,unitPriceMinor:'2000',discountType:'AMOUNT',discountValue:'0',note:''}]},200,buyer);
  expect(imported).toMatchObject({errors:[],items:[{productId:id,active:false}]});
  const draftInput={requestId:randomUUID(),supplierId,lines:[{productId:id,unitId:bottle,quantity:2,unitPriceMinor:'2000'}]};
  const draft=await json('POST','/purchase-receipts/workspace',draftInput,201,buyer);
  const inactiveReceipt=draft.id;
  expect((await json('GET','/purchase-receipts/'+draft.id+'/workspace',undefined,200,buyer)).lines).toMatchObject([{productId:id,productActive:false}]);
  expect(await json('POST','/purchase-receipts/'+draft.id+'/preview',{expectedVersion:draft.version},200,buyer)).toMatchObject({payableVnd:'4000'});
  await json('POST','/purchase-receipts/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()},200,buyer);
  expect(await balance(id)).toMatchObject({on_hand:9,avg_cost:'2000.000000'});
  const balanced=await count(id,10);
  const unchanged=await count(id,10);
  expect(unchanged.final_snapshot).toMatchObject({lines:[{productId:id,delta:0,movementId:null,valueVnd:'0.000000'}]});
  const rows=await movements(id);
  expect(rows).toHaveLength(4);
  expect(rows.map(r=>r.delta)).toEqual([8,-1,2,1]);
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',unchanged.id).execute()).toEqual([]);
  expect((await db.selectFrom('audit_logs').select('id').where('entity_id','=',unchanged.id).execute()).length).toBeGreaterThan(0);
  const restart=await json('GET',changePath+'?active=true');
  await json('PATCH',changePath,{version:restart.version,active:true,confirmed:true});
  expect((await json('GET',picker(sku))).items).toMatchObject([{productId:id,unitPriceVnd:'10000',onHand:10}]);
  expect(await json('GET','/invoices/'+invoice.id)).toEqual(oldInvoice);
  expect(await json('GET','/purchase-receipts/'+receiptId)).toEqual(oldReceipt);
  const history='/products/'+id+'/stock-ledger';
  const ledger=await json('GET',history);
  expect(ledger).toHaveLength(4);
  expect(ledger).toContainEqual(expect.objectContaining({kind:'POS_SALE',pos:expect.objectContaining({kind:'INVOICE',code:invoice.code}),delta:-1}));
  expect(ledger).toContainEqual(expect.objectContaining({kind:'STOCKTAKE',stocktake:{id:balanced.id,code:balanced.code},delta:1,unitCost:'2000.000000'}));
  expect(ledger).toContainEqual(expect.objectContaining({kind:'RECEIPT',receipt:expect.objectContaining({id:inactiveReceipt})}));
  // PRD-AC-12: compare the full four real movement rows in both file formats,
  // including source code, signed quantities, historical unit cost and after-cost.
  const csv=await call('POST',history+'/export',{format:'csv'});
  const workbook=await call('POST',history+'/export',{format:'xlsx'});
  expect(csv.statusCode,csv.body).toBe(200);expect(workbook.statusCode).toBe(200);
  const csvRows=csv.body.trimEnd().split('\r\n').slice(1);
  expect(csvRows).toHaveLength(4);
  let sheet='';
  const zip=workbook.rawPayload;
  for(let offset=0;zip.readUInt32LE(offset)===0x04034b50;){
    const nameLength=zip.readUInt16LE(offset+26);
    const name=zip.subarray(offset+30,offset+30+nameLength).toString('ascii');
    const start=offset+30+nameLength+zip.readUInt16LE(offset+28),end=start+zip.readUInt32LE(offset+18);
    if(name==='xl/worksheets/sheet1.xml'){sheet=inflateRawSync(zip.subarray(start,end)).toString('utf8');break;}
    offset=end;
  }
  expect(sheet.match(/<row r=/gu)).toHaveLength(5);
  const exported=[{code:balanced.code,delta:1,before:9,after:10},{code:(await json('GET','/purchase-receipts/'+inactiveReceipt)).code,delta:2,before:7,after:9},
    {code:invoice.code,delta:-1,before:8,after:7},{code:oldReceipt.code,delta:8,before:0,after:8}];
  for(const [i,line] of exported.entries()){
    expect(csvRows[i]).toContain('"'+line.code+'"');
    expect(csvRows[i]).toMatch(new RegExp(','+line.delta+','+line.before+','+line.after+',"2000\\.000000","2000\\.000000"$','u'));
    const n=i+2;
    expect(sheet).toContain('<c r="B'+n+'" t="inlineStr"><is><t xml:space="preserve">'+line.code+'</t></is></c>');
    for(const [col,value] of [['E',line.delta],['F',line.before],['G',line.after],['H',2000],['I',2000]])expect(sheet).toContain('<c r="'+col+n+'"><v>'+value+'</v></c>');
  }
  const staff=await account('STAFF',['product.view','product.ledger.view','purchase.view','stocktake.view']);
  const restricted=await json('GET',history,undefined,200,staff);
  expect(restricted.map((r:{delta:number})=>r.delta)).toEqual([1,2,-1,8]);
  for(const r of restricted)for(const prop of ['receipt','stocktake','pos','unitCost','avgCostAfter'])expect(r).not.toHaveProperty(prop);
  await db.insertInto('user_permissions').values(['purchase.view.others','stocktake.view.others'].map(permission_code=>({user_id:staff.id,permission_code}))).execute();
  const allowed=await json('GET',history,undefined,200,staff);
  expect(allowed).toContainEqual(expect.objectContaining({receipt:expect.objectContaining({id:receiptId})}));
  expect(allowed).toContainEqual(expect.objectContaining({stocktake:{id:balanced.id,code:balanced.code}}));
  expect(allowed.find((r:{kind:string})=>r.kind==='POS_SALE')).not.toHaveProperty('pos');
  expect((await call('GET','/invoices/'+invoice.id,undefined,staff)).statusCode).toBe(403);
  await json('POST','/pos/checkout',checkout(id));
  expect(await balance(id)).toMatchObject({on_hand:9,avg_cost:'2000.000000'});
});

it('AC-PRICE-10/21/25 and PRD-AC-44/45/46 price fallback, exact conversion without duplicated stock, snapshot invariance and permission enforcement',async()=>{
  const sku='G166-PRICE';
  const {id}=await product(sku,{unitSetup:{conversions:[{unitId:pack,factor:4,salePriceVnd:38000},{unitId:caseUnit,factor:20,salePriceVnd:185000}]}});
  expect((await movements(id))).toEqual([]);
  await receive(id,120);
  expect((await json('GET','/receipt-workspace-products?q='+sku))[0].units).toMatchObject([{factor:1,onHand:120},{factor:4,onHand:30},{factor:20,onHand:6}]);
  const counted=await count(id,120);
  const base='/price-lists';
  const active=(await json('POST',base,{name:'G166 active',active:true,formula:{source:'COST',direction:'INCREASE',mode:'VND',value:'0'}},201)).id;
  const expired=(await json('POST',base,{name:'G166 expired',active:true,startsAt:'2001-01-01T00:00:00Z',endsAt:'2001-02-01T00:00:00Z'},201)).id;
  const future=(await json('POST',base,{name:'G166 future',active:true,startsAt:'2099-01-01T00:00:00Z'},201)).id;
  const disabled=(await json('POST',base,{name:'G166 disabled',active:false},201)).id;
  expect((await json('GET','/pos/options')).priceLists.map((r:{id:string})=>r.id)).toEqual([active]);
  for(const invalid of [expired,future,disabled,randomUUID()]){
    expect((await call('GET',picker(sku,invalid))).statusCode).toBe(409);
    expect((await call('POST','/pos/checkout',checkout(id,bottle,1,1,'10000',{priceListId:invalid}))).json().code).toBe('POS_PRICE_LIST_UNAVAILABLE');
  }
  const beforePricing=await balance(id);
  const beforeMovements=await movements(id);
  const operation={action:'add',target:{kind:'all',q:sku,membership:'candidate'}};
  const preview=await json('POST',base+'/'+active+'/operations/preview',operation);
  expect(preview.rows).toHaveLength(3);
  for(const [unitId,factor,afterPriceVnd] of [[bottle,1,2000],[pack,4,8000],[caseUnit,20,40000]]){
    expect(preview.rows).toContainEqual(expect.objectContaining({unitId,factor,sourcePrice:'2000.000000',afterPriceVnd}));
  }
  await json('POST',base+'/'+active+'/operations/apply',{operation,token:preview.token});
  expect(await balance(id)).toEqual(beforePricing);
  expect(await movements(id)).toEqual(beforeMovements);
  expect((await json('GET',picker(sku,active))).items).toMatchObject([{factor:1,onHand:120,unitPriceVnd:'2000'},{factor:4,onHand:120,unitPriceVnd:'8000'},{factor:20,onHand:120,unitPriceVnd:'40000'}]);
  const staff=await account('STAFF',['product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.view','invoice.create','invoice.payment.collect']);
  expect((await call('POST',base+'/'+active+'/operations/preview',operation,staff)).statusCode).toBe(403);
  expect((await json('GET',picker(sku,active),undefined,200,staff)).items[1]).toMatchObject({unitId:pack,unitPriceVnd:'8000'});
  const sold=await json('POST','/pos/checkout',checkout(id,pack,2,4,'8000',{priceListId:active}),200,staff);
  expect(await balance(id)).toMatchObject({on_hand:112,avg_cost:'2000.000000'});
  expect(await db.selectFrom('stock_balances').select('product_id').where('product_id','=',id).execute()).toHaveLength(1);
  expect((await json('GET','/product-catalog?q='+sku)).stockSummary).toMatchObject({byUnit:[{id:bottle,onHand:'112'}]});
  const invoiceBefore=await json('GET','/invoices/'+sold.id);
  expect(invoiceBefore).toMatchObject({priceListName:'G166 active',lines:[{factor:4,quantity:2,quantityBase:8,unitPriceVnd:'8000'}]});
  const snapshotBefore=await db.selectFrom('stocktakes').select('final_snapshot').where('id','=',counted.id).executeTakeFirstOrThrow();
  const receiptBefore=await db.selectFrom('purchase_receipt_lines').selectAll().where('product_id','=',id).execute();
  const inventoryBefore=await balance(id),ledgerBefore=await movements(id);
  const dashboardBefore=await json('GET','/dashboard/sales');
  const manual={action:'formula',target:{kind:'one',productId:id,unitId:pack},formula:{source:'CURRENT',direction:'DECREASE',mode:'VND',value:'8000'}};
  const reviewed=await json('POST',base+'/'+active+'/operations/preview',manual);
  expect(reviewed.rows[0]).toMatchObject({beforePriceVnd:8000,afterPriceVnd:0});
  await json('POST',base+'/'+active+'/operations/apply',{operation:manual,token:reviewed.token});
  expect((await json('GET',picker(sku,active))).items[1]).toMatchObject({unitPriceVnd:'0'});
  expect(await db.selectFrom('audit_logs').select(['actor_id','details']).where('entity_id','=',id).where('action','=','product.special_prices').execute()).toContainEqual(
    expect.objectContaining({actor_id:admin.id,details:expect.arrayContaining([expect.objectContaining({before:8000,after:0,unitId:pack})])}));
  expect(await balance(id)).toEqual(inventoryBefore);
  expect(await movements(id)).toEqual(ledgerBefore);
  expect(await json('GET','/invoices/'+sold.id)).toEqual(invoiceBefore);
  expect(await db.selectFrom('stocktakes').select('final_snapshot').where('id','=',counted.id).executeTakeFirstOrThrow()).toEqual(snapshotBefore);
  expect(await db.selectFrom('purchase_receipt_lines').selectAll().where('product_id','=',id).execute()).toEqual(receiptBefore);
  expect(await json('GET','/dashboard/sales')).toMatchObject({...dashboardBefore,asOf:expect.any(String)});
  const fallback=await product('G166-FALLBACK');await receive(fallback.id,1);
  expect((await json('GET',picker('G166-FALLBACK',active))).items[0]).toMatchObject({unitPriceVnd:'10000'});
  await json('POST','/pos/checkout',checkout(fallback.id,bottle,1,1,'10000',{priceListId:active}));
  expect((await call('PATCH','/products/'+id,{unitSetup:{conversions:[{unitId:pack,factor:5}]}})).json().code).toBe('UNIT_FACTOR_LOCKED');
  expect((await call('PATCH','/products/'+id,{unitSetup:{conversions:[{unitId:caseUnit,factor:0}]}})).statusCode).toBe(422);
});

it('AC-PRICE-21 rejects missing source without inventing cost and scales known cost for an opening-negative physical SKU',async()=>{
  const noCost=await product('G166-UNKNOWN');
  const negative=await product('G166-NEG',{unitSetup:{conversions:[{unitId:pack,factor:4,salePriceVnd:38000}]}});
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:negative.id,quantityBase:-3,unitCost:'2000'}]));
  const base='/price-lists';
  const list=(await json('POST',base,{name:'G166 negative formula',active:true,formula:{source:'COST',direction:'INCREASE',mode:'VND',value:'0'}},201)).id;
  const one=(productId:string,unitId:string)=>({action:'add',target:{kind:'one',productId,unitId}});
  const refuse=await call('POST',base+'/'+list+'/operations/preview',one(noCost.id,bottle));
  expect(refuse.statusCode,refuse.body).toBe(422);expect(refuse.json().code).toBe('PRICE_SOURCE_MISSING');
  const preview=await json('POST',base+'/'+list+'/operations/preview',one(negative.id,pack));
  expect(preview.rows[0]).toMatchObject({factor:4,sourcePrice:'2000.000000',afterPriceVnd:8000});
  const before=await balance(negative.id),history=await movements(negative.id);
  await json('POST',base+'/'+list+'/operations/apply',{operation:one(negative.id,pack),token:preview.token});
  expect(await balance(negative.id)).toEqual(before);expect(await movements(negative.id)).toEqual(history);
  expect((await call('POST','/pos/checkout',checkout(negative.id,pack,1,4,'8000',{priceListId:list}))).statusCode).toBe(409);
  expect(await balance(negative.id)).toEqual(before);
});

it('AC-SGO-024/064/065/105 catalog rename, multiple locations and independent conversion factors never post stock, debt or cash',async()=>{
  const catalog='/catalog-settings';
  const brand=await json('POST',catalog+'/brands',{name:'G166 brand'},201);
  const locationA=await json('POST',catalog+'/locations',{name:'G166 shelf A'},201);
  const locationB=await json('POST',catalog+'/locations',{name:'G166 shelf B'},201);
  const sample=await product('G166-CATALOG',{brandId:brand.id,locationIds:[locationA.id,locationB.id],
    unitSetup:{conversions:[{unitId:pack,factor:6,salePriceVnd:57000}]}});
  const receipt=await receive(sample.id,12);
  const invoice=await json('POST','/pos/checkout',checkout(sample.id,pack,1,6,'57000'));
  const invoiceBefore=await json('GET','/invoices/'+invoice.id);
  const receiptBefore=await json('GET','/purchase-receipts/'+receipt);
  const before=await balance(sample.id),ledger=await movements(sample.id);
  expect(before).toMatchObject({on_hand:6,avg_cost:'2000.000000'});
  const financial=async()=>({
    cash:await db.selectFrom('cashbook_cash_entries').selectAll().orderBy('id').execute(),
    supplier:await db.selectFrom('supplier_debt_operations').selectAll().orderBy('id').execute(),
    customer:await db.selectFrom('customer_debt_receipts').selectAll().orderBy('id').execute(),
    customerOpening:await db.selectFrom('customer_debt_opening_balances').selectAll().orderBy('customer_id').execute(),
    customerAdjustments:await db.selectFrom('customer_debt_adjustments').selectAll().orderBy('id').execute(),
    allocations:await db.selectFrom('customer_debt_allocations').selectAll().orderBy('invoice_id').execute()
  });
  const fundsBefore=await financial();
  expect(fundsBefore.cash.length).toBeGreaterThan(0);
  await json('PATCH',catalog+'/brands/'+brand.id,{name:'G166 renamed brand'});
  await json('PATCH',catalog+'/locations/'+locationA.id,{name:'G166 renamed shelf'});
  await json('PATCH','/units/'+pack,{name:'G166 renamed pack'});
  expect((await json('GET','/product-catalog?q=G166-CATALOG')).items).toMatchObject([{skus:[{id:sample.id,onHand:6,brandId:brand.id,locationIds:expect.arrayContaining([locationA.id,locationB.id])}]}]);
  expect((await json('GET','/products/'+sample.id+'/units')).find((r:{unitId:string})=>r.unitId===pack)).toMatchObject({factor:6,used:true,name:'G166 renamed pack'});
  const prior=await db.selectFrom('products').select('id').where('sku','=','G166-PRICE').executeTakeFirstOrThrow();
  expect((await json('GET','/products/'+prior.id+'/units')).find((r:{unitId:string})=>r.unitId===pack)).toMatchObject({factor:4,used:true,name:'G166 renamed pack'});
  expect(await balance(sample.id)).toEqual(before);
  expect(await movements(sample.id)).toEqual(ledger);
  expect(await financial()).toEqual(fundsBefore);
  expect(await json('GET','/invoices/'+invoice.id)).toEqual(invoiceBefore);
  expect(await json('GET','/purchase-receipts/'+receipt)).toEqual(receiptBefore);
});
