import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='pickup171_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,actor:string,staffId:string,warehouse:string,product:string,unit:string,customer:string;
async function session(role:'ADMIN'|'STAFF'){
  const row=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:row.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return {id:row.id,cookie:'mya_session='+token};
}
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object,cookie=admin)=>
  app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload?{payload}:{})});
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture-only',S3_REGION:'us-east-1',S3_BUCKET:'pickup171-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  const a=await session('ADMIN'),s=await session('STAFF');admin=a.cookie;actor=a.id;staff=s.cookie;staffId=s.id;
  warehouse=(await db.insertInto('warehouses').values({code:'PICKUP171',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'PICKUP171-SKU',name:'Hàng mẫu',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'PICKUP171-KH',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'2000'}]));
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const profile='/settings/store-profile';
const options='/pos/options';
async function checkOptions(configured:boolean){
  for(const cookie of [admin,staff]){
    const r=await call('GET',options,undefined,cookie);
    expect(r.statusCode,r.body).toBe(200);
    expect(r.json()).toEqual({warehouses:[{id:warehouse,name:'Kho mẫu'}],priceLists:[],banks:[],pickupAddressConfigured:configured});
  }
}
const sale=()=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
  recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ nhận mẫu',shippingVnd:'0',expectedTotalVnd:'10000',
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
const evidence=async()=>(await sql`select (select count(*) from stock_movements) movements,
  (select coalesce(sum(on_hand),0) from stock_balances) stock,(select count(*) from cashbook_cash_entries) cash,
  (select count(*) from delivery_invoices) invoices,(select count(*) from shipments) shipments`.execute(db)).rows[0];
it('171.2 AC-INV2-11: POS options reports pickup address presence without granting Staff profile access or blocking delivery',async()=>{
  expect((await call('GET',options,undefined,'')).statusCode).toBe(401);
  expect((await call('GET',options,undefined,staff)).statusCode).toBe(403);
  const grants=['invoice.view','product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.create','shipment.view','shipment.create'];
  await db.insertInto('user_permissions').values(grants.map(permission_code=>({user_id:staffId,permission_code}))).execute();
  const before=await evidence();
  await checkOptions(false);
  expect(await evidence()).toEqual(before);
  expect((await call('GET',profile,undefined,staff)).statusCode).toBe(403);
  expect((await call('PATCH',profile,{expectedVersion:1,addressLine:'Không được sửa'},staff)).statusCode).toBe(403);
  const missing=await call('POST','/delivery-invoices',sale(),staff);
  expect(missing.statusCode,missing.body).toBe(200);
  expect(missing.json()).toMatchObject({invoiceId:expect.any(String),code:expect.any(String)});
  const afterMissing=await evidence();
  // Cấu hình hồ sơ không đổi tồn hoặc tiền; mã hành chính đơn lẻ không phải địa chỉ lấy hàng chi tiết.
  const current=(await call('GET',profile)).json();
  const partial=await call('PATCH',profile,{expectedVersion:current.version,addressLine:'   ',provinceCode:'01',wardCode:'00004'});
  expect(partial.statusCode,partial.body).toBe(200);
  await checkOptions(false);
  const full=await call('PATCH',profile,{expectedVersion:partial.json().version,addressLine:'  12 Đường mẫu  '});
  expect(full.statusCode,full.body).toBe(200);
  expect(full.json().addressLine).toBe('12 Đường mẫu');
  await checkOptions(true);
  expect(await evidence()).toEqual(afterMissing);
  const configured=await call('POST','/delivery-invoices',sale(),staff);
  expect(configured.statusCode,configured.body).toBe(200);
  expect(configured.json().invoiceId).not.toBe(missing.json().invoiceId);
  const final=await evidence();
  expect(final).toEqual({...before,invoices:'2',shipments:'2'}); // Both pending shipments: no stock or cash movements.
  const clear=await call('PATCH',profile,{expectedVersion:full.json().version,addressLine:null});
  expect(clear.statusCode,clear.body).toBe(200);
  await checkOptions(false);
  expect(await evidence()).toEqual(final);
});
