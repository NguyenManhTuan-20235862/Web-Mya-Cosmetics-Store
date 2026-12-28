import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {renderPrintHtml} from '../../apps/server/src/modules/documents/print-pdf.js';

const schema='pos163_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,staffId:string,admin:string,staff:string,warehouse:string,cash:string,unit:string,product:string,customer:string,category:string,attribute:string,finish:string,child:string,image:string;
const call=(method:'GET'|'POST',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload?{payload}:{})});
async function post(path:string,body:object,status=200){const r=await call('POST',path,body);expect(r.statusCode,r.body).toBe(status);return r.json();}
async function session(role:'ADMIN'|'STAFF'){const row=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();const token=randomUUID();
 await db.insertInto('sessions').values({user_id:row.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 return {id:row.id,cookie:'mya_session='+token};}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('isolated test database required');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
 OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture-only',S3_REGION:'us-east-1',S3_BUCKET:'pos163-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
 const a=await session('ADMIN'),s=await session('STAFF');actor=a.id;admin=a.cookie;staffId=s.id;staff=s.cookie;
 warehouse=(await db.insertInto('warehouses').values({code:'POS163',name:'Fixture'}).returning('id').executeTakeFirstOrThrow()).id;
 cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture',note:''},201)).id;
 unit=(await db.insertInto('units').values({name:'Unit',normalized_name:'unit'}).returning('id').executeTakeFirstOrThrow()).id;
 category=(await db.insertInto('categories').values({name:'Parent 163'}).returning('id').executeTakeFirstOrThrow()).id;
 child=(await db.insertInto('categories').values({name:'Child 163',parent_id:category}).returning('id').executeTakeFirstOrThrow()).id;
 attribute=(await db.insertInto('product_attributes').values({name:'Color',normalized_name:'color'}).returning('id').executeTakeFirstOrThrow()).id;
 const group=(await db.insertInto('product_groups').values({name:'Fixture group'}).returning('id').executeTakeFirstOrThrow()).id;
 finish=(await db.insertInto('product_attributes').values({name:'Finish',normalized_name:'finish'}).returning('id').executeTakeFirstOrThrow()).id;
 product=(await db.insertInto('products').values({sku:'POS163-A',name:'Sample A',product_group_id:group,variant_key:'fixture',category_id:child,base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.insertInto('products').values({sku:'POS163-B',name:'Sample B',product_group_id:null,category_id:child,base_unit_id:unit,sale_price_vnd:'15000'}).execute();
 await db.insertInto('product_variant_values').values([{product_id:product,attribute_id:attribute,value:'Red'},{product_id:product,attribute_id:finish,value:'Matte'}]).execute();
 image=randomUUID();await db.insertInto('product_images').values({id:image,product_id:product,uploaded_by:actor,position:0,ready:true,expires_at:null,object_key:'product-images/'+image,content_type:'image/png',byte_size:90}).execute();
 customer=(await db.insertInto('customers').values({code:'KH-POS163',name:'Fixture customer',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'2000'}]));
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const picker=()=>'/pos/items?warehouseId='+warehouse;
const sale=(note:string)=>({requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000',note}]});
const evidence=async()=> (await sql`select (select count(*) from sales_pos_invoices) invoices,(select count(*) from stock_movements) movements,
 (select count(*) from cashbook_cash_entries) cash,(select count(*) from cashbook_deposit_allocations) deposits,
 (select count(*) from sales_pos_receivables) debt,(select on_hand from stock_balances where product_id=${product}) stock`.execute(db)).rows[0];
it('filters descendant category and attributes, stable pagination, primary photo and scoped open demand',async()=>{
 const draft=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,quantity:2}]},201);
 await post('/bookings/'+draft.id+'/open',{});
 const q=picker()+'&categoryId='+category+'&pageSize=1';
 expect((await call('GET',q)).json()).toMatchObject({page:1,pageSize:1,total:2,items:[{productId:product,onHand:10,bookedQuantity:'2',primaryImageId:image}]});
 expect((await call('GET',q+'&page=2')).json()).toMatchObject({page:2,total:2,items:[{sku:'POS163-B',bookedQuantity:'0',primaryImageId:null}]});
 expect((await call('GET',picker()+'&productId='+product)).json()).toMatchObject({total:1,items:[{productId:product}]});
 expect((await call('GET',picker()+'&productId='+randomUUID())).json()).toMatchObject({total:0,items:[]});
 expect((await call('GET',picker()+'&productId=x')).statusCode).toBe(422);
 const filtered=await call('GET',q+'&attributeValue='+attribute+':Red');expect(filtered.statusCode,filtered.body).toBe(200);expect(filtered.json().total).toBe(1);
 expect((await call('GET',q+'&attributeValue='+attribute+':Blue')).json().total).toBe(0);
 expect((await call('GET',q+'&categoryId='+child)).json().total).toBe(2);
 expect((await call('GET',q+'&attributeValue='+attribute+':Red&attributeValue='+attribute+':Blue&attributeValue='+finish+':Matte')).json().total).toBe(1);
 expect((await call('GET',q+'&attributeValue='+attribute+':Red&attributeValue='+finish+':Gloss')).json().total).toBe(0);
 // Stage 176 authorizes only Admin cost quotes for the below-cost sale warning.
 expect(filtered.body).not.toMatch(/object_key|product-images/);
 expect(filtered.json().items[0]).toMatchObject({unitCostVnd:'2000.000000'});
 const grants=['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.create','invoice.payment.collect'];
 await db.insertInto('user_permissions').values(grants.map(permission_code=>({user_id:staffId,permission_code}))).execute();
 const staffFiltered=await call('GET',q+'&attributeValue='+attribute+':Red',undefined,staff);
 expect(staffFiltered.statusCode).toBe(200);expect(staffFiltered.json().items[0]).toMatchObject({productId:product,bookedQuantity:null,primaryImageId:image});
 expect(staffFiltered.body).not.toMatch(/object_key|unitCost|product-images/);
 const staffUnfiltered=await call('GET',picker(),undefined,staff);
 expect(staffUnfiltered.json().items[0]).toMatchObject({bookedQuantity:null});expect(staffUnfiltered.body).not.toMatch(/object_key|unitCost|product-images/);
 await db.insertInto('user_permissions').values(['booking.view','booking.view.others'].map(permission_code=>({user_id:staffId,permission_code}))).execute();
 const staffWithDemand=await call('GET',picker(),undefined,staff);
 expect(staffWithDemand.json().items[0]).toMatchObject({bookedQuantity:'2'});
 expect(staffWithDemand.body).not.toMatch(/object_key|unitCost|product-images/);
 const bad=await call('GET',picker()+'&page=0');expect(bad.statusCode).toBe(422);
});
it('persists and escapes line note in immutable printed snapshot; replay does not duplicate money or stock',async()=>{
 const before=await evidence(),request=sale('  <fixture> note  ');
 const invoice=await post('/pos/checkout',request);const snapshot=await evidence();
 expect(await post('/pos/checkout',request)).toEqual(invoice);expect(await evidence()).toEqual(snapshot);expect(snapshot).not.toEqual(before);
 expect((await call('POST','/pos/checkout',{...request,lines:[{...request.lines[0],note:'changed'}]})).statusCode).toBe(409);
 expect((await call('POST','/pos/checkout',sale('x'.repeat(501)))).statusCode).toBe(422);
 const result=await sql<{id:string;line_note:string}>`select id,line_note from sales_pos_invoice_lines where invoice_id=${invoice.id}`.execute(db);
 expect(result.rows[0]!.line_note).toBe('<fixture> note');
 const docs=await db.selectFrom('print_documents').select(['snapshot','format']).where('source_id','=',invoice.id).execute();
 expect(docs).toHaveLength(2);
 for(const row of docs){expect(row.snapshot).toMatchObject({lines:[{note:'<fixture> note'}]});
 const html=renderPrintHtml('POS_INVOICE',row.format as 'A4'|'K80',row.snapshot);expect(html).toContain('&lt;fixture&gt; note');expect(html).not.toContain('<fixture>');}
 await expect(sql`update sales_pos_invoice_lines set line_note='changed' where id=${result.rows[0]!.id}`.execute(db)).rejects.toMatchObject({code:'23514'});
 expect(await evidence()).toEqual(snapshot);
});
it('reads booking and cọc without applying money/stock/quantity until explicit confirmation, then captures linked note',async()=>{
 const draft=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,quantity:1}]},201);
 await post('/bookings/'+draft.id+'/open',{});const path='/bookings/'+draft.id;
 const v=(await call('GET',path+'/deposits')).json().version;
 await post(path+'/deposits',{requestId:randomUUID(),expectedVersion:v,accountId:cash,amountVnd:'4000',note:'Synthetic deposit',confirmed:true},201);
 const before=await evidence(),dep=(await call('GET',path+'/deposits')).json();
 const list=(await call('GET','/bookings')).json().items.find((row:{id:string})=>row.id===draft.id);
 expect(list.status).toBe('OPEN');expect(dep.availableVnd).toBe('4000');
 // Opening the editor GETs only, leaving without posting the confirmation.
 expect((await call('GET','/bookings')).statusCode).toBe(200);expect((await call('GET',path+'/deposits')).json()).toEqual(dep);
 expect(await evidence()).toEqual(before);
 const {rows:[line]}=await sql<{id:string}>`select id from booking_lines where booking_id=${draft.id}`.execute(db);
 const invoice=await post(path+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,expectedVersion:dep.version,receivedCashVnd:'6000',lineNotes:[{bookingLineId:line!.id,note:'DEPOSIT NOTE'}]});
 expect((await sql<{line_note:string}>`select line_note from sales_pos_invoice_lines where invoice_id=${invoice.id}`.execute(db)).rows[0]!.line_note).toBe('DEPOSIT NOTE');
 expect((await call('GET',path+'/deposits')).json().availableVnd).toBe('0');
});
