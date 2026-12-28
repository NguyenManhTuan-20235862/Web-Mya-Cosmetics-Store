import {down as exchangePrintDown,up as exchangePrintUp} from '../../apps/server/migrations/125-exchange-print-revisions.js';
import {down as quickDown,up as quickUp} from '../../apps/server/migrations/124-quick-sales-returns.js';
import {down as exchangeDown,up as exchangeUp} from '../../apps/server/migrations/123-sales-exchanges.js';
import {up as reversalUp,down as reversalDown} from '../../apps/server/migrations/090-customer-debt-reversals.js';
import {up as refundSourcesUp,down as refundSourcesDown} from '../../apps/server/migrations/083-pos-refund-sources.js';
import { up as debtUp, down as debtDown } from '../../apps/server/migrations/071-customer-debt.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='customer_debt151_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,actor:string,warehouse:string,bank:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin:requestOrigin},...(payload&&{payload})});
async function post(url:string,payload:object,status=200) {
  const r=await call('POST',url,payload);
  expect(r.statusCode,r.body).toBe(status);
  return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test')) throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  // New exchange proof views depend on both refund source and historical ledger; unwind them in migration order on the empty schema.
  await db.transaction().execute(async trx=>{await exchangePrintDown(trx);await quickDown(trx);await exchangeDown(trx);await reversalDown(trx);await refundSourcesDown(trx);await debtDown(trx);await debtUp(trx);await refundSourcesUp(trx);await reversalUp(trx);await exchangeUp(trx);await quickUp(trx);await exchangePrintUp(trx);});
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'pos-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'POS104',name:'Kho POS thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201);
  bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201)).id;
  unit=(await db.insertInto('units').values({name:'Thỏi',normalized_name:'thỏi'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'POS-01',barcode:'000001',name:'Son Đỏ %',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-POS-104',name:'Hồ Khánh',primary_phone:'0912345678',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:product,quantityBase:18,unitCost:'2000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const sale=(extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'10000',
  cashTenderVnd:'10000',bankVnd:'0',confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}],...extra});
const funds=async(id:string)=>(await sql<{amount:string}>`select amount_vnd::text as amount from cashbook_cash_entries where invoice_id=${id} order by amount_vnd`.execute(db)).rows.map(r=>r.amount);
const stock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand;


it('collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices',async()=>{
  const first=await post('/pos/checkout',sale({customerId:customer,cashTenderVnd:'0',allowReceivable:true}));
  const second=await post('/pos/checkout',sale({customerId:customer,cashTenderVnd:'4000',allowReceivable:true}));
  const base='/customers/'+customer+'/debt';
  const before=await stock();
  expect((await call('GET',base,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET',base,undefined,'')).statusCode).toBe(401);
  expect((await call('GET',base)).json()).toMatchObject({receivableVnd:'16000',ledgerBalanceVnd:'16000'});
  const input={requestId:randomUUID(),accountId:bank,amountVnd:'12000',confirmed:true,reason:'Thu nợ'};
  expect((await call('POST',base+'/receipts',{...input,amountVnd:'16001'})).statusCode).toBe(409);
  expect((await call('POST',base+'/receipts',input,staff)).statusCode).toBe(403);
  expect((await call('POST',base+'/receipts',input,admin,'https://invalid.test')).statusCode).toBe(403);
  const receipt=await post(base+'/receipts',input,201);
  expect(receipt.allocations).toEqual([{invoiceId:first.id,amountVnd:'10000'},{invoiceId:second.id,amountVnd:'2000'}]);
  expect(await post(base+'/receipts',input,201)).toEqual(receipt);
  expect((await call('GET','/invoices/'+second.id)).json().receivableVnd).toBe('4000');
  expect(await funds(second.id)).toEqual(['4000']);
  expect((await call('GET','/cashbook/vouchers/'+receipt.voucherId)).json()).toMatchObject({sourceKind:'CUSTOMER_DEBT_RECEIPT',sourceId:receipt.receiptId,amountVnd:'12000'});
  const manual=await post(base+'/receipts',{...input,requestId:randomUUID(),amountVnd:'4000',allocations:[{invoiceId:second.id,amountVnd:'1000'}]},201);
  expect(manual.unappliedVnd).toBe('3000');
  expect((await call('GET',base)).json()).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'0',unapplied:[{id:manual.receiptId,remainingVnd:'3000'}]});
  const count=await sql<{n:number}>`select count(*)::int as n from cashbook_cash_entries where customer_debt_receipt_id is not null`.execute(db);
  expect(count.rows[0]!.n).toBe(2);
  await expect(sql`insert into customer_debt_allocations(receipt_id,invoice_id,amount_vnd,actor_id,posted_at)
    values(${manual.receiptId},${second.id},4000,${actor},now())`.execute(db)).rejects.toThrow('exceeds receipt');
  await expect(sql`insert into customer_debt_allocations(receipt_id,invoice_id,amount_vnd,actor_id,posted_at)
    values(${manual.receiptId},${first.id},1,${actor},now())`.execute(db)).rejects.toThrow('exceeds verified invoice debt');
  await expect(sql`update customer_debt_receipts set amount_vnd=1 where id=${manual.receiptId}`.execute(db)).rejects.toThrow('immutable');
  const payload={requestId:randomUUID(),receiptId:manual.receiptId,allocations:[{invoiceId:second.id,amountVnd:'3000'}]};
  expect(await post(base+'/allocations',payload,201)).toMatchObject({unappliedVnd:'0'});
  expect(await post(base+'/allocations',payload,201)).toMatchObject({unappliedVnd:'0'});
  expect(await stock()).toBe(before);
  expect((await call('GET',base)).json()).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'0',unapplied:[]});
  expect((await call('GET','/cashbook/reconciliation')).json().ok).toBe(true);
  expect((await sql<{n:number}>`select count(*)::int as n from cashbook_cash_entries where customer_debt_receipt_id is not null`.execute(db)).rows[0]!.n).toBe(2);
  const adjustment=await post(base+'/adjustments',{requestId:randomUUID(),expectedBalanceVnd:'0',targetBalanceVnd:'100',reason:'Đối chiếu thử',confirmed:true},201);
  expect(adjustment).toMatchObject({amountVnd:'100',balanceVnd:'100'});
  expect((await call('GET',base)).json()).toMatchObject({ledgerBalanceVnd:'100',receivableVnd:'0',openingVerified:false});
  expect(await stock()).toBe(before);
  const off=await createApp({...cfg,LOCAL_POS_FIXTURE:undefined,ENABLED_MODULES:''},db,storage);
  try{await off.init();expect((await off.inject({url:'/api/v1'+base,headers:{cookie:admin}})).statusCode).toBe(404);}
  finally{await off.close();}
});

it('serializes competing collections and protects return offset after receipt allocation',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-CONCURRENT',name:'Khách thử',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  const invoice=await post('/pos/checkout',sale({customerId:other,cashTenderVnd:'0',allowReceivable:true}));
  const path='/customers/'+other+'/debt';
  const input={requestId:randomUUID(),accountId:bank,amountVnd:'6000',reason:'Thử song song',confirmed:true};
  const competing=await Promise.all([call('POST',path+'/receipts',input),call('POST',path+'/receipts',{...input,requestId:randomUUID()})]);
  expect(competing.map(r=>r.statusCode).sort()).toEqual([201,409]);
  expect((await call('GET',path)).json()).toMatchObject({receivableVnd:'4000',ledgerBalanceVnd:'4000'});
  expect((await call('GET','/invoices/'+invoice.id)).json().receivableVnd).toBe('4000');
  const line=(await call('GET','/invoices/'+invoice.id)).json().lines[0].id;
  const returned=await post('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'10000',
    confirmedSellable:true,reason:'Trả hàng thử',lines:[{invoiceLineId:line,quantity:1}]});
  expect(returned).toMatchObject({debtOffsetVnd:'4000',refundDueVnd:'6000'});
  expect((await call('GET','/invoices/'+invoice.id)).json().receivableVnd).toBe('0');
  expect((await call('GET',path)).json()).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'-6000'});
  const refundPath='/sales-returns/'+returned.id;
  const options=(await call('GET',refundPath+'/refund-options')).json();
  expect(options.receipts).toEqual([expect.objectContaining({maxVnd:'6000',method:'BANK'})]);
  const cash=options.funds.find((f:{kind:string})=>f.kind==='CASH').id;
  const refund={requestId:randomUUID(),receiptId:options.receipts[0].receiptId,accountId:cash,amountVnd:'6000',reason:'Hoan thuc te',confirmedDisbursed:true};
  await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:cash,direction:'receipt',amountVnd:'6000',confirmed:true,note:'Fixture',counterparty:'Fixture'},201);
  const paid=await post(refundPath+'/refunds',refund);
  expect(await post(refundPath+'/refunds',refund)).toEqual(paid);
  expect((await call('GET',path)).json()).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'0'});
  expect((await call('GET','/cashbook/reconciliation')).json().ok).toBe(true);

  await expect(db.transaction().execute(debtDown)).rejects.toThrow('Customer debt history exists');
  await expect(sql`insert into customer_debt_receipts(customer_id,account_id,amount_vnd,actor_id,posted_at,reason)
    values(${other},${bank},1,${actor},now(),'missing PT')`.execute(db)).rejects.toThrow('requires matching cashbook entry');
});

it('preserves signed running history before the visible date range, and lets inactive customers pay existing debt',async()=>{
  const other=(await db.insertInto('customers').values({code:'KH-HISTORY',name:'Khách lịch sử',created_by:actor})
    .returning('id').executeTakeFirstOrThrow()).id;
  const invoice=await post('/pos/checkout',sale({customerId:other,cashTenderVnd:'12000',allowReceivable:true,expectedTotalVnd:'20000',
    lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000'}]}));
  // Shift only synthetic fixture invoice and its original sale receipt before the visible period.
  await sql`update sales_pos_invoices set completed_at='2025-01-01T00:00:00Z' where id=${invoice.id}`.execute(db);
  await sql`update cashbook_cash_entries set posted_at='2025-01-01T00:00:00Z' where invoice_id=${invoice.id}`.execute(db);
  const line=(await call('GET','/invoices/'+invoice.id)).json().lines[0].id;
  const returned=await post('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'10000',
    confirmedSellable:true,reason:'Trả một phần',lines:[{invoiceLineId:line,quantity:1}]});
  expect(returned).toMatchObject({debtOffsetVnd:'8000',refundDueVnd:'2000'});
  const options=(await call('GET','/sales-returns/'+returned.id+'/refund-options')).json();
  await post('/sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:options.receipts[0].receiptId,
    amountVnd:'2000',reason:'Hoàn thử',confirmedDisbursed:true});
  const path='/customers/'+other+'/debt';
  const history=(await call('GET',path)).json().history;
  expect(history.map((r:{amountVnd:string;balanceVnd:string})=>[r.amountVnd,r.balanceVnd])).toEqual([
    ['20000','20000'],['-12000','8000'],['-10000','-2000'],['2000','0']]);
  const filtered=(await call('GET',path+'?from=2025-01-02')).json().history;
  expect(filtered.map((r:{balanceVnd:string})=>r.balanceVnd)).toEqual(['-2000','0']);
  await post('/pos/checkout',sale({customerId:other,cashTenderVnd:'9000',allowReceivable:true}));
  await db.updateTable('customers').set({active:false}).where('id','=',other).execute();
  expect((await call('POST','/pos/checkout',sale({customerId:other}))).statusCode).toBe(409);
  expect(await post(path+'/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'1000',reason:'Thu khách ngừng hoạt động',confirmed:true},201))
    .toMatchObject({amountVnd:'1000',unappliedVnd:'0'});
  expect((await call('GET',path)).json()).toMatchObject({receivableVnd:'0',ledgerBalanceVnd:'0'});
});
