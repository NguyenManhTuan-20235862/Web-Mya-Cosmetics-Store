import { createHash,randomUUID } from 'node:crypto';
import { afterAll,beforeAll,expect,it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { makeDb,sql } from '../../apps/server/src/platform/db.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const origin='http://localhost:5173';
const schema='cash166_'+randomUUID().replaceAll('-','');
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

const list=async(query='')=>{
  const r=await call('GET','/cashbook/vouchers'+query);
  expect(r.statusCode,r.body).toBe(200);
  return r.json();
};
const voucher=(amount:string,direction:'receipt'|'expense'='receipt',accountId=cash)=>({...receipt(amount),direction,accountId});
async function postVoucher(amount:string,direction:'receipt'|'expense'='receipt',accountId=cash){
  return write('POST','/cashbook/vouchers',voucher(amount,direction,accountId),201);
}
async function historical(id:string,date:string){
  // Construct actual vouchers via HTTP; relocate their synthetic business timestamp
  // only inside this disposable test schema to test Vietnam period boundaries.
  await sql`update cashbook_cash_entries set posted_at=${date}::timestamptz where id=${id}`.execute(db);
}
async function counts(){
  return (await sql<{entries:number;operations:number;audit:number}> `select
    (select count(*)::int from cashbook_cash_entries) entries,
    (select count(*)::int from cashbook_operations) operations,
    (select count(*)::int from audit_logs) audit`.execute(db)).rows[0]!;
}
it('166.2 CASH-003/004: reconciles signed expense and opening/closing at Vietnam midnight',async()=>{
  const receive=await postVoucher('9907000'),expense=await postVoucher('9907000','expense');
  expect(receive).toMatchObject({amountVnd:'9907000',accountId:cash,code:expect.stringMatching(/^PT\d+$/)});
  expect(expense).toMatchObject({amountVnd:'-9907000',accountId:cash,code:expect.stringMatching(/^PC\d+$/)});
  await historical(receive.id,'2000-01-01T00:00:00+07:00');
  await historical(expense.id,'2000-01-01T23:59:59+07:00');
  const dayOne=await list('?accountId='+cash+'&from=2000-01-01&to=2000-01-01');
  // The API expresses paidVnd as outflow magnitude; the signed source is negative.
  expect(dayOne.totals).toEqual({openingVnd:'0',receivedVnd:'9907000',paidVnd:'9907000',balanceVnd:'0'});
  expect(dayOne.items.map((r:Reply)=>r.amountVnd)).toEqual(['-9907000','9907000']);
  expect(BigInt(dayOne.totals.openingVnd)+BigInt(dayOne.totals.receivedVnd)-BigInt(dayOne.totals.paidVnd)).toBe(0n);
  const prior=await postVoucher('500000');
  const later=await postVoucher('100000','expense');
  await historical(prior.id,'2000-01-01T23:59:59.900+07:00');
  await historical(later.id,'2000-01-02T00:00:00+07:00');
  // A future receipt within this fixture history must not enter the selected period.
  const future=await postVoucher('700');
  await historical(future.id,'2000-01-03T00:00:00+07:00');
  const dayTwo=await list('?accountId='+cash+'&from=2000-01-02&to=2000-01-02');
  expect(dayTwo.totals).toEqual({openingVnd:'500000',receivedVnd:'0',paidVnd:'100000',balanceVnd:'400000'});
  expect(dayTwo.items).toMatchObject([{id:later.id,amountVnd:'-100000'}]);
  expect((await list('?from=2000-01-02&to=2000-01-02')).totals).toEqual(dayTwo.totals);
});
it('166.2 CASH-002/015/016/054: aggregate is not a fund; actual manual receipts/expenses and transfer do not touch stock',async()=>{
  const tag=randomUUID().slice(0,8).toUpperCase();
  const unit=await write('POST','/units',{name:'Thoi '+tag},201);
  const category=await write('POST','/catalog-settings/categories',{name:'Nhom '+tag},201);
  const product=await write('POST','/products',{sku:tag,name:'Hang '+tag,categoryId:category.id,baseUnitId:unit.id,salePriceVnd:350000},201);
  const inbound=await write('POST','/purchase-receipts',{supplier:'Fixture',lines:[{productId:product.id,quantity:3,unitPriceMinor:'100'}]},201);
  await write('POST','/purchase-receipts/'+inbound.id+'/complete',{});
  const stock=async()=>({catalog:(await call('GET','/product-catalog?q='+tag)).json().items[0].skus[0].onHand,
    movements:(await sql<{n:number}>`select count(*)::int n from stock_movements`.execute(db)).rows[0]!.n});
  const initialStock=await stock();
  expect(initialStock.catalog).toBe(3);
  const cashBefore=BigInt(await balance(cash)),bankBefore=BigInt(await balance(bank));
  // Bring the two real accounts to precisely 10m and 5m.
  expect(cashBefore).toBeLessThan(10000000n);expect(bankBefore).toBeLessThan(5000000n);
  await postVoucher(String(10000000n-cashBefore));await postVoucher(String(5000000n-bankBefore),'receipt',bank);
  const all=await list();
  expect(all.totals.balanceVnd).toBe('15000000');
  expect((await list('?accountId='+cash)).totals.balanceVnd).toBe('10000000');
  expect((await list('?accountId='+bank)).totals.balanceVnd).toBe('5000000');
  expect(all.funds.map((f:{id:string})=>f.id).sort()).toEqual([cash,bank].sort());
  const before=await counts();
  for(const accountId of [undefined,randomUUID(),'ALL']){
    const r=await call('POST','/cashbook/vouchers',{...voucher('100000'),accountId});
    expect(r.statusCode).toBe(accountId&&accountId!=='ALL'?409:422);
  }
  expect(await counts()).toEqual(before);
  const received=await postVoucher('100000');
  expect(await balance(cash)).toBe('10100000');
  expect((await call('GET','/cashbook/vouchers/'+received.id)).json()).toMatchObject({accountId:cash,amountVnd:'100000',sourceKind:'MANUAL'});
  expect((await list('?q='+received.code)).items).toHaveLength(1);
  const paid=await postVoucher('100000','expense');
  expect(await balance(cash)).toBe('10000000');
  expect((await call('GET','/cashbook/vouchers/'+paid.id)).json()).toMatchObject({accountId:cash,amountVnd:'-100000',sourceKind:'MANUAL'});
  expect((await list('?q='+paid.code)).items).toHaveLength(1);
  const transfer=await write('POST','/cashbook/transfers',{...money('3000000','Fixture transfer'),fromAccountId:cash,toAccountId:bank},201);
  expect(transfer.entries?.map(e=>e.amountVnd)).toEqual(['-3000000','3000000']);
  expect(await balance(cash)).toBe('7000000');expect(await balance(bank)).toBe('8000000');
  const total=await list();
  expect(total.totals).toEqual({...all.totals,receivedVnd:String(BigInt(all.totals.receivedVnd)+100000n),paidVnd:String(BigInt(all.totals.paidVnd)+100000n)});
  expect(await stock()).toEqual(initialStock);
});
it('166.2 CASH-017/018/019/020/044/045/047/055: rejects invalid money and fund, duplicate custom code, same fund, edits and reasonless void atomically',async()=>{
  const first=await postVoucher('1');
  const before=await counts(),start=await balance(cash);
  const base=voucher('100000');
  expect((await call('POST','/cashbook/vouchers',base,staff)).statusCode).toBe(403);
  // The code is immutable and server-generated per ADR 0009; requesting an existing PT is rejected.
  for(const bad of [{...base,amountVnd:'0'},{...base,amountVnd:'-1'},{...base,accountId:undefined},
    {...base,accountId:'BANK'},{...base,code:first.code},{...base,method:'WALLET'}])
    expect((await call('POST','/cashbook/vouchers',bad)).statusCode).toBe(422);
  const short=await call('POST','/cashbook/vouchers',voucher(String(BigInt(start)+1n),'expense'));
  expect(short.statusCode).toBe(409);expect(short.json().code).toBe('CASH_BALANCE_INSUFFICIENT');
  expect((await call('POST','/cashbook/transfers',{...money('10','Fixture same fund'),fromAccountId:cash,toAccountId:cash})).statusCode).toBe(422);
  expect((await call('POST','/cashbook/accounts',{requestId:randomUUID(),kind:'WALLET',name:'Not supported',note:''})).statusCode).toBe(422);
  expect((await call('PATCH','/cashbook/vouchers/'+first.id,{amountVnd:'2000'})).statusCode).toBe(404);
  for(const reason of ['', '  '])
    expect((await call('POST','/cashbook/vouchers/'+first.id+'/void',voidBody(reason))).statusCode).toBe(422);
  expect(await counts()).toEqual(before);
  expect(await balance(cash)).toBe(start);
  expect((await call('GET','/cashbook/vouchers/'+first.id)).json()).toMatchObject({code:first.code,amountVnd:'1',cancelled:false});
  const command=voucher('100');
  const [one,replay,two]=await Promise.all([write('POST','/cashbook/vouchers',command,201),
    write('POST','/cashbook/vouchers',command,201),postVoucher('100')]);
  expect(one).toEqual(replay);expect(one.code).not.toBe(two.code);
  expect(await balance(cash)).toBe(String(BigInt(start)+200n));
  expect((await counts()).entries-before.entries).toBe(2);
});
it('166.2 CASH-008/010/026: system category history survives disable request and unfiltered pages keep full totals',async()=>{
  const item=await postVoucher('150');
  const expense=await postVoucher('51','expense');
  const before=await counts();
  const blocked=await call('POST','/cashbook/categories/OTHER_RECEIPT/disable',{requestId:randomUUID(),confirmed:true});
  expect(blocked.statusCode).toBe(409);expect(blocked.json().code).toBe('CASH_CATEGORY_BLOCKED');
  expect(await counts()).toEqual(before);
  expect((await call('GET','/cashbook/categories')).json().items).toContainEqual(expect.objectContaining({id:'OTHER_RECEIPT',system:true,active:true}));
  expect((await call('GET','/cashbook/vouchers/'+item.id)).json()).toMatchObject({categoryId:'OTHER_RECEIPT',amountVnd:'150'});
  const a=await list(),receiptOnly=await list('?direction=receipt'),expenseOnly=await list('?direction=expense');
  expect(a.total).toBe(receiptOnly.total+expenseOnly.total);
  const chosen=await list('?categories=OTHER_RECEIPT');
  expect(chosen.items).toContainEqual(expect.objectContaining({id:item.id}));
  expect(chosen.items).not.toContainEqual(expect.objectContaining({id:expense.id}));
  expect(chosen.totals).toEqual(a.totals);
  expect((await list('?q='+item.code)).items).toMatchObject([{id:item.id}]);
  expect((await list('?q='+expense.code)).items).toMatchObject([{id:expense.id}]);
  const toCreate=51-a.total;
  expect(toCreate).toBeGreaterThan(0);
  for(let i=0;i<toCreate;i++)await postVoucher('1');
  const [p1,p2,p3]=await Promise.all([list(),list('?page=2'),list('?page=3')]);
  expect([p1.items.length,p2.items.length,p3.items.length]).toEqual([20,20,11]);
  const allRows=[...p1.items,...p2.items,...p3.items] as Reply[];
  expect(new Set(allRows.map(r=>r.id)).size).toBe(51);
  const sums=allRows.reduce((a,r)=>{
    const amount=BigInt(r.amountVnd);return {received:a.received+(amount>0n?amount:0n),paid:a.paid+(amount<0n?-amount:0n)};
  },{received:0n,paid:0n});
  expect(p1.filteredTotals).toEqual({receivedVnd:String(sums.received),paidVnd:String(sums.paid),netVnd:String(sums.received-sums.paid)});
  for(const p of [p1,p2,p3]){
    expect(p.pageSize).toBe(20);expect(p.total).toBe(51);
    expect(p.totals).toEqual(p1.totals);expect(p.filteredTotals).toEqual(p1.filteredTotals);
  }
  expect((await list('?direction=receipt')).totals).toEqual(p1.totals);
});