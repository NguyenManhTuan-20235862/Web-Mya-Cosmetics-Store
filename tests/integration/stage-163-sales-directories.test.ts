import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const schema='sales163_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
type Login={id:string;cookie:string};
type Doc={id:string;code:string};
type Shipment=Doc&{invoiceId:string;invoiceCode:string};
const counterRights=['product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.view','invoice.create','invoice.payment.collect'];
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let owner:Login,staff:Login,inactive:Login,warehouse:string,unit:string,product:string,customer:string,bank:string,priceList:string;
let first:Doc,staffInvoice:Doc,retiredInvoice:Doc,posting:Doc,delivery:Shipment,cancelled:Shipment,processing:Shipment,deliveredReturn:Doc;
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=owner.cookie,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
const post=async(url:string,payload:object,expected=200,cookie=owner.cookie)=>{const r=await call('POST',url,payload,cookie);expect(r.statusCode,url+' '+r.body).toBe(expected);return r.json();};
const read=async(url:string,cookie=owner.cookie)=>{const r=await call('GET',url,undefined,cookie);expect(r.statusCode,url+' '+r.body).toBe(200);return r.json();};
async function session(role:'ADMIN'|'STAFF',display_name:string,permissions:string[]=[]):Promise<Login>{
  const {id}=await db.insertInto('users').values({issuer:'sales-fixture',subject:randomUUID(),role,display_name}).returning('id').executeTakeFirstOrThrow();
  if(permissions.length)await db.insertInto('user_permissions').values(permissions.map(permission_code=>({user_id:id,permission_code}))).execute();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return {id,cookie:'mya_session='+token};
}
const line=(quantity=1)=>({productId:product,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'10000'});
const sale=(extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,expectedTotalVnd:'10000',
  cashTenderVnd:'10000',bankVnd:'0',lines:[line()],...extra});
const order=(quantity:number,fee:number)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
  recipient:'Recipient fixture',phone:'0901000110',address:'Synthetic shipping street',shippingVnd:String(fee),expectedTotalVnd:String(quantity*10000+fee),lines:[line(quantity)]});
const advance=(s:Shipment,to:string,expectedVersion:number)=>post('/shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true});

beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'sales163-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  owner=await session('ADMIN','Owner fixture');
  staff=await session('STAFF','Staff active',counterRights);
  inactive=await session('STAFF','Staff historical',counterRights);
  warehouse=(await db.insertInto('warehouses').values({code:'SALES163',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture cash',note:''},201);
  bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000119',holder:'Fixture',name:'Fixture bank',note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'SALES-163',name:'Son Đỏ %',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-00163',name:'Khách thử',primary_phone:'0991000110',created_by:owner.id}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'2000'}]));
  priceList=(await db.insertInto('sale_price_lists').values({name:'Bảng đã dùng',active:true,created_by:owner.id,starts_at:new Date(Date.now()-60000),ends_at:new Date(Date.now()+600000),created_at:new Date()}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('sale_price_overrides').values({price_list_id:priceList,product_id:product,unit_id:unit,price_vnd:'10000'}).execute();
  first=await post('/pos/checkout',sale({priceListId:priceList,expectedTotalVnd:'9000',cashTenderVnd:'9000',documentDiscount:{kind:'AMOUNT',value:'1000'}}));
  for(let n=0;n<9;n++)await post('/pos/checkout',sale());
  staffInvoice=await post('/pos/checkout',sale(),200,staff.cookie);
  retiredInvoice=await post('/pos/checkout',sale(),200,inactive.cookie);
  await db.updateTable('users').set({active:false}).where('id','=',inactive.id).execute();
  await db.updateTable('sale_price_lists').set({active:false,name:'Renamed after sale'}).where('id','=',priceList).execute();
  const detail=await read('/invoices/'+first.id);
  posting=await post('/sales-returns',{requestId:randomUUID(),invoiceId:first.id,reason:'Immutable fixture reason',
    expectedValueVnd:'9000',confirmedSellable:true,lines:[{invoiceLineId:detail.lines[0].id,quantity:1}]});
  const payout=await read('/sales-returns/'+posting.id+'/refund-options');
  await post('/sales-returns/'+posting.id+'/refunds',{requestId:randomUUID(),receiptId:payout.receipts[0].receiptId,
    amountVnd:'3000',reason:'Partial fixture cash refund',confirmedDisbursed:true});
  processing=await post('/delivery-invoices',order(1,2000));
  cancelled=await post('/delivery-invoices',order(1,7000));
  await post('/delivery-invoices/'+cancelled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Fixture cancellation'});
  delivery=await post('/delivery-invoices',order(2,3000));
  // Immutable region snapshot supplied here as a fixture. The delivery use case has separate capture tests.
  await sql`update shipments set recipient_province_code='01',recipient_ward_code='00001' where id=${delivery.id}`.execute(db);
  await advance(delivery,'PICKING',1);await advance(delivery,'PICKED_UP',2);await advance(delivery,'IN_TRANSIT',3);await advance(delivery,'DELIVERED',4);
  await post('/delivery/cod',{requestId:randomUUID(),accountId:bank,confirmed:true,reference:'SALES163-COD',
    rows:[{shipmentId:delivery.id,expectedVersion:5,netVnd:'23000',feeVnd:'0'}]});
  const returned=await read('/shipments/'+delivery.id+'/sales-return-options');
  deliveredReturn=await post('/shipments/'+delivery.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture delivery return',
    confirmedSellable:true,expectedValueVnd:'10000',lines:[{invoiceLineId:returned.lines[0].invoiceLineId,quantity:1}]});
  const refundOptions=await read('/delivery-sales-returns/'+deliveredReturn.id+'/refund-options');
  await post('/delivery-sales-returns/'+deliveredReturn.id+'/refunds',{requestId:randomUUID(),receiptId:refundOptions.receipts[0].receiptId,
    accountId:bank,amountVnd:'4000',reason:'Fixture delivery partial refund',confirmedDisbursed:true});
  // Common tables are tested independently via preferences/metadata API. Here seed their historical values.
  await sql`insert into sales_list_stars(user_id,directory,document_id) values
    (${owner.id},'INVOICE',${first.id}),(${staff.id},'INVOICE',${staffInvoice.id}),(${owner.id},'RETURN',${deliveredReturn.id})`.execute(db);
  await sql`insert into sales_document_metadata(directory,document_id,note,version) values
    ('INVOICE',${first.id},'=SUM(1,1)',1),('INVOICE',${staffInvoice.id},'Private fixture note',1),
    ('RETURN',${deliveredReturn.id},'=SUM(2,2)',1)`.execute(db);
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

it('unifies real POS and delivery sources without duplicate totals; keeps cancelled visible but not in financial totals',async()=>{
  const a=await read('/invoices?pageSize=10&receivableTotal=true'),b=await read('/invoices?pageSize=10&page=2&receivableTotal=true');
  expect(a.items).toHaveLength(10);expect(b.items).toHaveLength(5);expect(new Set([...a.items,...b.items].map(x=>x.id)).size).toBe(15);
  expect(a.total).toBe(15);expect(b.total).toBe(15);
  expect(a.totals).toEqual({totalVnd:'154000',goodsVnd:'149000',shippingVnd:'5000',grossVnd:'150000',discountVnd:'1000',paidVnd:'142000',receivableVnd:'12000'});
  expect(b.totals).toEqual(a.totals);
  expect(await read('/invoices?receivableTotal=true&status=CANCELLED')).toMatchObject({total:1,items:[{id:cancelled.invoiceId,status:'CANCELLED'}],
    totals:{totalVnd:'0',goodsVnd:'0',shippingVnd:'0',paidVnd:'0',receivableVnd:'0'}});
  expect(await read('/invoices?receivableTotal=true&sourceKind=POS')).toMatchObject({total:12,totals:{receivableVnd:'0'}});
  expect(await read('/invoices?receivableTotal=true&sourceKind=DELIVERY')).toMatchObject({total:3,totals:{receivableVnd:'12000'}});
  expect((await read('/invoices')).totals).not.toHaveProperty('receivableVnd');
  expect(await read('/invoices/'+processing.invoiceId)).toMatchObject({id:processing.invoiceId,sourceKind:'DELIVERY',status:'PROCESSING',
    goodsVnd:'10000',shippingVnd:'2000',totalVnd:'12000',receivableVnd:'12000',shipmentId:processing.id,lines:[{sku:'SALES-163'}]});
  expect(await read('/invoices/'+delivery.invoiceId)).toMatchObject({sourceKind:'DELIVERY',status:'COMPLETED',shipmentState:'DELIVERED',
    hasReturn:true,returnCodes:[deliveredReturn.code],paymentMethods:['BANK'],paidVnd:'23000',receivableVnd:'0'});
  expect((await call('GET','/invoices/'+delivery.invoiceId+'?sourceKind=POS')).statusCode).toBe(404);
  const owed=new Map([...a.items,...b.items].map((x:{id:string;receivableVnd:string|null})=>[x.id,x.receivableVnd]));
  expect([processing.invoiceId,delivery.invoiceId,cancelled.invoiceId,staffInvoice.id].map(id=>owed.get(id))).toEqual(['12000','0',null,'0']);
  for(const [id,amount] of owed){const own=(await read('/invoices/'+id)).receivableVnd;if(own!==null)expect(amount,id).toBe(own);}
});
it('uses OR within and AND across exact snapshot filters, inactive creators/sellers, personal stars and historical price list',async()=>{
  const query=new URLSearchParams([['creatorIds',owner.id],['creatorIds',inactive.id],['sellerIds',owner.id],['sellerIds',inactive.id],['product','son do %'],['customer','khach thu']]);
  expect(await read('/invoices?'+query)).toMatchObject({total:14});
  const retired=await read('/invoices?creatorIds='+inactive.id+'&sellerIds='+inactive.id);
  expect(retired.items).toMatchObject([{id:retiredInvoice.id}]);
  expect(await read('/invoices?priceListIds='+priceList+'&paymentMethods=CASH&starred=true&note=SUM')).toMatchObject({total:1,items:[{id:first.id,priceListName:'Bảng đã dùng',starred:true,note:'=SUM(1,1)'}]});
  expect(await read('/invoices?provinceCode=01&wardCode=00001&shipmentStates=DELIVERED&hasReturn=true')).toMatchObject({total:1,items:[{id:delivery.invoiceId}]});
  expect(await read('/invoices?provinceCode=02')).toMatchObject({total:0});
  expect(await read('/invoices?paymentMethods=BANK')).toMatchObject({total:1,items:[{id:delivery.invoiceId}]});
  expect(await read('/invoices?starred=true')).toMatchObject({total:1,items:[{id:first.id}]});
  const options=await read('/invoices/filter-options');
  expect(options.creators).toContainEqual({id:inactive.id,name:'Staff historical',active:false});
  expect(options.priceLists).toContainEqual({id:priceList,name:'Bảng đã dùng',active:false});
});
it('filters both posted return kinds, distinguishes value from paid refund and never invents cancelled rows',async()=>{
  const data=await read('/sales-returns?pageSize=10');
  expect(data.total).toBe(2);
  expect(data.totals).toEqual({returnValueVnd:'19000',paidRefundVnd:'7000'});
  expect(data.items).toEqual(expect.arrayContaining([expect.objectContaining({id:posting.id,sourceKind:'POS',paidRefundVnd:'3000'}),
    expect.objectContaining({id:deliveredReturn.id,sourceKind:'DELIVERY',paidRefundVnd:'4000',returnKind:'CUSTOMER_RETURN'})]));
  expect(await read('/sales-returns?starred=true&note=SUM&creatorIds='+owner.id+'&sellerIds='+owner.id+'&product=son%20do')).toMatchObject({total:1,items:[{id:deliveredReturn.id}],totals:{returnValueVnd:'10000',paidRefundVnd:'4000'}});
  expect(await read('/sales-returns?status=CANCELLED')).toMatchObject({total:0,totals:{returnValueVnd:'0',paidRefundVnd:'0'}});
  const detail=await read('/sales-returns/'+deliveredReturn.id);
  expect(detail).toMatchObject({sourceKind:'DELIVERY',note:'=SUM(2,2)',reason:'Fixture delivery return',shipmentId:delivery.id,
    lines:[{sku:'SALES-163',netVnd:'10000'}],payments:[{method:'BANK',amountVnd:'4000'}]});
  expect(detail).not.toHaveProperty('phone');
});
it('exports full filters and exact selected authorized IDs in CSV/XLSX with safe text, no financial writes',async()=>{
  const before=(await sql`select count(*) from cashbook_cash_entries`.execute(db)).rows;
  const csv=await call('POST','/invoices/export',{scope:'filtered',format:'csv',filters:{sourceKind:'POS'}});
  expect(csv.statusCode,csv.body).toBe(200);expect(csv.body.split('\r\n').filter(Boolean)).toHaveLength(13);
  expect(csv.body).toContain("'=SUM(1,1)");expect(csv.body).toContain('"Tại quầy"');expect(csv.body).not.toContain(cancelled.invoiceCode);
  const all=(await call('POST','/invoices/export',{scope:'filtered',format:'csv',filters:{}})).body.replace(/^\uFEFF/u,'').split('\r\n').map((line:string)=>line.split(','));
  const owedColumn=all[0]!.indexOf('"Còn phải thu VND"');
  expect(owedColumn).toBe(all[0]!.indexOf('"Đã thu theo chứng từ VND"')+1);
  const owedOf=(code:string)=>all.find((line:string[])=>line[0]==='"'+code+'"')![owedColumn];
  expect([processing.invoiceCode,delivery.invoiceCode,first.code,cancelled.invoiceCode].map(owedOf)).toEqual(['12000','0','0','']);
  const xlsx=await call('POST','/invoices/export',{scope:'selected',format:'xlsx',ids:[first.id],filters:{sourceKind:'POS',starred:true}});
  expect(xlsx.statusCode).toBe(200);
  const xml=zipEntry(xlsx.rawPayload,'xl/worksheets/sheet1.xml');expect(xml).toContain(first.code);
  expect(xml).toContain("'=SUM(1,1)");expect(xml).not.toContain('<f>');expect(xml).not.toContain(staffInvoice.code);
  expect((await call('POST','/invoices/export',{scope:'selected',format:'csv',ids:[first.id,staffInvoice.id],filters:{starred:true}})).statusCode).toBe(409);
  const returns=await call('POST','/sales-returns/export',{scope:'selected',format:'csv',ids:[deliveredReturn.id],filters:{starred:true}});
  expect(returns.statusCode).toBe(200);expect(returns.body).toContain(deliveredReturn.code);expect(returns.body).toContain('"Giao hàng"');expect(returns.body).not.toContain(posting.code);
  expect(returns.body).toContain("'=SUM(2,2)");expect((await call('POST','/sales-returns/export',{scope:'selected',format:'xlsx',ids:[posting.id],filters:{starred:true}})).statusCode).toBe(409);
  expect((await sql`select count(*) from cashbook_cash_entries`.execute(db)).rows).toEqual(before);
});
it('preserves deny by default, ownership scope, link/note redaction and export grants on existing authenticated session',async()=>{
  const own=await read('/invoices?receivableTotal=true&starred=true',staff.cookie);
  expect(own).toMatchObject({total:1,totals:{paidVnd:null,receivableVnd:null},items:[{id:staffInvoice.id,starred:true,note:null,bookingCode:null,paidVnd:null,receivableVnd:null,hasReturn:null,returnCodes:null}]});
  expect((await call('GET','/invoices?note=Private',undefined,staff.cookie)).statusCode).toBe(403);
  expect((await call('GET','/invoices?hasReturn=true',undefined,staff.cookie)).statusCode).toBe(403);
  expect((await call('GET','/invoices?provinceCode=01',undefined,staff.cookie)).statusCode).toBe(403);
  expect((await call('GET','/invoices/'+delivery.invoiceId,undefined,staff.cookie)).statusCode).toBe(404);
  expect((await call('GET','/sales-returns',undefined,staff.cookie)).statusCode).toBe(403);
  const filtered={scope:'filtered',format:'csv',filters:{}};
  expect((await call('POST','/invoices/export',filtered,staff.cookie)).statusCode).toBe(403);
  await db.insertInto('user_permissions').values({user_id:staff.id,permission_code:'invoice.export'}).execute();
  const allowed=await call('POST','/invoices/export',filtered,staff.cookie);
  expect(allowed.statusCode,allowed.body).toBe(200);expect(allowed.body).toContain(staffInvoice.code);
  expect(allowed.body).not.toContain(first.code);expect(allowed.body).not.toContain('Private fixture note');expect(allowed.body).not.toContain('Đã thu theo chứng từ VND');expect(allowed.body).not.toContain('Còn phải thu VND');
  expect((await call('POST','/invoices/export',{scope:'selected',format:'csv',ids:[first.id],filters:{}},staff.cookie)).statusCode).toBe(409);
  expect((await call('POST','/invoices/export',filtered,staff.cookie,'https://invalid.example')).statusCode).toBe(403);
  await db.insertInto('user_permissions').values({user_id:staff.id,permission_code:'invoice.view.others'}).execute();
  expect(await read('/invoices',staff.cookie)).toMatchObject({total:12});
  expect(await read('/invoices?sourceKind=DELIVERY',staff.cookie)).toMatchObject({total:0});
  await db.deleteFrom('user_permissions').where('user_id','=',staff.id).where('permission_code','=','invoice.export').execute();
  expect((await call('POST','/invoices/export',filtered,staff.cookie)).statusCode).toBe(403);
});

it('keeps materialized line candidates identical across pages, payment scope and filtered/selected exports',async()=>{
  const product=encodeURIComponent('son do %');
  for(const page of [1,2]){
    const all=await read('/invoices?pageSize=10&receivableTotal=true&page='+page);
    const matched=await read('/invoices?pageSize=10&receivableTotal=true&page='+page+'&product='+product);
    expect(matched).toEqual(all);
  }
  expect(await read('/invoices?paymentMethods=BANK&product='+product)).toEqual(await read('/invoices?paymentMethods=BANK'));
  expect(await read('/invoices?product='+product,staff.cookie)).toEqual(await read('/invoices',staff.cookie));
  expect(await read('/invoices?product='+encodeURIComponent('%_\\'))).toMatchObject({total:0,items:[],totals:{
    totalVnd:'0',goodsVnd:'0',shippingVnd:'0',grossVnd:'0',discountVnd:'0',paidVnd:'0'}});
  const all=await call('POST','/invoices/export',{scope:'filtered',format:'csv',filters:{}});
  const filtered=await call('POST','/invoices/export',{scope:'filtered',format:'csv',filters:{product:'son do %'}});
  expect(all.statusCode).toBe(200);expect(filtered.statusCode).toBe(200);expect(filtered.body).toEqual(all.body);
  expect((await call('POST','/invoices/export',{scope:'selected',format:'csv',ids:[first.id],filters:{product:'missing SKU'}})).statusCode).toBe(409);
  const returns=await call('POST','/sales-returns/export',{scope:'filtered',format:'csv',filters:{}});
  const returnsFiltered=await call('POST','/sales-returns/export',{scope:'filtered',format:'csv',filters:{product:'son do %'}});
  expect(returns.statusCode).toBe(200);expect(returnsFiltered.statusCode).toBe(200);expect(returnsFiltered.body).toEqual(returns.body);
});

it('leaves the receivable total unknown when one delivery cannot be reconciled, without hiding verified filters',async()=>{
  const tamper=(delta:number)=>db.transaction().execute(async trx=>{
    await sql`set local session_replication_role=replica`.execute(trx);
    await sql`update delivery_invoices set cod_vnd=cod_vnd+${delta} where id=${processing.invoiceId}`.execute(trx);
  });
  await tamper(-1);
  try{
    const list=await read('/invoices?receivableTotal=true&sourceKind=DELIVERY');
    expect(list.totals.receivableVnd).toBeNull();
    expect(list.items.find((x:{id:string})=>x.id===processing.invoiceId).receivableVnd).toBeNull();
    expect(await read('/invoices?receivableTotal=true&sourceKind=POS')).toMatchObject({totals:{receivableVnd:'0'}});
    const csv=await call('POST','/invoices/export',{scope:'selected',format:'csv',ids:[processing.invoiceId],filters:{}});
    expect(csv.statusCode).toBe(200);
  }finally{await tamper(1);}
  expect(await read('/invoices?receivableTotal=true')).toMatchObject({totals:{receivableVnd:'12000'}});
});

it('giữ nguyên trang, dòng tổng và còn phải thu khi từ khóa khớp hơn 1.000 hóa đơn',async()=>{
  // Vượt ngưỡng 1.000 để đi vào nhánh tìm rộng, so với danh sách không lọc hàng.
  const copies=1100;
  await db.transaction().execute(async trx=>{
    await sql`set local session_replication_role=replica`.execute(trx);
    await sql`create temp table broad_copy on commit drop as select gen_random_uuid() id,n from generate_series(1,${copies}::int) n`.execute(trx);
    const copy=async(table:string,from:ReturnType<typeof sql>)=>{
      const {rows}=await sql<{name:string}>`select attname as name from pg_attribute where attrelid=${table}::regclass and attnum>0 and not attisdropped and attgenerated=''`.execute(trx);
      const columns=rows.map(r=>r.name);
      await sql`insert into ${sql.table(table)}(${sql.join(columns.map(c=>sql.ref(c)))}) select ${sql.join(columns.map(c=>sql.ref('x.'+c)))} from (${from}) s cross join lateral jsonb_populate_record(null::${sql.table(table)},s.data) x`.execute(trx);
    };
    await copy('sales_pos_invoices',sql`select to_jsonb(i)||jsonb_build_object('id',c.id,'code','RONG'||c.n,'request_id',gen_random_uuid(),'completed_at',i.completed_at-c.n*interval '1 second') data
      from sales_pos_invoices i cross join broad_copy c where i.id=${first.id}`);
    await copy('sales_pos_invoice_lines',sql`select to_jsonb(l)||jsonb_build_object('id',gen_random_uuid(),'invoice_id',c.id) data
      from sales_pos_invoice_lines l cross join broad_copy c where l.invoice_id=${first.id}`);
    await copy('sales_pos_receivables',sql`select to_jsonb(i)||jsonb_build_object('invoice_id',i.id,'amount_vnd',700,'posted_at',i.completed_at) data
      from sales_pos_invoices i where i.code like 'RONG%'`);
  });
  const product=encodeURIComponent('son do %');
  for(const page of [1,2,56]){
    const all=await read('/invoices?pageSize=20&receivableTotal=true&page='+page);
    expect(all.total).toBeGreaterThan(copies);
    expect(await read('/invoices?pageSize=20&receivableTotal=true&page='+page+'&product='+product)).toEqual(all);
  }
  expect((await read('/invoices?receivableTotal=true&sourceKind=POS&product='+product)).totals.receivableVnd).toBe(String(copies*700));
  expect((await read('/invoices?product='+product)).totals).not.toHaveProperty('receivableVnd');
});
