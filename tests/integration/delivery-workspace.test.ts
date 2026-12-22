import {bookingInput,createBooking,openBooking} from '../../apps/server/src/modules/booking/bookings.js';
import {bookingDepositInfo,receiveBookingDeposit} from '../../apps/server/src/modules/cashbook/booking-deposits.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {down as rollback} from '../../apps/server/migrations/057-delivery-settlement.js';

const schema='delivery110_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,actor:string,warehouse:string,unit:string,product:string,customer:string,fund:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'delivery-fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  if(role==='ADMIN')actor=id;else staffId=id;
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+600000)}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(path:string,input:object,status=200) {
  const r=await call('POST',path,input);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function get(path:string,status=200) {
  const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'delivery-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'DEL110',name:'Kho thử giao hàng'}).returning('id').executeTakeFirstOrThrow()).id;
  fund=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000119',
    holder:'Fixture',name:'Ngân hàng COD thử',note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'DEL-110',name:'Hộp giao thử',base_unit_id:unit,sale_price_vnd:'30000',
    product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-DEL-110',name:'Khách giao thử',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'15000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
type Shipment={id:string;code:string;invoiceId:string;invoiceCode:string};
const order=(qty=10,fee=30000)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
  recipient:'Người nhận thử',phone:'0901000110',address:'Địa chỉ thử',shippingVnd:String(fee),expectedTotalVnd:String(qty*30000+fee),
  lines:[{productId:product,unitId:unit,quantity:qty,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
const stock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand;
const create=async(qty=1,fee=0):Promise<Shipment>=>post('/delivery-invoices',order(qty,fee));
const step=(to:string,expectedVersion:number,reason?:string)=>({requestId:randomUUID(),to,expectedVersion,confirmed:true,...(reason&&{reason})});
const move=(s:Shipment,to:string,v:number,reason?:string)=>post('/shipments/'+s.id+'/transitions',step(to,v,reason));
const inspect=(s:Shipment)=>get('/shipments/'+s.id);
async function delivered(qty=1,fee=0) {
  const s=await create(qty,fee);
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
  return s;
}
async function returning(qty=10) {
  const s=await create(qty,0);
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);
  await move(s,'RETURN_PENDING',4,'Không liên hệ được');await move(s,'RETURNING',5);
  return s;
}
const cashTotal=async()=> (await sql<{n:string}>`select coalesce(sum(amount_vnd),0)::text as n
  from cashbook_cash_entries where account_id=${fund}`.execute(db)).rows[0]!.n;
const cod=(rows:{shipmentId:string;expectedVersion:number;netVnd:string;feeVnd:string}[],reference=randomUUID())=>
  ({rows,reference,requestId:randomUUID(),confirmed:true,accountId:fund});
const row=(s:Shipment,netVnd:string,feeVnd='0')=>({shipmentId:s.id,expectedVersion:5,netVnd,feeVnd});

it('gates shipping and COD on Admin and fixture; settings use version and audit',async()=>{
  expect(staffId).toBeTruthy();
  for(const url of ['/shipments','/shipments/'+randomUUID(),'/delivery/overview','/delivery/cod','/settings/delivery'])
    expect((await call('GET',url,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/shipments',undefined,'')).statusCode).toBe(401);
  expect((await call('POST','/delivery-invoices',order(),admin,'https://different.invalid')).statusCode).toBe(403);
  expect((await call('POST','/delivery-invoices',order(),staff)).statusCode).toBe(403);
  const disabled=await createApp({...cfg,NODE_ENV:'production'},db,storage);
  try{await disabled.init();expect((await disabled.inject({url:'/api/v1/shipments',headers:{cookie:admin}})).statusCode).toBe(404);}
  finally{await disabled.close();}
  expect(await get('/settings/delivery')).toEqual({defaultDelivery:false,version:1});
  expect(await post('/settings/delivery',{expectedVersion:1,defaultDelivery:true})).toEqual({defaultDelivery:true,version:2});
  expect((await call('POST','/settings/delivery',{expectedVersion:1,defaultDelivery:false})).json().code).toBe('DELIVERY_SETTINGS_CHANGED');
  expect((await sql`select id from audit_logs where action='delivery.settings_updated'`.execute(db)).rows).toHaveLength(1);
});
it('creates one invoice and shipment without stock, cash or a false POS invoice',async()=>{
  const before=await stock(),money=await cashTotal(),request=order();
  const [s,replay]=await Promise.all([post('/delivery-invoices',request),post('/delivery-invoices',request)]);
  expect(s).toEqual(replay);
  expect(await stock()).toBe(before);expect(await cashTotal()).toBe(money);
  expect(await inspect(s)).toMatchObject({state:'PENDING',version:1,invoiceStatus:'PROCESSING',codVnd:'330000',codReceivedVnd:'0'});
  expect((await get('/shipments?q='+s.code)).items).toEqual([expect.not.objectContaining({phone:'0901000110'})]);
  expect((await get('/invoices?code='+s.invoiceCode)).total).toBe(0);
  expect((await call('POST','/delivery-invoices',{...request,address:'Thử địa chỉ khác'})).json().code).toBe('DELIVERY_REPLAY_MISMATCH');
  expect((await call('POST','/delivery-invoices',{...order(),lines:[{...order().lines[0],expectedFactor:2}]})).json().code).toBe('POS_FACTOR_CHANGED');
});
it('cancels unused delivery invoice atomically without posting stock or leaving COD',async()=>{
  const before=await stock(),amount=await cashTotal(),s=await create();
  const request={requestId:randomUUID(),expectedVersion:1,reason:'Khách đổi ý',confirmed:true};
  const endpoint='/delivery-invoices/'+s.invoiceId+'/cancel';
  expect(await post(endpoint,request)).toEqual(await post(endpoint,request));
  expect(await inspect(s)).toMatchObject({state:'CANCELLED',invoiceStatus:'CANCELLED',codVnd:'0',codRemainingVnd:'0'});
  expect(await stock()).toBe(before);expect(await cashTotal()).toBe(amount);
});
it('posts physical pickup once under concurrent consent; retry/giao thành công never posts again',async()=>{
  const before=await stock(),money=await cashTotal(),s=await create(10);
  await move(s,'PICKING',1);
  const request=step('PICKED_UP',2);
  const endpoint='/shipments/'+s.id+'/transitions';
  const [a,b]=await Promise.all([post(endpoint,request),post(endpoint,request)]);
  expect(a).toEqual(b);expect(await stock()).toBe(before-10);
  expect((await call('POST',endpoint,step('PICKED_UP',2))).json().code).toBe('SHIPMENT_CHANGED');
  expect((await call('POST','/delivery-invoices/'+s.invoiceId+'/cancel',
    {requestId:randomUUID(),expectedVersion:3,confirmed:true,reason:'Thử'})).json().code).toBe('DELIVERY_CANCEL_BLOCKED');
  await move(s,'IN_TRANSIT',3);
  expect((await call('POST',endpoint,step('DELIVERY_RETRY',4))).json().code).toBe('DELIVERY_REASON_REQUIRED');
  await move(s,'DELIVERY_RETRY',4,'Khách hẹn lại');await move(s,'IN_TRANSIT',5);await move(s,'DELIVERED',6);
  expect(await inspect(s)).toMatchObject({invoiceStatus:'COMPLETED',codReceivedVnd:'0'});
  expect(await stock()).toBe(before-10);expect(await cashTotal()).toBe(money);
  expect((await sql`select id from stock_movements where document_id=${s.id} and kind='PICKUP'`.execute(db)).rows).toHaveLength(1);
});
it('rolls back state when inventory drops after invoice creation and guards invalid transitions',async()=>{
  const s=await create(10);
  expect((await call('POST','/shipments/'+s.id+'/transitions',step('DELIVERED',1))).statusCode).toBe(409);
  await move(s,'PICKING',1);
  const before=await stock();
  await db.transaction().execute(trx=>postStock(trx,{kind:'POS_SALE',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:before-5}]));
  try{
    expect((await call('POST','/shipments/'+s.id+'/transitions',step('PICKED_UP',2))).statusCode).toBe(409);
    expect(await inspect(s)).toMatchObject({state:'PICKING',version:2});
    expect(await stock()).toBe(5);
  }finally{
    await db.transaction().execute(async trx=>{
      const balance=await trx.selectFrom('stock_balances').select('version')
        .where('warehouse_id','=',warehouse).where('product_id','=',product).executeTakeFirstOrThrow();
      await postStock(trx,{kind:'STOCKTAKE',warehouseId:warehouse,documentId:randomUUID()},
        [{lineId:randomUUID(),productId:product,quantityBase:before,expectedVersion:balance.version}]);
    });
  }
});
it('returns only the eight good units against pickup cost and reduces only their unpaid COD',async()=>{
  const before=await stock(),money=await cashTotal(),s=await returning(),detail=await inspect(s);
  const id=detail.lines[0].id;
  const request={requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id,good:8,reason:'Hỏng hai hộp'}]};
  const endpoint='/shipments/'+s.id+'/return';
  expect((await call('POST',endpoint,{...request,lines:[{id,good:11}]})).statusCode).toBe(422);
  expect(await stock()).toBe(before-10);
  expect((await call('POST',endpoint,{...request,lines:[{id,good:8}]})).statusCode).toBe(422);
  const a=await post(endpoint,request);expect(await post(endpoint,request)).toEqual(a);
  expect(await stock()).toBe(before-2);expect(await cashTotal()).toBe(money);
  expect(await inspect(s)).toMatchObject({state:'RETURNED',invoiceStatus:'FAILED_DELIVERY',codVnd:'60000',
    returnItems:[{lineId:id,good:8,gap:2,reason:'Hỏng hai hộp'}]});
  const {rows:[m]}=await sql<{delta:number;unit_cost:string;original_cost:string}>`
    select m.delta,m.unit_cost,p.unit_cost as original_cost from stock_movements m join stock_movements p on p.id=m.source_movement_id
    where m.document_id=${s.id} and m.kind='DELIVERY_RETURN'`.execute(db);
  expect(m).toMatchObject({delta:8,unit_cost:m!.original_cost});
});
it('records zero sellable returns without increasing stock or receiving money',async()=>{
  const s=await returning(1), before=await stock(),detail=await inspect(s);
  await post('/shipments/'+s.id+'/return',{requestId:randomUUID(),expectedVersion:6,confirmed:true,
    lines:[{id:detail.lines[0].id,good:0,reason:'Hàng mất'}]});
  expect(await stock()).toBe(before);
  expect(await inspect(s)).toMatchObject({state:'RETURNED',codVnd:'30000',returnItems:[{good:0,gap:1}]});
});
it('batches COD, records PT/PC and keeps any unpaid balance, without posting twice',async()=>{
  const a=await delivered(10,30000),b=await delivered(),before=BigInt(await cashTotal());
  const beforeDashboard=(await get('/dashboard/sales')).receivedVnd as string;
  const request=cod([row(a,'270000','30000'),row(b,'30000')],'BANK-TEST-110');
  const options=await get('/delivery/cod?q='+a.code);
  expect(options.shipments).toEqual([expect.objectContaining({id:a.id,remainingVnd:'330000'})]);
  const [x,y]=await Promise.all([post('/delivery/cod',request),post('/delivery/cod',request)]);
  expect(x).toEqual(y);expect(await cashTotal()).toBe(String(before+300000n));
  expect(await inspect(a)).toMatchObject({codReceivedVnd:'300000',codRemainingVnd:'30000'});
  expect(await inspect(b)).toMatchObject({codReceivedVnd:'30000',codRemainingVnd:'0'});
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const daily=await post('/reports/snapshots',{report:'DAILY_SALES',from:today,to:today},201);
  expect(daily.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({id:a.invoiceId,amountVnd:'300000',values:[null,null]}),
    expect.objectContaining({id:b.invoiceId,amountVnd:'30000',values:['30000','0']}),
  ]));
  expect(JSON.stringify(daily)).not.toContain('0901000110');
  const cash=await post('/reports/snapshots',{report:'DAILY_CASH',from:today,to:today},201);
  expect(cash.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({label:'Thu COD',amountVnd:'300000'}),
    expect.objectContaining({label:'Phí hãng vận chuyển',amountVnd:'-30000'}),
  ]));
  // Shipment a includes a customer shipping fee with no per-payment goods allocation.
  expect(BigInt((await get('/dashboard/sales')).receivedVnd)-BigInt(beforeDashboard)).toBe(30000n);
  const vouchers=(await get('/cashbook/vouchers?accountId='+fund)).items as {sourceId:string;sourceKind:string;amountVnd:string;id:string}[];
  expect(vouchers.filter(v=>v.sourceId===a.id)).toEqual(expect.arrayContaining([
    expect.objectContaining({sourceKind:'DELIVERY_COD',amountVnd:'300000'}),
    expect.objectContaining({sourceKind:'DELIVERY_COD_FEE',amountVnd:'-30000'}),
  ]));
  const pt=vouchers.find(v=>v.sourceId===a.id&&v.sourceKind==='DELIVERY_COD')!;
  expect((await call('POST','/cashbook/vouchers/'+pt.id+'/void',{requestId:randomUUID(),confirmed:true,reason:'Thử'})).statusCode).toBe(409);
  expect((await call('POST','/delivery/cod',cod([row(a,'30001')]))).json().code).toBe('COD_AMOUNT_OUT_OF_RANGE');
  expect((await call('POST','/delivery/cod',cod([row(a,'1000')],'bank-test-110'))).json().code).toBe('COD_REFERENCE_EXISTS');
  expect((await get('/cashbook/reconciliation')).checks.brokenInvoices).toBe(0);
});
it('rolls back a whole COD batch if one leg fails and blocks collection before delivery',async()=>{
  const pending=await create(),before=await cashTotal();
  expect((await call('POST','/delivery/cod',cod([{...row(pending,'100'),expectedVersion:1}]))).json().code).toBe('COD_SHIPMENT_INELIGIBLE');
  const a=await delivered(),b=await delivered();
  const input=cod([row(a,'29000','1000'),row(b,'30000')]);
  await sql`create function fixture_cod_error() returns trigger language plpgsql as $$
    begin if new.entry_kind='DELIVERY_COD_FEE' then raise exception 'fixture PC unavailable'; end if; return new; end $$;
    create trigger fixture_cod_error before insert on cashbook_cash_entries for each row execute function fixture_cod_error()`.execute(db);
  try{
    expect((await call('POST','/delivery/cod',input)).statusCode).toBe(500);
    expect(await cashTotal()).toBe(before);
    expect(await inspect(a)).toMatchObject({codReceivedVnd:'0'});
    expect(await inspect(b)).toMatchObject({codReceivedVnd:'0'});
  }finally{await sql`drop trigger fixture_cod_error on cashbook_cash_entries; drop function fixture_cod_error()`.execute(db);}
  await post('/delivery/cod',input);
  await expect(db.transaction().execute(trx=>rollback(trx as unknown as Parameters<typeof rollback>[0])))
    .rejects.toThrow('Delivery settlement history exists');
});
it('assigns active internal employees with replay, version, audit, terminal-state and auth checks; exports exact selected or filtered rows',async()=>{
  const s=await create(),other=await create(),before=await stock(),money=await cashTotal();
  const employee=(await db.insertInto('employees').values({display_name:'Giao thử 151',user_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  const inactive=(await db.insertInto('employees').values({display_name:'Giao thử đã nghỉ',user_id:null,active:false}).returning('id').executeTakeFirstOrThrow()).id;
  const options=await get('/shipment-assignees');
  expect(options.items).toEqual(expect.arrayContaining([expect.objectContaining({id:employee})]));
  expect(options.items.some((e:{id:string})=>e.id===inactive)).toBe(false);
  const endpoint='/shipments/'+s.id+'/assignment';
  const request={requestId:randomUUID(),expectedVersion:1,assigneeId:employee};
  for(const cookie of ['',staff]){
    const status=cookie?403:401;
    expect((await call('GET','/shipment-assignees',undefined,cookie)).statusCode).toBe(status);
    expect((await call('POST',endpoint,request,cookie)).statusCode).toBe(status);
    expect((await call('POST','/shipments/export',{format:'xlsx',scope:'selected',ids:[s.id]},cookie)).statusCode).toBe(status);
  }
  expect((await call('POST',endpoint,request,admin,'https://different.invalid')).statusCode).toBe(403);
  expect((await call('POST',endpoint,{...request,assigneeId:inactive})).statusCode).toBe(422);
  const [saved,replay]=await Promise.all([post(endpoint,request),post(endpoint,request)]);
  expect(saved).toEqual(replay);expect(saved).toMatchObject({assigneeId:employee,assigneeName:'Giao thử 151',version:2});
  expect((await call('POST',endpoint,{...request,assigneeId:null})).json().code).toBe('DELIVERY_REPLAY_MISMATCH');
  expect((await call('POST',endpoint,{...request,requestId:randomUUID()})).json().code).toBe('SHIPMENT_CHANGED');
  expect(await inspect(s)).toMatchObject({assigneeId:employee,assignmentHistory:[expect.objectContaining({assigneeId:employee,version:2})]});
  expect((await get('/shipments?q='+s.code)).items).toEqual([expect.objectContaining({assigneeId:employee})]);
  const exportRequest={format:'csv',scope:'filtered',filters:{q:s.code}};
  const filtered=await call('POST','/shipments/export',exportRequest);
  expect(filtered.statusCode).toBe(200);expect(filtered.body).toContain(s.code);expect(filtered.body).toContain('Giao thử 151');
  expect(filtered.body).not.toContain(other.code);expect(filtered.body).not.toContain('0901000110');
  const selected=await call('POST','/shipments/export',{format:'xlsx',scope:'selected',ids:[s.id]});
  expect(selected.statusCode).toBe(200);expect(selected.rawPayload.subarray(0,2).toString()).toBe('PK');
  expect((await call('POST','/shipments/export',{format:'xlsx',scope:'selected',ids:[s.id,randomUUID()]})).statusCode).toBe(409);
  expect((await call('POST','/shipments/export',exportRequest,admin,'https://different.invalid')).statusCode).toBe(403);
  expect((await sql`select 1 from audit_logs where entity_id=${s.id} and action='delivery.assignee_changed'`.execute(db)).rows).toHaveLength(1);
  expect(await stock()).toBe(before);expect(await cashTotal()).toBe(money);
  await post(endpoint,{requestId:randomUUID(),expectedVersion:2,assigneeId:null});
  await move(s,'PICKING',3);
  await post('/delivery-invoices/'+s.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:4,reason:'Hủy thử',confirmed:true});
  expect((await call('POST',endpoint,{requestId:randomUUID(),expectedVersion:5,assigneeId:employee})).json().code).toBe('SHIPMENT_ASSIGNMENT_BLOCKED');
});

it('keeps old alerts outside the filtered report and does not infer deadlines',async()=>{
  const src=await create();
  await sql`update shipments set created_at='2020-01-01T00:00:00Z',expected_at='2020-01-02T00:00:00Z' where id=${src.id}`.execute(db);
  const overview=await get('/delivery/overview?from=2090-01-01&to=2090-01-02');
  expect(overview.rows).toEqual([]);expect(overview.alerts.late).toBe(1);
  const directory=await get('/shipments?state=PENDING&from=2020-01-01&to=2020-01-01');
  expect(directory.items).toHaveLength(1);
});

it('validates the overview start against the effective end date in Vietnam',async()=>{
  const path='/delivery/overview';
  const current=await get(path);
  const today=new Date(Date.parse(current.asOf)+7*3600000).toISOString().slice(0,10);
  expect(current.to).toBe(today);
  expect((await get(path+'?from='+today)).from).toBe(today);
  expect((await get(path+'?from=2090-01-01',422)).code).toBe('INVALID_INPUT');
  expect((await get(path+'?from=2090-01-02&to=2090-01-01',422)).code).toBe('INVALID_INPUT');
  expect(await get(path+'?to=2090-01-07')).toMatchObject({from:'2090-01-01',to:'2090-01-07'});
});


it('uses booking discount snapshot and deposit exactly once, releases deposit and reopens on pre-pickup cancellation',async()=>{
  const cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Booking delivery cash',note:''},201)).id;
  const booking=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:2,discount:{kind:'AMOUNT',value:'1000'}}],documentDiscount:{kind:'PERCENT',value:'10'}}),{canViewCustomer:true});
  await openBooking(db,actor,booking.id,false,{canViewCustomer:true});
  let info=await bookingDepositInfo(db,booking.id);
  await receiveBookingDeposit(db,actor,booking.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:cash,amountVnd:'15000',note:'Fixture deposit'});
  info=await bookingDepositInfo(db,booking.id);expect(info.availableVnd).toBe('15000');
  const request={...order(2,5000),bookingId:booking.id,expectedBookingVersion:info.version,expectedTotalVnd:'58100'};
  const before=await stock();const s=await post('/delivery-invoices',request);
  expect(await post('/delivery-invoices',request)).toEqual(s);
  expect(await inspect(s)).toMatchObject({totalVnd:'58100',codVnd:'43100',lines:[{netVnd:'53100'}]});
  expect(await stock()).toBe(before);expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('0');
  const cancel={requestId:randomUUID(),expectedVersion:1,reason:'Reopen fixture',confirmed:true};
  const endpoint='/delivery-invoices/'+s.invoiceId+'/cancel';
  expect(await post(endpoint,cancel)).toEqual(await post(endpoint,cancel));
  expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('15000');
  const reopened=await bookingDepositInfo(db,booking.id);
  const second=await post('/delivery-invoices',{...request,requestId:randomUUID(),expectedBookingVersion:reopened.version});
  expect(second.id).not.toBe(s.id);expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('0');
  expect((await sql<{n:string}>`select sum(amount_vnd)::text as n from cashbook_cash_entries where account_id=${cash}`.execute(db)).rows[0]?.n).toBe('15000');
});
