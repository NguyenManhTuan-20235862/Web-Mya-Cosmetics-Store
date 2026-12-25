import {createHash,randomUUID} from 'node:crypto';
import {inflateRawSync} from 'node:zlib';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
const schema='shipmentledger168_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,actor:string,warehouse:string,unit:string,product:string,customer:string,fund:string;
async function session(role:'ADMIN'|'STAFF'){
  const {id}=await db.insertInto('users').values({issuer:'shipment-ledger-fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  if(role==='ADMIN')actor=id;else staffId=id;
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST'|'PUT',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
async function json(method:'GET'|'POST'|'PUT',path:string,payload?:object,cookie=admin,status=200){
  const r=await call(method,path,payload,cookie);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,sales',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'shipment-ledger-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'LED168',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow()).id;
  fund=(await json('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000119',holder:'Fixture',name:'Ngân hàng mẫu',note:'',isDefault:true},admin,201)).id;
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'LED168',name:'Hàng giao mẫu',base_unit_id:unit,sale_price_vnd:'30000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-LED168',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:10,unitCost:'15000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}},60000);
type Shipment={id:string;code:string;invoiceId:string;invoiceCode:string};
type LedgerRow={id:string;kind:string;delta:number;before:number;after:number;shipment?:{id:string;code:string};unitCost?:string;avgCostAfter?:string};
const order=()=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,recipient:'Người nhận mẫu',phone:'0901000110',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'30000',lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
const create=(cookie=admin):Promise<Shipment>=>json('POST','/delivery-invoices',order(),cookie);
const move=(s:Shipment,to:string,expectedVersion:number,reason?:string)=>json('POST','/shipments/'+s.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason&&{reason})});
async function carrier(s:Shipment,start=1){
  await move(s,'PICKING',start);await move(s,'PICKED_UP',start+1);await move(s,'IN_TRANSIT',start+2);await move(s,'RETURN_PENDING',start+3,'Không liên hệ được');await move(s,'RETURNING',start+4);
  const detail=await json('GET','/shipments/'+s.id);
  await json('POST','/shipments/'+s.id+'/return',{requestId:randomUUID(),expectedVersion:start+5,confirmed:true,lines:[{id:detail.lines[0].id,good:1}]});
}
const ledgerRights=['product.view','product.ledger.view'];
const shipmentRights=[...ledgerRights,'product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','invoice.create','shipment.view','shipment.create'];
const grant=async(permissions:string[])=>{
  const current=await json('GET','/users/'+staffId+'/permissions');await json('PUT','/users/'+staffId+'/permissions',{version:current.version,permissions});
};
const read=async(cookie=admin):Promise<LedgerRow[]>=>json('GET','/products/'+product+'/stock-ledger',undefined,cookie);
const exported=async(cookie:string,format:'csv'|'xlsx')=>{
  const r=await call('POST','/products/'+product+'/stock-ledger/export',{format},cookie);expect(r.statusCode,r.body).toBe(200);
  if(format==='csv')return r.body;
  const bytes=r.rawPayload;
  for(let offset=0;offset+30<bytes.length&&bytes.readUInt32LE(offset)===0x04034b50;){
    const nameLength=bytes.readUInt16LE(offset+26),name=bytes.subarray(offset+30,offset+30+nameLength).toString('ascii');
    const start=offset+30+nameLength+bytes.readUInt16LE(offset+28),end=start+bytes.readUInt32LE(offset+18);
    if(name==='xl/worksheets/sheet1.xml')return inflateRawSync(bytes.subarray(start,end)).toString('utf8');
    offset=end;
  }
  throw Error('Không có sheet xuất');
};
const shape=(rows:LedgerRow[])=>rows.map(r=>({id:r.id,kind:r.kind,delta:r.delta,before:r.before,after:r.after}));
it('HH30/HH33 actual pickup and carrier return resolve the same shipment, enforce owner/assignee/others and recheck export after revocation',async()=>{
  await grant(shipmentRights);
  const other=await create(),assigned=await create(),own=await create(staff);
  const staffEmployee=(await db.insertInto('employees').values({display_name:'Nhân viên mẫu giao',user_id:staffId}).returning('id').executeTakeFirstOrThrow()).id;
  await json('POST','/shipments/'+assigned.id+'/assignment',{requestId:randomUUID(),expectedVersion:1,assigneeId:staffEmployee});
  await carrier(other);await carrier(assigned,2);
  await move(own,'PICKING',1);await move(own,'PICKED_UP',2);await move(own,'IN_TRANSIT',3);await move(own,'DELIVERED',4);
  await json('POST','/delivery/cod',{requestId:randomUUID(),accountId:fund,confirmed:true,reference:'Fixture',rows:[{shipmentId:own.id,expectedVersion:5,netVnd:'30000',feeVnd:'0'}]});
  const options=await json('GET','/shipments/'+own.id+'/sales-return-options');
  await json('POST','/shipments/'+own.id+'/sales-returns',{requestId:randomUUID(),reason:'Khách mẫu trả',confirmedSellable:true,expectedValueVnd:'30000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
  const stock=await db.selectFrom('stock_balances').selectAll().where('product_id','=',product).executeTakeFirstOrThrow();
  expect(stock.on_hand).toBe(10);
  const adminRows=await read();
  expect(adminRows).toHaveLength(7);
  expect(adminRows.filter(r=>r.kind==='OPENING')[0]).not.toHaveProperty('shipment');
  for(const shipment of [other,assigned,own]){
    const both=adminRows.filter(r=>r.shipment?.id===shipment.id);
    expect(both).toMatchObject([{kind:'DELIVERY_RETURN',delta:1,shipment:{id:shipment.id,code:shipment.code}},{kind:'PICKUP',delta:-1,shipment:{id:shipment.id,code:shipment.code}}]);
  }
  const assertScope=async(allowed:Shipment[],denied:Shipment[])=>{
    const rows=await read(staff);expect(shape(rows)).toEqual(shape(adminRows));
    expect(rows.every(r=>!('unitCost' in r)&&!('avgCostAfter' in r))).toBe(true);
    for(const s of allowed){
      expect((await call('GET','/shipments/'+s.id,undefined,staff)).statusCode).toBe(200);
      expect(rows.filter(r=>r.shipment?.id===s.id)).toHaveLength(2);
    }
    for(const s of denied){
      const response=await call('GET','/shipments/'+s.id,undefined,staff);expect([403,404]).toContain(response.statusCode);
      expect(JSON.stringify(rows)).not.toContain(s.id);expect(JSON.stringify(rows)).not.toContain(s.code);
    }
    for(const format of ['csv','xlsx'] as const){
      const file=await exported(staff,format);
      for(const s of allowed)expect(file.split(s.code).length-1).toBe(2);
      for(const s of denied)expect(file).not.toContain(s.code);
      expect(file).not.toContain('Giá vốn sau');
    }
  };
  for(const format of ['csv','xlsx'] as const){const file=await exported(admin,format);for(const s of [other,assigned,own])expect(file.split(s.code).length-1).toBe(2);}
  await assertScope([assigned,own],[other]);
  await grant([...shipmentRights,'shipment.view.others']);await assertScope([other,assigned,own],[]);
  await grant(ledgerRights);await assertScope([],[other,assigned,own]);
  // Even a stale shipment grant without the contact permission cannot reveal source codes.
  await db.insertInto('user_permissions').values([{user_id:staffId,permission_code:'shipment.view'},{user_id:staffId,permission_code:'invoice.view'}]).execute();
  await assertScope([],[other,assigned,own]);
  await db.deleteFrom('user_permissions').where('user_id','=',staffId).where('permission_code','in',['shipment.view','invoice.view']).execute();
  const disabled=await createApp({...cfg,ENABLED_MODULES:'goods'},db,storage);
  try{await disabled.init();const response=await disabled.inject({url:'/api/v1/products/'+product+'/stock-ledger',headers:{cookie:admin}});
    expect(response.statusCode).toBe(200);expect(response.json().every((r:LedgerRow)=>!r.shipment)).toBe(true);}
  finally{await disabled.close();}
  expect(await read()).toEqual(adminRows);
  expect(await db.selectFrom('stock_balances').selectAll().where('product_id','=',product).executeTakeFirstOrThrow()).toEqual(stock);
},60000);
it('169.4 reads exact invoice and shipment source IDs, preserves snapshots and redacts inactive links by scope and permission',async()=>{
  await grant([...shipmentRights,'shipment.view.others']);
  const shipment=await create();
  const stock=await db.selectFrom('stock_balances').selectAll().where('product_id','=',product).executeTakeFirstOrThrow();
  await db.updateTable('products').set({sku:'LED169-CURRENT'}).where('id','=',product).execute();
  try{
    const detail=await json('GET','/shipments/'+shipment.id,undefined,staff);
    expect(detail).toMatchObject({id:shipment.id,code:shipment.code,invoiceId:shipment.invoiceId,invoiceCode:shipment.invoiceCode,customerId:customer,customerCode:'KH-LED168',createdBy:actor,
      lines:[{productId:product,currentSku:'LED169-CURRENT',sku:'LED168'}]});
    const invoice=await json('GET','/invoices/'+shipment.invoiceId,undefined,staff);
    expect(invoice).toMatchObject({shipmentId:shipment.id,customerId:customer,lines:[{productId:product,currentSku:'LED169-CURRENT',sku:'LED168'}]});
    await db.updateTable('products').set({active:false}).where('id','=',product).execute();
    expect((await json('GET','/shipments/'+shipment.id,undefined,staff)).lines[0]).toMatchObject({productId:null,currentSku:null,sku:'LED168'});
    expect((await json('GET','/invoices/'+shipment.invoiceId,undefined,staff)).lines[0]).toMatchObject({currentSku:null,sku:'LED168'});
    expect((await json('GET','/shipments/'+shipment.id)).lines[0]).toMatchObject({productId:product,currentSku:'LED169-CURRENT',sku:'LED168'});
    await grant(shipmentRights);
    expect((await call('GET','/shipments/'+shipment.id,undefined,staff)).statusCode).toBe(404);
    expect((await call('GET','/invoices/'+shipment.invoiceId,undefined,staff)).statusCode).toBe(404);
    expect(await db.selectFrom('stock_balances').selectAll().where('product_id','=',product).executeTakeFirstOrThrow()).toEqual(stock);
  }finally{await db.updateTable('products').set({active:true,sku:'LED168'}).where('id','=',product).execute();}
},60000);
