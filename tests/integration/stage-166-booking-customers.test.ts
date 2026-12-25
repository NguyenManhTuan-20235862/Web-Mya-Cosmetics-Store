import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage166_booking_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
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
async function product(sku:string,price:string){
  const id=(await db.insertInto('products').values({sku,name:sku,base_unit_id:unit,sale_price_vnd:price,product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:200,unitCost:'1000'}]));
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
async function revenue(){
  const {receivedVnd,refundedVnd,netVnd,invoiceCount}=await read('/dashboard/sales');
  return {receivedVnd,refundedVnd,netVnd,invoiceCount};
}
const bookingInput=(customerId:string)=>({requestId:randomUUID(),customerId,lines:[{productId:productA,quantity:2},{productId:productB,quantity:3}],documentDiscount:{kind:'PERCENT',value:'10'}});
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
async function sale(customerId:string,quantity=10,cookie=admin){
  return post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId,confirmed:true,
    expectedTotalVnd:String(quantity*100000),cashTenderVnd:'0',bankVnd:'0',allowReceivable:true,
    lines:[{productId:productC,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'100000'}]},200,cookie);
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
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage166-booking-test',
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

it('AC-BOOK-19/20/36/38/39/45 and CUS-AC034/SYS-AC-14: holds 303300 orders independently and never posts overreceipt or reverses allocated money directly',async()=>{
  const buyer=await customer('Fixture booking payment');
  const before=await state(),salesBefore=await revenue();
  for(const paid of ['0','100000','303300']){
    const draft=await post('/bookings',bookingInput(buyer),201);
    expect(await booking(draft.id)).toMatchObject({status:'DRAFT',totalVnd:'303300',paidVnd:'0'});
    await post('/bookings/'+draft.id+'/open',{});
    const path='/bookings/'+draft.id;
    if(paid!=='0'){
      const input=await depositInput(draft.id,paid),pre=await state();
      expect((await call('POST',path+'/deposits',{...input,confirmed:false})).statusCode).toBe(422);
      expect(await state()).toEqual(pre);
      const receipt=await post(path+'/deposits',input,201);
      expect(receipt.amountVnd).toBe(paid);
      expect(await post(path+'/deposits',input,201)).toEqual(receipt);
      expect((await state()).vouchers-pre.vouchers).toBe(1);
    }
    const row=await booking(draft.id);
    expect(row).toMatchObject({status:'OPEN',totalVnd:'303300',paidVnd:paid,availableDepositVnd:paid});
    expect(String(BigInt(row.totalVnd)-BigInt(row.paidVnd))).toBe(String(303300n-BigInt(paid)));
    expect((await state()).movements).toBe(before.movements);
    expect(await revenue()).toEqual(salesBefore);
    if(paid==='303300'){
      const pre=await state();
      expect((await call('POST',path+'/deposits',await depositInput(draft.id,'46700'))).json().code).toBe('BOOKING_DEPOSIT_EXCESS');
      expect(await state()).toEqual(pre);
      const command={requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'303300',expectedVersion:row.version};
      expect((await call('POST',path+'/confirm-local-pos',command)).statusCode).toBe(409);
      expect(await state()).toEqual(pre);
      const accepted={...command,requestId:randomUUID(),receivedCashVnd:'0'};
      const invoice=await post(path+'/confirm-local-pos',accepted);
      expect(await post(path+'/confirm-local-pos',accepted)).toEqual(invoice);
      const after=await state();
      expect(after.cash).toBe(pre.cash);expect(after.vouchers).toBe(pre.vouchers);
      expect(after.invoiceCount).toBe(pre.invoiceCount+1);
      expect(after.movements).toBe(pre.movements+2);
      expect((await booking(draft.id)).status).toBe('COMPLETED');
      expect((await read('/invoices/'+invoice.id)).receivableVnd).toBe('0');
      const directory=await read('/invoices?receivableTotal=true');
      expect(directory.items).toContainEqual(expect.objectContaining({id:invoice.id,receivableVnd:'0'}));
      expect(directory.totals.receivableVnd).toBe('0');
      await grants(['product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.view','invoice.view.others']);
      expect((await read('/invoices/'+invoice.id,staff)).receivableVnd).toBeNull();
      expect((await read('/invoices?receivableTotal=true',staff)).items).toContainEqual(expect.objectContaining({id:invoice.id,receivableVnd:null}));
      await grants([]);

      expect((await sql<{amount:string}>`select amount_vnd::text amount from cashbook_deposit_allocations where invoice_id=${invoice.id}`.execute(db)).rows).toEqual([{amount:'303300'}]);
      expect(BigInt((await revenue()).receivedVnd)-BigInt(salesBefore.receivedVnd)).toBe(303300n);
      expect((await call('POST','/customers/'+buyer+'/debt/receipts',{requestId:randomUUID(),accountId:cash,amountVnd:'1',reason:'No duplicate collection',confirmed:true})).statusCode).toBe(409);
      const allocated=(await read(path+'/deposits')).receipts[0];
      expect((await call('POST','/cashbook/vouchers/'+allocated.id+'/void',{requestId:randomUUID(),reason:'Unsupported direct reversal',confirmed:true})).json().code).toBe('CASH_SOURCE_ONLY');
      expect((await read('/cashbook/vouchers/'+allocated.id)).amountVnd).toBe('303300');
      expect((await read('/invoices/'+invoice.id)).id).toBe(invoice.id);
      expect(await state()).toEqual(after);
    }
  }
});

it('AC-BOOK-42 refuses a total below the existing deposit and preserves deposit on a valid Admin edit',async()=>{
  const buyer=await customer('Fixture deposit edit'),id=await createOpened({requestId:randomUUID(),customerId:buyer,lines:[{productId:productC,quantity:1}]});
  await post('/bookings/'+id+'/deposits',await depositInput(id,'100000'),201);
  const before=await state(),row=await booking(id);
  const change=(quantity:number,discount:string)=>({requestId:randomUUID(),expectedVersion:row.version,note:'Fixture edit',
    lines:[{productId:productC,quantity}],documentDiscount:{kind:'AMOUNT',value:discount}});
  // 1 x 100000 - 10000 = 90000: must not fall below the already-posted 100000.
  const bad=await call('PATCH','/bookings/'+id,change(1,'10000'));
  expect(bad.statusCode,bad.body).toBe(409);
  expect(await booking(id)).toEqual(row);expect(await state()).toEqual(before);
  // 2 x 100000 - 80000 = 120000: valid change, original 100000 receipt intact.
  const accepted=change(2,'80000');
  const good=await call('PATCH','/bookings/'+id,accepted);
  expect(good.statusCode,good.body).toBe(200);
  const updated=await booking(id);
  expect(updated).toMatchObject({totalVnd:'120000',paidVnd:'100000',availableDepositVnd:'100000',status:'OPEN'});
  expect(await state()).toEqual(before);
  expect((await read('/bookings/'+id+'/deposits')).receipts).toHaveLength(1);
  expect((await call('PATCH','/bookings/'+id,accepted)).json()).toEqual(good.json());
  const audits=await db.selectFrom('audit_logs').select('details').where('entity_id','=',id).where('action','=','booking.edit').execute();
  expect(audits).toHaveLength(1);
  expect(audits[0]!.details).toMatchObject({noteChanged:true,previousVersion:row.version,version:updated.version,
    lines:[{productId:productC,before:1,after:2}]});

});

it('AC-BOOK-16/52 and CUS-AC050 refuse ungranted booking actions and unassigned credit without touching stock or money',async()=>{
  const buyer=await customer('Fixture permissions'),body=bookingInput(buyer),before=await state();
  expect((await call('POST','/bookings',body,staff)).statusCode).toBe(403);
  expect((await call('GET','/bookings',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/bookings/export',{format:'csv',scope:'filtered',filters:{}},staff)).statusCode).toBe(403);
  const rights=['product.view','product.saleprice.view','booking.view','booking.create','customer.view'];
  await grants(rights);
  const id=await createOpened(body,staff),row=await booking(id),path='/bookings/'+id;
  expect((await call('POST',path+'/deposits',await depositInput(id,'100000'),staff)).statusCode).toBe(403);
  expect((await call('POST',path+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'303300',expectedVersion:row.version},staff)).statusCode).toBe(403);
  expect((await call('PATCH',path,{requestId:randomUUID(),expectedVersion:row.version,note:'Denied',lines:[{productId:productA,quantity:2},{productId:productB,quantity:3}]},staff)).statusCode).toBe(403);
  const count=await db.selectFrom('customers').select(sql<number>`count(*)::int`.as('n')).executeTakeFirstOrThrow();
  const noCustomer={requestId:randomUUID(),warehouseId:warehouse,confirmed:true,expectedTotalVnd:'100000',cashTenderVnd:'0',bankVnd:'0',
    allowReceivable:true,lines:[{productId:productC,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]};
  expect((await call('POST','/pos/checkout',noCustomer)).statusCode).toBe(422);
  expect(await db.selectFrom('customers').select(sql<number>`count(*)::int`.as('n')).executeTakeFirstOrThrow()).toEqual(count);
  expect(await state()).toEqual(before);
  // Staff may edit a plain booking but must not infer the amount held in an
  // Admin-only deposit from which proposed new total succeeds.
  await post(path+'/deposits',await depositInput(id,'100000'),201);
  await grants([...rights,'booking.edit']);
  const deposited=await state(),withDeposit=await booking(id);
  const editable={requestId:randomUUID(),expectedVersion:withDeposit.version,note:'Staff changed quantity',
    lines:[{productId:productA,quantity:3},{productId:productB,quantity:3}]};
  expect((await call('PATCH',path,editable,staff)).statusCode).toBe(409);
  expect(await state()).toEqual(deposited);
  expect(await booking(id)).toEqual(withDeposit);
  await grants([]);
  expect((await call('GET','/bookings',undefined,staff)).statusCode).toBe(403);
});

it('CUS-AC037/038/039/040 and SYS-AC-18 adjust only the signed ledger, preserve invoice debt, and collect old inactive debt',async()=>{
  const buyer=await customer('Fixture adjustment'),beforeCredit=await state();
  const invoice=await sale(buyer),path='/customers/'+buyer+'/debt';
  const creditState=await state();
  expect(creditState.cash).toBe(beforeCredit.cash);
  expect(creditState.vouchers).toBe(beforeCredit.vouchers);
  expect(creditState.invoiceCount).toBe(beforeCredit.invoiceCount+1);
  const original=await read(path);expect(original).toMatchObject({ledgerBalanceVnd:'1000000',receivableVnd:'1000000',invoices:[{invoiceId:invoice.id,remainingVnd:'1000000'}]});
  const before=await state(),salesBefore=await revenue();
  const input={requestId:randomUUID(),expectedBalanceVnd:'1000000',targetBalanceVnd:'800000',reason:'Fixture reconciled balance',confirmed:true};
  expect((await call('POST',path+'/adjustments',{...input,reason:' '})).statusCode).toBe(422);
  expect((await call('POST',path+'/adjustments',input,staff)).statusCode).toBe(403);
  expect(await read(path)).toEqual(original);
  const result=await post(path+'/adjustments',input,201);
  expect(result).toMatchObject({amountVnd:'-200000',balanceVnd:'800000'});
  expect(await post(path+'/adjustments',input,201)).toEqual(result);
  const adjusted=await read(path);
  expect(adjusted).toMatchObject({ledgerBalanceVnd:'800000',receivableVnd:'800000',invoices:original.invoices});
  expect(adjusted.history).toEqual([...original.history,expect.objectContaining({kind:'ADJUSTMENT',amountVnd:'-200000',balanceVnd:'800000'})]);
  expect((await read('/invoices/'+invoice.id)).receivableVnd).toBe('1000000');
  expect(await state()).toEqual(before);expect(await revenue()).toEqual(salesBefore);
  const profile=await read('/customers/'+buyer);
  const disable=await call('PATCH','/customers/'+buyer+'/status',{active:false,expectedVersion:profile.version});
  expect(disable.statusCode,disable.body).toBe(200);
  expect(await read(path)).toEqual(adjusted);
  const denied=await call('POST','/bookings',bookingInput(buyer));expect(denied.statusCode,denied.body).toBe(409);
  const deniedSale=await call('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:buyer,confirmed:true,
    expectedTotalVnd:'100000',cashTenderVnd:'100000',bankVnd:'0',lines:[{productId:productC,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
  expect(deniedSale.statusCode,deniedSale.body).toBe(409);
  expect(await state()).toEqual(before);
  await post(path+'/receipts',{requestId:randomUUID(),accountId:cash,amountVnd:'800000',reason:'Existing debt',confirmed:true},201);
  expect(await read(path)).toMatchObject({ledgerBalanceVnd:'0',receivableVnd:'0',invoices:[{invoiceId:invoice.id,remainingVnd:'200000'}]});
  expect((await state()).movements).toBe(before.movements);
  const collected=await read(path),inactive=await read('/customers/'+buyer);
  expect((await call('PATCH','/customers/'+buyer+'/status',{active:true,expectedVersion:inactive.version},staff)).statusCode).toBe(403);
  const reactivate=await call('PATCH','/customers/'+buyer+'/status',{active:true,expectedVersion:inactive.version});
  expect(reactivate.statusCode,reactivate.body).toBe(200);
  expect(await read(path)).toEqual(collected);
  await post('/bookings',bookingInput(buyer),201);
  expect(await read(path)).toEqual(collected);
});
