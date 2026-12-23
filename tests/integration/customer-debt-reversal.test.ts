import {up as reversalUp,down as reversalDown} from '../../apps/server/migrations/090-customer-debt-reversals.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='customer_debt_rev090_'+randomUUID().replaceAll('-','');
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
  await db.transaction().execute(async trx=>{await reversalDown(trx);await reversalUp(trx);});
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
const stock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',product).executeTakeFirstOrThrow()).on_hand;



it('voids a manually collected receipt exactly once, reverses original allocations and unapplied credit, and protects funds and returns',async()=>{
  const first=await post('/pos/checkout',sale({customerId:customer,cashTenderVnd:'0',allowReceivable:true}));
  const second=await post('/pos/checkout',sale({customerId:customer,cashTenderVnd:'0',allowReceivable:true}));
  const base='/customers/'+customer+'/debt';
  const receipt=await post(base+'/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'15000',confirmed:true,reason:'Collection fixture',
    allocations:[{invoiceId:first.id,amountVnd:'5000'},{invoiceId:second.id,amountVnd:'6000'}]},201);
  expect(receipt.unappliedVnd).toBe('4000');
  const oldStock=await stock();
  const summary=async()=> (await call('GET',base)).json();
  expect(await summary()).toMatchObject({ledgerBalanceVnd:'5000',receivableVnd:'5000',unapplied:[{id:receipt.receiptId,remainingVnd:'4000'}]});
  await expect(sql`insert into customer_debt_receipt_reversals(receipt_id,actor_id,posted_at,reason)
    values(${receipt.receiptId},${actor},now(),'Missing counterpart')`.execute(db)).rejects.toThrow('cash counterpart required');
  await expect(sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,
    reverses_id,account_name_snapshot,note) values(${bank},'PC-FORGE',-15000,${actor},now(),'REVERSAL',${receipt.voucherId},'Fixture','Forge')`.execute(db))
    .rejects.toThrow('requires linked reversal');
  const payload={requestId:randomUUID(),confirmed:true,reason:'Reverse collection'};
  const endpoint='/cashbook/vouchers/'+receipt.voucherId+'/void';
  expect((await call('POST',endpoint,payload,staff)).statusCode).toBe(403);
  expect((await call('POST',endpoint,payload,'')).statusCode).toBe(401);
  expect((await call('POST',endpoint,payload,admin,'https://invalid.example')).statusCode).toBe(403);
  await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:bank,amountVnd:'1000',direction:'expense',confirmed:true,note:'Test expense',counterparty:'Fixture'},201);
  expect((await call('POST',endpoint,payload)).json().code).toBe('CASH_BALANCE_INSUFFICIENT');
  expect(await summary()).toMatchObject({ledgerBalanceVnd:'5000',receivableVnd:'5000'});
  expect((await sql`select id from customer_debt_receipt_reversals`.execute(db)).rows).toHaveLength(0);
  await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:bank,amountVnd:'1000',direction:'receipt',confirmed:true,note:'Test restoration',counterparty:'Fixture'},201);
  const [a,b]=await Promise.all([post(endpoint,payload),post(endpoint,payload)]);
  expect(a).toEqual(b);expect(a.amountVnd).toBe('-15000');
  expect((await call('POST',endpoint,{...payload,requestId:randomUUID()})).json().code).toBe('CASH_ALREADY_VOID');
  expect((await call('POST',endpoint,{...payload,reason:'Mismatched'})).json().code).toBe('CASH_REQUEST_CONFLICT');
  expect(await summary()).toMatchObject({ledgerBalanceVnd:'20000',receivableVnd:'20000',unapplied:[],
    invoices:expect.arrayContaining([{invoiceId:first.id,code:first.code,postedAt:expect.any(String),remainingVnd:'10000'},{invoiceId:second.id,code:second.code,postedAt:expect.any(String),remainingVnd:'10000'}]),
    history:expect.arrayContaining([expect.objectContaining({kind:'DEBT_RECEIPT',amountVnd:'-15000'}),expect.objectContaining({kind:'DEBT_RECEIPT_REVERSAL',amountVnd:'15000'})])});
  expect((await call('GET','/invoices/'+first.id)).json().receivableVnd).toBe('10000');
  expect((await call('GET','/cashbook/vouchers/'+receipt.voucherId)).json()).toMatchObject({cancelled:true,amountVnd:'15000'});
  expect((await call('GET','/cashbook/vouchers/'+a.id)).json()).toMatchObject({sourceKind:'REVERSAL',sourceId:receipt.voucherId,amountVnd:'-15000'});
  expect((await sql`select id from customer_debt_allocations where receipt_id=${receipt.receiptId}`.execute(db)).rows).toHaveLength(2);
  await expect(sql`insert into customer_debt_allocations(receipt_id,invoice_id,amount_vnd,actor_id,posted_at)
    values(${receipt.receiptId},${first.id},1,${actor},now())`.execute(db)).rejects.toThrow('Customer receipt has been reversed');
  await expect(sql`update customer_debt_receipt_reversals set reason='changed' where receipt_id=${receipt.receiptId}`.execute(db)).rejects.toThrow('immutable');
  expect((await call('GET','/cashbook/reconciliation')).json().ok).toBe(true);
  expect(await stock()).toBe(oldStock);
  expect((await sql`select invoice_id from sales_pos_refund_sources where receipt_id=${receipt.voucherId}`.execute(db)).rows).toHaveLength(0);
  const newReceipt=await post(base+'/receipts',{requestId:randomUUID(),accountId:bank,amountVnd:'3000',confirmed:true,reason:'New collection'},201);
  const line=(await call('GET','/invoices/'+first.id)).json().lines[0].id;
  const returned=await post('/sales-returns',{invoiceId:first.id,requestId:randomUUID(),expectedValueVnd:'10000',
    confirmedSellable:true,reason:'Return fixture',lines:[{invoiceLineId:line,quantity:1}]});
  expect(returned).toMatchObject({debtOffsetVnd:'7000',refundDueVnd:'3000'});
  expect((await call('POST','/cashbook/vouchers/'+newReceipt.voucherId+'/void',{...payload,requestId:randomUUID()})).json().code)
    .toBe('CUSTOMER_DEBT_RETURN_DEPENDENCY');
  await expect(db.transaction().execute(reversalDown)).rejects.toThrow('Customer reversal history exists');
});
