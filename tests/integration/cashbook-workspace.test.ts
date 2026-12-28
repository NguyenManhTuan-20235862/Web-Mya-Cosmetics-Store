import { createHash,randomUUID } from 'node:crypto';
import { afterAll,beforeAll,expect,it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { makeDb,sql } from '../../apps/server/src/platform/db.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const origin='http://localhost:5173';
const schema='cashbook_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>, storage:Storage, cfg:Config;
let admin:string,staff:string,warehouse:string,cash:string,bank:string;
const prefix='/api/v1';
type Reply={id:string;code:string;amountVnd:string;version:number;entries?:Array<{id:string;amountVnd:string}>};

beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only an isolated local test database');
  root=makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);
  await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'cashbook-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await cookie('ADMIN');staff=await cookie('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'CASH93',name:'Kho tiền thử'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await write('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201)).id;
  bank=(await write('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201)).id;
},60000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

async function cookie(role:'ADMIN'|'STAFF'){
  const user=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role})
    .returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:user.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object,session=admin,from=origin)=>
  app.inject({method,url:prefix+path,headers:{cookie:session,origin:from},...(payload&&{payload})});
async function write(method:'POST'|'PATCH',path:string,payload:object,expected=200):Promise<Reply>{
  const r=await call(method,path,payload);
  expect(r.statusCode,path+' '+r.body).toBe(expected);
  return r.json();
}
const money=(amountVnd:string,note:string)=>({amountVnd,note,requestId:randomUUID(),confirmed:true});
const voidBody=(reason:string)=>({reason,requestId:randomUUID(),confirmed:true});
const receipt=(amount:string)=>({...money(amount,'Tiền thử đã nhận'),accountId:cash,direction:'receipt',counterparty:'Fixture'});
async function balance(id:string){
  return (await sql<{sum:string}>`select coalesce(sum(amount_vnd),0)::text as sum from cashbook_cash_entries where account_id=${id}`.execute(db)).rows[0]!.sum;
}

it('lists categories and denies new category or export routes without Admin',async()=>{
  const items=(await call('GET','/cashbook/categories')).json().items;
  expect(items).toContainEqual(expect.objectContaining({id:'OTHER_RECEIPT',manual:true,active:true}));
  expect(items).toContainEqual(expect.objectContaining({id:'DELIVERY_COD',manual:false}));
  const add={requestId:randomUUID(),name:'Fixture custom category',direction:'receipt',accounted:false};
  const selected={scope:'selected',format:'xlsx',ids:[randomUUID()]};
  for(const session of [staff,'']){
    const status=session?403:401;
    expect((await call('GET','/cashbook/categories',undefined,session)).statusCode).toBe(status);
    expect((await call('POST','/cashbook/categories',add,session)).statusCode).toBe(status);
    expect((await call('POST','/cashbook/categories/OTHER_RECEIPT/disable',voidBody('fixture'),session)).statusCode).toBe(status);
    expect((await call('POST','/cashbook/vouchers/export',selected,session)).statusCode).toBe(status);
  }
  expect((await call('POST','/cashbook/vouchers/export',selected,admin,'https://invalid.test')).statusCode).toBe(403);
  const cat=await write('POST','/cashbook/categories',add,201);
  expect(await write('POST','/cashbook/categories',add,201)).toEqual(cat);
  expect((await call('POST','/cashbook/vouchers',{...receipt('1'),categoryId:'DELIVERY_COD'})).statusCode).toBe(422);
  expect((await call('POST','/cashbook/vouchers',{...receipt('1'),categoryId:'RENT'})).statusCode).toBe(422);
});

it('denies staff, wrong Origin, and a non-enabled app',async()=>{
  expect((await call('GET','/cashbook/accounts',undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/cashbook/vouchers',undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/cashbook/vouchers/'+randomUUID(),undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/cashbook/vouchers',receipt('100'),staff)).statusCode).toBe(403);
  expect((await call('POST','/cashbook/vouchers',receipt('100'),admin,'http://localhost:9000')).statusCode).toBe(403);
  const off=await createApp({...cfg,NODE_ENV:'production',ENABLED_MODULES:''},db,storage);
  try {
    await off.init();
    expect((await off.inject({url:prefix+'/cashbook/vouchers',headers:{cookie:admin}})).statusCode).toBe(404);
  } finally {await off.close();}
});

it('keeps bank numbers as strings, deduplicates account creation and locks versions',async()=>{
  const body={requestId:randomUUID(),kind:'BANK',bankCode:'BIDV',bankNumber:'000456',
    holder:'Người thử',name:'Tài khoản thử lặp',note:'',isDefault:false};
  const [x,y]=await Promise.all([write('POST','/cashbook/accounts',body,201),write('POST','/cashbook/accounts',body,201)]);
  expect(x).toEqual(y);
  expect((await call('POST','/cashbook/accounts',{...body,requestId:randomUUID()})).statusCode).toBe(409);
  const accounts=(await call('GET','/cashbook/accounts')).json().accounts as Array<{id:string;bankNumber:string}>;
  expect(accounts.find(a=>a.id===x.id)?.bankNumber).toBe('000456');
  const update={requestId:randomUUID(),expectedVersion:x.version,name:'Quỹ mới',note:'',active:false,isDefault:false};
  const changed=await write('PATCH','/cashbook/accounts/'+x.id,update);
  expect(changed.version).toBe(x.version+1);
  expect((await call('PATCH','/cashbook/accounts/'+x.id,{...update,requestId:randomUUID()})).statusCode).toBe(409);
  await write('POST','/cashbook/accounts/'+x.id+'/remove',{expectedVersion:changed.version,requestId:randomUUID()});
  expect(await balance(x.id)).toBe('0');
});

it('posts/replays an exact transfer and reverses both legs without duplicating money', async()=>{
  const start=BigInt(await balance(cash));
  const m=receipt('1000');
  const first=await write('POST','/cashbook/vouchers',m,201);
  expect(await write('POST','/cashbook/vouchers',m,201)).toEqual(first);
  expect((await call('POST','/cashbook/vouchers',{...m,amountVnd:'1001'})).json().code).toBe('CASH_REQUEST_CONFLICT');
  expect((await call('GET','/cashbook/vouchers?q='+first.code)).json().items).toHaveLength(1);
  expect((await call('GET','/cashbook/vouchers?q=%25')).json().items).toHaveLength(0);
  const transfer={...money('700','Nộp vào ngân hàng thử'),fromAccountId:cash,toAccountId:bank};
  const t=await write('POST','/cashbook/transfers',transfer,201);
  expect(await write('POST','/cashbook/transfers',transfer,201)).toEqual(t);
  expect(t.entries?.map(v=>v.amountVnd)).toEqual(['-700','700']);
  expect(await balance(cash)).toBe(String(start+300n));
  expect(await balance(bank)).toBe('700');
  expect((await call('GET','/cashbook/vouchers')).json().totals).toMatchObject({receivedVnd:'1000',paidVnd:'0'});
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const report=await call('POST','/reports/snapshots',{report:'DAILY_CASH',from:today,to:today});
  expect(report.statusCode,report.body).toBe(201);
  const daily=report.json();
  expect(daily).toMatchObject({count:3,totalVnd:'1000'});
  expect(daily.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({label:'Chuyển quỹ',amountVnd:'0',values:[expect.any(String),null,null,'-700']}),
    expect.objectContaining({label:'Chuyển quỹ',amountVnd:'0',values:[expect.any(String),null,null,'700']}),
  ]));
  expect((await call('PATCH','/cashbook/accounts/'+bank,{requestId:randomUUID(),expectedVersion:1,name:'Ngân hàng thử',
    note:'',active:false,isDefault:false})).json().code).toBe('CASH_ACCOUNT_NOT_EMPTY');
  const voidRequest=voidBody('Nhập sai quỹ');
  const cancelled=await write('POST','/cashbook/transfers/'+t.id+'/void',voidRequest);
  expect(await write('POST','/cashbook/transfers/'+t.id+'/void',voidRequest)).toEqual(cancelled);
  expect(cancelled.entries?.map(v=>v.amountVnd)).toEqual(['-700','700']);
  const reversed=await call('POST','/reports/snapshots',{report:'DAILY_CASH',from:today,to:today});
  expect(reversed.statusCode,reversed.body).toBe(201);
  expect(reversed.json()).toMatchObject({count:5,totalVnd:'1000'});
  expect(reversed.json().rows.filter((r:{label:string})=>r.label==='Đảo phiếu')).toHaveLength(2);
  expect(await balance(bank)).toBe('0');
  await write('POST','/cashbook/vouchers/'+first.id+'/void',voidBody('Nhập sai phiếu'));
  expect(await balance(cash)).toBe(String(start));
  expect((await call('GET','/cashbook/vouchers/'+first.id)).json()).toMatchObject({cancelled:true});
});

it('cannot spend one balance twice or leave a half-transfer on a failed debit',async()=>{
  const start=BigInt(await balance(cash));
  await write('POST','/cashbook/vouchers',receipt('500'),201);
  const input=()=>({...money('400','Hai giao dịch thử'),fromAccountId:cash,toAccountId:bank});
  const results=await Promise.all([call('POST','/cashbook/transfers',input()),call('POST','/cashbook/transfers',input())]);
  expect(results.map(r=>r.statusCode).sort()).toEqual([201,409]);
  expect(await balance(cash)).toBe(String(start+100n));
  expect(await balance(bank)).toBe('400');
  const success=results.find(r=>r.statusCode===201)!.json() as Reply;
  await write('POST','/cashbook/transfers/'+success.id+'/void',voidBody('Hoàn về số dư thử'));
  expect(await balance(cash)).toBe(String(start+500n));
});

async function bookingFixture() {
  const tag=randomUUID().slice(0,8).toUpperCase();
  const unit=await write('POST','/units',{name:'Thỏi '+tag},201);
  const category=await write('POST','/catalog-settings/categories',{name:'Nhóm '+tag},201);
  const product=await write('POST','/products',{sku:tag,name:'Hàng '+tag,categoryId:category.id,baseUnitId:unit.id,salePriceVnd:350000},201);
  const customer=await write('POST','/customers',{requestId:randomUUID(),name:'Khách '+tag},201);
  const inbound=await write('POST','/purchase-receipts',{supplier:'Fixture',lines:[{productId:product.id,quantity:3,unitPriceMinor:'100'}]},201);
  await write('POST','/purchase-receipts/'+inbound.id+'/complete',{});
  const draft=await write('POST','/bookings',{requestId:randomUUID(),customerId:customer.id,lines:[{productId:product.id,quantity:1}]},201);
  const path='/bookings/'+draft.id;
  await write('POST',path+'/open',{});
  const version=async()=>((await call('GET',path+'/deposits')).json() as {version:number}).version;
  const deposit=async(amountVnd='100000')=>write('POST',path+'/deposits',{...money(amountVnd,'Nhận thật trên fixture'),expectedVersion:await version(),accountId:cash},201);
  const onHand=async()=>((await call('GET','/product-catalog?q='+tag)).json().items[0].skus[0] as {onHand:number}).onHand;
  return {path,version,deposit,onHand,customerId:customer.id,id:draft.id};
}

it('allocates yesterday’s deposit but only receives the remaining cash on invoice day',async()=>{
  const {path,version,deposit,onHand,customerId}=await bookingFixture();
  const before=BigInt(await balance(cash));
  expect(await onHand()).toBe(3);
  const receipt=await deposit();
  expect(await onHand()).toBe(3);
  expect(await balance(cash)).toBe(String(before+100000n));
  await sql`update cashbook_cash_entries set posted_at='2001-12-18T23:59:00+07:00'::timestamptz where id=${receipt.id}`.execute(db);
  const beforeDashboard=(await call('GET','/dashboard/sales')).json();
  const dayOne=(await call('GET','/cashbook/vouchers?from=2001-12-18&to=2001-12-18')).json();
  expect(dayOne.items.map((r:{id:string})=>r.id)).toEqual([receipt.id]);
  expect(dayOne.totals.receivedVnd).toBe('100000');
  const versionNow=await version();
  const command={requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'250000',expectedVersion:versionNow};
  const missing=await call('POST',path+'/confirm-local-pos',{...command,expectedVersion:undefined});
  expect(missing.statusCode).toBe(422);
  const stale=await call('POST',path+'/confirm-local-pos',{...command,expectedVersion:versionNow-1});
  expect(stale.statusCode).toBe(409);
  expect(stale.json().code).toBe('BOOKING_VERSION_CONFLICT');
  expect(await onHand()).toBe(3);
  expect(await balance(cash)).toBe(String(before+100000n));
  const [one,replay]=await Promise.all([write('POST',path+'/confirm-local-pos',command),write('POST',path+'/confirm-local-pos',command)]);
  expect(one).toEqual(replay);
  expect(await onHand()).toBe(2);
  expect(await balance(cash)).toBe(String(before+350000n));
  const {rows}=await sql`select a.amount_vnd::text as applied,e.amount_vnd::text as received,
    i.customer_id,i.total_vnd::text as total from sales_pos_invoices i
    join cashbook_deposit_allocations a on a.invoice_id=i.id join cashbook_cash_entries e on e.invoice_id=i.id where i.id=${one.id}`.execute(db);
  const afterDashboard=(await call('GET','/dashboard/sales')).json();
  expect(BigInt(afterDashboard.receivedVnd)-BigInt(beforeDashboard.receivedVnd)).toBe(350000n);
  expect(afterDashboard.invoiceCount-beforeDashboard.invoiceCount).toBe(1);
  expect(rows).toEqual([{applied:'100000',received:'250000',customer_id:customerId,total:'350000'}]);
  expect((await call('POST','/cashbook/vouchers/'+receipt.id+'/void',voidBody('Không hủy trực tiếp'))).json().code).toBe('CASH_SOURCE_ONLY');
});

it('serializes refund against conversion and keeps cash and stock consistent',async()=>{
  const b=await bookingFixture();
  const received=await b.deposit();
  const current=await b.version();
  const before=BigInt(await balance(cash));
  const responses=await Promise.all([
    call('POST',b.path+'/deposits/'+received.id+'/refund',{...money('100000','Hoàn tiền thật'),expectedVersion:current}),
    call('POST',b.path+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'250000',expectedVersion:current}),
  ]);
  expect(responses.map(r=>r.statusCode).sort()).toEqual([200,409]);
  if(responses[0]!.statusCode===200){
    expect(await b.onHand()).toBe(3);expect(await balance(cash)).toBe(String(before-100000n));
  }else{
    expect(await b.onHand()).toBe(2);expect(await balance(cash)).toBe(String(before+250000n));
  }
  expect((await call('GET',b.path+'/deposits')).json().availableVnd).toBe('0');
});

it('requires the cọc-aware cancel path and refunds the remaining balance atomically',async()=>{
  const b=await bookingFixture();
  const start=await balance(cash);
  const received=await b.deposit();
  expect((await call('POST',b.path+'/cancel',{reason:'Hủy cũ không được'})).json().code).toBe('BOOKING_HAS_DEPOSIT');
  await write('POST',b.path+'/deposits/'+received.id+'/refund',{...money('40000','Hoàn một phần'),expectedVersion:await b.version()});
  const final=await write('POST',b.path+'/deposits/cancel-booking',{...voidBody('Không mua nữa'),note:'Không mua nữa',
    expectedVersion:await b.version(),disposition:'refund',reason:undefined});
  expect(final.entries?.map(r=>r.amountVnd)).toEqual(['-60000']);
  expect(await b.onHand()).toBe(3);
  expect(await balance(cash)).toBe(start);
});


it('rolls back transfer header, both legs, audit and request key when the credit fails',async()=>{
  const before=await balance(cash);
  const count=async()=> (await sql<{c:number}>`select count(*)::int c from cashbook_transfers`.execute(db)).rows[0]!.c;
  const start=await count();
  const command={...money('17','Buộc lỗi ở vế thu'),fromAccountId:cash,toAccountId:bank};
  await sql`alter table cashbook_cash_entries add constraint fixture_block_transfer_credit check (entry_kind is distinct from 'TRANSFER' or amount_vnd<>17)`.execute(db);
  try{
    expect((await call('POST','/cashbook/transfers',command)).statusCode).toBe(500);
    expect(await count()).toBe(start);
    expect(await balance(cash)).toBe(before);
    expect(await balance(bank)).toBe('0');
  } finally {
    await sql`alter table cashbook_cash_entries drop constraint fixture_block_transfer_credit`.execute(db);
  }
  const transfer=await write('POST','/cashbook/transfers',command,201);
  expect(transfer.entries).toHaveLength(2);
  await write('POST','/cashbook/transfers/'+transfer.id+'/void',voidBody('Kết thúc ca thử'));
});

it('rolls back invoice, cash and stock if allocation fails after posting',async()=>{
  const b=await bookingFixture();
  await b.deposit('70000');
  const start=await balance(cash);
  const input={requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'280000',expectedVersion:await b.version()};
  await sql`alter table cashbook_deposit_allocations add constraint fixture_block_allocation check (amount_vnd<>70000)`.execute(db);
  try{
    expect((await call('POST',b.path+'/confirm-local-pos',input)).statusCode).toBe(500);
    expect(await b.onHand()).toBe(3);
    expect(await balance(cash)).toBe(start);
    expect((await call('GET',b.path+'/deposits')).json().availableVnd).toBe('70000');
  } finally {
    await sql`alter table cashbook_deposit_allocations drop constraint fixture_block_allocation`.execute(db);
  }
  await write('POST',b.path+'/confirm-local-pos',input);
  expect(await balance(cash)).toBe(String(BigInt(start)+280000n));
  expect(await b.onHand()).toBe(2);
});

it('returns a completed booking with allocated deposit, caps refund at applied receipt and does not book cash twice',async()=>{
  const b=await bookingFixture();
  const receipt=await b.deposit('100000');
  const invoice=await write('POST',b.path+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'250000',expectedVersion:await b.version()});
  const before=await balance(cash);
  const options=(await call('GET','/invoices/'+invoice.id+'/sales-return-options')).json();
  const input={invoiceId:invoice.id,requestId:randomUUID(),lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}],reason:'Fixture return',expectedValueVnd:'350000',confirmedSellable:true};
  const result=await write('POST','/sales-returns',input);
  expect(result).toMatchObject({debtOffsetVnd:'0',refundDueVnd:'350000'});
  expect(await write('POST','/sales-returns',input)).toEqual(result);
  expect(await b.onHand()).toBe(3);
  expect(await balance(cash)).toBe(before);
  const path='/sales-returns/'+result.id;
  const refunds=(await call('GET',path+'/refund-options')).json();
  expect(refunds.receipts).toContainEqual(expect.objectContaining({receiptId:receipt.id,maxVnd:'100000'}));
  const cmd={requestId:randomUUID(),receiptId:receipt.id,accountId:cash,amountVnd:'100000',reason:'Fixture paid',confirmedDisbursed:true};
  expect((await call('POST',path+'/refunds',{...cmd,amountVnd:'100001'})).statusCode).toBe(409);
  const paid=await write('POST',path+'/refunds',cmd);
  expect(await write('POST',path+'/refunds',cmd)).toEqual(paid);
  expect(await balance(cash)).toBe(String(BigInt(before)-100000n));
  expect((await call('GET',path+'/refund-options')).json()).toMatchObject({remainingVnd:'250000',paidRefundVnd:'100000'});
  expect((await call('GET','/cashbook/reconciliation')).json().ok).toBe(true);
});

it('reconciles legitimate history and reports intentionally damaged fixture data without modifying it',async()=>{
  const access=await call('GET','/cashbook/reconciliation',undefined,staff);
  expect(access.statusCode).toBe(403);
  const clean=await call('GET','/cashbook/reconciliation');
  expect(clean.statusCode).toBe(200);
  expect(clean.json()).toMatchObject({ok:true});
  const header=await sql<{id:string}>`insert into cashbook_transfers(from_account_id,to_account_id,amount_vnd,created_by,posted_at,reason)
    select ${cash},${bank},99,id,now(),'Fixture missing legs' from users where role='ADMIN' returning id`.execute(db);
  try{
    expect((await call('GET','/cashbook/reconciliation')).json()).toMatchObject({ok:false,checks:{brokenTransfers:1}});
    expect((await sql`select id from cashbook_transfers where id=${header.rows[0]!.id}`.execute(db)).rows).toHaveLength(1);
  }finally{
    await sql`delete from cashbook_transfers where id=${header.rows[0]!.id}`.execute(db);
  }
});

it('170.2 AC-BOOK-21 shows actual signed deposit and refund history after cancellation, read-only and Admin scoped',async()=>{
  const b=await bookingFixture(),start=await balance(cash);
  const receipt=await b.deposit('100000');
  const refund=await write('POST',b.path+'/deposits/'+receipt.id+'/refund',{...money('40000','Fixture refund'),expectedVersion:await b.version()});
  const cancelled=await write('POST',b.path+'/deposits/cancel-booking',{requestId:randomUUID(),expectedVersion:await b.version(),
    confirmed:true,note:'Fixture cancel',disposition:'refund'});
  const path=b.path+'/deposits',expectedIds=[receipt.id,refund.id,cancelled.entries![0]!.id];
  const before=await balance(cash),beforeStock=await b.onHand();
  const result=await call('GET',path);expect(result.statusCode).toBe(200);
  const info=result.json();
  expect(info).toMatchObject({canPost:false,availableVnd:'0',receipts:[{id:receipt.id,amountVnd:'100000',availableVnd:'0'}]});
  expect(info.history.map((r:{id:string})=>r.id)).toEqual(expectedIds);
  expect(info.history).toMatchObject([
    {id:receipt.id,code:receipt.code,kind:'DEPOSIT',amountVnd:'100000',creatorName:'ADMIN',method:'CASH',status:'POSTED'},
    {id:refund.id,code:refund.code,kind:'DEPOSIT_REFUND',amountVnd:'-40000',creatorName:'ADMIN',method:'CASH',status:'POSTED'},
    {id:expectedIds[2],kind:'DEPOSIT_REFUND',amountVnd:'-60000',creatorName:'ADMIN',method:'CASH',status:'POSTED'},
  ]);
  for(const row of info.history){
    const voucher=(await call('GET','/cashbook/vouchers/'+row.id)).json();
    expect(row).toMatchObject({postedAt:voucher.postedAt,creatorName:voucher.creatorName,accountName:voucher.accountName,code:voucher.code});
    expect(Number.isNaN(Date.parse(row.postedAt))).toBe(false);
  }
  expect((await call('GET',path)).json()).toEqual(info);
  expect((await call('GET',path,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET',path,undefined,'')).statusCode).toBe(401);
  expect(await balance(cash)).toBe(before);
  expect(before).toBe(start);
  expect(await b.onHand()).toBe(beforeStock);
  expect(beforeStock).toBe(3);
});

it('170.2 AC-CASH-023 duplicate save and subsequent print reads retain one voucher and its signed amount',async()=>{
  const start=BigInt(await balance(cash));
  for(const direction of ['receipt','expense'] as const){
    const cmd={...receipt('1000'),direction};
    const [first,replay]=await Promise.all([write('POST','/cashbook/vouchers',cmd,201),write('POST','/cashbook/vouchers',cmd,201)]);
    expect(replay).toEqual(first);
    expect(first.amountVnd).toBe(direction==='receipt'?'1000':'-1000');
    const documents='/print-documents/source/'+(direction==='receipt'?'CASH_RECEIPT':'CASH_PAYMENT')+'/'+first.id;
    const source=await call('GET',documents);expect(source.statusCode).toBe(200);
    expect(source.json()).toHaveLength(1);
    expect(source.json()[0]).toMatchObject({format:'A4',status:'PENDING',id:expect.any(String)});
    const expectedBalance=await balance(cash);
    expect((await call('GET',documents)).json()).toEqual(source.json());
    expect((await call('GET',documents,undefined,staff)).statusCode).toBe(403);
    expect((await call('GET','/print-documents/'+source.json()[0].id+'/pdf')).statusCode).toBe(409);
    expect((await call('GET','/print-documents/'+source.json()[0].id+'/pdf',undefined,staff)).statusCode).toBe(403);
    expect((await call('GET','/cashbook/vouchers?q='+first.code)).json().items).toHaveLength(1);
    expect(await balance(cash)).toBe(expectedBalance);
    expect(BigInt(expectedBalance)).toBe(direction==='receipt'?start+1000n:start);
  }
});


// Stage 177.5/177.6 use the same actual Fastify/PostgreSQL fixture as the original cashbook workflow.
async function ledgerSnapshot(){
 const names=['cashbook_cash_entries','stock_movements','customer_debt_receipts','customer_debt_allocations','supplier_debt_operations'];
 return Promise.all(names.map(name=>sql`select to_jsonb(t) as row from ${sql.table(name)} t order by to_jsonb(t)::text`.execute(db).then(r=>r.rows)));
}
const accountingDetail=async(id:string)=>(await call('GET','/cashbook/vouchers/'+id)).json();
it('177.5 saves other counterparties independently, chooses by ID, and freezes name snapshots on vouchers',async()=>{
 const before=await ledgerSnapshot();
 const input={requestId:randomUUID(),name:'Người trả thử Đẹp',phone:'0900111222',address:'Địa chỉ mẫu',provinceCode:'01',wardCode:'00004',note:'Ghi chú mẫu'};
 const first=(await call('POST','/cashbook/other-parties',input)).json();
 expect(first).toMatchObject({name:input.name,version:1});
 expect((await call('POST','/cashbook/other-parties',input)).json()).toEqual(first);
 const duplicate=(await call('POST','/cashbook/other-parties',{...input,requestId:randomUUID(),phone:'0900444555'})).json();
 expect(duplicate.id).not.toBe(first.id);
 expect(await ledgerSnapshot()).toEqual(before);
 const lookup=(await call('GET','/cashbook/other-parties?q='+encodeURIComponent('nguoi tra thu dep'))).json().items;
 expect(lookup.map((p:{id:string})=>p.id)).toEqual(expect.arrayContaining([first.id,duplicate.id]));
 expect((await call('GET','/cashbook/other-parties?q=0900444555')).json().items).toMatchObject([{id:duplicate.id}]);
 const bad={...input,requestId:randomUUID(),wardCode:'25747'};
 expect((await call('POST','/cashbook/other-parties',bad)).statusCode).toBe(422);
 const body={...receipt('100'),counterparty:undefined,otherPartyId:first.id};
 const original=await write('POST','/cashbook/vouchers',body,201);
 expect((await call('POST','/cashbook/vouchers',{...body,requestId:randomUUID(),counterparty:'Fake'})).statusCode).toBe(422);
 expect((await call('POST','/cashbook/vouchers',{...body,requestId:randomUUID(),otherPartyId:randomUUID()})).statusCode).toBe(404);
 expect(await accountingDetail(original.id)).toMatchObject({otherPartyId:first.id,counterparty:input.name});
 const rename={requestId:randomUUID(),name:'Tên mới Đẹp',expectedVersion:1};
 const posted=await ledgerSnapshot();
 expect((await call('PATCH','/cashbook/other-parties/'+first.id,rename)).json()).toMatchObject({id:first.id,name:rename.name,version:2});
 expect((await call('PATCH','/cashbook/other-parties/'+first.id,{...rename,requestId:randomUUID()})).statusCode).toBe(409);
 expect(await ledgerSnapshot()).toEqual(posted);
 const future=await write('POST','/cashbook/vouchers',{...body,requestId:randomUUID()},201);
 expect(await accountingDetail(original.id)).toMatchObject({counterparty:input.name,otherPartyId:first.id});
 expect(await accountingDetail(future.id)).toMatchObject({counterparty:rename.name,otherPartyId:first.id});
 const directory=(await call('GET','/cashbook/vouchers?otherPartyId='+first.id)).json();
 expect(directory.items.map((r:{id:string})=>r.id)).toEqual([future.id,original.id]);
 const csv=await call('POST','/cashbook/vouchers/export',{scope:'filtered',format:'csv',filters:{otherPartyId:first.id}});
 expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain(rename.name);expect(csv.body).toContain(input.name);
 expect((await call('GET','/cashbook/other-parties',undefined,staff)).statusCode).toBe(403);
 expect((await call('POST','/cashbook/other-parties',input,staff)).statusCode).toBe(403);
 expect((await call('PATCH','/cashbook/other-parties/'+first.id,rename,staff)).statusCode).toBe(403);
});
it('177.6 captures category defaults, filters/exports one accounting value and audits manual-only edits without ledger changes',async()=>{
 const capital=await write('POST','/cashbook/vouchers',{...receipt('1000'),categoryId:'CAPITAL_IN'},201);
 const income=await write('POST','/cashbook/vouchers',{...receipt('100'),categoryId:'OTHER_RECEIPT'},201);
 const expense=await write('POST','/cashbook/vouchers',{...receipt('20'),direction:'expense',categoryId:'RENT'},201);
 const no=await write('POST','/cashbook/vouchers',{...receipt('50'),categoryId:'OTHER_RECEIPT',accounted:false},201);
 for(const id of [income.id,expense.id])expect(await accountingDetail(id)).toMatchObject({accounted:true,accountingVersion:1,canEditAccounting:true});
 expect(await accountingDetail(capital.id)).toMatchObject({accounted:false,canEditAccounting:false});
 expect(await accountingDetail(no.id)).toMatchObject({accounted:false,canEditAccounting:true});
 expect((await call('POST','/cashbook/vouchers',{...receipt('100'),categoryId:'CAPITAL_IN',accounted:true})).statusCode).toBe(422);
 const source=await bookingFixture();
 const deposit=await source.deposit();
 const invoice=await write('POST',source.path+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'250000',expectedVersion:await source.version()});
 const {rows}=await sql<{id:string}>`select id from cashbook_cash_entries where invoice_id=${invoice.id}`.execute(db);
 const automatic=rows[0]!.id;
 const transfer=await write('POST','/cashbook/transfers',{...money('10','Mẫu'),fromAccountId:cash,toAccountId:bank},201);
 const reversal=await write('POST','/cashbook/vouchers/'+no.id+'/void',voidBody('Mẫu'));
 const blocked=[capital.id,no.id,deposit.id,automatic,reversal.id,...transfer.entries!.map(v=>v.id)];
 const before=await ledgerSnapshot();
 const kpi=(await call('GET','/cashbook/vouchers')).json().totals;
 for(const id of blocked){
  const d=await accountingDetail(id);
  expect(d).toMatchObject({accounted:false,canEditAccounting:false});
  expect((await call('PATCH','/cashbook/vouchers/'+id+'/accounting',{requestId:randomUUID(),accounted:true,expectedVersion:d.accountingVersion})).statusCode).toBe(409);
 }
 const path='/cashbook/vouchers/'+income.id+'/accounting',change={requestId:randomUUID(),accounted:false,expectedVersion:1};
 expect((await call('PATCH',path,change,staff)).statusCode).toBe(403);
 expect((await call('PATCH',path,change,admin,'https://invalid.test')).statusCode).toBe(403);
 const result=await write('PATCH',path,change);
 expect(result).toMatchObject({id:income.id,accounted:false,version:2});
 expect(await write('PATCH',path,change)).toEqual(result);
 expect((await call('PATCH',path,{...change,requestId:randomUUID()})).statusCode).toBe(409);
 expect(await ledgerSnapshot()).toEqual(before);
 const audit=await sql<{details:unknown}>`select details from audit_logs where entity_id=${income.id} and action='cashbook.voucher.accounting'`.execute(db);
 expect(audit.rows.map(r=>r.details)).toEqual([{before:{accounted:true,version:1},after:{accounted:false,version:2}}]);
 const list=(await call('GET','/cashbook/vouchers?accounted=false&q='+income.code)).json();
 expect(list.items).toMatchObject([{id:income.id,accounted:false}]);
 expect(list.totals).toEqual(kpi);
 expect((await call('GET','/cashbook/vouchers?accounted=true&q='+income.code)).json().total).toBe(0);
 const csv=await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[income.id],filters:{accounted:false}});
 expect(csv.statusCode,csv.body).toBe(200);expect(csv.body).toContain('Hạch toán KQKD');expect(csv.body.trim()).toMatch(/Không"?$/u);
 const xlsx=await call('POST','/cashbook/vouchers/export',{scope:'filtered',format:'xlsx',filters:{accounted:true,q:expense.code}});
 expect(xlsx.statusCode).toBe(200);const sheet=zipEntry(xlsx.rawPayload,'xl/worksheets/sheet1.xml');
 expect(sheet).toContain('Hạch toán KQKD');expect(sheet).toContain(expense.code);expect(sheet).toContain('<t xml:space="preserve">Có</t>');expect(sheet).not.toContain(income.code);
 expect((await call('POST','/cashbook/vouchers/export',{scope:'selected',format:'csv',ids:[income.id],filters:{accounted:true}})).statusCode).toBe(409);
});
