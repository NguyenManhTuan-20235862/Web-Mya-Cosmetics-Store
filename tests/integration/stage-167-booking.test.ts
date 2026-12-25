import {createHash,randomUUID} from 'node:crypto';
import {renderPrintHtml} from '../../apps/server/src/modules/documents/print-pdf.js';
import {up as installCustomerChange,down as rollbackCustomerChange} from '../../apps/server/migrations/114-booking-customer-change.js';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage167_booking_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,storage:Storage,app:Awaited<ReturnType<typeof createApp>>;
let admin:string,staff:string,staffId:string,warehouse:string,cash:string,unit:string,productA:string,productB:string,productC:string;
async function session(role:'ADMIN'|'STAFF'){
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  if(role==='STAFF')staffId=id;
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST'|'PATCH'|'PUT',path:string,payload?:object,cookie=admin)=>
  app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
async function read(path:string,cookie=admin){
  const r=await call('GET',path,undefined,cookie);expect(r.statusCode,path+' '+r.body).toBe(200);return r.json();
}
async function post(path:string,payload:object,status=200,cookie=admin){
  const r=await call('POST',path,payload,cookie);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function customer(name:string){return (await post('/customers',{requestId:randomUUID(),name},201)).id as string;}
async function product(sku:string,price:string,initial=200){
  const id=(await db.insertInto('products').values({sku,name:sku,base_unit_id:unit,sale_price_vnd:price,product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:initial,unitCost:'1000'}]));
  return id;
}
async function state(){
  return (await sql<{cash:string;vouchers:number;movements:number;invoiceCount:number}>`
    select (select coalesce(sum(amount_vnd),0)::text from cashbook_cash_entries) cash,
      (select count(*)::int from cashbook_cash_entries) vouchers,
      (select count(*)::int from stock_movements) movements,
      (select count(*)::int from sales_pos_invoices) "invoiceCount"
  `.execute(db)).rows[0]!;
}
const bookingInput=(customerId?:string)=>({requestId:randomUUID(),...(customerId&&{customerId}),lines:[{productId:productA,quantity:2},{productId:productB,quantity:3}],documentDiscount:{kind:'PERCENT',value:'10'}});
const booking=async(id:string)=>{
  const r=await read('/bookings?pageSize=100');return r.items.find((row:{id:string})=>row.id===id);
};
async function createOpened(input:object,cookie=admin){
  const draft=await post('/bookings',input,201,cookie);
  await post('/bookings/'+draft.id+'/open',{},200,cookie);
  return draft.id as string;
}
async function depositInput(id:string,amountVnd:string){
  return {requestId:randomUUID(),expectedVersion:(await read('/bookings/'+id+'/deposits')).version,confirmed:true,accountId:cash,amountVnd,note:'Fixture deposit'};
}
async function grants(permissions:string[]){
  const path='/users/'+staffId+'/permissions',version=(await read(path)).version;
  const r=await call('PUT',path,{permissions,version});expect(r.statusCode,r.body).toBe(200);
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage167-booking-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'ST166BOOK',name:'Fixture'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Fixture cash',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Fixture',normalized_name:'fixture'}).returning('id').executeTakeFirstOrThrow()).id;
  productA=await product('ST166-A','68000');productB=await product('ST166-B','67000');productC=await product('ST166-C','100000');
},60000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});


const editInput=(row:Awaited<ReturnType<typeof booking>>,customerId:string|null,shippingAddressId?:string)=>({
  expectedVersion:row.version,requestId:randomUUID(),note:row.note,customerId,
  ...(shippingAddressId&&{shippingAddressId}),lines:row.lines.map((l:{productId:string;quantity:number})=>({productId:l.productId,quantity:l.quantity}))
});
async function patch(id:string,input:object,status=200,cookie=admin){
  const r=await call('PATCH','/bookings/'+id,input,cookie);expect(r.statusCode,r.body).toBe(status);return r.json();
}
async function shipping(buyer:string,label:string){
  const path='/customers/'+buyer+'/addresses',previous=await read(path);
  const r=await call('PUT',path,{purpose:'SHIPPING',expectedVersion:previous.version,label,recipient:label,
    phone:'0901000110',addressLine:'Đường mẫu '+label,provinceCode:'01',wardCode:'00004',active:true,isDefault:true});
  expect(r.statusCode,r.body).toBe(200);return r.json().id as string;
}
const source=async(id:string)=>db.selectFrom('print_documents').select(['snapshot','source_version']).where('kind','=','BOOKING').where('source_id','=',id).orderBy('source_version').execute();
const directGuest=async(id:string)=>sql`update bookings set customer_id=null,customer_snapshot=null where id=${id}`.execute(db);

it('AC-BOOK-43: customer can change before receipts, preserves the original price/discount, resets address and prints the new customer',async()=>{
  const a=await customer('Khách mẫu A'),b=await customer('Khách mẫu B');
  const addressA=await shipping(a,'Địa chỉ A'),addressB=await shipping(b,'Địa chỉ B');
  const draft=await post('/bookings',bookingInput(),201),id=draft.id;
  const before=await state(),initial=await booking(id);
  expect(initial).toMatchObject({customer:null,canChangeCustomer:true,totalVnd:'303300'});
  // Reversible install/rollback without dropping any customer data.
  await db.transaction().execute(rollbackCustomerChange);
  await expect(sql`update bookings set customer_id=${a},customer_snapshot=jsonb_build_object('id',${a}::text,'code','A','name','A') where id=${id}`.execute(db)).rejects.toMatchObject({code:'23514'});
  await db.transaction().execute(installCustomerChange);
  const toA=editInput(initial,a,addressA);
  const saved=await patch(id,toA);
  expect(await patch(id,toA)).toEqual(saved);
  expect((await booking(id)).customer).toMatchObject({id:a,shippingAddress:{id:addressA}});
  await post('/bookings/'+id+'/open',{});
  const oldPrint=await source(id);
  expect(oldPrint.at(-1)?.snapshot).toMatchObject({party:{name:'Khách mẫu A'}});
  const opened=await booking(id);
  expect((await patch(id,editInput(opened,b,addressA),409)).code).toBe('BOOKING_ADDRESS_UNAVAILABLE');
  // The new customer does not inherit the previous shipping address.
  await patch(id,editInput(opened,b));
  expect((await booking(id)).customer).toMatchObject({id:b});
  expect((await booking(id)).customer).not.toHaveProperty('shippingAddress');
  expect(await booking(id)).toMatchObject({lines:initial.lines,documentDiscount:initial.documentDiscount,totalVnd:'303300'});
  const next=(await source(id)).at(-1)!;
  expect(next.source_version).toBeGreaterThan(oldPrint.at(-1)!.source_version);
  expect(renderPrintHtml('BOOKING','A4',next.snapshot)).toContain('Khách mẫu B');
  expect(renderPrintHtml('BOOKING','A4',next.snapshot)).not.toContain('Khách mẫu A');
  await patch(id,editInput(await booking(id),null));
  expect((await booking(id)).customer).toBeNull();
  await patch(id,editInput(await booking(id),b,addressB));
  expect((await booking(id)).customer).toMatchObject({id:b,shippingAddress:{id:addressB}});
  expect(await state()).toEqual(before);
  const audit=await db.selectFrom('audit_logs').select('details').where('action','=','booking.edit').where('entity_id','=',id).execute();
  expect(audit.map(r=>r.details)).toContainEqual(expect.objectContaining({customerBefore:a,customerAfter:b,addressBefore:addressA,addressAfter:null}));
  expect(audit).toHaveLength(4);
  const deposit=await post('/bookings/'+id+'/deposits',await depositInput(id,'100000'),201);
  const received=await booking(id);
  expect(received).toMatchObject({canChangeCustomer:false,paidVnd:'100000',customer:{id:b}});
  expect((await patch(id,editInput(received,a),409)).code).toBe('BOOKING_CUSTOMER_LOCKED');
  await post('/bookings/'+id+'/deposits/'+deposit.id+'/refund',{requestId:randomUUID(),expectedVersion:received.version,confirmed:true,amountVnd:'100000',note:'Fixture full refund'});
  const refunded=await booking(id);
  expect(refunded).toMatchObject({canChangeCustomer:false,hasDeposit:false,paidVnd:'0',customer:{id:b}});
  expect((await patch(id,editInput(refunded,null),409)).code).toBe('BOOKING_CUSTOMER_LOCKED');
  await expect(directGuest(id)).rejects.toMatchObject({code:'23514'});
  expect((await state()).cash).toBe(before.cash);
  expect((await state()).movements).toBe(before.movements);
});

it('AC-BOOK-43: old invoices, even cancelled delivery invoices, lock the customer; Staff cannot change another owner or edit without customer.view',async()=>{
  const a=await customer('History customer A'),b=await customer('History customer B');
  const id=await createOpened({requestId:randomUUID(),customerId:a,lines:[{productId:productC,quantity:1}]});
  const row=await booking(id);
  await post('/bookings/'+id+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'100000',expectedVersion:row.version});
  expect((await booking(id)).canChangeCustomer).toBe(false);
  expect((await patch(id,editInput(await booking(id),b),409)).code).toBe('BOOKING_NOT_EDITABLE');
  await expect(directGuest(id)).rejects.toMatchObject({code:'23514'});
  const d=await createOpened({requestId:randomUUID(),customerId:a,lines:[{productId:productC,quantity:1}]});
  const shipment=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:a,bookingId:d,expectedBookingVersion:(await booking(d)).version,
    recipient:'Fixture recipient',phone:'0901000110',address:'Fixture address',shippingVnd:'0',expectedTotalVnd:'100000',confirmed:true,
    lines:[{productId:productC,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  await post('/delivery-invoices/'+shipment.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,reason:'Fixture cancellation',confirmed:true});
  const reopened=await booking(d);
  expect(reopened).toMatchObject({status:'OPEN',canChangeCustomer:false,customer:{id:a}});
  expect((await patch(d,editInput(reopened,b),409)).code).toBe('BOOKING_CUSTOMER_LOCKED');
  await expect(directGuest(d)).rejects.toMatchObject({code:'23514'});

  const rights=['product.view','product.saleprice.view','booking.view','booking.create','booking.edit'];
  await grants(rights);
  const own=await createOpened({requestId:randomUUID(),lines:[{productId:productC,quantity:1}]},staff);
  expect((await patch(own,editInput(await booking(own),b),403,staff)).code).toBe('FORBIDDEN');
  await grants([...rights,'customer.view','booking.view.others']);
  const other=await createOpened({requestId:randomUUID(),customerId:a,lines:[{productId:productC,quantity:1}]});
  expect((await patch(other,editInput(await booking(other),b),403,staff)).code).toBe('FORBIDDEN');
  await grants([...rights,'customer.view']);
  expect((await patch(other,editInput(await booking(other),b),404,staff)).code).toBe('BOOKING_NOT_FOUND');
  await patch(own,editInput(await booking(own),b),200,staff);
  expect((await booking(own)).customer).toMatchObject({id:b});
});

it('AC-BOOK-43: concurrent customer update and first deposit serialize on the same booking version',async()=>{
  const a=await customer('Concurrent A'),b=await customer('Concurrent B');
  const id=await createOpened({requestId:randomUUID(),customerId:a,lines:[{productId:productC,quantity:1}]});
  const row=await booking(id),change=editInput(row,b),deposit=await depositInput(id,'10000');
  const responses=await Promise.all([call('PATCH','/bookings/'+id,change),call('POST','/bookings/'+id+'/deposits',deposit)]);
  expect(responses.map(r=>r.statusCode).filter(code=>code===409)).toHaveLength(1);
  const after=await booking(id);
  if(responses[0]!.statusCode===200){
    expect(responses[1]!.statusCode).toBe(409);
    expect(after).toMatchObject({customer:{id:b},paidVnd:'0'});
  }else{
    expect(responses[1]!.statusCode).toBe(201);
    expect(after).toMatchObject({customer:{id:a},paidVnd:'10000'});
    await expect(directGuest(id)).rejects.toMatchObject({code:'23514'});
  }
  expect(after.version).toBe(row.version+1);

  // Exercise stale requests in both winner orders, not just whichever won
  // the race above.
  for(const first of ['edit','deposit']){
    const bId=await createOpened({requestId:randomUUID(),customerId:a,lines:[{productId:productC,quantity:1}]});
    const old=await booking(bId),edit=editInput(old,b),receive=await depositInput(bId,'10000');
    if(first==='edit'){
      await patch(bId,edit);
      expect((await call('POST','/bookings/'+bId+'/deposits',receive)).statusCode).toBe(409);
      expect(await booking(bId)).toMatchObject({customer:{id:b},paidVnd:'0',version:old.version+1});
    }else{
      await post('/bookings/'+bId+'/deposits',receive,201);
      expect((await patch(bId,edit,409)).code).toBe('BOOKING_VERSION_CONFLICT');
      expect(await booking(bId)).toMatchObject({customer:{id:a},paidVnd:'10000',version:old.version+1});
    }
  }

  // A direct DB deposit also locks the booking before writing. The remaining
  // direct snapshot update must reject even without the API version check.
  const actor=(await db.selectFrom('users').select('id').where('role','=','ADMIN').executeTakeFirstOrThrow()).id;
  const d=await createOpened({requestId:randomUUID(),customerId:a,lines:[{productId:productC,quantity:1}]});
  const insert=(trx:typeof db,bookingId:string)=>sql`insert into cashbook_cash_entries (account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,booking_id)
    values (${cash},${'PT-FIXTURE-'+randomUUID()},1000,${actor},now(),'DEPOSIT','Fixture cash','Direct fixture',${bookingId})`.execute(trx);
  const guest=await createOpened({requestId:randomUUID(),lines:[{productId:productC,quantity:1}]});
  await expect(insert(db,guest)).rejects.toMatchObject({code:'23514'});
  let blocked:Promise<unknown>|undefined;
  await db.transaction().execute(async trx=>{
    await insert(trx,d);
    blocked=directGuest(d).then(()=>null,error=>error);
  });
  expect(await blocked).toMatchObject({code:'23514'});
  expect((await booking(d)).customer).toMatchObject({id:a});
});


it('AC-BOOK-24/35: booking beyond on-hand 5 and converted 24 exceeds stock 10 but creation/edit never reserves or posts inventory',async()=>{
  const one=await product('ST167-FIVE','10000',5),ten=await product('ST167-TEN','10000',10);
  const box=(await db.insertInto('units').values({name:'Thung mau',normalized_name:'thung mau'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({product_id:ten,unit_id:box,factor:24,active:true,direct_sale:true}).execute();
  const before=await state(),stock=async()=>[...(await db.selectFrom('stock_balances').select(['product_id','on_hand']).where('product_id','in',[one,ten]).execute())].sort((a,b)=>a.product_id.localeCompare(b.product_id));
  const balances=await stock();
  const catalog=async(sku:string)=>(await read('/product-catalog?q='+sku)).items.flatMap((g:{skus:unknown[]})=>g.skus)[0];
  expect(await catalog('ST167-FIVE')).toMatchObject({onHand:5});
  expect(await catalog('ST167-TEN')).toMatchObject({onHand:10});
  const first=await createOpened({requestId:randomUUID(),lines:[{productId:one,quantity:10}]});
  const second=await createOpened({requestId:randomUUID(),lines:[{productId:ten,unitId:box,quantity:1}]});
  const a=await booking(first),b=await booking(second);
  expect(a.lines).toMatchObject([{quantity:10,quantityBase:10,onHand:5,unitFactor:1,active:true}]);
  expect(b.lines).toMatchObject([{quantity:1,quantityBase:24,onHand:10,unitFactor:24,active:true}]);
  const edited=await patch(first,{requestId:randomUUID(),expectedVersion:a.version,note:'Vượt tồn vẫn đặt',lines:[{productId:one,quantity:12}]});
  expect(edited.version).toBe(a.version+1);
  expect((await booking(first)).lines).toMatchObject([{quantity:12,quantityBase:12,onHand:5}]);
  expect(await catalog('ST167-FIVE')).toMatchObject({onHand:5});
  expect(await stock()).toEqual(balances);expect(await state()).toEqual(before);
  await grants(['product.view','product.saleprice.view','booking.view','booking.create','booking.edit']);
  const own=await createOpened({requestId:randomUUID(),lines:[{productId:ten,unitId:box,quantity:1}]},staff);
  const ownRead=async()=> (await read('/bookings',staff)).items.find((r:{id:string})=>r.id===own);
  expect((await ownRead()).lines).toMatchObject([{onHand:10,active:true,unitFactor:24}]);
  await db.updateTable('products').set({active:false}).where('id','=',ten).execute();
  expect((await ownRead()).lines).toMatchObject([{onHand:null,active:false,unitFactor:24}]);
  expect((await booking(own)).lines).toMatchObject([{onHand:10,active:false,unitFactor:24}]);
  expect(await stock()).toEqual(balances);expect(await state()).toEqual(before);
});
