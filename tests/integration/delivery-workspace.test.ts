import {up as addDeliveryRights,down as removeDeliveryRights} from '../../apps/server/migrations/113-delivery-return-permissions.js';
import {processPrintBankRefresh} from '../../apps/server/src/modules/documents/print-bank-refresh.js';
import {down as rollbackCarrierRefunds} from '../../apps/server/migrations/093-carrier-debt-refunds.js';
import {salesSummary} from '../../apps/server/src/modules/dashboard/revenue.js';
import {salesChart} from '../../apps/server/src/modules/dashboard/chart.js';
import {dashboardRanking} from '../../apps/server/src/modules/dashboard/ranking.js';
import {down as rollbackPrepayments} from '../../apps/server/migrations/089-delivery-prepayments.js';
import {bookingInput,createBooking,openBooking} from '../../apps/server/src/modules/booking/bookings.js';
import {bookingDepositInfo,receiveBookingDeposit} from '../../apps/server/src/modules/cashbook/booking-deposits.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {PrintKind} from '../../apps/server/src/modules/documents/print-pdf.js';
import {renderPrintHtml} from '../../apps/server/src/modules/documents/print-pdf.js';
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
const printRows=(kind:PrintKind,id:string)=>db.selectFrom('print_documents').selectAll().where('kind','=',kind)
  .where('source_id','=',id).where('format','=','A4').orderBy('source_version').execute();
async function currentPrint(kind:PrintKind,id:string){const rows=await printRows(kind,id);return rows.at(-1)!;}
async function get(path:string,status=200) {
  const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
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
  const disabled=await createApp({...cfg,NODE_ENV:'production',ENABLED_MODULES:''},db,storage);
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
  expect((await get('/invoices?code='+s.invoiceCode)).items).toMatchObject([{id:s.invoiceId,sourceKind:'DELIVERY',status:'PROCESSING'}]);
  expect((await get('/invoices?sourceKind=POS&code='+s.invoiceCode)).total).toBe(0);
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
    expect.objectContaining({id:a.invoiceId,amountVnd:'300000',values:['272727','27273','27273','30000','300000']}),
    expect.objectContaining({id:b.invoiceId,amountVnd:'30000',values:['30000','0','0','0','30000']}),
  ]));
  expect(JSON.stringify(daily)).not.toContain('0901000110');
  const filtered=await post('/reports/snapshots',{report:'DAILY_SALES',from:today,to:today,customerId:customer,saleMethod:'DELIVERY',paymentMethod:'BANK'},201);
  expect(filtered.rows).toEqual(expect.arrayContaining([expect.objectContaining({id:a.invoiceId,source:{kind:'shipment',id:a.id},values:['272727','27273','27273','30000','300000']}),expect.objectContaining({id:b.invoiceId})]));
  expect((await post('/reports/snapshots',{report:'DAILY_SALES',from:today,to:today,customerId:customer,saleMethod:'DELIVERY',paymentMethod:'CASH'},201)).count).toBe(0);
  const cash=await post('/reports/snapshots',{report:'DAILY_CASH',from:today,to:today},201);
  expect(cash.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({label:'Thu COD',amountVnd:'300000'}),
    expect.objectContaining({label:'Phí hãng vận chuyển',amountVnd:'-30000'}),
  ]));
  // Gross 300k split proportionally over 300k goods and 30k shipping; carrier fee is independent.
  expect(BigInt((await get('/dashboard/sales')).receivedVnd)-BigInt(beforeDashboard)).toBe(302727n);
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

it('refuses a return until COD is fully settled, then separately disburses proven actual receipt',async()=>{
  const s=await delivered(2,0),baseline=await stock();
  await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:fund,direction:'receipt',amountVnd:'5000',confirmed:true,note:'Fixture funding for carrier fee',counterparty:'Fixture'},201);
  await post('/delivery/cod',cod([row(s,'35000','5000')]));
  const path='/shipments/'+s.id;
  expect((await call('GET',path+'/sales-return-options',undefined,staff)).statusCode).toBe(403);
  expect((await call('GET',path+'/sales-return-options',undefined,'')).statusCode).toBe(401);
  const options=await get(path+'/sales-return-options');
  expect(options).toMatchObject({debtVnd:'20000',lines:[{remaining:2,netVnd:'60000'}]});
  const invoiceBeforeReturn=await currentPrint('DELIVERY_INVOICE',s.invoiceId);
  expect(invoiceBeforeReturn.snapshot).toMatchObject({bank:{amount:'20000'},lines:[{amount:'60000'}]});
  const input={requestId:randomUUID(),reason:'Fixture after COD',confirmedSellable:true,expectedValueVnd:'30000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]};
  expect((await call('POST',path+'/sales-returns',input,staff)).statusCode).toBe(403);
  const pending=await call('POST',path+'/sales-returns',input);
  expect(pending.statusCode).toBe(409);expect(pending.json().code).toBe('DELIVERY_RETURN_COD_PENDING');
  expect(await stock()).toBe(baseline);expect((await get(path+'/sales-return-options')).returns).toEqual([]);
  // What the carrier still holds can be booked in full, then the same request succeeds.
  await post('/delivery/cod',cod([row(s,'20000')]));
  const before=await cashTotal();
  const r=await post(path+'/sales-returns',input);expect(r).toMatchObject({returnValueVnd:'30000',debtOffsetVnd:'0',refundDueVnd:'30000'});
  expect(await post(path+'/sales-returns',input)).toEqual(r);
  expect(await stock()).toBe(baseline+1);expect(await cashTotal()).toBe(before);
  expect(await inspect(s)).toMatchObject({codReceivedVnd:'60000',codRemainingVnd:'0'});
  const returnBeforeRefund=await currentPrint('DELIVERY_SALES_RETURN',r.id);
  expect(returnBeforeRefund.snapshot).toMatchObject({bank:null,lines:[{amount:'30000'}],totals:expect.arrayContaining([
    {label:'Cấn công nợ',amount:'0'},{label:'Còn phải hoàn',amount:'30000'}
  ])});
  const returnFormats=await get('/print-documents/source/DELIVERY_SALES_RETURN/'+r.id);
  expect(returnFormats.map((x:{format:string})=>x.format).sort()).toEqual(['A4','K80']);
  const invoiceAfterReturn=await currentPrint('DELIVERY_INVOICE',s.invoiceId);
  expect(invoiceAfterReturn.source_version).toBeGreaterThan(invoiceBeforeReturn.source_version);
  expect(invoiceAfterReturn.snapshot).toMatchObject({bank:null});
  expect(renderPrintHtml('DELIVERY_INVOICE','A4',invoiceAfterReturn.snapshot)).not.toContain('data:image/gif;base64,');
  expect((await call('POST','/delivery/cod',cod([row(s,'1')]))).statusCode).toBe(422);
  const second=await post(path+'/sales-returns',{...input,requestId:randomUUID()});expect(second).toMatchObject({debtOffsetVnd:'0',refundDueVnd:'30000'});
  expect(await stock()).toBe(baseline+2);
  expect((await call('POST',path+'/sales-returns',{...input,requestId:randomUUID()})).statusCode).toBe(409);
  const rp='/delivery-sales-returns/'+r.id,opts=await get(rp+'/refund-options');
  expect(opts.receipts.map((x:{kind:string;maxVnd:string})=>[x.kind,x.maxVnd]).sort()).toEqual([['COD','20000'],['COD','30000']]);
  const receiptId=opts.receipts.find((x:{maxVnd:string})=>x.maxVnd==='30000').receiptId;
  const refund={requestId:randomUUID(),receiptId,accountId:fund,amountVnd:'10000',reason:'Fixture paid',confirmedDisbursed:true};
  expect((await call('POST',rp+'/refunds',{...refund,amountVnd:'30001'})).statusCode).toBe(409);
  expect((await call('POST',rp+'/refunds',refund,staff)).statusCode).toBe(403);
  const paid=await post(rp+'/refunds',refund);expect(await post(rp+'/refunds',refund)).toEqual(paid);
  const returnAfterRefund=await currentPrint('DELIVERY_SALES_RETURN',r.id);
  expect(returnAfterRefund.source_version).toBeGreaterThan(returnBeforeRefund.source_version);
  expect(returnAfterRefund.snapshot).toMatchObject({totals:expect.arrayContaining([
    {label:'Đã hoàn tiền',amount:'10000'},{label:'Còn phải hoàn',amount:'20000'}
  ])});
  const history=await printRows('DELIVERY_SALES_RETURN',r.id);
  expect(history.find(row=>row.id===returnBeforeRefund.id)?.snapshot).toEqual(returnBeforeRefund.snapshot);
  expect((await call('GET','/print-documents/'+returnBeforeRefund.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  expect(await cashTotal()).toBe(String(BigInt(before)-10000n));
  const last='/delivery-sales-returns/'+second.id;
  await post(last+'/refunds',{...refund,requestId:randomUUID(),amountVnd:'30000'});
  expect(await cashTotal()).toBe(String(BigInt(before)-40000n));
  expect((await get('/cashbook/vouchers/'+paid.voucherId)).sourceKind).toBe('DELIVERY_SALES_REFUND');
  expect((await get('/cashbook/reconciliation')).checks.brokenSalesReturns).toBe(0);
  const movement=await sql<{cost:string;sourceCost:string}>`select m.unit_cost::text as cost,p.unit_cost::text as "sourceCost" from stock_movements m join stock_movements p on p.id=m.source_movement_id where m.document_id=${r.id}`.execute(db);
  expect(movement.rows[0]?.cost).toBe(movement.rows[0]?.sourceCost);
  const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const report=(name:string)=>post('/reports/snapshots',{report:name,from:day,to:day},201);
  expect((await report('DAILY_SALES')).rows).toContainEqual(expect.objectContaining({id:r.id,amountVnd:'-30000'}));
  expect((await report('DAILY_GOODS')).rows).toContainEqual(expect.objectContaining({code:r.code,amountVnd:'-30000',values:expect.arrayContaining(['-1','-15000.000000'])}));
  expect((await report('DAILY_CASH')).rows).toContainEqual(expect.objectContaining({id:paid.voucherId,amountVnd:'-10000'}));

});

it('receives sellable carrier return with deposit above outstanding COD, posts no cash until Admin confirms refund',async()=>{
  const existing=(await sql<{id:string}>`select id from cashbook_cash_accounts where warehouse_id=${warehouse} and kind='CASH' and active`.execute(db)).rows[0];
  const cash=existing?.id??(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Return deposit fixture',note:''},201)).id;
  const b=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:1}]}),{canViewCustomer:true});
  await openBooking(db,actor,b.id,false,{canViewCustomer:true});
  const info=await bookingDepositInfo(db,b.id);
  const deposit=await receiveBookingDeposit(db,actor,b.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:cash,amountVnd:'25000',note:'Fixture deposit'});
  const ready=await bookingDepositInfo(db,b.id);
  const s=await post('/delivery-invoices',{...order(1,0),bookingId:b.id,expectedBookingVersion:ready.version});
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'RETURN_PENDING',4,'Fixture');await move(s,'RETURNING',5);
  const detail=await inspect(s),before=await stock(),path='/shipments/'+s.id;
  expect(detail.codVnd).toBe('5000');
  const command={requestId:randomUUID(),expectedVersion:6,confirmed:true,lines:[{id:detail.lines[0].id,good:1}]};
  expect(await post(path+'/return',command)).toEqual(await post(path+'/return',command));
  expect(await stock()).toBe(before+1);expect((await inspect(s)).codVnd).toBe('0');
  const options=await get(path+'/sales-return-options');
  expect(options.returns).toMatchObject([{kind:'CARRIER_RETURN',returnValueVnd:'30000',debtOffsetVnd:'5000',refundDueVnd:'25000'}]);
  const refundPath='/delivery-sales-returns/'+options.returns[0].id;
  const opts=await get(refundPath+'/refund-options');expect(opts.receipts).toMatchObject([{receiptId:deposit.id,kind:'DEPOSIT',maxVnd:'25000'}]);
  await post(refundPath+'/refunds',{requestId:randomUUID(),receiptId:deposit.id,accountId:cash,amountVnd:'25000',reason:'Fixture paid',confirmedDisbursed:true});
  expect((await get(refundPath+'/refund-options')).remainingVnd).toBe('0');
  expect((await get('/cashbook/reconciliation')).checks.brokenSalesReturns).toBe(0);
});

it('posts actual split delivery payments once and atomically refunds only prepaid amounts while restoring booking deposit',async()=>{
  // Reuse the previous fixture cash account; this test also runs standalone.
  let cash=(await sql<{id:string}>`select id from cashbook_cash_accounts where warehouse_id=${warehouse}`.execute(db)).rows[0]?.id;
  if(!cash)cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Prepayment fixture',note:''},201)).id;
  const booking=await createBooking(db,actor,bookingInput.parse({requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:2}]}),{canViewCustomer:true});
  await openBooking(db,actor,booking.id,false,{canViewCustomer:true});let info=await bookingDepositInfo(db,booking.id);
  await receiveBookingDeposit(db,actor,booking.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:cash!,amountVnd:'5000',note:'Fixture deposit'});
  info=await bookingDepositInfo(db,booking.id);
  const base={...order(2,5000),bookingId:booking.id,expectedBookingVersion:info.version,payments:[{accountId:cash,amountVnd:'12000'},{accountId:fund,amountVnd:'8000'}]};
  expect((await call('POST','/delivery-invoices',base)).statusCode).toBe(422);
  const input={...base,confirmedReceived:true};
  const otherCash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000881',holder:'Fixture',name:'Other bank',note:'',isDefault:false},201)).id;
  expect((await call('POST','/delivery-invoices',{...input,payments:[{accountId:randomUUID(),amountVnd:'1000'}]})).statusCode).toBe(409);
  expect((await call('POST','/delivery-invoices',{...input,payments:[{accountId:fund,amountVnd:'1000'},{accountId:otherCash,amountVnd:'1000'}]})).statusCode).toBe(422);
  expect((await call('POST','/delivery-invoices',{...input,payments:[{accountId:cash,amountVnd:'61000'}]})).statusCode).toBe(422);
  const before=await stock();const [s,replay]=await Promise.all([post('/delivery-invoices',input),post('/delivery-invoices',input)]);
  expect(s).toEqual(replay);expect(await stock()).toBe(before);
  expect(await inspect(s)).toMatchObject({totalVnd:'65000',depositVnd:'5000',prepaidVnd:'20000',codVnd:'40000',payments:[expect.anything(),expect.anything()]});
  const initialPrint=await currentPrint('DELIVERY_INVOICE',s.invoiceId);
  expect(initialPrint.snapshot).toMatchObject({bank:{amount:'40000'},totals:expect.arrayContaining([
    {label:'Đã thu trước',amount:'20000'},{label:'Đã áp dụng cọc',amount:'5000'}
  ])});
  const vouchers=async()=>(await sql<{kind:string;amount:string;accountId:string}>`select e.entry_kind as kind,e.amount_vnd::text as amount,e.account_id as "accountId"
    from delivery_invoice_payments p join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id where p.invoice_id=${s.invoiceId} order by e.amount_vnd`.execute(db)).rows;
  expect(await vouchers()).toEqual([{kind:'DELIVERY_INVOICE_PAYMENT',amount:'8000',accountId:fund},{kind:'DELIVERY_INVOICE_PAYMENT',amount:'12000',accountId:cash}]);
  const endpoint='/delivery-invoices/'+s.invoiceId+'/cancel',cancel={requestId:randomUUID(),expectedVersion:1,reason:'Fixture paid refund',confirmed:true};
  expect((await call('POST',endpoint,cancel)).statusCode).toBe(422);expect((await inspect(s)).state).toBe('PENDING');
  const confirmed={...cancel,confirmedRefunded:true};
  const cashBalance=(await sql<{n:string}>`select coalesce(sum(amount_vnd),0)::text as n from cashbook_cash_entries where account_id=${cash}`.execute(db)).rows[0]!.n;
  await post('/cashbook/transfers',{requestId:randomUUID(),amountVnd:cashBalance,fromAccountId:cash,toAccountId:otherCash,confirmed:true,note:'Fixture drain'} ,201);
  expect((await call('POST',endpoint,confirmed)).statusCode).toBe(409);expect((await inspect(s)).state).toBe('PENDING');
  expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('0');expect(await vouchers()).toHaveLength(2);
  await post('/cashbook/transfers',{requestId:randomUUID(),amountVnd:cashBalance,fromAccountId:otherCash,toAccountId:cash,confirmed:true,note:'Fixture restore'},201);
  expect(await post(endpoint,confirmed)).toEqual(await post(endpoint,confirmed));
  expect(await vouchers()).toEqual([{kind:'DELIVERY_INVOICE_REFUND',amount:'-12000',accountId:cash},{kind:'DELIVERY_INVOICE_REFUND',amount:'-8000',accountId:fund},{kind:'DELIVERY_INVOICE_PAYMENT',amount:'8000',accountId:fund},{kind:'DELIVERY_INVOICE_PAYMENT',amount:'12000',accountId:cash}]);
  expect(await inspect(s)).toMatchObject({state:'CANCELLED',codVnd:'0'});expect(await stock()).toBe(before);
  const cancelledPrint=await currentPrint('DELIVERY_INVOICE',s.invoiceId);
  expect(cancelledPrint.source_version).toBeGreaterThan(initialPrint.source_version);
  expect(cancelledPrint.snapshot).toMatchObject({bank:null,note:'Đã hủy',totals:expect.arrayContaining([
    {label:'Đã thu trước',amount:'20000'},{label:'Hoàn thu trước khi hủy',amount:'20000'},{label:'Đã áp dụng cọc',amount:'0'}
  ])});
  expect((await bookingDepositInfo(db,booking.id)).availableVnd).toBe('5000');
  expect((await get('/cashbook/reconciliation')).ok).toBe(true);
  await expect(db.transaction().execute(trx=>rollbackPrepayments(trx))).rejects.toThrow('Posted delivery invoice payments exist');
});

it('classifies a verified COD shortfall as carrier debt without cash, allows return, and settles carrier debt without charging customer twice',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-SHORTFALL',name:'Fixture shortfall',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const s=await post('/delivery-invoices',{...order(2,0),customerId:other});
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
  await post('/delivery/cod',cod([row(s,'20000')]));
  const path='/shipments/'+s.id,endpoint=path+'/carrier-shortfall',debt='/customers/'+other+'/debt',before=await cashTotal();
  const details=await inspect(s),input={requestId:randomUUID(),expectedVersion:details.version,amountVnd:'40000',reason:'Fixture carrier confirmed shortage',confirmed:true};
  expect((await call('POST',endpoint,input,staff)).statusCode).toBe(403);
  expect((await call('POST',endpoint,input,'')).statusCode).toBe(401);
  expect((await call('POST',endpoint,{...input,reason:''})).statusCode).toBe(422);
  expect((await call('POST',endpoint,{...input,amountVnd:'39999'})).statusCode).toBe(409);
  expect((await get(debt)).ledgerBalanceVnd).toBe('40000');
  const first=await post(endpoint,input);expect(await post(endpoint,input)).toEqual(first);
  expect((await call('POST',endpoint,{...input,requestId:randomUUID()})).statusCode).toBe(409);
  expect(await cashTotal()).toBe(before);
  expect((await get(debt)).ledgerBalanceVnd).toBe('0');
  expect(await inspect(s)).toMatchObject({carrierShortfallVnd:'40000',carrierDebtVnd:'40000'});
  const carrierPrint=await currentPrint('DELIVERY_INVOICE',s.invoiceId);
  expect(carrierPrint.snapshot).toMatchObject({bank:null,totals:expect.arrayContaining([{label:'Còn phải thu (COD)',amount:'0'}])});
  // Carrier debt is not a customer receivable. A bank switch must not revise
  // this invoice (or reintroduce its payment QR), even while other COD is due.
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'BIDV',bankNumber:'0012376',
    holder:'Fixture carrier bank',name:'Fixture carrier bank',note:'',isDefault:true},201);
  for(let batches=0;await processPrintBankRefresh(db);batches++){if(batches>30)throw Error('Print bank refresh did not finish');}
  expect(await currentPrint('DELIVERY_INVOICE',s.invoiceId)).toEqual(carrierPrint);
  for(const [kind,id] of [['DELIVERY_INVOICE',s.invoiceId],['SHIPMENT',s.id]] as const){
    const printed=JSON.stringify((await currentPrint(kind,id)).snapshot);
    expect(printed).not.toMatch(/nợ hãng/iu);expect(printed.split('Còn phải thu (COD)')).toHaveLength(2);
  }
  const opts=await get(path+'/sales-return-options');expect(opts.debtVnd).toBe('0');
  const retInput={requestId:randomUUID(),reason:'Fixture return',confirmedSellable:true,expectedValueVnd:'30000',lines:[{invoiceLineId:opts.lines[0].invoiceLineId,quantity:1}]};
  const ret=await post(path+'/sales-returns',retInput);expect(ret).toMatchObject({debtOffsetVnd:'0',refundDueVnd:'30000'});
  expect(await post(path+'/sales-returns',retInput)).toEqual(ret);expect(await cashTotal()).toBe(before);
  const refundPath='/delivery-sales-returns/'+ret.id;
  const prior=await get(refundPath+'/refund-options');
  expect(prior.receipts).toHaveLength(2);
  expect(prior.receipts).toEqual(expect.arrayContaining([expect.objectContaining({kind:'COD',maxVnd:'20000'}),
    {receiptId:first.id,receiptCode:s.code,kind:'CARRIER_SHORTFALL',maxVnd:'30000'}]));
  // The customer already paid the carrier, so the shop refunds in full before the carrier settles.
  const refund={requestId:randomUUID(),receiptId:first.id,accountId:fund,amountVnd:'30000',reason:'Fixture actual refund',confirmedDisbursed:true};
  expect((await call('POST',refundPath+'/refunds',{...refund,amountVnd:'30001'})).statusCode).toBe(409);
  const paid=await post(refundPath+'/refunds',refund);expect(await post(refundPath+'/refunds',refund)).toEqual(paid);
  expect((await call('POST',refundPath+'/refunds',{...refund,requestId:randomUUID(),amountVnd:'1'})).statusCode).toBe(409);
  expect(await cashTotal()).toBe(String(BigInt(before)-30000n));
  expect(await inspect(s)).toMatchObject({carrierDebtVnd:'40000'});
  const settled=await get(debt);expect(settled).toMatchObject({ledgerBalanceVnd:'0',deliveryUnverified:false});
  expect((await get('/cashbook/reconciliation')).ok).toBe(true);
  await post('/delivery/cod',cod([row(s,'10000')]));
  expect(await inspect(s)).toMatchObject({carrierDebtVnd:'30000'});
  await post('/delivery/cod',cod([row(s,'30000')]));
  expect(await inspect(s)).toMatchObject({carrierDebtVnd:'0'});
  expect(await get(debt)).toMatchObject({ledgerBalanceVnd:'0',deliveryUnverified:false});
  expect(await cashTotal()).toBe(String(BigInt(before)+10000n));
  expect((await get('/cashbook/reconciliation')).ok).toBe(true);
  expect((await sql`select id from audit_logs where action='delivery.carrier_shortfall.recorded' and entity_id=${first.id}`.execute(db)).rows).toHaveLength(1);
});

it('refunds a full return in full when the carrier has remitted nothing, and never beyond the carrier debt source',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-SHORTFALL-0',name:'Fixture unpaid carrier',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const s=await post('/delivery-invoices',{...order(2,0),customerId:other}),path='/shipments/'+s.id;
  await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
  const shortfall=await post(path+'/carrier-shortfall',{requestId:randomUUID(),expectedVersion:(await inspect(s)).version,amountVnd:'60000',reason:'Fixture nothing remitted',confirmed:true});
  const opts=await get(path+'/sales-return-options'),before=await cashTotal(),net=async()=>BigInt((await salesSummary(db)).netVnd),start=await net();
  const ret=await post(path+'/sales-returns',{requestId:randomUUID(),reason:'Fixture full return',confirmedSellable:true,expectedValueVnd:'60000',lines:[{invoiceLineId:opts.lines[0].invoiceLineId,quantity:2}]});
  const refund=(amountVnd:string)=>({requestId:randomUUID(),receiptId:shortfall.id,accountId:fund,amountVnd,reason:'Fixture refund',confirmedDisbursed:true});
  const url='/delivery-sales-returns/'+ret.id+'/refunds';
  // Two competing partial refunds cannot exceed what the customer paid.
  const raced=await Promise.all([call('POST',url,refund('40000')),call('POST',url,refund('40000'))]);
  expect(raced.map(r=>r.statusCode).sort()).toEqual([200,409]);
  await post(url,refund('20000'));
  expect(await get('/delivery-sales-returns/'+ret.id+'/refund-options')).toMatchObject({remainingVnd:'0',receipts:[]});
  expect(await cashTotal()).toBe(String(BigInt(before)-60000n));
  expect(await net()).toBe(start-60000n);
  expect(await inspect(s)).toMatchObject({carrierDebtVnd:'60000'});
  expect(await get('/customers/'+other+'/debt')).toMatchObject({ledgerBalanceVnd:'0',deliveryUnverified:false});
  expect((await get('/cashbook/reconciliation')).ok).toBe(true);
  await expect(db.transaction().execute(trx=>rollbackCarrierRefunds(trx))).rejects.toThrow('Carrier debt refunds exist');
  await expect(sql`update delivery_sales_return_disbursements set carrier_shortfall_id=null where carrier_shortfall_id=${shortfall.id}`.execute(db)).rejects.toThrow('immutable');
});

it('dashboard stock totals reconcile inventory and conceal value with Staff product permission',async()=>{
 const path='/dashboard/inventory';
 expect((await call('GET',path,undefined,'')).statusCode).toBe(401);
 await db.deleteFrom('user_permissions').where('user_id','=',staffId).where('permission_code','=','product.view').execute();
 expect((await call('GET',path,undefined,staff)).statusCode).toBe(403);
 const inactive=(await db.insertInto('products').values({sku:'DEL-DASH-INACTIVE',name:'Fixture inactive',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning(['id','min_stock']).executeTakeFirstOrThrow());
 expect(inactive.min_stock).toBe(5);
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:inactive.id,quantityBase:2,unitCost:'3000'}]));
 await db.updateTable('products').set({active:false}).where('id','=',inactive.id).execute();
 const adminStock=await get(path);
 const expected=await sql<{n:string;v:string}>`select coalesce(sum(on_hand),0)::text n,round(coalesce(sum(on_hand::numeric*avg_cost),0),6)::text v from stock_balances`.execute(db);
 expect(adminStock).toMatchObject({quantity:expected.rows[0]!.n,valueVnd:expected.rows[0]!.v,canSeeValue:true});
 await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'product.view'}).execute();
 const restricted=await call('GET',path,undefined,staff);
 expect(restricted.statusCode).toBe(200);
 expect(restricted.json()).toMatchObject({canSeeValue:false,valueVnd:null,quantity:String(BigInt(adminStock.quantity)-2n),lowStock:adminStock.lowStock});
 await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'product.inactive.view'}).execute();
 expect((await call('GET',path,undefined,staff)).json()).toMatchObject({quantity:adminStock.quantity,valueVnd:null});
 expect((await call('GET','/dashboard/sales',undefined,staff)).statusCode).toBe(403);
});

it('allocates partial COD to both net SKUs, excludes shipping and carrier debt, and reconciles snapshot chart',async()=>{
 const second=(await db.insertInto('products').values({sku:'DEL-DASH-2',name:'Fixture secondary',base_unit_id:unit,sale_price_vnd:'30000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:second,quantityBase:3,unitCost:'10000'}]));
 const before=await get('/dashboard/sales');
 const shipment=await post('/delivery-invoices',{...order(1,12000),expectedTotalVnd:'72000',lines:[...order(1).lines,{productId:second,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'30000'}]});
 await move(shipment,'PICKING',1);await move(shipment,'PICKED_UP',2);await move(shipment,'IN_TRANSIT',3);await move(shipment,'DELIVERED',4);
 expect((await get('/dashboard/sales')).receivedVnd).toBe(before.receivedVnd);
 const beforeCash=BigInt(await cashTotal());
 const collect=cod([row(shipment,'35000','1000')]);
 expect(await post('/delivery/cod',collect)).toEqual(await post('/delivery/cod',collect));
 expect(BigInt(await cashTotal())-beforeCash).toBe(35000n);
 const after=await get('/dashboard/sales');
 expect(BigInt(after.receivedVnd)-BigInt(before.receivedVnd)).toBe(30000n);
 const ranking=await get('/dashboard/ranking?kind=sku-revenue&period=TODAY');
 expect(ranking.available).toBe(true);expect(ranking.items).toContainEqual(expect.objectContaining({key:second,value:'15000'}));
 const quantity=await get('/dashboard/ranking?kind=sku-quantity&period=TODAY');
 expect(quantity.items).toContainEqual(expect.objectContaining({key:second,value:'1'}));
 for(const group of ['day','hour','weekday'])expect((await get('/dashboard/revenue?period=TODAY&group='+group)).totalVnd).toBe(after.netVnd);
 await post('/delivery/cod',cod([{...row(shipment,'35000','1000'),expectedVersion:(await inspect(shipment)).version}]));
 const final=await get('/dashboard/sales');
 expect(BigInt(final.receivedVnd)-BigInt(after.receivedVnd)).toBe(30000n);
 expect((await get('/dashboard/ranking?kind=sku-revenue&period=TODAY')).items).toContainEqual(expect.objectContaining({key:second,value:'30000'}));
 const options=await get('/shipments/'+shipment.id+'/sales-return-options');
 const line=options.lines.find((x:{sku:string;invoiceLineId:string})=>x.sku==='DEL-DASH-2');
 const returned=await post('/shipments/'+shipment.id+'/sales-returns',{requestId:randomUUID(),reason:'Shipping allocation goods return',confirmedSellable:true,expectedValueVnd:'30000',lines:[{invoiceLineId:line.invoiceLineId,quantity:1}]});
 expect((await get('/dashboard/sales')).netVnd).toBe(final.netVnd);
 const refundOptions=await get('/delivery-sales-returns/'+returned.id+'/refund-options');
 const origin=refundOptions.receipts.find((x:{maxVnd:string})=>BigInt(x.maxVnd)>=30000n);
 await post('/delivery-sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:origin.receiptId,accountId:fund,amountVnd:'30000',reason:'Refund only goods, not shipping',confirmedDisbursed:true});
 expect(BigInt(final.netVnd)-BigInt((await get('/dashboard/sales')).netVnd)).toBe(30000n);
 const uneven=await delivered(1,7001);let prior=BigInt((await get('/dashboard/sales')).receivedVnd),cumulative=0n,recognized=0n;
 for(const pay of [12345n,11111n,13545n]) {
  cumulative+=pay;
  const next=(cumulative*30000n+37001n/2n)/37001n;
  await post('/delivery/cod',cod([{...row(uneven,String(pay)),expectedVersion:(await inspect(uneven)).version}]));
  const now=BigInt((await get('/dashboard/sales')).receivedVnd);
  expect(now-prior).toBe(next-recognized);prior=now;recognized=next;
 }
 expect(recognized).toBe(30000n);
 const employee=(await db.insertInto('employees').values({display_name:'Linked dashboard employee',user_id:actor}).returning('id').executeTakeFirstOrThrow()).id;
 expect((await get('/dashboard/activity')).items).toContainEqual(expect.objectContaining({kind:'DELIVERY_RECEIPT',employeeId:employee,shipmentId:uneven.id,code:uneven.code}));
});

it('proves 100k goods plus 20k shipping, and refuses incomplete recorded COD proof',async()=>{
 const sku=(await db.insertInto('products').values({sku:'DEL-DASH-100',name:'Fixture 100k goods',base_unit_id:unit,sale_price_vnd:'100000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:sku,quantityBase:3,unitCost:'50000'}]));
 const s=await post('/delivery-invoices',{...order(1,20000),expectedTotalVnd:'120000',lines:[{productId:sku,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
 await move(s,'PICKING',1);await move(s,'PICKED_UP',2);await move(s,'IN_TRANSIT',3);await move(s,'DELIVERED',4);
 let previous=BigInt((await get('/dashboard/sales')).receivedVnd);
 for(let n=0;n<2;n++){
  await post('/delivery/cod',cod([{...row(s,'60000'),expectedVersion:(await inspect(s)).version}]));
  const current=BigInt((await get('/dashboard/sales')).receivedVnd);
  expect(current-previous).toBe(50000n);previous=current;
 }
 const rollback=new Error('rollback corruption simulation');
 await expect(db.transaction().execute(async trx=>{
  // Only this disposable schema and transaction. Simulate a missing historical PT source, then roll back.
  await sql`set local session_replication_role=replica`.execute(trx);
  await sql`delete from cashbook_cash_entries where id=(select e.id from cashbook_cash_entries e join delivery_cod_allocations a on a.id=e.delivery_cod_id where a.shipment_id=${s.id} and e.entry_kind='DELIVERY_COD' limit 1)`.execute(trx);
  await expect(salesSummary(trx)).rejects.toMatchObject({code:'DASHBOARD_UNVERIFIED'});
  await expect(salesChart(trx,{period:'TODAY',group:'day'})).rejects.toMatchObject({code:'DASHBOARD_UNVERIFIED'});
  expect(await dashboardRanking(trx,{period:'TODAY',kind:'sku-revenue'})).toMatchObject({available:false,items:[]});
  throw rollback;
 })).rejects.toBe(rollback);
 expect(BigInt((await get('/dashboard/sales')).receivedVnd)).toBe(previous);
});

it('165.1 staff granted delivery/return scope and admin-only financial actions, revocation and idempotency',async()=>{
  const grant=async(permissions:string[])=>{
    const current=await get('/users/'+staffId+'/permissions');
    const res=await app.inject({method:'PUT',url:'/api/v1/users/'+staffId+'/permissions',headers:{cookie:admin,origin},payload:{version:current.version,permissions}});
    expect(res.statusCode,res.body).toBe(200);
  };
  const base=['product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','invoice.create','invoice.print'];
  const grants=[...base,'shipment.view','shipment.create','shipment.process','sales_return.view','sales_return.create'];
  await grant(base);
  await db.transaction().execute(trx=>removeDeliveryRights(trx));
  await db.transaction().execute(trx=>addDeliveryRights(trx));
  expect((await call('GET','/shipments',undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/delivery-invoices',order(1,0),staff)).statusCode).toBe(403);
  await grant(grants);
  await expect(db.transaction().execute(trx=>removeDeliveryRights(trx))).rejects.toThrow('Revoke delivery/return permissions explicitly before rollback');
  // Vận đơn có điện thoại, địa chỉ: không lưu được quyền xem vận đơn khi thiếu quyền xem liên hệ.
  const current=await get('/users/'+staffId+'/permissions');
  expect((await app.inject({method:'PUT',url:'/api/v1/users/'+staffId+'/permissions',headers:{cookie:admin,origin},
    payload:{version:current.version,permissions:grants.filter(x=>x!=='customer.sensitive.view')}})).statusCode).toBe(422);
  const other=await create(1,0);
  expect((await call('GET','/shipments/'+other.id,undefined,staff)).statusCode).toBe(404);
  expect((await call('GET','/invoices/'+other.invoiceId,undefined,staff)).statusCode).toBe(404);
  const ordinary=order(1,0);
  expect((await call('POST','/delivery-invoices',{...ordinary,documentDiscount:{kind:'AMOUNT',value:'1'}},staff)).statusCode).toBe(403);
  expect((await call('POST','/delivery-invoices',{...ordinary,confirmedReceived:true,payments:[{accountId:fund,amountVnd:'1000'}]},staff)).statusCode).toBe(403);
  expect((await call('GET','/delivery/payment-options',undefined,staff)).statusCode).toBe(403);
  await grant([...grants,'invoice.payment.collect']);
  const paymentChoices=await call('GET','/delivery/payment-options',undefined,staff);
  expect(paymentChoices.statusCode).toBe(200);
  expect(paymentChoices.json().accounts[0]).not.toHaveProperty('balanceVnd');
  await grant(grants.filter(x=>x!=='shipment.process'));
  expect((await call('POST','/shipments/'+other.id+'/transitions',step('PICKING',1),staff)).statusCode).toBe(403);
  await grant(grants);
  let response=await call('POST','/delivery-invoices',ordinary,staff);
  expect(response.statusCode,response.body).toBe(200);const own=response.json() as Shipment;
  expect((await call('GET','/shipments',undefined,staff)).json()).toMatchObject({total:1,items:[{id:own.id}],totals:{count:1,totalVnd:'30000'}});
  expect((await call('GET','/shipments/'+own.id,undefined,staff)).json()).not.toHaveProperty('carrierDebtVnd');
  expect((await call('GET','/print-documents/source/SHIPMENT/'+own.id,undefined,staff)).statusCode).toBe(200);
  const before=await stock(),cash=await cashTotal(),proof=JSON.stringify(await inspect(own));
  for(const [url,payload] of [
    ['/delivery/cod',cod([row(own,'30000')])],
    ['/delivery-invoices/'+own.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,reason:'Fixture',confirmed:true}],
    ['/shipments/'+own.id+'/assignment',{requestId:randomUUID(),expectedVersion:1,assigneeId:null}],
    ['/shipments/'+own.id+'/carrier-shortfall',{}],
    ['/delivery-sales-returns/'+randomUUID()+'/refunds',{}],
  ] as const)expect((await call('POST',url,payload,staff)).statusCode,url).toBe(403);
  expect(await stock()).toBe(before);expect(await cashTotal()).toBe(cash);expect(JSON.stringify(await inspect(own))).toBe(proof);
  for(const [state,v] of [['PICKING',1],['PICKED_UP',2],['IN_TRANSIT',3],['DELIVERED',4]] as const){
    response=await call('POST','/shipments/'+own.id+'/transitions',step(state,v),staff);
    expect(response.statusCode,response.body).toBe(200);
  }
  expect(await stock()).toBe(before-1);
  await post('/delivery/cod',cod([row(own,'30000')]));
  const options=(await call('GET','/shipments/'+own.id+'/sales-return-options',undefined,staff)).json();
  expect(Object.keys(options).sort()).toEqual(['debtVnd','lines','returns']);
  expect(Object.keys(options.lines[0]).sort()).toEqual(['invoiceLineId','name','netVnd','previous','quantity','remaining','sku','unitName']);
  const ownPrint=await call('GET','/print-documents/source/DELIVERY_INVOICE/'+own.invoiceId,undefined,staff);
  expect(ownPrint.statusCode).toBe(200);
  const ownPdf=ownPrint.json()[0].id;
  // The generated snapshot is still pending on this fixture; authorization occurs before object storage.
  expect((await call('GET','/print-documents/'+ownPdf+'/pdf',undefined,staff)).statusCode).toBe(409);
  const otherPdf=(await get('/print-documents/source/DELIVERY_INVOICE/'+other.invoiceId))[0].id;
  expect((await call('GET','/print-documents/'+otherPdf+'/pdf',undefined,staff)).statusCode).toBe(404);
  expect((await call('GET','/print-documents/source/DELIVERY_INVOICE/'+other.invoiceId,undefined,staff)).statusCode).toBe(404);
  const data={requestId:randomUUID(),reason:'Fixture staff return',confirmedSellable:true,expectedValueVnd:'30000',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]};
  await grant(grants.filter(x=>x!=='sales_return.create'));
  expect((await call('POST','/shipments/'+own.id+'/sales-returns',data,staff)).statusCode).toBe(403);
  await grant(grants);
  response=await call('POST','/shipments/'+own.id+'/sales-returns',data,staff);expect(response.statusCode,response.body).toBe(200);
  const ret=response.json();
  expect(ret).toMatchObject({returnValueVnd:'30000',refundDueVnd:'30000',debtOffsetVnd:'0'});
  expect(Object.keys(ret).sort()).toEqual(['code','debtOffsetVnd','id','refundDueVnd','returnValueVnd']);
  expect((await call('GET','/print-documents/source/DELIVERY_SALES_RETURN/'+ret.id,undefined,staff)).statusCode).toBe(200);
  await grant(grants.filter(x=>x!=='invoice.print'));
  expect((await call('GET','/print-documents/source/DELIVERY_SALES_RETURN/'+ret.id,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/print-documents/'+ownPdf+'/pdf',undefined,staff)).statusCode).toBe(403);
  await grant(grants);
  expect((await call('POST','/shipments/'+own.id+'/sales-returns',data,staff)).json()).toEqual(ret);
  expect(await stock()).toBe(before);
  expect((await call('GET','/sales-returns?pendingRefund=true',undefined,staff)).json()).toMatchObject({total:1,items:[{id:ret.id,pendingRefund:true,paidRefundVnd:null}]});
  expect((await call('GET','/sales-returns/'+ret.id,undefined,staff)).json()).toMatchObject({payments:[]});
  expect((await call('GET','/delivery-sales-returns/'+ret.id+'/refund-options',undefined,staff)).statusCode).toBe(403);
  const refund=await get('/delivery-sales-returns/'+ret.id+'/refund-options');
  await post('/delivery-sales-returns/'+ret.id+'/refunds',{requestId:randomUUID(),receiptId:refund.receipts[0].receiptId,accountId:fund,amountVnd:'30000',reason:'Fixture admin refund',confirmedDisbursed:true});
  expect((await get('/sales-returns?code='+ret.code)).items[0]).toMatchObject({pendingRefund:false,paidRefundVnd:'30000'});
  const assignee=(await db.insertInto('employees').values({display_name:'Fixture staff assignee',user_id:staffId}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/shipments/'+other.id+'/assignment',{requestId:randomUUID(),expectedVersion:1,assigneeId:assignee});
  expect((await call('GET','/shipments/'+other.id,undefined,staff)).statusCode).toBe(200);
  expect((await call('GET','/invoices/'+other.invoiceId,undefined,staff)).statusCode).toBe(200);
  await post('/shipments/'+other.id+'/assignment',{requestId:randomUUID(),expectedVersion:2,assigneeId:null});
  expect((await call('GET','/shipments/'+other.id,undefined,staff)).statusCode).toBe(404);
  await grant([...grants,'shipment.view.others']);
  expect((await call('GET','/shipments/'+other.id,undefined,staff)).statusCode).toBe(200);
  // Hóa đơn giao: Staff không thấy tiền đã thu, còn phải thu ở dòng, tổng, chi tiết và tệp xuất.
  await grant([...grants,'shipment.view.others','invoice.export']);
  for(const path of ['/invoices?receivableTotal=true','/invoices?receivableTotal=true&sourceKind=DELIVERY']){
    const seen=(await call('GET',path,undefined,staff)).json();
    expect(seen.total).toBeGreaterThan(0);expect(seen.totals).toMatchObject({paidVnd:null,receivableVnd:null});
    for(const item of seen.items)expect(item).toMatchObject({paidVnd:null,receivableVnd:null});
  }
  expect((await call('GET','/invoices/'+own.invoiceId,undefined,staff)).json()).toMatchObject({paidVnd:null,receivableVnd:null});
  const file=await call('POST','/invoices/export',{format:'csv',scope:'filtered',filters:{}},staff);
  expect(file.statusCode).toBe(200);expect(file.body).toContain(own.invoiceCode);expect(file.body).not.toMatch(/Đã thu|Còn phải thu/u);
  await grant([...grants,'booking.view','invoice.payment.collect']);
  const b=await createBooking(db,staffId,bookingInput.parse({requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:1}],documentDiscount:{kind:'PERCENT',value:'10'}}),{canViewCustomer:true});
  await openBooking(db,staffId,b.id,false,{canViewCustomer:true});
  let info=await bookingDepositInfo(db,b.id);
  const till=(await sql<{id:string}>`select id from cashbook_cash_accounts where warehouse_id=${warehouse} and kind='CASH' and active`.execute(db)).rows[0]?.id
    ??(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ cọc 165',note:''},201)).id;
  await receiveBookingDeposit(db,actor,b.id,{requestId:randomUUID(),expectedVersion:info.version,confirmed:true,accountId:till,amountVnd:'7000',note:'Fixture deposit'});
  info=await bookingDepositInfo(db,b.id);
  const seenBooking=async()=>(await call('GET','/bookings',undefined,staff)).json().items.find((x:{id:string})=>x.id===b.id);
  const offered=await seenBooking();
  expect(offered).toMatchObject({canConvert:false,canConvertDelivery:true,availableDepositVnd:'7000',version:info.version});
  expect(offered).not.toHaveProperty('paidVnd');
  expect((await call('GET','/bookings/'+b.id+'/deposits',undefined,staff)).statusCode).toBe(403);
  await grant([...grants.filter(x=>x!=='shipment.create'),'booking.view']);
  const hidden=await seenBooking();expect(hidden.canConvertDelivery).toBe(false);expect(hidden).not.toHaveProperty('availableDepositVnd');
  await grant([...grants,'booking.view','invoice.payment.collect']);
  response=await call('POST','/delivery-invoices',{...order(1,0),bookingId:b.id,expectedBookingVersion:info.version,expectedTotalVnd:'27000'},staff);
  expect(response.statusCode,response.body).toBe(200);
  expect(await inspect(response.json())).toMatchObject({totalVnd:'27000',depositVnd:'7000',codVnd:'20000'});
  // A counter return also uses the unchanged inventory and refund kernel, not a Staff-specific posting path.
  const posBefore=await stock();
  response=await call('POST','/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'30000',
    cashTenderVnd:'0',bankVnd:'30000',bankAccountId:fund,confirmed:true,lines:ordinary.lines},staff);
  expect(response.statusCode,response.body).toBe(200);
  const invoice=response.json();
  expect(await stock()).toBe(posBefore-1);
  const posOpts=await call('GET','/invoices/'+invoice.id+'/sales-return-options',undefined,staff);
  expect(posOpts.statusCode,posOpts.body).toBe(200);
  const posReq={invoiceId:invoice.id,requestId:randomUUID(),reason:'Fixture counter return',expectedValueVnd:'30000',confirmedSellable:true,lines:[{invoiceLineId:posOpts.json().lines[0].invoiceLineId,quantity:1}]};
  const posReturn=await call('POST','/sales-returns',posReq,staff);
  expect(posReturn.statusCode,posReturn.body).toBe(200);
  expect(posReturn.json()).toMatchObject({returnValueVnd:'30000',refundDueVnd:'30000',debtOffsetVnd:'0'});
  expect((await call('POST','/sales-returns',posReq,staff)).json()).toEqual(posReturn.json());
  expect(await stock()).toBe(posBefore);
  await grant([]);
  for(const url of ['/shipments','/shipments/'+own.id,'/sales-returns','/sales-returns/'+ret.id,'/print-documents/source/SHIPMENT/'+own.id])
    expect((await call('GET',url,undefined,staff)).statusCode,url).toBe(403);
  expect((await call('POST','/shipments/'+own.id+'/sales-returns',data,staff)).statusCode).toBe(403);
},30000);


it('170.1 backlog links include old failures exactly; history and confirmed COD are read only; 170.2 shipment advanced AND scope',async()=>{
  const old=await create();
  await move(old,'PICKING',1);await move(old,'PICKED_UP',2);await move(old,'IN_TRANSIT',3);
  await move(old,'DELIVERY_RETRY',4,'Không liên hệ được 170');
  await sql`update shipments set created_at='2020-02-01T00:00:00Z',expected_at='2020-02-02T00:00:00Z' where id=${old.id}`.execute(db);
  const returningWithoutDeadline=await create();
  await move(returningWithoutDeadline,'PICKING',1);await move(returningWithoutDeadline,'PICKED_UP',2);await move(returningWithoutDeadline,'IN_TRANSIT',3);
  await move(returningWithoutDeadline,'RETURN_PENDING',4,'Chờ chuyển hoàn 170');
  const terminal=await delivered(1,0);
  await sql`update shipments set expected_at='2020-02-02T00:00:00Z' where id=${terminal.id}`.execute(db);
  expect((await inspect(returningWithoutDeadline)).expectedAt).toBeNull();
  const before=await stock(),cashBefore=await cashTotal();
  const date='2090-01-01',overview=await get('/delivery/overview?from='+date+'&to='+date);
  expect(overview.rows).toEqual([]);expect(overview.totals.codReceivedVnd).toBeNull();
  for(const alert of ['failed','returnPending','late']){
    const list=await get('/shipments?'+new URLSearchParams({alert,alertAsOf:overview.asOf,pageSize:'100'}));
    expect(list.total).toBe(overview.alerts[alert]);
    const ids=list.items.map((x:{id:string})=>x.id);
    expect(new Set(ids).size).toBe(ids.length);
    if(alert!=='returnPending')expect(ids).toContain(old.id);
    if(alert!=='late')expect(ids).toContain(returningWithoutDeadline.id);
    else{expect(ids).not.toContain(returningWithoutDeadline.id);expect(ids).not.toContain(terminal.id);}
  }
  const exact='/shipments?'+new URLSearchParams({customerName:'khach giao thu',invoiceCode:old.invoiceCode});
  expect((await get(exact)).items.map((x:{id:string})=>x.id)).toEqual([old.id]);
  expect((await get(exact.replace('khach+giao+thu','khong+khop'))).total).toBe(0);
  expect((await call('GET',exact,undefined,staff)).statusCode).toBe(403);
  const base=['product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','invoice.view','invoice.create','invoice.print','shipment.view'];
  const grant=async(permissions:string[],status=200)=>{
    const current=await get('/users/'+staffId+'/permissions');
    const updated=await app.inject({method:'PUT',url:'/api/v1/users/'+staffId+'/permissions',headers:{cookie:admin,origin},payload:{version:current.version,permissions}});
    expect(updated.statusCode,updated.body).toBe(status);
  };
  await grant(base.filter(x=>x!=='customer.sensitive.view'),422);
  expect((await call('GET',exact,undefined,staff)).statusCode).toBe(403);
  await grant(base);
  const scoped=await call('GET',exact,undefined,staff);
  expect(scoped.statusCode,scoped.body).toBe(200);expect(scoped.json()).toMatchObject({total:0,items:[]});
  expect((await call('GET','/shipments/'+old.id,undefined,staff)).statusCode).toBe(404);
  await grant([...base,'shipment.view.others']);
  const expanded=await call('GET',exact,undefined,staff);
  expect(expanded.statusCode,expanded.body).toBe(200);expect(expanded.json().items.map((x:{id:string})=>x.id)).toEqual([old.id]);
  await grant([]);
  const csv=await call('POST','/shipments/export',{format:'csv',scope:'filtered',filters:{customerName:'khach giao thu',invoiceCode:old.invoiceCode,alert:'failed',alertAsOf:overview.asOf}});
  expect(csv.statusCode,csv.body).toBe(200);expect(csv.body.trim().split('\r\n')).toHaveLength(2);expect(csv.body).toContain(old.code);
  const detail=await inspect(old);expect(detail.events.at(-1)).toMatchObject({actorId:actor,actorName:'ADMIN',fromState:'IN_TRANSIT',toState:'DELIVERY_RETRY',reason:'Không liên hệ được 170'});
  expect((await inspect(old)).events).toEqual(detail.events);
  expect(await stock()).toBe(before);expect(await cashTotal()).toBe(cashBefore);
  const paid=await delivered(1,0);
  await post('/delivery/cod',cod([row(paid,'25000','5000')]));
  const today=(await get('/delivery/overview')).to;
  const paidOverview=await get('/delivery/overview?from='+today+'&to='+today);
  const total=(await sql<{n:string}>`select sum(c.gross_vnd)::text n from delivery_cod_allocations c join shipments s on s.id=c.shipment_id where s.created_at>=${new Date(today+'T00:00:00+07:00')} and s.created_at<${new Date(Date.parse(today+'T00:00:00+07:00')+86400000)}`.execute(db)).rows[0]!.n;
  expect(paidOverview.totals.codReceivedVnd).toBe(total);
});
