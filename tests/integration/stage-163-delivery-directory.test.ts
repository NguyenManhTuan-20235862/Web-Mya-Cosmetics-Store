import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {up as addSnapshots,down as removeSnapshots} from '../../apps/server/migrations/105-delivery-source-snapshots.js';
import {renderPrintHtml} from '../../apps/server/src/modules/documents/print-pdf.js';

const schema='delivery163_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:{id:string;cookie:string},second:{id:string;cookie:string},staff:{id:string;cookie:string};
let warehouse:string,customer:string,seller:string,seller2:string,product:string,unit:string,fund:string,priceList:string;
async function session(role:'ADMIN'|'STAFF',displayName:string){
  const {id}=await db.insertInto('users').values({issuer:'stage163-delivery-fixture',subject:randomUUID(),display_name:displayName,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return {id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'POST',path:string,payload?:object,cookie=admin.cookie,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+path,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function get(path:string,cookie=admin.cookie){const r=await call('GET',path,undefined,cookie);expect(r.statusCode,r.body).toBe(200);return r.json();}
async function post(path:string,payload:object,status=200,cookie=admin.cookie){const r=await call('POST',path,payload,cookie);expect(r.statusCode,r.body).toBe(status);return r.json();}
const order=(extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,recipient:'Người nhận mẫu',phone:'0901000163',
  address:'Địa chỉ mẫu',shippingVnd:'2000',expectedTotalVnd:'12000',confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}],...extra});
const finance=async()=> (await sql<{stock:number;cash:string;movements:number;vouchers:number}>`
  select (select on_hand from stock_balances where product_id=${product} and warehouse_id=${warehouse}) stock,
    (select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries) cash,
    (select count(*)::int from stock_movements) movements,(select count(*)::int from cashbook_cash_entries) vouchers`.execute(db)).rows[0]!;
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage163-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN','Quản trị mẫu');second=await session('STAFF','=HYPERLINK("fake")');staff=await session('STAFF','Nhân viên mẫu');
  warehouse=(await db.insertInto('warehouses').values({code:'DEL163',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  fund=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000163',holder:'Fixture',name:'Quỹ mẫu',
    note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'DEL-163',name:'Mẫu giao hàng',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null})
    .returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-DEL-163',name:'Khách mẫu',created_by:admin.id}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('customer_addresses').values({customer_id:customer,purpose:'PROFILE',label:'Hồ sơ',address_line:'Địa chỉ hồ sơ',
    province_code:'04',ward_code:'01273'}).execute();
  seller=(await db.insertInto('employees').values({display_name:'Người bán cũ',phone:null,email:null,user_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  seller2=(await db.insertInto('employees').values({display_name:'Người bán mới',phone:null,email:null,user_id:second.id,code:'NV163B'}).returning('id').executeTakeFirstOrThrow()).id;
  priceList=(await db.insertInto('sale_price_lists').values({name:'Giá lịch sử',active:true,starts_at:new Date(Date.now()-86400000),ends_at:new Date(Date.now()+86400000),created_by:admin.id})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'5000'}]));
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

it('captures validated immutable receiver area and price list, handles replay and line notes, preserves unknown address',async()=>{
  await db.transaction().execute(async trx=>{await removeSnapshots(trx);await addSnapshots(trx);});
  const before=await finance(),area={provinceCode:'01',wardCode:'00004'};
  expect((await call('POST','/delivery-invoices',order({provinceCode:'04',wardCode:'00004'}))).statusCode).toBe(422);
  expect((await call('POST','/delivery-invoices',order({provinceCode:'01'}))).statusCode).toBe(422);
  const payload=order({...area,sellerId:seller,priceListId:priceList,
    lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000',note:'Ghi chú thử & <kiểm>'}]});
  const first=await post('/delivery-invoices',payload);
  expect(await post('/delivery-invoices',payload)).toEqual(first);
  expect((await call('POST','/delivery-invoices',{...payload,provinceCode:'04',wardCode:'01273'})).statusCode).toBe(409);
  const detail=await get('/shipments/'+first.id);
  expect(detail).toMatchObject({...area,customerId:customer,invoiceId:first.invoiceId,province:'Thành phố Hà Nội',ward:'Phường Ba Đình',priceListId:priceList,priceListName:'Giá lịch sử',hasCod:true});
  expect(detail.lines[0].note).toBe('Ghi chú thử & <kiểm>');
  const snapshots=await db.selectFrom('print_documents').select(['format','snapshot']).where('kind','=','DELIVERY_INVOICE').where('source_id','=',first.invoiceId).execute();
  expect(snapshots).toHaveLength(2);
  for(const row of snapshots){expect(row.snapshot).toMatchObject({lines:[{note:'Ghi chú thử & <kiểm>'}]});
    expect(renderPrintHtml('DELIVERY_INVOICE',row.format,row.snapshot)).toContain('Ghi chú thử &amp; &lt;kiểm&gt;');}
  await expect(db.transaction().execute(trx=>removeSnapshots(trx))).rejects.toThrow('Retain delivery source snapshots');
  await db.updateTable('sale_price_lists').set({active:false,name:'Giá đã đổi'}).where('id','=',priceList).execute();
  expect(await get('/shipments/'+first.id)).toMatchObject({priceListName:'Giá lịch sử'});
  const noArea=await post('/delivery-invoices',order({sellerId:seller2}));
  expect(await get('/shipments/'+noArea.id)).toMatchObject({provinceCode:null,wardCode:null,priceListId:null,priceListName:'Bảng giá chung'});
  // Changing customer profile does not change either shipment snapshot or match the unknown address.
  await db.updateTable('customer_addresses').set({province_code:'01',ward_code:'00004'}).where('customer_id','=',customer).execute();
  const filtered=await get('/shipments?provinceCode=01&wardCode=00004');
  expect(filtered.items.map((x:{id:string})=>x.id)).toEqual([first.id]);
  expect(await finance()).toEqual(before);
},30000);

it('filters recorded actor IDs and original COD, isolates stars, computes totals across pages, exports exact data with permission gates',async()=>{
  const area={provinceCode:'01',wardCode:'00004'};
  const prepaid=await post('/delivery-invoices',order({...area,sellerId:seller2,payments:[{accountId:fund,amountVnd:'12000'}],confirmedReceived:true}));
  const historical=[prepaid.invoiceId];
  for(let i=0;i<5;i++)historical.push((await post('/delivery-invoices',order({...area,sellerId:seller2}))).invoiceId);
  // Seed historical creator IDs only in this isolated fixture. Real creation remains Admin-only.
  await sql`update delivery_invoices set created_by=${second.id} where id=any(${historical}::uuid[])`.execute(db);
  const cancelled=await post('/delivery-invoices',order({...area,sellerId:seller}));
  await post('/delivery-invoices/'+cancelled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,reason:'Fixture',confirmed:true});
  const added=[];
  for(let i=0;i<5;i++)added.push(await post('/delivery-invoices',order({...area,sellerId:seller})));
  await db.updateTable('employees').set({active:false}).where('id','=',seller).execute();
  await db.insertInto('sales_list_stars').values([{user_id:admin.id,directory:'SHIPMENT',document_id:cancelled.id},
    {user_id:second.id,directory:'SHIPMENT',document_id:prepaid.id}]).execute();
  const before=await finance();
  const path='/shipments?provinceCode=01&wardCode=00004';
  const filter=path+'&sellerIds='+seller+'&sellerIds='+seller2+'&creatorIds='+admin.id+'&creatorIds='+second.id;
  const all=await get(filter+'&pageSize=10');
  expect(all.total).toBe(13);expect(all.items).toHaveLength(10);expect(all.totals).toEqual({count:13,totalVnd:'144000',shippingVnd:'24000',codVnd:'132000'});
  expect(all.stateCounts).toMatchObject({PENDING:12,CANCELLED:1,DELIVERED:0});
  const onlyCancelled=await get(filter+'&state=CANCELLED&page=2&pageSize=10');
  expect(onlyCancelled.items).toEqual([]);expect(onlyCancelled.totals).toEqual({count:1,totalVnd:'0',shippingVnd:'0',codVnd:'0'});
  expect(onlyCancelled.stateCounts).toMatchObject({PENDING:12,CANCELLED:1});
  expect((await get(path+'&sellerIds='+seller)).total).toBe(7);
  const noCod=await get(path+'&hasCod=false');expect(noCod.items.map((x:{id:string})=>x.id)).toEqual([prepaid.id]);
  expect((await get(path+'&hasCod=true')).total).toBe(12);
  expect((await get(path+'&starred=true')).items.map((x:{id:string})=>x.id)).toEqual([cancelled.id]);
  expect((await call('GET',path+'&starred=true',undefined,second.cookie)).statusCode).toBe(403);
  await db.updateTable('users').set({active:false}).where('id','=',second.id).execute();
  expect((await get(path+'&creatorIds='+second.id)).total).toBe(6);
  const creators=await get('/shipment-creators');
  expect(creators.items).toEqual(expect.arrayContaining([expect.objectContaining({id:admin.id,active:true}),expect.objectContaining({id:second.id,active:false})]));
  expect(creators.items.every((r:{id:string})=>r.id!==seller&&r.id!==seller2)).toBe(true);
  expect((await call('GET','/shipment-creators',undefined,staff.cookie)).statusCode).toBe(403);
  expect((await get('/shipment-creators?q=NV163B')).items).toEqual([expect.objectContaining({id:second.id,code:'NV163B',active:false})]);
  expect((await call('GET',path+'&wardCode=01273')).statusCode).toBe(422);

  const exportBody={format:'csv',scope:'filtered',filters:{...area,sellerIds:[seller,seller2],creatorIds:[admin.id,second.id]}};
  const csv=await call('POST','/shipments/export',exportBody);
  expect(csv.statusCode,csv.body).toBe(200);expect(csv.body.trim().split('\r\n')).toHaveLength(14);
  expect(csv.body).toContain("'=HYPERLINK");expect(csv.body).not.toContain('0901000163');expect(csv.body).not.toContain('Địa chỉ mẫu');
  const selected={format:'xlsx',scope:'selected',ids:[prepaid.id],filters:{...area,hasCod:false}};
  const xlsx=await call('POST','/shipments/export',selected);expect(xlsx.statusCode,xlsx.body).toBe(200);expect(xlsx.rawPayload.subarray(0,2).toString()).toBe('PK');
  expect((await call('POST','/shipments/export',{...selected,ids:[added[0]!.id]})).statusCode).toBe(409);
  const overview=await get('/delivery/overview');
  expect(overview.totals).toEqual({count:14,codVnd:'144000',shippingVnd:'26000',codReceivedVnd:null});
  const overviewBody={format:'csv',scope:'filtered',filters:{}};
  const aggregate=await call('POST','/delivery/overview/export',overviewBody);
  expect(aggregate.statusCode,aggregate.body).toBe(200);expect(aggregate.body).toContain('"Tổng",14,144000,26000');
  const cancelledExport=await call('POST','/delivery/overview/export',{format:'csv',scope:'selected',states:['CANCELLED'],filters:{}});
  expect(cancelledExport.statusCode).toBe(200);expect(cancelledExport.body).toContain('"Tổng",1,0,0');
  const overviewXlsx=await call('POST','/delivery/overview/export',{...overviewBody,format:'xlsx'});expect(overviewXlsx.statusCode).toBe(200);expect(overviewXlsx.rawPayload.subarray(0,2).toString()).toBe('PK');
  expect((await call('POST','/delivery/overview/export',{format:'xlsx',scope:'selected',states:['DELIVERED'],filters:{}})).statusCode).toBe(409);
  for(const [method,urlPath,body] of [['GET',path,undefined],['GET','/delivery/overview',undefined],['POST','/shipments/export',exportBody],['POST','/delivery/overview/export',overviewBody]] as const){
    expect((await call(method,urlPath,body,staff.cookie)).statusCode).toBe(403);
    expect((await call(method,urlPath,body,'')).statusCode).toBe(401);
  }
  expect((await call('POST','/delivery/overview/export',overviewBody,admin.cookie,'https://wrong.invalid')).statusCode).toBe(403);
  const disabled=await createApp({...cfg,ENABLED_MODULES:''},db,storage);
  try{await disabled.init();
    expect((await disabled.inject({url:'/api/v1/shipment-creators',headers:{cookie:admin.cookie}})).statusCode).toBe(404);
    expect((await disabled.inject({method:'POST',url:'/api/v1/delivery/overview/export',headers:{cookie:admin.cookie,origin},payload:overviewBody})).statusCode).toBe(404);
  }finally{await disabled.close();}
  expect(await finance()).toEqual(before);
},60000);
