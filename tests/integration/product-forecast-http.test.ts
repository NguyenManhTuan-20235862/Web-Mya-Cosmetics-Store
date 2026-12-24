import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {confirmLocalPos,confirmLocalPosReturn} from '../../apps/server/src/modules/sales/pos-source.js';
import {completedForecastWindow} from '../../apps/server/src/modules/catalog/product-forecast.js';

const schema='forecast153_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5295';
const window=completedForecastWindow(new Date());
const beforeWindow=new Date(window.startsAt.getTime()-1);
type Db=ReturnType<typeof makeDb>;
type Compiled=ReturnType<ReturnType<Db['getExecutor']>['compileQuery']>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,compiled:Compiled|undefined;
let actor:string,warehouse:string,unit:string,pack:string,customer:string,admin:string,staff:string,staffId:string,bank:string;
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+url,headers:{cookie,origin},...(payload&&{payload})});
async function get(url:string,cookie=admin,status=200){const r=await call('GET',url,undefined,cookie);expect(r.statusCode,r.body).toBe(status);return r.json();}
async function post(url:string,payload:object,status=200){const r=await call('POST',url,payload);expect(r.statusCode,r.body).toBe(status);return r.json();}
async function session(role:'ADMIN'|'STAFF'){
 const id=(await db.insertInto('users').values({issuer:'forecast',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow()).id;
 if(role==='ADMIN')actor=id;else staffId=id;
 const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
 return 'mya_session='+token;
}
beforeAll(async()=>{
 const u=new URL(process.env.TEST_DATABASE_URL!);if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test');
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3195,DATABASE_URL:u.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'forecast153-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);
 const traced=db.withPlugin({transformQuery(args){const query=db.getExecutor().compileQuery(args.node,args.queryId);if(query.sql.includes('with recursive category_tree')&&query.sql.includes('forecast_events'))compiled=query;return args.node;},async transformResult(args){return args.result;}});
 app=await createApp(config,traced,storage);await app.init();admin=await session('ADMIN');staff=await session('STAFF');
 warehouse=(await db.insertInto('warehouses').values({code:'FC153',name:'Forecast fixture'}).returning('id').executeTakeFirstOrThrow()).id;
 await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Cash fixture',note:''},201);
 bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',holder:'Fixture',name:'Bank fixture',note:'',isDefault:true},201)).id;
 unit=(await db.insertInto('units').values({name:'Single',normalized_name:'single'}).returning('id').executeTakeFirstOrThrow()).id;
 pack=(await db.insertInto('units').values({name:'Pack',normalized_name:'pack'}).returning('id').executeTakeFirstOrThrow()).id;
 customer=(await db.insertInto('customers').values({code:'FC-KH',name:'Forecast customer',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,stock:number|null,created=beforeWindow){
 const id=(await db.insertInto('products').values({sku:code,name:code,base_unit_id:unit,sale_price_vnd:'1000',created_at:created}).returning('id').executeTakeFirstOrThrow()).id;
 if(stock===0)await db.insertInto('stock_balances').values({warehouse_id:warehouse,product_id:id,on_hand:0,avg_cost:'100'}).execute();
 else if(stock!==null)await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:stock,unitCost:'100'}]));
 return id;
}
async function sale(productId:string,quantity:number,at:Date,unitId=unit,price=1000){
 const result=await confirmLocalPos(db,{environment:'test',actor:{id:actor,role:'ADMIN'}},{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:String(quantity*price),lines:[{productId,unitId,quantity}]});
 await sql`update sales_pos_invoices set completed_at=${at} where id=${result.id}`.execute(db);return result.id;
}
async function posReturn(invoiceId:string,quantity:number,at:Date){
 const line=(await sql<{id:string}>`select id from sales_pos_invoice_lines where invoice_id=${invoiceId}`.execute(db)).rows[0]!;
 const result=await confirmLocalPosReturn(db,{environment:'test',actor:{id:actor,role:'ADMIN'}},{requestId:randomUUID(),invoiceId,refundedCashVnd:String(quantity*1000),reason:'Fixture return',lines:[{invoiceLineId:line.id,quantity}]});
 await sql`update sales_pos_returns set completed_at=${at} where id=${result.id}`.execute(db);return result.id;
}
async function delivery(productId:string,quantity:number,at:Date,carrier=false){
 const s=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,recipient:'Fixture',phone:'0901000110',address:'Fixture',shippingVnd:'0',expectedTotalVnd:String(quantity*1000),lines:[{productId,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'1000'}]});
 const move=(to:string,expectedVersion:number,reason?:string)=>post('/shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason&&{reason})});
 await move('PICKING',1);await move('PICKED_UP',2);await move('IN_TRANSIT',3);
 if(!carrier){await move('DELIVERED',4);await sql`update shipment_events set at=${at} where shipment_id=${s.id} and to_state='DELIVERED'`.execute(db);}
 else {await move('RETURN_PENDING',4,'Fixture carrier return');await move('RETURNING',5);const detail=await get('/shipments/'+s.id);
  await post('/shipments/'+s.id+'/return',{requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id:detail.lines[0].id,good:quantity}]});
  // Carrier return journal is append-only. Backdate a fixture before recognition using its business timestamp in a restricted test transaction.
  await db.transaction().execute(async trx=>{await sql`alter table delivery_sales_returns disable trigger delivery_sales_returns_immutable`.execute(trx);
    await sql`update delivery_sales_returns set posted_at=${at} where shipment_id=${s.id}`.execute(trx);await sql`alter table delivery_sales_returns enable trigger delivery_sales_returns_immutable`.execute(trx);
    await sql`update shipment_returns set received_at=${at} where shipment_id=${s.id}`.execute(trx);});
 }
 return s as {id:string;invoiceId:string};
}
const read=(id:string)=>get('/products/'+id+'/forecast');
async function attest(){await sql`insert into forecast_source_coverage(warehouse_id,sales_from,sales_until,returns_from,returns_until,verified_by,source_reference) values(${warehouse},${window.startsAt},${window.endsBefore},${window.startsAt},${window.endsBefore},${actor},'Synthetic fixture full document coverage')`.execute(db);}
function dateAfter(days:number){const d=new Date(window.today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
it('PRD-AC-51/52: exact base-unit sales window, recognized POS/delivery/carrier returns, missing coverage, zero, and inclusive catalog filters without touching stock',async()=>{
 const a=await sku('FC-A',105),b=await sku('FC-B',17),c=await sku('FC-C',91),zero=await sku('FC-ZERO',0),missing=await sku('FC-MISSING',null),below=await sku('FC-BELOW',-1),noSale=await sku('FC-NOSALE',7),newSku=await sku('FC-NEW',7,window.endsBefore);
 const negative=await sku('FC-NEG',7),dedup=await sku('FC-DEDUP',40),deliveredReturn=await sku('FC-DEL-RET',30);
 await db.insertInto('product_units').values({product_id:a,unit_id:pack,factor:5,sale_price_vnd:'5000'}).execute();
 await sale(a,4,window.startsAt,pack,5000); // 20 base units
 await delivery(a,14,new Date(window.endsBefore.getTime()-1));
 const prior=await sale(a,4,beforeWindow);await posReturn(prior,4,window.startsAt);
 await sale(a,1,window.endsBefore); // today excluded; physical Q=70
 await sale(b,10,window.startsAt);await sale(c,90,window.startsAt);
 await delivery(negative,1,window.startsAt,true); // recognized negative carrier return
 await sale(dedup,10,window.startsAt);await delivery(dedup,2,window.startsAt,true); // Q30 / net8 => 113 days, double-count would give 150
 const shipment=await delivery(deliveredReturn,10,window.startsAt);
 await post('/delivery/cod',{requestId:randomUUID(),reference:randomUUID(),accountId:bank,confirmed:true,rows:[{shipmentId:shipment.id,expectedVersion:5,netVnd:'10000',feeVnd:'0'}]});
 const options=await get('/shipments/'+shipment.id+'/sales-return-options');
 const ret=await post('/shipments/'+shipment.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture customer return',confirmedSellable:true,expectedValueVnd:'2000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:2}]});
 await db.transaction().execute(async trx=>{await sql`alter table delivery_sales_returns disable trigger delivery_sales_returns_immutable`.execute(trx);await sql`update delivery_sales_returns set posted_at=${window.startsAt} where id=${ret.id}`.execute(trx);await sql`alter table delivery_sales_returns enable trigger delivery_sales_returns_immutable`.execute(trx);}); // Q22 / net8 => 83 days
 expect(await read(a)).toEqual({kind:'unknown',reason:'history-incomplete'});
 expect(await read(zero)).toEqual({kind:'estimated',days:'0',date:window.today});
 expect(await read(below)).toEqual({kind:'estimated',days:'0',date:window.today});
 expect(await read(missing)).toEqual({kind:'unknown',reason:'stock-unavailable'});
 expect(await get('/product-catalog?q=FC-A&includeForecast=true')).not.toHaveProperty('forecastAvailable');
 expect((await app.inject({method:'PUT',url:'/api/v1/product-list-columns',headers:{cookie:admin,origin},payload:{columns:['sku','expectedOut']}})).statusCode).toBe(200);
 const hidden=await call('POST','/product-catalog/export',{format:'csv',filters:{q:'FC-A'}});expect(hidden.statusCode,hidden.body).toBe(200);
 expect(hidden.body).toContain('FC-A');expect(hidden.body).not.toContain('Dự kiến hết hàng');
 await attest();
 await sql`update forecast_source_coverage set returns_until=${new Date(window.endsBefore.getTime()-1)} where warehouse_id=${warehouse}`.execute(db);
 expect(await read(a)).toEqual({kind:'unknown',reason:'history-incomplete'});
 expect(await get('/product-catalog?q=FC-A')).not.toHaveProperty('forecastAvailable');
 await sql`update forecast_source_coverage set returns_until=${window.endsBefore} where warehouse_id=${warehouse}`.execute(db);
 expect((await get('/product-catalog?q=FC-A')).forecastAvailable).toBe(true);
 const snapshot=await db.selectFrom('stock_balances').selectAll().orderBy('product_id').execute();
 expect(await read(a)).toEqual({kind:'estimated',days:'70',date:dateAfter(70)});
 expect(await read(b)).toEqual({kind:'estimated',days:'21',date:dateAfter(21)});
 expect(await read(c)).toEqual({kind:'estimated',days:'1',date:dateAfter(1)});
 expect(await read(dedup)).toEqual({kind:'estimated',days:'113',date:dateAfter(113)});
 expect(await read(deliveredReturn)).toEqual({kind:'estimated',days:'83',date:dateAfter(83)});
 for(const id of [noSale,negative])expect(await read(id)).toEqual({kind:'unknown',reason:'no-net-sales'});
 expect(await read(newSku)).toEqual({kind:'unknown',reason:'history-incomplete'});
 const tomorrow=await get('/product-catalog?includeForecast=true&forecastPreset=tomorrow');expect(tomorrow.totalSkus).toBe(1);expect(tomorrow.items[0].skus[0]).toMatchObject({id:c,forecast:{kind:'estimated',days:'1',date:dateAfter(1)}});
 const custom=await get('/product-catalog?forecastPreset=custom&forecastFrom='+dateAfter(21)+'&forecastTo='+dateAfter(70));expect(custom.totalSkus).toBe(2);
 await get('/product-catalog?forecastPreset=custom&forecastFrom='+dateAfter(21),admin,422);
 await get('/products/'+a+'/forecast',staff,403);await get('/products/'+a+'/forecast','',401);
 await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'product.view'}).execute();
 expect(await get('/products/'+a+'/forecast',staff)).toEqual({kind:'estimated',days:'70',date:dateAfter(70)});
 const staffPage=await get('/product-catalog?q=FC-A&includeForecast=true',staff);expect(staffPage.items[0].skus[0]).not.toHaveProperty('salePrice');expect(staffPage.items[0].skus[0]).not.toHaveProperty('costPrice');
 const group=(await db.insertInto('product_groups').values({name:'Fixture forecast group',created_at:beforeWindow}).returning('id').executeTakeFirstOrThrow()).id;
 await db.updateTable('products').set({product_group_id:group}).where('id','in',[a,b,c]).execute();
 const range={forecastPreset:'custom',forecastFrom:dateAfter(21),forecastTo:dateAfter(70)};
 const grouped=await get('/product-catalog?'+new URLSearchParams({...range,page:'2',pageSize:'10'}));expect(grouped).toMatchObject({totalSkus:2,totalGroups:1,page:1});
 expect(grouped.items[0].skus.map((sku:{id:string})=>sku.id).sort()).toEqual([a,b].sort());
 const prefs=await app.inject({method:'PUT',url:'/api/v1/product-list-columns',headers:{cookie:staff,origin},payload:{columns:['sku','expectedOut','salePrice']}});expect(prefs.statusCode,prefs.body).toBe(200);
 const csv=await call('POST','/product-catalog/export',{format:'csv',filters:range},staff);expect(csv.statusCode,csv.body).toBe(200);
 expect(csv.body.trimEnd().split(/\r?\n/u)).toHaveLength(3);expect(csv.body).toContain('FC-A');expect(csv.body).toContain(dateAfter(70));expect(csv.body).toContain('FC-B');expect(csv.body).toContain(dateAfter(21));expect(csv.body).not.toContain('FC-C');expect(csv.body).not.toContain('Giá bán');
 expect(await db.selectFrom('stock_balances').selectAll().orderBy('product_id').execute()).toEqual(snapshot);
},120000);
it('fails closed on mismatched return invoice links and absent completed shipment event, in detail and filtered list',async()=>{
 const a=await sku('FC-CORRUPT-A',20),b=await sku('FC-CORRUPT-B',20),c=await sku('FC-CORRUPT-C',20),d=await sku('FC-CORRUPT-D',20),e=await sku('FC-CORRUPT-E',20);
 const orig=await sale(a,5,window.startsAt),wrong=await sale(b,5,window.startsAt);const ret=await posReturn(orig,1,window.startsAt);
 const ship=await delivery(c,5,window.startsAt);
 const delivered=await delivery(d,5,window.startsAt),wrongShipment=await delivery(e,5,window.startsAt);
 await post('/delivery/cod',{requestId:randomUUID(),reference:randomUUID(),accountId:bank,confirmed:true,rows:[{shipmentId:delivered.id,expectedVersion:5,netVnd:'5000',feeVnd:'0'}]});
 const options=await get('/shipments/'+delivered.id+'/sales-return-options');
 const deliveredReturn=await post('/shipments/'+delivered.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture malformed customer return',confirmedSellable:true,expectedValueVnd:'1000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
 await db.transaction().execute(async trx=>{await sql`alter table delivery_sales_returns disable trigger delivery_sales_returns_immutable`.execute(trx);await sql`update delivery_sales_returns set posted_at=${window.startsAt} where id=${deliveredReturn.id}`.execute(trx);await sql`alter table delivery_sales_returns enable trigger delivery_sales_returns_immutable`.execute(trx);});
 expect(await read(d)).toMatchObject({kind:'estimated'});expect(await read(e)).toMatchObject({kind:'estimated'});
 expect(await read(a)).toMatchObject({kind:'estimated'});expect(await read(b)).toMatchObject({kind:'estimated'});expect(await read(c)).toMatchObject({kind:'estimated'});
 await sql`update sales_pos_return_lines set invoice_line_id=(select id from sales_pos_invoice_lines where invoice_id=${wrong}) where return_id=${ret}`.execute(db);
 await sql`delete from shipment_events where shipment_id=${ship.id} and to_state='DELIVERED'`.execute(db);
 await db.transaction().execute(async trx=>{await sql`alter table delivery_sales_return_lines disable trigger delivery_sales_return_lines_immutable`.execute(trx);await sql`update delivery_sales_return_lines set invoice_line_id=(select id from delivery_invoice_lines where invoice_id=${wrongShipment.invoiceId}) where return_id=${deliveredReturn.id}`.execute(trx);await sql`alter table delivery_sales_return_lines enable trigger delivery_sales_return_lines_immutable`.execute(trx);});
 for(const id of [a,b,c,d,e])expect(await read(id)).toEqual({kind:'unknown',reason:'history-incomplete'});
 const page=await get('/product-catalog?q=FC-CORRUPT&includeForecast=true');expect(page.totalSkus).toBe(5);for(const g of page.items)expect(g.skus[0].forecast).toEqual({kind:'unknown',reason:'history-incomplete'});
 expect((await get('/product-catalog?q=FC-CORRUPT&forecastPreset=custom&forecastFrom='+window.today+'&forecastTo='+dateAfter(365))).totalSkus).toBe(0);
},120000);
it('PRD-AC-51/52: real catalog forecast list and date filter p95 under 500ms with 10,000 synthetic SKUs',async()=>{
 await sql`insert into products(id,sku,name,base_unit_id,created_at,sale_price_vnd) select md5('forecast-scale-'||i)::uuid,'FC-SCALE-'||i,'Forecast scale '||i,${unit},${beforeWindow},1000 from generate_series(1,10000) i`.execute(db);
 await sql`insert into stock_balances(warehouse_id,product_id,on_hand,avg_cost) select ${warehouse},id,case when right(sku,1)='0' then 0 else 10 end,100 from products where sku like 'FC-SCALE-%'`.execute(db);
 await sql`analyze products,product_units,stock_balances,sales_pos_invoices,sales_pos_invoice_lines,sales_pos_returns,sales_pos_return_lines,delivery_invoices,delivery_invoice_lines,shipment_events,shipments,stock_movements`.execute(db);
 const results=[];
 for(const path of ['/product-catalog?includeForecast=true&includeFilters=true&pageSize=100','/product-catalog?forecastPreset=custom&forecastFrom='+window.today+'&forecastTo='+dateAfter(70)+'&includeFilters=true&pageSize=100']){
   await get(path);const times:number[]=[];
   for(let n=0;n<20;n++){const t=performance.now();const data=await get(path);expect(data.totalSkus).toBeGreaterThanOrEqual(1000);times.push(performance.now()-t);}
   times.sort((a,b)=>a-b);const p95=times[Math.ceil(times.length*.95)-1]!;
   if(!compiled)throw Error('Missing actual forecast list query');
   const explain=await db.executeQuery<{'QUERY PLAN':{'Planning Time':number;'Execution Time':number}[]}>({...compiled,sql:'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+compiled.sql});
   const plan=explain.rows[0]!['QUERY PLAN'][0]!;results.push({path,p95,max:times.at(-1),planningMs:plan['Planning Time'],executionMs:plan['Execution Time']});expect(p95,path).toBeLessThan(500);
 }
 console.log('Forecast 10000 SKU benchmark (milliseconds)',JSON.stringify(results));
},120000);
