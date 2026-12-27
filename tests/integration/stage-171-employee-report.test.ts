import { createHash, randomUUID } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';

const schema = 'employee171_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
let root: ReturnType<typeof makeDb>, db: ReturnType<typeof makeDb>, app: Awaited<ReturnType<typeof createApp>>, storage: Storage;
let admin: string, staff: string, adminId: string, staffId: string, warehouse: string, product: string, unit: string, customer: string;
async function session(role: 'ADMIN' | 'STAFF') {
  const {id} = await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token = randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return {id,cookie:'mya_session='+token};
}
const call = (method:'GET'|'POST'|'PATCH', path:string, payload?:object, cookie=admin) =>
  app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload?{payload}:{})});
async function api(method:'GET'|'POST'|'PATCH',path:string,payload?:object,status=200,cookie=admin) {
  const res=await call(method,path,payload,cookie);
  expect(res.statusCode,res.body).toBe(status);
  return res.json();
}
beforeAll(async()=>{
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);
  await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture-only',S3_REGION:'us-east-1',S3_BUCKET:'employee171-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  const a=await session('ADMIN'),b=await session('STAFF');admin=a.cookie;adminId=a.id;staff=b.cookie;staffId=b.id;
  const grants=['invoice.view','invoice.create','invoice.payment.collect','product.view','product.saleprice.view','customer.view','finance.revenue.view','report.daily.view'];
  await db.insertInto('user_permissions').values(grants.map(permission_code=>({user_id:staffId,permission_code}))).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'EMP171',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  await api('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201);
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'EMP171-SKU',name:'Hàng mẫu',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'EMP171-KH',name:'Khách mẫu',created_by:adminId}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:30,unitCost:'2000'}]));
},90000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const line=(quantity:number)=>({productId:product,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'10000'});
const sell=(sellerId:string|undefined,quantity:number,cookie=admin)=>api('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,
  ...(sellerId?{sellerId}:{}),expectedTotalVnd:String(quantity*10000),cashTenderVnd:String(quantity*10000),bankVnd:'0',confirmed:true,lines:[line(quantity)]},200,cookie);
const employee=(code:string,displayName:string)=>api('POST','/employees',{requestId:randomUUID(),code,displayName},201);
function reportSheet(zip:Buffer) {
  for(let offset=0;offset+30<=zip.length&&zip.readUInt32LE(offset)===0x04034b50;){
    const nameSize=zip.readUInt16LE(offset+26),start=offset+30+nameSize+zip.readUInt16LE(offset+28);
    const end=start+zip.readUInt32LE(offset+18);
    if(zip.subarray(offset+30,offset+30+nameSize).toString('ascii')==='xl/worksheets/sheet1.xml')
      return inflateRawSync(zip.subarray(start,end)).toString('utf8');
    offset=end;
  }
  throw Error('Report worksheet is missing');
}
const day=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const opts=(cookie=admin)=>api('GET','/reports/filter-options',undefined,200,cookie);
const snap=(report:string,filters:object,cookie=admin)=>api('POST','/reports/snapshots',{report,from:day(),to:day(),...filters},201,cookie);

it('171.8 AC-EMP-34: employee rename and code change preserve seller ID/history, reports, export and inactive lookup',async()=>{
  const previousName='Zeta trùng tên',currentName='Alpha đổi tên';
  const a=await employee('EMP-34-A-OLD',previousName);
  const b=await employee('EMP-34-B',previousName);
  expect(a.id).not.toBe(b.id);
  const oldPos=await sell(a.id,2);
  const other=await sell(b.id,4,staff);
  const delivery=await api('POST','/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,sellerId:a.id,
    recipient:'Người nhận mẫu',phone:'0900000012',address:'Địa chỉ mẫu',shippingVnd:'5000',expectedTotalVnd:'25000',confirmed:true,lines:[line(2)]});
  for(const [to,expectedVersion] of [['PICKING',1],['PICKED_UP',2],['IN_TRANSIT',3],['DELIVERED',4]] as const){
    await api('POST','/shipments/'+delivery.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true});
  }
  const detail=await api('GET','/invoices/'+oldPos.id);
  const returned=await api('POST','/sales-returns',{requestId:randomUUID(),invoiceId:oldPos.id,expectedValueVnd:'10000',
    confirmedSellable:true,reason:'Trả một hàng mẫu',lines:[{invoiceLineId:detail.lines[0].id,quantity:1}]});
  const oldOpts=(await opts()).sellers;
  expect(oldOpts.filter((s:{id:string})=>[a.id,b.id].includes(s.id))).toEqual(expect.arrayContaining([
    {id:a.id,label:previousName+' · EMP-34-A-OLD'},{id:b.id,label:previousName+' · EMP-34-B'}]));
  expect(oldOpts.filter((s:{id:string})=>[a.id,b.id].includes(s.id))).toHaveLength(2);
  const changed=await api('PATCH','/employees/'+a.id,{expectedVersion:a.version,code:'EMP-34-A-NEW',displayName:currentName});
  expect(changed).toMatchObject({id:a.id,code:'EMP-34-A-NEW',displayName:currentName,version:a.version+1});
  const newPos=await sell(a.id,3);
  const source=await Promise.all([oldPos.id,delivery.invoiceId,newPos.id].map(id=>api('GET','/invoices/'+id)));
  expect(source).toMatchObject([{id:oldPos.id,sellerId:a.id,sellerName:previousName},
    {id:delivery.invoiceId,sellerId:a.id,sellerName:previousName},{id:newPos.id,sellerId:a.id,sellerName:currentName}]);
  expect(await api('GET','/sales-returns/'+returned.id)).toMatchObject({sellerId:a.id,sellerName:previousName});
  const directory=await api('GET','/invoices?sellerId='+a.id+'&pageSize=100');
  expect(directory.total).toBe(3);
  expect(directory.items.map((r:{id:string})=>r.id).sort()).toEqual([oldPos.id,delivery.invoiceId,newPos.id].sort());
  expect(directory.items).toEqual(expect.arrayContaining(source.map(r=>expect.objectContaining({id:r.id,sellerId:a.id,sellerName:r.sellerName}))));
  const verifyReports=async()=>{
    const csvs:string[]=[];
    const expected=[{kind:'invoice',id:oldPos.id,amountVnd:'20000'},{kind:'shipment',id:delivery.id,amountVnd:'20000'},
      {kind:'sales-return',id:returned.id,amountVnd:'-10000'},{kind:'invoice',id:newPos.id,amountVnd:'30000'}];
    for(const report of ['DAILY_SALES','DAILY_GOODS','SALES_TIME','SALES_GROSS_PROFIT']){
      const filters=report==='DAILY_SALES'?{sellerId:a.id}:{sellerIds:[a.id]};
      const data=await snap(report,filters);
      expect(data).toMatchObject({count:4,totalVnd:'60000',filters});
      expect(data.rows.map((row:{source:{kind:string;id:string};amountVnd:string})=>({...row.source,amountVnd:row.amountVnd}))).toEqual(expect.arrayContaining(expected));
      expect(data.rows).toHaveLength(4);
      expect(data.rows.some((row:{source:{id:string}})=>row.source.id===other.id)).toBe(false);
      if(report==='DAILY_GOODS')expect(data.projection.stats).toContainEqual({label:'Bán ròng · EMP171-SKU',value:'6'});
      const csv=await call('POST','/reports/snapshots/'+data.id+'/export',{format:'csv'});
      expect(csv.statusCode,csv.body).toBe(200);csvs.push(csv.body);
      const xlsx=await call('POST','/reports/snapshots/'+data.id+'/export',{format:'xlsx'});
      expect(xlsx.statusCode).toBe(200);
      const sellerRows=reportSheet(xlsx.rawPayload).match(/<row\b[^>]*>[\s\S]*?<\/row>/gu)?.filter(row=>row.includes('>Người bán<'))??[];
      expect(sellerRows).toHaveLength(1);
      expect(sellerRows[0]).toContain('>'+currentName+'<');
      expect(sellerRows[0]).not.toContain('>'+previousName+'<');
    }
    const returns=await snap('SALES_RETURNS',{sellerIds:[a.id]});
    expect(returns).toMatchObject({count:1,totalVnd:'10000',rows:[{id:returned.id,amountVnd:'10000',values:expect.arrayContaining([previousName])}]});
    const returnCsv=await call('POST','/reports/snapshots/'+returns.id+'/export',{format:'csv'});
    expect(returnCsv.statusCode,returnCsv.body).toBe(200);csvs.push(returnCsv.body);
    return csvs;
  };
  const activeCsvs=await verifyReports();
  const activeOpts=(await opts()).sellers;
  const stopped=await api('POST','/employees/'+a.id+'/status',{requestId:randomUUID(),status:'INACTIVE',expectedVersion:changed.version});
  expect(stopped).toMatchObject({id:a.id,code:'EMP-34-A-NEW',displayName:currentName,status:'INACTIVE'});
  expect((await call('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,sellerId:a.id,
    expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line(1)]})).statusCode).toBe(409);
  const inactiveCsvs=await verifyReports();
  const inactiveOpts=(await opts()).sellers;
  expect((await api('GET','/invoices?sellerId='+a.id)).total).toBe(3);
  // Staff can pick only seller IDs on their own docs, even after the owner's seller was renamed.
  expect((await opts(staff)).sellers).toEqual([{id:b.id,label:previousName}]);
  expect(await snap('DAILY_SALES',{sellerId:a.id},staff)).toMatchObject({count:0,totalVnd:null});
  expect(await snap('DAILY_SALES',{sellerId:b.id},staff)).toMatchObject({count:1,totalVnd:null});
  expect(await snap('DAILY_SALES',{sellerId:b.id})).toMatchObject({count:1,totalVnd:'40000',rows:[{id:other.id}]});
  // Verify labels after financial/source assertions, so a label bug cannot mask a broken report.
  for(const sellers of [activeOpts,inactiveOpts]){
    expect(sellers.filter((s:{id:string})=>s.id===a.id)).toEqual([{id:a.id,label:currentName}]);
    expect(sellers.filter((s:{id:string})=>s.id===b.id)).toEqual([{id:b.id,label:previousName}]);
  }
  for(const csv of [...activeCsvs,...inactiveCsvs]){
    expect(csv).toContain('"Người bán","'+currentName+'"');
    expect(csv).not.toContain('"Người bán","'+previousName+'"');
  }
});

it('171.8 report customer label uses the current name after a rename and keeps the old invoice snapshot',async()=>{
  const buyer=await db.insertInto('customers').values({code:'EMP171-RENAME',name:'Zeta khách cũ',created_by:adminId}).returning('id').executeTakeFirstOrThrow();
  const buy=()=>api('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:buyer.id,
    expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line(1)]});
  const first=await buy();
  await db.updateTable('customers').set({name:'Alpha khách mới'}).where('id','=',buyer.id).execute();
  const second=await buy();
  expect((await opts()).customers.filter((c:{id:string})=>c.id===buyer.id)).toEqual([{id:buyer.id,label:'Alpha khách mới'}]);
  const {rows}=await sql<{id:string;name:string}>`select id,customer_snapshot->>'name' as name from sales_pos_invoices where customer_id=${buyer.id}`.execute(db);
  expect(rows).toHaveLength(2);
  expect(rows).toEqual(expect.arrayContaining([{id:first.id,name:'Zeta khách cũ'},{id:second.id,name:'Alpha khách mới'}]));
  const report=await snap('DAILY_SALES',{customerId:buyer.id});
  expect(report).toMatchObject({count:2,totalVnd:'20000'});
  const csv=(await call('POST','/reports/snapshots/'+report.id+'/export',{format:'csv'})).body;
  expect(csv).toContain('"Khách hàng","Alpha khách mới"');
  expect((await opts(staff)).customers.some((c:{id:string})=>c.id===buyer.id)).toBe(false);
});

it('172 AC-REPORT-014: customers sharing a name show their customer code in the filter and export',async()=>{
  const buyers=await db.insertInto('customers').values(['EMP172-DUP-1','EMP172-DUP-2'].map(code=>({code,name:'Khách trùng tên',created_by:adminId}))).returning(['id','code']).execute();
  for(const buyer of buyers)await api('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:buyer.id,
    expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line(1)]});
  const customers=(await opts()).customers as {id:string;label:string}[];
  for(const buyer of buyers)expect(customers.filter(c=>c.id===buyer.id)).toEqual([{id:buyer.id,label:'Khách trùng tên · '+buyer.code}]);
  const report=await snap('DAILY_SALES',{customerId:buyers[0]!.id});
  expect(report).toMatchObject({count:1,totalVnd:'10000'});
  expect((await call('POST','/reports/snapshots/'+report.id+'/export',{format:'csv'})).body).toContain('"Khách hàng","Khách trùng tên · '+buyers[0]!.code+'"');
});

it('171.8 report seller label uses current unlinked account then most recent legacy snapshot',async()=>{
  const original=await sell(undefined,1,staff);
  expect(await api('GET','/invoices/'+original.id,undefined,200,staff)).toMatchObject({sellerId:staffId,sellerName:'STAFF'});
  // The existing model has no account-only display name editor; fixture models a current account name
  // with no linked employee and leaves actual historical invoice untouched.
  await db.updateTable('users').set({display_name:'Current account name'}).where('id','=',staffId).execute();
  expect((await opts(staff)).sellers).toContainEqual({id:staffId,label:'Current account name'});
  expect(await api('GET','/invoices/'+original.id,undefined,200,staff)).toMatchObject({sellerId:staffId,sellerName:'STAFF'});

  // Defensive fallback: this state is not reachable through the current API/FK.
  // Simulate a historical orphan only inside this disposable schema after real API sales.
  const legacy=await employee('EMP-34-LEGACY','Zulu historical');
  const first=await sell(legacy.id,1);
  await api('PATCH','/employees/'+legacy.id,{expectedVersion:legacy.version,displayName:'Alpha most recent'});
  const second=await sell(legacy.id,1);
  await db.transaction().execute(async trx=>{
    await sql`alter table sales_pos_invoices drop constraint sales_pos_invoices_seller_employee_id_fkey`.execute(trx);
    await trx.deleteFrom('employee_codes').where('employee_id','=',legacy.id).execute();
    await trx.deleteFrom('employees').where('id','=',legacy.id).execute();
  });
  expect(await api('GET','/invoices/'+first.id)).toMatchObject({sellerId:legacy.id,sellerName:'Zulu historical'});
  expect(await api('GET','/invoices/'+second.id)).toMatchObject({sellerId:legacy.id,sellerName:'Alpha most recent'});
  expect((await opts()).sellers.filter((s:{id:string})=>s.id===legacy.id)).toEqual([{id:legacy.id,label:'Alpha most recent'}]);
  const report=await snap('DAILY_SALES',{sellerIds:[legacy.id]});
  expect(report).toMatchObject({count:2,totalVnd:'20000'});
  expect((await call('POST','/reports/snapshots/'+report.id+'/export',{format:'csv'})).body).toContain('"Người bán","Alpha most recent"');
});
