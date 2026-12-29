import {createHash,randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {processPrintJob} from '../../apps/server/src/platform/print-jobs.js';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage178_lock_'+randomUUID().replaceAll('-',''),origin='http://localhost:53178';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,staff:string,warehouse:string,unit:string,product:string,customer:string,cash:string,bank:string,cookie:string,seller:string;
const nowVN=()=>new Date(Date.now()+7*3600_000).toISOString().slice(0,10);
const older='2000-11-30T16:59:59Z';
const boundary='2000-11-30T17:00:00Z';
const cutoff='2000-12-01';
const writeBase=()=>({requestId:randomUUID(),confirmed:true});
const call=(method:'GET'|'POST'|'PATCH'|'PUT',path:string,payload?:object,session=cookie)=>
 app.inject({method,url:'/api/v1'+path,headers:{cookie:session,origin},...(payload&&{payload})});
async function request(method:'GET'|'POST'|'PATCH'|'PUT',path:string,body?:object,status=200){
 const r=await call(method,path,body);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
const post=(path:string,body:object,status=200)=>request('POST',path,body,status);
const get=(path:string)=>request('GET',path);
async function blocked(method:'PATCH'|'POST',path:string,body:object){
 const r=await call(method,path,body);
 expect(r.statusCode,path+' '+r.body).toBe(409);expect(r.json().code,path).toBe('PERIOD_LOCKED');
}
async function session(role:'ADMIN'|'STAFF'){
 const user=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
 if(role==='ADMIN')actor=user.id;
 const token=randomUUID();await db.insertInto('sessions').values({user_id:user.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
 return 'mya_session='+token;
}
async function enabled(value:boolean,date=cutoff){
 // Fixture-only direct setup; settings/reauth authorization is tested separately by 178.2.
 await sql`update period_lock_settings set enabled=${value},lock_date=${date}::date,version=version+1 where id=true`.execute(db);
}
beforeAll(async()=>{
 const u=new URL(process.env.TEST_DATABASE_URL!);
 if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test');
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);
 await migrate(db,schema);
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:53178,DATABASE_URL:u.href,
  OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage178-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
 cookie=await session('ADMIN');staff=await session('STAFF');
 warehouse=(await db.insertInto('warehouses').values({code:'L178',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
 cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
 bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',holder:'Fixture',name:'Ngân hàng mẫu',note:'',isDefault:false},201)).id;
 unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
 customer=(await db.insertInto('customers').values({code:'KH-L178',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
 seller=(await db.insertInto('employees').values({code:'NV-L178',display_name:'Nhân viên mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
 product=(await db.insertInto('products').values({sku:'L178',name:'Hàng mẫu',base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:100,unitCost:'1000'}]));
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const snapshot=async()=>{
 const tables=['cashbook_cash_entries','cashbook_voucher_accounting','sales_document_metadata','stock_movements','stock_balances','sales_pos_invoices','sales_pos_returns','delivery_invoices','shipments','shipment_events','customer_debt_receipts','customer_debt_allocations','supplier_debt_operations','stocktakes','purchase_receipts','purchase_returns','audit_logs'];
 return Promise.all(tables.map(table=>sql`select to_jsonb(t) row from ${sql.table(table)} t order by to_jsonb(t)::text`.execute(db).then(r=>r.rows)));
};
const manual=(amountVnd='100000')=>({...writeBase(),accountId:cash,direction:'receipt',amountVnd,note:'Tiền mẫu',counterparty:'Người mẫu'});
const meta=(kind:string,id:string)=>'/sales-documents/'+kind+'/'+id+'/metadata';
const sale=(quantity=3,credit=false)=>({...writeBase(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:String(quantity*10000),cashTenderVnd:credit?'0':String(quantity*10000),bankVnd:'0',...(credit&&{allowReceivable:true}),lines:[{productId:product,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
const oldDate=async(table:string,column:string,id:string,at=older)=>sql`update ${sql.table(table)} set ${sql.ref(column)}=${at}::timestamptz where id=${id}`.execute(db);

it('178.3 Vietnam boundary blocks immutable manual voucher edits/void, transfer void and preserves export/read, while disabled remains unchanged',async()=>{
 await enabled(false);
 const first=await post('/cashbook/vouchers',manual(),201),equal=await post('/cashbook/vouchers',manual(),201);
 await oldDate('cashbook_cash_entries','posted_at',first.id);
 await oldDate('cashbook_cash_entries','posted_at',equal.id,boundary);
 const transfer=await post('/cashbook/transfers',{...writeBase(),fromAccountId:cash,toAccountId:bank,amountVnd:'100',note:'Chuyển mẫu'},201);
 for(const entry of transfer.entries)await oldDate('cashbook_cash_entries','posted_at',entry.id);
 await enabled(true);
 const initial=await snapshot();
 await blocked('PATCH',meta('CASHBOOK',first.id),{expectedVersion:0,note:'Sửa kỳ khóa'});
 await blocked('PATCH','/cashbook/vouchers/'+first.id+'/accounting',{requestId:randomUUID(),expectedVersion:1,accounted:false});
 await blocked('POST','/cashbook/vouchers/'+first.id+'/void',{...writeBase(),reason:'Hủy kỳ khóa'});
 await blocked('POST','/cashbook/transfers/'+transfer.id+'/void',{...writeBase(),reason:'Hủy kỳ khóa'});
 await expect(sql`delete from cashbook_cash_entries where id=${first.id}`.execute(db)).rejects.toMatchObject({code:'P1783'});
 expect(await snapshot()).toEqual(initial);
 expect((await call('PATCH',meta('CASHBOOK',first.id),{expectedVersion:0,note:'Staff'},staff)).statusCode).toBe(403);
 expect((await get('/cashbook/vouchers/'+first.id)).id).toBe(first.id);
 const docs=await get('/print-documents/source/CASH_RECEIPT/'+first.id);expect(docs.length).toBeGreaterThan(0);
 expect((await call('GET','/cashbook/vouchers/'+first.id,undefined,staff)).statusCode).toBe(403);
 expect((await call('GET','/print-documents/source/CASH_RECEIPT/'+first.id,undefined,staff)).statusCode).toBe(403);
 expect((await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[first.id]},staff)).statusCode).toBe(403);
 const exported=await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[first.id]});expect(exported.statusCode).toBe(200);expect(exported.body).toContain(first.code);
 // Exactly midnight in Vietnam is open; new current-day operations remain available.
 await request('PATCH',meta('CASHBOOK',equal.id),{expectedVersion:0,note:'Ngày mở'});
 await request('PATCH','/cashbook/vouchers/'+equal.id+'/accounting',{requestId:randomUUID(),expectedVersion:1,accounted:false});
 await post('/cashbook/vouchers',manual('12'),201);
 await enabled(false);
 await request('PATCH',meta('CASHBOOK',first.id),{expectedVersion:0,note:'Mở lại'});
 await post('/cashbook/vouchers/'+first.id+'/void',{...writeBase(),reason:'Mở lại'});
});
it('178.3 source-date checks old invoices/stocktake/receipt and allows current-day debt collection and return of old invoice',async()=>{
 await enabled(false);
 const inv=await post('/pos/checkout',sale(3,true));
 await oldDate('sales_pos_invoices','completed_at',inv.id);
 const stockOptions=await get('/stocktake-products?q=L178');
 const draft=await post('/stocktakes',{requestId:randomUUID(),note:'Mẫu',lines:[{productId:product,version:stockOptions[0].version,actual:stockOptions[0].onHand}]},201);
 await oldDate('stocktakes','created_at',draft.id);
 const receipt=await post('/purchase-receipts',{supplier:'Fixture',lines:[{productId:product,quantity:1,unitPriceMinor:'100'}]},201);
 await oldDate('purchase_receipts','created_at',receipt.id);
 await enabled(true);
 const before=await snapshot();
 await blocked('PATCH',meta('POS_INVOICE',inv.id),{expectedVersion:0,note:'Sửa lịch sử'});
 await blocked('PATCH','/invoices/'+inv.id+'/seller',{sellerId:seller,expectedSellerId:actor,reason:'Sửa người bán'});
 await blocked('PATCH','/stocktakes/'+draft.id+'/note',{expectedVersion:1,note:'Sửa lịch sử'});
 // Current-day proof is recorded atomically; failed old draft completion rolls back stock.
 await blocked('POST','/purchase-receipts/'+receipt.id+'/complete',{});
 expect(await snapshot()).toEqual(before);
 // DEC-178-006: abandoning an old draft is allowed; nothing else about it may change with it.
 const money=async()=>(await sql`select (select jsonb_agg(to_jsonb(b) order by product_id) from stock_balances b) as stock,
  (select count(*) from stock_movements) as moves,(select count(*) from cashbook_cash_entries) as cash,
  (select count(*) from supplier_debt_operations) as debt`.execute(db)).rows;
 const books=await money();
 for(const [table,id] of [['purchase_receipts',receipt.id],['stocktakes',draft.id]] as const){
  await expect(sql`update ${sql.table(table)} set status='CANCELLED',created_at=now() where id=${id}`.execute(db)).rejects.toMatchObject({code:'P1783'});
  await expect(sql`delete from ${sql.table(table)} where id=${id}`.execute(db)).rejects.toMatchObject({code:'P1783'});
 }
 await post('/stocktakes/'+draft.id+'/cancel',{expectedVersion:1,operationId:randomUUID(),reason:'Hủy nháp cũ'});
 await post('/purchase-receipts/'+receipt.id+'/cancel',{expectedVersion:1,reason:'Hủy nháp cũ'});
 expect(await money()).toEqual(books);
 expect((await sql<{action:string}>`select action from audit_logs where entity_id in (${draft.id},${receipt.id}) and action in ('stocktake.cancel','receipt.cancel') order by action`.execute(db)).rows.map(r=>r.action)).toEqual(['receipt.cancel','stocktake.cancel']);
 expect((await call('POST','/purchase-receipts/'+receipt.id+'/complete',{})).statusCode).toBe(409);
 const details=await get('/invoices/'+inv.id);
 const ret=await post('/sales-returns',{requestId:randomUUID(),invoiceId:inv.id,expectedValueVnd:'10000',confirmedSellable:true,reason:'Trả hôm nay',lines:[{invoiceLineId:details.lines[0].id,quantity:1}]});
 expect(ret.returnValueVnd).toBe('10000');
 const payment=await post('/customers/'+customer+'/debt/receipts',{...writeBase(),accountId:cash,amountVnd:'20000',reason:'Thu nợ cũ hôm nay'},201);
 expect(payment.amountVnd).toBe('20000');
 const dates=await sql<{returnDay:string;receiptDay:string;invoiceDay:string}>`select
 (select (completed_at at time zone 'Asia/Ho_Chi_Minh')::date::text from sales_pos_returns where id=${ret.id}) as "returnDay",
 (select (posted_at at time zone 'Asia/Ho_Chi_Minh')::date::text from customer_debt_receipts where id=${payment.receiptId}) as "receiptDay",
 (select (completed_at at time zone 'Asia/Ho_Chi_Minh')::date::text from sales_pos_invoices where id=${inv.id}) as "invoiceDay"`.execute(db);
 expect(dates.rows[0]).toEqual({returnDay:nowVN(),receiptDay:nowVN(),invoiceDay:'2000-11-30'});
});
it('178.3 booking date/merge exception and current shipment operations, but old shipment assignment/cancellation are blocked',async()=>{
 await enabled(false);
 const delivery=await post('/delivery-invoices',{...writeBase(),warehouseId:warehouse,customerId:customer,recipient:'Người mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'10000',lines:sale(1).lines});
 await oldDate('delivery_invoices','created_at',delivery.invoiceId);
 await oldDate('shipments','created_at',delivery.id);
 const create=()=>post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:1}]},201);
 const b=await create(),b2=await create();
 await post('/bookings/'+b.id+'/open',{});await post('/bookings/'+b2.id+'/open',{});
 await enabled(true);
 const before=await snapshot();
 await blocked('POST','/shipments/'+delivery.id+'/assignment',{requestId:randomUUID(),expectedVersion:1,assigneeId:seller});
 await blocked('POST','/delivery-invoices/'+delivery.invoiceId+'/cancel',{...writeBase(),expectedVersion:1,reason:'Hủy lịch sử'});
 expect(await snapshot()).toEqual(before);
 const changed=await post('/shipments/'+delivery.id+'/transitions',{...writeBase(),expectedVersion:1,to:'PICKING'});
 expect(changed.state).toBe('PICKING');
 const newBooking=await create();await post('/bookings/'+newBooking.id+'/open',{});
 expect((await get('/bookings?id='+newBooking.id)).items[0].status).toBe('OPEN');
 const bNow=(await get('/bookings?id='+b.id)).items[0],b2Now=(await get('/bookings?id='+b2.id)).items[0];
 const booked=await request('PATCH','/bookings/'+b.id+'/booked-date',{...writeBase(),expectedVersion:bNow.version,bookedDate:'2000-11-30'});
 const merged=await post('/bookings/merge',{...writeBase(),primaryId:b.id,sources:[{id:b.id,expectedVersion:booked.version},{id:b2.id,expectedVersion:b2Now.version}]});
 expect(merged.id).toBeTruthy();
 const mergedDetail=(await get('/bookings?id='+merged.id)).items[0];
 const converted=await post('/bookings/'+merged.id+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:mergedDetail.totalVnd,expectedVersion:mergedDetail.version});
 expect(converted.id).toBeTruthy();
 const date=(await sql<{day:string}>`select (completed_at at time zone 'Asia/Ho_Chi_Minh')::date::text as day from sales_pos_invoices where id=${converted.id}`.execute(db)).rows[0]!.day;
 expect(date).toBe(nowVN());
});
it('178.3 settings race: guard sees committed setting on the next write, and no lock can advance past an outstanding guarded transaction',async()=>{
 await enabled(false);
 let release!:()=>void,ready!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;}),acquired=new Promise<void>(resolve=>{ready=resolve;});
 const txn=db.transaction().execute(async trx=>{
  await sql`select assert_period_open(${older}::timestamptz)`.execute(trx);ready();await gate;
 });
 await acquired;
 let updated=false;const change=enabled(true).then(()=>{updated=true;});
 // Deterministic lock check: find the blocked singleton-update transaction, not a sleep.
 try{
  await expect.poll(async()=> (await sql<{waiting:boolean}>`select exists(select 1 from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and query like 'update period_lock_settings set enabled=%') as waiting`.execute(db)).rows[0]!.waiting).toBe(true);
  expect(updated).toBe(false);
 }finally{release();await txn;await change;}
 await expect(sql`select assert_period_open(${older}::timestamptz)`.execute(db)).rejects.toMatchObject({code:'P1783'});
 await expect(sql`select assert_period_open(${boundary}::timestamptz)`.execute(db)).resolves.toBeDefined();
});

it('178.3 carrier return in open period may reduce remaining COD of old invoice, but cannot edit old COD directly',async()=>{
 await enabled(false);
 const delivery=await post('/delivery-invoices',{...writeBase(),warehouseId:warehouse,customerId:customer,recipient:'Người mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'20000',lines:sale(2).lines});
 await oldDate('delivery_invoices','created_at',delivery.invoiceId);
 await oldDate('shipments','created_at',delivery.id);
 await enabled(true);
 await expect(sql`update delivery_invoices set cod_vnd=cod_vnd-1 where id=${delivery.invoiceId}`.execute(db)).rejects.toMatchObject({code:'P1783'});
 for(const [to,version,reason] of [['PICKING',1],['PICKED_UP',2],['IN_TRANSIT',3],['RETURN_PENDING',4,'Chuyển hoàn'],['RETURNING',5]] as const)
  await post('/shipments/'+delivery.id+'/transitions',{...writeBase(),expectedVersion:version,to,...(reason&&{reason})});
 const detail=await get('/shipments/'+delivery.id);
 const returned=await post('/shipments/'+delivery.id+'/return',{...writeBase(),expectedVersion:6,lines:[{id:detail.lines[0].id,good:2}]});
 expect(returned.state).toBe('RETURNED');
 const {rows:[state]}=await sql<{goods:string;cod:string;day:string}>`select i.goods_vnd::text as goods,i.cod_vnd::text as cod,(r.posted_at at time zone 'Asia/Ho_Chi_Minh')::date::text as day from delivery_invoices i join shipments s on s.invoice_id=i.id join delivery_sales_returns r on r.shipment_id=s.id where i.id=${delivery.invoiceId}`.execute(db);
 expect(state).toEqual({goods:'20000',cod:'0',day:nowVN()});
});
it('178.3 blocks all edits/posting of an old purchase return draft and old supplier debt void, while new purchase return/payment are recorded today',async()=>{
 await enabled(false);
 const supplier=(await db.insertInto('suppliers').values({name:'Nhà cung cấp mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
 const source=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:product,unitId:unit,quantity:10,unitPriceMinor:'1000'}]},201);
 vi.setSystemTime(new Date(older));
 try{await post('/purchase-receipts/'+source.id+'/post',{expectedVersion:source.version,operationId:randomUUID()});}
 finally{vi.useRealTimers();}
 const line=(await db.selectFrom('purchase_receipt_lines').select('id').where('receipt_id','=',source.id).executeTakeFirstOrThrow()).id;
 // The draft's timestamp is an immutable DB default. Set the fixture default before actual API creation.
 await sql`alter table purchase_returns alter column created_at set default '2000-11-30T16:59:59Z'::timestamptz`.execute(db);
 let draft:{id:string;version:number};
 try{draft=await post('/purchase-returns',{requestId:randomUUID(),receiptId:source.id,lines:[{receiptLineId:line,quantity:1}]},201);}
 finally{await sql`alter table purchase_returns alter column created_at set default now()`.execute(db);}
 vi.setSystemTime(new Date(older));
 let payment:{id:string;cashEntryId:string};
 try{payment=await post('/suppliers/'+supplier+'/debt',{...writeBase(),kind:'PAYMENT',amountVnd:'1000',expectedDebtVnd:'10000',accountId:cash,reason:'Trả nợ mẫu'});}
 finally{vi.useRealTimers();}
 await enabled(true);
 const before=await snapshot();
 await blocked('PATCH','/purchase-returns/'+draft.id,{expectedVersion:draft.version,lines:[{receiptLineId:line,quantity:2}]});
 await blocked('POST','/purchase-returns/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()});
 await blocked('POST','/suppliers/'+supplier+'/debt/'+payment.id+'/void',{...writeBase(),reason:'Hủy mẫu'});
 expect(await snapshot()).toEqual(before);
 // DEC-178-006: an old draft may only be abandoned.
 expect((await post('/purchase-returns/'+draft.id+'/cancel',{expectedVersion:draft.version,reason:'Hủy nháp cũ'})).status).toBe('CANCELLED');
 const another=await post('/purchase-returns',{requestId:randomUUID(),receiptId:source.id,lines:[{receiptLineId:line,quantity:1}]},201);
 await post('/purchase-returns/'+another.id+'/post',{expectedVersion:another.version,operationId:randomUUID()});
 const current=await post('/suppliers/'+supplier+'/debt',{...writeBase(),kind:'PAYMENT',amountVnd:'1000',expectedDebtVnd:'8000',accountId:cash,reason:'Trả nợ cũ hôm nay'});
 expect(current.balanceVnd).toBe('7000');
 const {rows:[date]}=await sql<{returnDay:string;paymentDay:string}>`select (select (completed_at at time zone 'Asia/Ho_Chi_Minh')::date::text from purchase_returns where id=${another.id}) as "returnDay",(select (posted_at at time zone 'Asia/Ho_Chi_Minh')::date::text from supplier_debt_operations where id=${current.id}) as "paymentDay"`.execute(db);
 expect(date).toEqual({returnDay:nowVN(),paymentDay:nowVN()});
});

it('179.7 AC-SET-LOCK-02/03 original and destination date checks, real creation at Vietnam midnight only',async()=>{
 await enabled(false);
 const old=await post('/cashbook/vouchers',manual('111'),201),open=await post('/cashbook/vouchers',manual('112'),201);
 await oldDate('cashbook_cash_entries','posted_at',old.id);
 await oldDate('cashbook_cash_entries','posted_at',open.id,boundary);
 await enabled(true);
 const before=await snapshot();
 await expect(oldDate('cashbook_cash_entries','posted_at',old.id,boundary)).rejects.toMatchObject({code:'P1783'});
 await expect(oldDate('cashbook_cash_entries','posted_at',open.id,older)).rejects.toMatchObject({code:'P1783'});
 // API uses server clock; no editable postedAt field. Test the real API at the boundary.
 vi.setSystemTime(new Date(older));
 try{await blocked('POST','/cashbook/vouchers',manual('113'));}finally{vi.useRealTimers();}
 expect(await snapshot()).toEqual(before);
 vi.setSystemTime(new Date(boundary));
 try{await post('/cashbook/vouchers',manual('114'),201);}finally{vi.useRealTimers();}
 expect((await sql`select count(*)::int as n from cashbook_cash_entries where amount_vnd=114 and posted_at=${boundary}::timestamptz`.execute(db)).rows).toEqual([{n:1}]);
});

it('179.7 AC-SET-LOCK-06 old stocktake cannot balance, repeat request rolls back stock; DEC-178-006 permits abandonment only',async()=>{
 await enabled(false);
 const item=(await get('/stocktake-products?q=L178'))[0];
 const draft=await post('/stocktakes',{requestId:randomUUID(),note:'Phiếu kiểm cũ',lines:[{productId:product,version:item.version,actual:item.onHand-1}]},201);
 await oldDate('stocktakes','created_at',draft.id);
 const preview=await post('/stocktakes/'+draft.id+'/balance-preview',{expectedVersion:draft.version});
 await enabled(true);
 const before=await snapshot();
 const balance={expectedVersion:draft.version,previewToken:preview.previewToken,operationId:randomUUID()};
 await blocked('POST','/stocktakes/'+draft.id+'/balance',balance);
 await blocked('POST','/stocktakes/'+draft.id+'/balance',balance);
 expect(await snapshot()).toEqual(before);
 const ledger=async()=>Promise.all(['stock_movements','stock_balances','cashbook_cash_entries','customer_debt_receipts','supplier_debt_operations'].map(table=>sql`select to_jsonb(t) from ${sql.table(table)} t order by to_jsonb(t)::text`.execute(db).then(r=>r.rows)));
 const books=await ledger();
 const cancel={expectedVersion:draft.version,operationId:randomUUID(),reason:'Bỏ nháp cũ'};
 const cancelled=await post('/stocktakes/'+draft.id+'/cancel',cancel);expect(cancelled.status).toBe('CANCELLED');
 expect(await ledger()).toEqual(books);
 expect(await post('/stocktakes/'+draft.id+'/cancel',cancel)).toEqual(cancelled);
 expect(await ledger()).toEqual(books);
});

it('179.7 AC-SET-LOCK-08 mixed-period transfer void is atomic even when first reversal is open, duplicate request cannot write',async()=>{
 await enabled(false);
 const transfer=await post('/cashbook/transfers',{...writeBase(),fromAccountId:cash,toAccountId:bank,amountVnd:'101',note:'Chuyển mẫu'},201);
 // API reverses credit first, then debit. A locked debit forces rollback of open credit reversal.
 await oldDate('cashbook_cash_entries','posted_at',transfer.entries.find((entry:{amountVnd:string})=>BigInt(entry.amountVnd)<0n).id);
 await enabled(true);
 const before=await snapshot(),body={...writeBase(),reason:'Hủy hai vế'};
 const operations=async()=>(await sql`select to_jsonb(t) from cashbook_operations t order by to_jsonb(t)::text`.execute(db)).rows;
 const priorOperations=await operations();
 await blocked('POST','/cashbook/transfers/'+transfer.id+'/void',body);
 await blocked('POST','/cashbook/transfers/'+transfer.id+'/void',body);
 expect(await snapshot()).toEqual(before);expect(await operations()).toEqual(priorOperations);
});

it('179.7 AC-SET-LOCK-04 locked posted receipt remains printable: actual PDF worker and authorized byte-for-byte read',async()=>{
 await enabled(false);
 let voucher:{id:string;code:string};
 vi.setSystemTime(new Date(older));try{voucher=await post('/cashbook/vouchers',manual('123'),201);}finally{vi.useRealTimers();}
 await enabled(true);
 const [doc]=await get('/print-documents/source/CASH_RECEIPT/'+voucher.id);expect(doc.status).toBe('PENDING');
 // Prior cases have pending PDF rows: choose this one by earliest due time, in disposable schema.
 await sql`update print_documents set run_at='1999-01-01'::timestamptz where id=${doc.id}`.execute(db);
 const files=new Map<string,Buffer>();
 const put=vi.spyOn(storage,'putPdf').mockImplementation(async(key,bytes)=>{files.set(key,bytes);});
 const read=vi.spyOn(storage,'getPdf').mockImplementation(async(key)=>({Body:Readable.from([files.get(key)!])}) as Awaited<ReturnType<Storage['getPdf']>>);
 try{
  const before=await snapshot(),log={error:vi.fn()};
  expect(await processPrintJob(db,storage,log)).toBe(true);expect(log.error).not.toHaveBeenCalled();
  const ready=await snapshot();expect(ready.slice(0,-1)).toEqual(before.slice(0,-1));
  const path='/print-documents/'+doc.id+'/pdf';
  const result=await call('GET',path);expect(result.statusCode,result.body.slice(0,100)).toBe(200);
  expect(result.rawPayload.subarray(0,5).toString()).toBe('%PDF-');
  expect((await call('GET',path)).rawPayload).toEqual(result.rawPayload);
  expect((await call('GET',path,undefined,staff)).statusCode).toBe(403);
  expect(await snapshot()).toEqual(ready);
 }finally{put.mockRestore();read.mockRestore();}
},60000);