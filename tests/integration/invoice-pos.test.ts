import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {confirmLocalPos,confirmLocalPosReturn} from '../../apps/server/src/modules/sales/pos-source.js';
import {calculateReturn,posReturnSource} from '../../apps/server/src/modules/sales/return-source.js';
import {receiveSalesReturn,receiveSalesReturnInput} from '../../apps/server/src/modules/sales/return-post.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {salesSummary} from '../../apps/server/src/modules/dashboard/revenue.js';
import {salesChart} from '../../apps/server/src/modules/dashboard/chart.js';
import {readPosLedgerSources} from '../../apps/server/src/modules/inventory/pos-ledger-source.js';
import {down as rollbackReturnPostings} from '../../apps/server/migrations/058-sales-return-postings.js';
import {down as rollbackReturnDisbursements} from '../../apps/server/migrations/059-sales-return-disbursements.js';
import {down as rollbackReports} from '../../apps/server/migrations/064-daily-report-permissions.js';
import {down as rollback} from '../../apps/server/migrations/054-pos-debt-print.js';

const schema='pos104_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,actor:string,warehouse:string,bank:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;else staffId=id;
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

it('reads completed legacy sales returns by literal product and Vietnam day without leaking contacts',async()=>{
  const old=await confirmLocalPos(db,{environment:'test',actor:{id:actor,role:'ADMIN'}},{
    requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'10000',lines:[{productId:product,unitId:unit,quantity:1}]});
  const original=(await call('GET','/invoices/'+old.id)).json().lines[0];
  const returned=await confirmLocalPosReturn(db,{environment:'test',actor:{id:actor,role:'ADMIN'}},{
    requestId:randomUUID(),invoiceId:old.id,refundedCashVnd:'10000',reason:'Hàng nguyên vẹn',
    lines:[{invoiceLineId:original.id,quantity:1}]});
  await sql`update sales_pos_returns set completed_at='2026-12-01T17:00:00Z' where id=${returned.id}`.execute(db);
  const list=(url:string)=>call('GET','/sales-returns'+url);
  const filtered=await list('?from=2026-12-02&to=2026-12-02&product=son%20do%20%25&pageSize=10');
  expect(filtered.headers['cache-control']).toBe('no-store');
  expect(filtered.json()).toMatchObject({total:1,items:[{id:returned.id,invoiceCode:old.code,paidRefundVnd:'10000'}]});
  expect((await list('?to=2026-12-01')).json().total).toBe(0);
  expect((await list('?from=2026-12-02&to=2026-12-01')).statusCode).toBe(422);
  expect((await list('?pageSize=5')).statusCode).toBe(422);
  expect((await list('?invoiceCode='+old.code+'&page=2&pageSize=10')).json()).toMatchObject({total:1,items:[]});
  expect((await list('?customer=0912345678')).json().total).toBe(0);
  expect((await call('GET','/sales-returns/'+returned.id,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/sales-returns',undefined,'')).statusCode).toBe(401);
  expect((await list('/'+randomUUID())).statusCode).toBe(404);
  const detail=await list('/'+returned.id);
  expect(detail.body).not.toMatch(/primaryPhone|address|unitCost|0912345678/iu);
  expect(detail.json()).toMatchObject({reason:'Hàng nguyên vẹn',lines:[{invoiceLineId:original.id,name:'Son Đỏ %'}],
    payments:[{method:'CASH',amountVnd:'10000'}]});
});

it('gates invoice, picker and checkout on Admin and the isolated fixture',async()=>{
  expect((await call('GET','/invoices',undefined,'')).statusCode).toBe(401);
  for(const url of ['/invoices','/invoices/'+randomUUID(),'/pos/options','/pos/customers?q=Ho','/pos/items?warehouseId='+warehouse])
    expect((await call('GET',url,undefined,staff)).statusCode).toBe(403);
  expect((await call('POST','/pos/checkout',sale(),staff)).statusCode).toBe(403);
  expect((await call('POST','/pos/checkout',sale(),admin,'https://elsewhere.invalid')).statusCode).toBe(403);
  expect((await call('GET','/invoices')).headers['cache-control']).toContain('no-store');
  const off=await createApp({...cfg,NODE_ENV:'production',ENABLED_MODULES:''},db,storage);
  try{
    await off.init();
    expect((await off.inject({url:'/api/v1/invoices',headers:{cookie:admin}})).statusCode).toBe(404);
    expect((await off.inject({method:'POST',url:'/api/v1/pos/checkout',headers:{cookie:admin,origin},payload:sale()})).statusCode).toBe(404);
  }finally{await off.close();}
});
it('searches literal barcode and Vietnamese names without returning contact details',async()=>{
  const find=(q:string)=>call('GET','/pos/items?warehouseId='+warehouse+'&q='+encodeURIComponent(q));
  expect((await find('son do')).json().items).toHaveLength(1);
  expect((await find('%')).json().items).toHaveLength(1);
  expect((await find('000001')).json().items).toHaveLength(1);
  expect((await call('GET','/pos/customers?q=ho%20khanh')).json().items).toEqual([{id:customer,code:'KH-POS-104',name:'Hồ Khánh'}]);
  expect((await call('GET','/pos/customers?q=0912345678')).json().items).toEqual([]);
});
it('deduplicates split tender, gives change only on cash and traces stock to the invoice',async()=>{
  const before=await stock();
  const request=sale({customerId:customer,bankAccountId:bank,bankVnd:'4000',cashTenderVnd:'8000'});
  const [one,two]=await Promise.all([post('/pos/checkout',request),post('/pos/checkout',request)]);
  expect(one).toEqual(two);
  expect(one.changeVnd).toBe('2000');
  expect(await funds(one.id)).toEqual(['4000','6000']);
  expect(await stock()).toBe(before-1);
  expect((await call('POST','/pos/checkout',{...request,cashTenderVnd:'8100'})).json().code).toBe('POS_REPLAY_MISMATCH');
  expect((await call('GET','/cashbook/reconciliation')).json()).toMatchObject({ok:true,checks:{brokenInvoices:0}});
  const evidence=(await sql<{id:string}>`select id from stock_movements where document_id=${one.id}`.execute(db)).rows;
  expect((await readPosLedgerSources(db,evidence.map(r=>r.id))).get(evidence[0]!.id)).toMatchObject({code:one.code,voucherCode:null});
});
it('records only confirmed invoice receivable, with no synthetic cash receipt',async()=>{
  const before=await stock();
  expect((await call('POST','/pos/checkout',sale({cashTenderVnd:'4000',allowReceivable:true}))).json().code).toBe('POS_PAYMENT_SHORT');
  expect((await call('POST','/pos/checkout',sale({cashTenderVnd:'4000',customerId:customer}))).json().code).toBe('POS_PAYMENT_SHORT');
  expect(await stock()).toBe(before);
  const debt=await post('/pos/checkout',sale({cashTenderVnd:'4000',allowReceivable:true,customerId:customer}));
  expect(await funds(debt.id)).toEqual(['4000']);
  expect((await call('GET','/invoices/'+debt.id)).json()).toMatchObject({customerId:customer,receivableVnd:'6000'});
  expect((await call('GET','/invoices?code='+debt.code)).json().items[0]).toMatchObject({id:debt.id,receivableVnd:'6000'});
  expect((await call('GET','/cashbook/reconciliation')).json().checks.brokenInvoices).toBe(0);
  await expect(db.transaction().execute(trx=>rollback(trx as unknown as Parameters<typeof rollback>[0])))
    .rejects.toThrow('POS debt or print history must be preserved');
});
it('keeps store and sale snapshots, while date filtering uses Vietnam midnight',async()=>{
  const invoice=await post('/pos/checkout',sale({customerId:customer}));
  const initial=(await call('GET','/invoices/'+invoice.id)).json();
  expect(initial.store.name).toBeTruthy();
  await db.updateTable('store_profile').set({name:'Mya đã đổi tên'}).execute();
  await db.updateTable('customers').set({name:'Khách đã đổi'}).where('id','=',customer).execute();
  await db.updateTable('products').set({name:'SKU đổi tên'}).where('id','=',product).execute();
  const stored=(await call('GET','/invoices/'+invoice.id)).json();
  expect(stored).toEqual(initial);
  expect(JSON.stringify(stored)).not.toContain('0912345678');
  await sql`update sales_pos_invoices set completed_at='2026-12-20T17:00:00Z' where id=${invoice.id}`.execute(db);
  const find=(day:string)=>call('GET','/invoices?customer=ho%20khanh&product=son%20do&code='+invoice.code+'&from='+day+'&to='+day);
  expect((await find('2026-12-20')).json().total).toBe(0);
  expect((await find('2026-12-21')).json().total).toBe(1);
  expect((await call('GET','/invoices?code=%25')).json().total).toBe(0);
  expect((await call('GET','/invoices?from=2026-12-21&to=2026-12-20')).statusCode).toBe(422);
  expect((await call('GET','/invoices/'+randomUUID())).statusCode).toBe(404);
});
it('rolls back stock and all receipts after a bank posting failure, then safely retries',async()=>{
  const before=await stock();
  const request=sale({bankAccountId:bank,bankVnd:'4000',cashTenderVnd:'6000'});
  await sql`create function break_pos_bank() returns trigger language plpgsql as $$
    begin if new.invoice_id is not null and new.amount_vnd=4000 then raise exception 'fixture bank failure'; end if; return new; end $$;
    create trigger break_pos_bank before insert on cashbook_cash_entries for each row execute function break_pos_bank()`.execute(db);
  try{
    expect((await call('POST','/pos/checkout',request)).statusCode).toBe(500);
    expect(await stock()).toBe(before);
    expect((await sql`select id from sales_pos_invoices where request_id=${request.requestId}`.execute(db)).rows).toHaveLength(0);
  }finally{await sql`drop trigger break_pos_bank on cashbook_cash_entries; drop function break_pos_bank()`.execute(db);}
  expect(await funds((await post('/pos/checkout',request)).id)).toEqual(['4000','6000']);
});
it('uses the selected active price list, snapshots its name and does not reuse an expired list',async()=>{
  const {id:listId}=await db.insertInto('sale_price_lists').values({name:'Bảng thử 104',active:true,created_by:actor,created_at:new Date(),
    starts_at:new Date(Date.now()-60000),ends_at:new Date(Date.now()+60000)})
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('sale_price_overrides').values({price_list_id:listId,product_id:product,unit_id:unit,price_vnd:'8000'}).execute();
  const chosen=sale({priceListId:listId,expectedTotalVnd:'8000',cashTenderVnd:'0',bankVnd:'8000',bankAccountId:bank,
    lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'8000'}]});
  const saved=await post('/pos/checkout',chosen);
  expect(await funds(saved.id)).toEqual(['8000']);
  await db.updateTable('sale_price_lists').set({name:'Bảng đổi tên',active:false}).where('id','=',listId).execute();
  expect((await call('GET','/invoices/'+saved.id)).json().priceListName).toBe('Bảng thử 104');
  expect((await call('POST','/pos/checkout',{...chosen,requestId:randomUUID()})).json().code).toBe('POS_PRICE_LIST_UNAVAILABLE');
  expect(await post('/pos/checkout',chosen)).toEqual(saved);
});

it('paginates invoices with identical timestamps without duplicates',async()=>{
  await sql`insert into sales_pos_invoices(warehouse_id,created_by,request_id,input_hash,code,total_vnd,completed_at,cash_account_id)
    select ${warehouse},${actor},gen_random_uuid(),'pagination','HD-PAGE-'||s,0,'2026-11-01T01:00:00Z',null
    from generate_series(1,25) s`.execute(db);
  const query='/invoices?code=HD-PAGE-&pageSize=10&from=2026-11-01&to=2026-11-01';
  const [one,two,three]=await Promise.all([1,2,3].map(async p=>(await call('GET',query+'&page='+p)).json()));
  expect([one.total,two.total,three.total]).toEqual([25,25,25]);
  const ids=[...one.items,...two.items,...three.items].map((row:{id:string})=>row.id);
  expect(ids).toHaveLength(25);expect(new Set(ids).size).toBe(25);
});

it('requires the selected conversion factor and rolls back stale checkout before posting',async()=>{
  const box=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  await sql`insert into product_units(product_id,unit_id,factor,sale_price_vnd,active,direct_sale)
    values (${product},${box},2,10000,true,true)`.execute(db);
  const picked=(await call('GET','/pos/items?warehouseId='+warehouse)).json().items.find((x:{unitId:string})=>x.unitId===box);
  expect(picked.factor).toBe(2);
  const before=await stock();
  const line={productId:product,unitId:box,quantity:1,expectedUnitPriceVnd:picked.unitPriceVnd};
  expect((await call('POST','/pos/checkout',sale({lines:[line]}))).statusCode).toBe(422);
  await sql`update product_units set factor=6 where product_id=${product} and unit_id=${box} and not used`.execute(db);
  const request=sale({lines:[{...line,expectedFactor:picked.factor}]});
  const stale=await call('POST','/pos/checkout',request);
  expect(stale.statusCode).toBe(409);
  expect(stale.json().code).toBe('POS_FACTOR_CHANGED');
  expect(await stock()).toBe(before);
  expect((await sql`select id from sales_pos_invoices where request_id=${request.requestId}`.execute(db)).rows).toHaveLength(0);
  const valid=await post('/pos/checkout',sale({lines:[{...line,expectedFactor:6}]}));
  expect(await funds(valid.id)).toEqual(['10000']);
  expect(await stock()).toBe(before-6);
});

it('hides ledger links when the receipt amount matches but its account does not',async()=>{
  const invoice=await post('/pos/checkout',sale());
  const movement=(await sql<{id:string}>`select id from stock_movements where document_id=${invoice.id}`.execute(db)).rows[0]!.id;
  const source=async()=> (await readPosLedgerSources(db,[movement])).get(movement);
  expect(await source()).toMatchObject({code:invoice.code,voucherCode:expect.any(String)});
  const original=(await sql<{account_id:string}>`select account_id from cashbook_cash_entries where invoice_id=${invoice.id}`.execute(db)).rows[0]!;
  try {
    await sql`update cashbook_cash_entries set account_id=${bank} where invoice_id=${invoice.id}`.execute(db);
    expect((await call('GET','/cashbook/reconciliation')).json().checks.brokenInvoices).toBe(1);
    expect(await source()).toBeUndefined();
  } finally {
    await sql`update cashbook_cash_entries set account_id=${original.account_id} where invoice_id=${invoice.id}`.execute(db);
  }
  expect((await call('GET','/cashbook/reconciliation')).json().checks.brokenInvoices).toBe(0);
});

it('blocks changed price, inactive customers and over-selling before finalizing',async()=>{
  const before=await stock();
  await db.updateTable('products').set({sale_price_vnd:'12000'}).where('id','=',product).execute();
  expect((await call('POST','/pos/checkout',sale())).json().code).toBe('POS_PRICE_CHANGED');
  await db.updateTable('customers').set({active:false}).where('id','=',customer).execute();
  expect((await call('POST','/pos/checkout',sale({customerId:customer}))).json().code).toBe('BOOKING_CUSTOMER_UNAVAILABLE');
  const r=await call('POST','/pos/checkout',sale({expectedTotalVnd:'1200000',cashTenderVnd:'1200000',
    lines:[{productId:product,unitId:unit,quantity:100,expectedFactor:1,expectedUnitPriceVnd:'12000'}]}));
  expect(r.statusCode).toBe(409);
  expect(await stock()).toBe(before);
});

it('offers only posted direct POS lines with immutable quantities and rejects unrelated sources',async()=>{
  await db.updateTable('products').set({sale_price_vnd:'10000'}).where('id','=',product).execute();
  const invoice=await post('/pos/checkout',sale());
  const found=await call('GET','/invoices/'+invoice.id+'/sales-return-options');
  expect(found.statusCode,found.body).toBe(200);
  expect(found.json()).toMatchObject({invoiceCode:invoice.code,lines:[{quantityRemaining:1,quantitySold:1,factor:1,unitPriceVnd:'10000'}]});
  expect(found.body).not.toMatch(/cost|movementId|productId|customerId/iu);
  const source=await db.transaction().execute(trx=>posReturnSource(trx,invoice.id));
  expect(calculateReturn(source,[{invoiceLineId:source.lines[0]!.invoiceLineId,quantity:1}]).value).toBe(10000n);
  expect(()=>calculateReturn(source,[{invoiceLineId:source.lines[0]!.invoiceLineId,quantity:2}])).toThrow('vượt lượng');
  expect(()=>calculateReturn(source,[{invoiceLineId:randomUUID(),quantity:1}])).toThrow('không thuộc');
  expect((await call('GET','/invoices/'+invoice.id+'/sales-return-options',undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/invoices/'+randomUUID()+'/sales-return-options')).statusCode).toBe(409);
});

it('receives sellable stock once from the original POS movement, without an automatic refund',async()=>{
  const invoice=await post('/pos/checkout',sale());
  const options=(await call('GET','/invoices/'+invoice.id+'/sales-return-options')).json();
  const input=receiveSalesReturnInput.parse({invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'10000',
    confirmedSellable:true,reason:'Hàng còn bán được',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
  const before=await stock();
  const [one,two]=await Promise.all([receiveSalesReturn(db,actor,input),receiveSalesReturn(db,actor,input)]);
  expect(one).toEqual(two);
  expect(one).toMatchObject({returnValueVnd:'10000',debtOffsetVnd:'0',refundDueVnd:'10000'});
  expect(await stock()).toBe(before+1);
  expect((await sql`select id from cashbook_cash_entries where return_id=${one.id}`.execute(db)).rows).toEqual([]);
  const {rows:[move]}=await sql<{base:number;originalCost:string;cost:string;originalId:string}>`select r.delta as base,
    src.unit_cost::text as "originalCost",r.unit_cost::text as cost,src.document_id as "originalId"
    from stock_movements r join stock_movements src on r.source_movement_id=src.id where r.document_id=${one.id}`.execute(db);
  expect(move).toEqual({base:1,originalCost:'2000.000000',cost:'2000.000000',originalId:invoice.id});
  await expect(receiveSalesReturn(db,actor,{...input,reason:'Nội dung khác'})).rejects.toMatchObject({code:'SALES_RETURN_REPLAY_MISMATCH'});
  await expect(receiveSalesReturn(db,actor,{...input,requestId:randomUUID()})).rejects.toMatchObject({code:'SALES_RETURN_EXCEEDS_SOURCE'});
  expect((await call('GET','/invoices/'+invoice.id+'/sales-return-options')).json().lines[0].quantityRemaining).toBe(0);
});

it('separates same-invoice debt offsets from confirmed partial refunds against original cash and bank receipts',async()=>{
  await db.updateTable('customers').set({active:true}).where('id','=',customer).execute();
  const unrelated=await post('/pos/checkout',sale({customerId:customer,cashTenderVnd:'0',allowReceivable:true}));
  const request=sale({customerId:customer,expectedTotalVnd:'20000',cashTenderVnd:'8000',bankVnd:'2000',bankAccountId:bank,allowReceivable:true,
    lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
  const invoice=await post('/pos/checkout',request);
  const invoiceLine=(await call('GET','/invoices/'+invoice.id)).json().lines[0].id;
  const before=await stock();
  const receiving={invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'20000',confirmedSellable:true,
    reason:'Hàng đủ điều kiện',lines:[{invoiceLineId:invoiceLine,quantity:2}]};
  expect((await call('POST','/sales-returns',receiving,staff)).statusCode).toBe(403);
  expect((await call('POST','/sales-returns',receiving,admin,'https://elsewhere.invalid')).statusCode).toBe(403);
  expect((await call('POST','/sales-returns',{...receiving,confirmedSellable:false})).statusCode).toBe(422);
  const result=await post('/sales-returns',receiving);
  expect(result).toMatchObject({debtOffsetVnd:'10000',refundDueVnd:'10000'});
  expect(await stock()).toBe(before+2);
  expect((await call('GET','/invoices/'+unrelated.id)).json().receivableVnd).toBe('10000');
  expect((await call('GET','/invoices/'+invoice.id)).json().receivableVnd).toBe('0');
  const listed=(await call('GET','/invoices?pageSize=100')).json().items as {id:string;receivableVnd:string|null}[];
  expect([unrelated.id,invoice.id].map(id=>listed.find(x=>x.id===id)?.receivableVnd)).toEqual(['10000','0']);
  const all=(await call('GET','/invoices?receivableTotal=true&pageSize=100')).json(),known=listed.filter(x=>x.receivableVnd!==null);
  expect(known).toHaveLength(all.total);
  expect(all.totals.receivableVnd).toBe(String(known.reduce((sum,x)=>sum+BigInt(x.receivableVnd!),0n)));
  const url='/sales-returns/'+result.id;
  expect((await call('GET',url)).json()).toMatchObject({paidRefundVnd:'0',payments:[]});
  const options=async()=>(await call('GET',url+'/refund-options')).json();
  const beforeRefund=await options();
  const cashReceipt=beforeRefund.receipts.find((p:{method:string})=>p.method==='CASH').receiptId;
  const bankReceipt=beforeRefund.receipts.find((p:{method:string})=>p.method==='BANK').receiptId;
  expect(beforeRefund).toMatchObject({remainingVnd:'10000',paidRefundVnd:'0'});
  const refund={requestId:randomUUID(),receiptId:cashReceipt,amountVnd:'3000',confirmedDisbursed:true,reason:'Đã hoàn một phần'};
  expect((await call('POST',url+'/refunds',refund,staff)).statusCode).toBe(403);
  expect((await call('POST',url+'/refunds',{...refund,confirmedDisbursed:false})).statusCode).toBe(422);
  const [a,b]=await Promise.all([post(url+'/refunds',refund),post(url+'/refunds',refund)]);
  expect(a).toEqual(b);
  expect(await options()).toMatchObject({remainingVnd:'7000',paidRefundVnd:'3000'});
  expect((await call('POST',url+'/refunds',{...refund,amountVnd:'3001'})).json().code).toBe('SALES_RETURN_REPLAY_MISMATCH');
  expect((await call('POST',url+'/refunds',{...refund,requestId:randomUUID(),receiptId:bankReceipt,amountVnd:'2001'})).json().code)
    .toBe('SALES_REFUND_EXCEEDS_SOURCE');
  await post(url+'/refunds',{...refund,requestId:randomUUID(),receiptId:bankReceipt,amountVnd:'2000'});
  await post(url+'/refunds',{...refund,requestId:randomUUID(),amountVnd:'5000'});
  expect(await options()).toMatchObject({remainingVnd:'0',paidRefundVnd:'10000',receipts:[]});
  expect((await call('GET',url)).json()).toMatchObject({hasPosting:true,paidRefundVnd:'10000'});
  expect((await call('GET',url)).json().payments).toHaveLength(3);
  expect(await stock()).toBe(before+2);
  expect((await call('GET','/cashbook/reconciliation')).json()).toMatchObject({ok:true});
});

it('uses one shared allowance for chuyển hoàn and a return against the same pickup',async()=>{
  const {rows:[issue]}=await db.transaction().execute(async trx=>{
    const documentId=randomUUID();
    await postStock(trx,{kind:'PICKUP',warehouseId:warehouse,documentId},
      [{lineId:randomUUID(),productId:product,quantityBase:1}]);
    return sql<{id:string}>`select id from stock_movements where document_id=${documentId} and kind='PICKUP'`.execute(trx);
  });
  const before=await stock();
  const postAgainst=(kind:'SALES_RETURN'|'DELIVERY_RETURN')=>db.transaction().execute(trx=>
    postStock(trx,{kind,warehouseId:warehouse,documentId:randomUUID()},
      [{lineId:randomUUID(),productId:product,quantityBase:1,sourceMovementId:issue!.id}]));
  const results=await Promise.allSettled([postAgainst('SALES_RETURN'),postAgainst('DELIVERY_RETURN')]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(results.find(r=>r.status==='rejected')).toMatchObject({reason:{code:'STOCK_RETURN_EXCEEDED'}});
  expect(await stock()).toBe(before+1);
});

it('counts each paid dashboard invoice once and excludes receivables from payment-day figures',async()=>{
  await db.updateTable('customers').set({active:true}).where('id','=',customer).execute();
  const apiPath='/dashboard/sales';
  const prior=await call('GET',apiPath);
  expect(prior.statusCode,prior.body).toBe(200);
  expect(prior.headers['cache-control']).toBe('no-store');
  expect((await call('GET',apiPath,undefined,staff)).statusCode).toBe(403);
  const req=sale({customerId:customer,cashTenderVnd:'4000',bankVnd:'2000',bankAccountId:bank,allowReceivable:true});
  await post('/pos/checkout',req);
  await post('/pos/checkout',req);
  const next=await call('GET',apiPath);
  expect(next.statusCode,next.body).toBe(200);
  const charts=await Promise.all(['day','hour','weekday'].map(group=>call('GET','/dashboard/revenue?period=TODAY&group='+group)));
  for(const reply of charts){
    expect(reply.statusCode,reply.body).toBe(200);
    const data=reply.json();
    expect(data.totalVnd).toBe(next.json().netVnd);
    expect(data.points.reduce((sum:bigint,p:{vnd:string})=>sum+BigInt(p.vnd),0n).toString()).toBe(data.totalVnd);
  }
  expect((await call('GET','/dashboard/revenue?group=month')).statusCode).toBe(422);
  expect((await call('GET','/dashboard/revenue',undefined,staff)).statusCode).toBe(403);
  const activity=await call('GET','/dashboard/activity');
  expect(activity.statusCode,activity.body).toBe(200);
  const entries=activity.json().items as Array<{id:string;kind:string;at:string}>;
  expect(entries.length).toBeLessThanOrEqual(18);
  expect(entries.some(item=>item.kind==='INVOICE')).toBe(true);
  expect(new Set(entries.map(item=>item.kind+item.id)).size).toBe(entries.length);
  expect(entries.map(item=>item.at)).toEqual(entries.map(item=>item.at).sort().reverse());
  expect((await call('GET','/dashboard/activity',undefined,staff)).statusCode).toBe(403);
  for (const kind of ['sku-quantity','sku-revenue','customers']) {
    const ranking=await call('GET','/dashboard/ranking?kind='+kind+'&period=TODAY');
    expect(ranking.statusCode,ranking.body).toBe(200);
    const {items}=ranking.json();
    expect(items.length).toBeLessThanOrEqual(10);
    if(kind==='customers')expect(items).toEqual(expect.arrayContaining([expect.objectContaining({key:'walk-in',name:'Khách lẻ'})]));
  }
  expect((await call('GET','/dashboard/ranking?kind=customers',undefined,staff)).statusCode).toBe(403);
  expect(next.json()).toMatchObject({scope:'VERIFIED_FIXTURE_SOURCES',
    receivedVnd:(BigInt(prior.json().receivedVnd)+6000n).toString(),invoiceCount:prior.json().invoiceCount+1});
});


it('dates sales and actual refunds across Vietnam business days without moving the return day into cash',async()=>{
  const baseline=await stock();
  const request=sale({expectedTotalVnd:'20000',cashTenderVnd:'20000',
    lines:[{productId:product,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
  const saleRow=await post('/pos/checkout',request);
  const line=(await call('GET','/invoices/'+saleRow.id)).json().lines[0].id;
  const returned=await post('/sales-returns',{invoiceId:saleRow.id,requestId:randomUUID(),expectedValueVnd:'10000',
    confirmedSellable:true,reason:'Fixture Dashboard',lines:[{invoiceLineId:line,quantity:1}]});
  const path='/sales-returns/'+returned.id;
  const {receipts}=(await call('GET',path+'/refund-options')).json();
  const payload={requestId:randomUUID(),receiptId:receipts[0].receiptId,amountVnd:'10000',
    reason:'Fixture Dashboard',confirmedDisbursed:true};
  const refund=await post(path+'/refunds',payload);
  expect(await post(path+'/refunds',payload)).toEqual(refund);
  expect(await stock()).toBe(baseline-1);
  // Backdate records created only by this test; do not change the app clock or real data.
  await sql`update sales_pos_invoices set completed_at='2024-02-10T23:59:59+07:00' where id=${saleRow.id}`.execute(db);
  await sql`update cashbook_cash_entries set posted_at='2024-02-10T23:59:59+07:00' where invoice_id=${saleRow.id}`.execute(db);
  await sql`update sales_pos_returns set completed_at='2024-02-11T08:00:00+07:00' where id=${returned.id}`.execute(db);
  await sql`update cashbook_cash_entries set posted_at='2024-02-12T00:00:00+07:00' where id=${refund.voucherId}`.execute(db);
  expect(await salesSummary(db,new Date('2024-02-10T23:59:59.999+07:00'))).toMatchObject({netVnd:'20000',invoiceCount:1});
  expect(await salesSummary(db,new Date('2024-02-11T23:00:00+07:00'))).toMatchObject({netVnd:'0',invoiceCount:0,refundedVnd:'0'});
  expect(await salesSummary(db,new Date('2024-02-12T00:00:00.001+07:00'))).toMatchObject({netVnd:'-10000',invoiceCount:0,refundedVnd:'10000'});
  const report=(report:string,from:string,to=from,extra:object={})=>post('/reports/snapshots',{report,from,to,...extra},201);
  const sold=await report('DAILY_SALES','2024-02-10');
  expect(sold).toMatchObject({coverage:'POSTED_TEST',totalVnd:'20000',count:1,rows:[{id:saleRow.id,values:['20000','0',null,null,null]}]});
  expect(await report('DAILY_SALES','2024-02-11')).toMatchObject({totalVnd:'-10000',count:1,rows:[{id:returned.id}]});
  expect(await report('DAILY_SALES','2024-02-12')).toMatchObject({totalVnd:'0',count:0});
  expect(await report('DAILY_CASH','2024-02-11')).toMatchObject({totalVnd:'0',count:0});
  const paid=await report('DAILY_CASH','2024-02-12');
  expect(paid).toMatchObject({totalVnd:'-10000',count:1,rows:[{id:refund.voucherId,values:[expect.any(String),null,'10000',null]}]});
  const goods=await report('DAILY_GOODS','2024-02-10','2024-02-11',{sku:'pos-01'});
  expect(goods).toMatchObject({totalVnd:'10000',count:2,projection:{stats:[
    {label:'Giá vốn ròng (VND)',value:'2000.000000'},
    {label:'Lợi nhuận gộp (VND)',value:'8000.000000'},{label:'Bán ròng · POS-01',value:'1'},
  ]}});
  expect(await report('DAILY_GOODS','2024-02-10','2024-02-11',{sku:'does not exist'})).toMatchObject({count:0,totalVnd:'0'});
  const hour=await report('DAILY_SALES','2024-02-10','2024-02-10',{fromTime:'23:59',untilTime:'24:00'});
  expect(hour.count).toBe(1);
  const asOf=new Date('2024-02-12T09:00:00+07:00');
  for(const group of ['day','hour','weekday'] as const){
    expect(await salesChart(db,{period:'THIS_MONTH',group},asOf)).toMatchObject({totalVnd:'10000'});
  }
});


it('protects report snapshot creation, scoped reads and audited XLSX export',async()=>{
  const resource='/reports/snapshots';
  const yesterday=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
  const input={report:'ENGINE_SAMPLE',from:yesterday,to:yesterday};
  expect((await call('POST',resource,input,staff)).statusCode).toBe(403);
  expect((await call('POST',resource,input,admin,'https://unrelated.invalid')).statusCode).toBe(403);
  const created=await post(resource,input,201);
  expect(created).toMatchObject({coverage:'SYNTHETIC',count:24,totalVnd:'215000'});
  const route=resource+'/'+created.id;
  expect((await call('GET',route,undefined,staff)).statusCode).toBe(403);
  const result=await call('GET',route+'?page=2');
  expect(result.statusCode,result.body).toBe(200);
  expect(result.headers['cache-control']).toBe('no-store');
  expect(result.json().rows).toHaveLength(4);
  expect(result.json().totalVnd).toBe(created.totalVnd);
  const out=await call('POST',route+'/export',{format:'xlsx'});
  expect(out.statusCode,out.body).toBe(200);
  expect(out.rawPayload.subarray(0,2).toString()).toBe('PK');
  const log=await db.selectFrom('audit_logs').select(['actor_id','action','entity_id']).where('entity_id','=',created.id).execute();
  expect(log).toEqual([{actor_id:actor,action:'report.sample.export',entity_id:created.id}]);
  const off=await createApp({...cfg,LOCAL_POS_FIXTURE:undefined,ENABLED_MODULES:''},db,storage);
  try{
    await off.init();
    const blocked=await off.inject({method:'POST',url:'/api/v1'+resource,headers:{cookie:admin,origin},payload:input});
    expect(blocked.statusCode).toBe(404);
  }finally{await off.close();}
});

it('applies daily report owner and field access to read, totals, export and revocation',async()=>{
  const resource='/reports/snapshots';
  const input={report:'DAILY_SALES',from:'2024-02-10',to:'2024-02-10'};
  const grant=async(permission_code:string)=>db.insertInto('user_permissions').values({user_id:staffId,permission_code}).execute();
  expect((await call('POST',resource,input,staff)).statusCode).toBe(403);
  await grant('report.daily.view');
  await expect(db.transaction().execute(rollbackReports)).rejects.toThrow('Revoke report grants explicitly');
  const own=await call('POST',resource,input,staff);expect(own.statusCode,own.body).toBe(201);
  expect(own.json()).toMatchObject({count:0,totalVnd:null,series:[],projection:{money:false}});
  await grant('report.daily.view.others');
  const view=await call('POST',resource,input,staff);expect(view.statusCode,view.body).toBe(201);
  expect(view.json()).toMatchObject({count:1,totalVnd:null,series:[],rows:[{amountVnd:null,values:[]}]});
  const route=resource+'/'+view.json().id;
  expect((await call('GET',route+'?find=20.000',undefined,staff)).json()).toMatchObject({matched:0});
  expect((await call('GET',route)).statusCode).toBe(404);
  expect((await call('POST',route+'/export',{format:'csv'},staff)).statusCode).toBe(403);
  expect((await call('POST',resource,{...input,report:'DAILY_CASH'},staff)).statusCode).toBe(403);
  await grant('report.daily.money');
  expect((await call('GET',route,undefined,staff)).statusCode).toBe(410);
  await grant('report.daily.export');
  const goods=await call('POST',resource,{...input,report:'DAILY_GOODS'},staff);
  expect(goods.statusCode,goods.body).toBe(201);
  expect(goods.json()).toMatchObject({count:1,totalVnd:'20000',projection:{stats:[{label:'Bán ròng · POS-01',value:'2'}]}});
  const scoped=resource+'/'+goods.json().id;
  const out=await call('POST',scoped+'/export',{format:'csv'},staff);
  expect(out.statusCode,out.body).toBe(200);
  expect(out.body).not.toMatch(/giá vốn|lợi nhuận|0912345678/iu);
  expect((await call('POST',scoped+'/export',{format:'print'},staff)).statusCode).toBe(403);
  // Positive rights must be tested as well as denial. Snapshots created under
  // a prior permission set expire when grants change, even if the session remains.
  await grant('report.daily.cash');
  expect((await call('GET',scoped,undefined,staff)).statusCode).toBe(410);
  const cash=await call('POST',resource,{...input,report:'DAILY_CASH'},staff);
  expect(cash.statusCode,cash.body).toBe(201);
  const cashRoute=resource+'/'+cash.json().id;
  expect((await call('GET',cashRoute,undefined,staff)).statusCode).toBe(200);
  expect((await call('POST',cashRoute+'/export',{format:'print'},staff)).statusCode).toBe(403);
  await grant('report.daily.print');
  expect((await call('GET',cashRoute,undefined,staff)).statusCode).toBe(410);
  const printable=await call('POST',resource,input,staff);
  expect(printable.statusCode,printable.body).toBe(201);
  const printRoute=resource+'/'+printable.json().id;
  const pdf=await call('POST',printRoute+'/export',{format:'print'},staff);
  expect(pdf.statusCode,pdf.statusCode===200?'PDF generated':pdf.body).toBe(200);
  expect(pdf.rawPayload.subarray(0,5).toString()).toBe('%PDF-');
  expect(pdf.headers['content-type']).toContain('application/pdf');
  expect(pdf.headers['content-disposition']).toMatch(/^inline;/u);
  expect(await db.selectFrom('audit_logs').select(['actor_id','action']).where('entity_id','=',printable.json().id).execute())
    .toEqual([{actor_id:staffId,action:'report.daily.export'}]);
  await db.deleteFrom('user_permissions').where('user_id','=',staffId).where('permission_code','=','report.daily.print').execute();
  expect((await call('GET',printRoute,undefined,staff)).statusCode).toBe(410);
  const afterPrintRevoke=await call('POST',resource,input,staff);
  expect(afterPrintRevoke.statusCode).toBe(201);
  expect((await call('POST',resource+'/'+afterPrintRevoke.json().id+'/export',{format:'print'},staff)).statusCode).toBe(403);
  await db.deleteFrom('user_permissions').where('user_id','=',staffId).where('permission_code','=','report.daily.cash').execute();
  expect((await call('POST',resource,{...input,report:'DAILY_CASH'},staff)).statusCode).toBe(403);
  const logs=await db.selectFrom('audit_logs').select(['actor_id','action']).where('entity_id','=',goods.json().id).execute();
  expect(logs).toEqual([{actor_id:staffId,action:'report.daily.export'}]);
  await db.deleteFrom('user_permissions').where('user_id','=',staffId).where('permission_code','=','report.daily.view').execute();
  expect((await call('GET',scoped,undefined,staff)).statusCode).toBe(403);
  expect((await call('POST',scoped+'/export',{format:'csv'},staff)).statusCode).toBe(403);
});

it('persists exact line and document discounts; returns cumulative net without unlocking source prices',async()=>{
  const discountProduct=(await db.insertInto('products').values({sku:'DISCOUNT-TEST',name:'Discount fixture',base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:discountProduct,quantityBase:4,unitCost:'2000'}]));
  const discountStock=async()=>(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',discountProduct).executeTakeFirstOrThrow()).on_hand;
  const request=sale({expectedTotalVnd:'26999',cashTenderVnd:'26999',documentDiscount:{kind:'AMOUNT',value:'1'},
    lines:[{productId:discountProduct,unitId:unit,quantity:3,expectedFactor:1,expectedUnitPriceVnd:'10000',discount:{kind:'PERCENT',value:'10'}}]});
  const baseline=await discountStock();
  expect((await call('POST','/pos/checkout',{...request,expectedTotalVnd:'30000'})).statusCode).toBe(409);
  expect(await discountStock()).toBe(baseline);
  const result=await post('/pos/checkout',request);expect(await post('/pos/checkout',request)).toEqual(result);
  expect(await funds(result.id)).toEqual(['26999']);
  const detail=(await call('GET','/invoices/'+result.id)).json();
  expect(detail).toMatchObject({totalVnd:'26999',lines:[{unitPriceVnd:'10000',netVnd:'26999'}]});
  const id=detail.lines[0].id;
  const values=['9000','8999','9000'];
  for(const value of values)await post('/sales-returns',{invoiceId:result.id,requestId:randomUUID(),expectedValueVnd:value,
    confirmedSellable:true,reason:'Discount fixture',lines:[{invoiceLineId:id,quantity:1}]});
  expect(await discountStock()).toBe(baseline);
  const row=(await sql<{net:string}>`select sum(rl.net_vnd)::text as net from sales_pos_return_lines rl where rl.invoice_line_id=${id}`.execute(db)).rows[0];
  expect(row?.net).toBe('26999');
});


it('169.2 strict switched price list rejects missing/stale prices and posts the exact server total once', async()=>{
  const prod=(await db.insertInto('products').values({sku:'POS169-SWITCH',name:'Son thử đổi giá',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:prod,quantityBase:5,unitCost:'2000'}]));
  const {id:listId}=await db.insertInto('sale_price_lists').values({name:'Bảng 169',active:true,created_by:actor,created_at:new Date(),
    starts_at:new Date(Date.now()-60000),ends_at:new Date(Date.now()+600000)}).returning('id').executeTakeFirstOrThrow();
  const lookup='/pos/items?warehouseId='+warehouse+'&priceListId='+listId+'&productId='+prod;
  const before=()=>db.selectFrom('stock_balances').select('on_hand').where('product_id','=',prod).executeTakeFirstOrThrow();
  expect((await call('GET',lookup)).json().items[0].unitPriceVnd).toBe('10000');
  expect((await call('GET',lookup+'&requireListPrice=1')).json().items[0].unitPriceVnd).toBeNull();
  const payload=sale({priceListId:listId,requireListPrice:true,expectedTotalVnd:'14000',cashTenderVnd:'14000',documentDiscount:{kind:'AMOUNT',value:'400'},
    lines:[{productId:prod,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'8000',discount:{kind:'PERCENT',value:'10'}}]});
  expect((await call('POST','/pos/checkout',payload)).json().code).toBe('POS_PRICE_MISSING');
  expect(await before()).toEqual({on_hand:5});
  await db.insertInto('sale_price_overrides').values({price_list_id:listId,product_id:prod,unit_id:unit,price_vnd:'8000'}).execute();
  expect((await call('GET',lookup+'&requireListPrice=1')).json().items[0].unitPriceVnd).toBe('8000');
  await db.updateTable('sale_price_overrides').set({price_vnd:'9000'}).where('price_list_id','=',listId).where('product_id','=',prod).where('unit_id','=',unit).execute();
  expect((await call('POST','/pos/checkout',payload)).json().code).toBe('POS_PRICE_CHANGED');
  expect(await before()).toEqual({on_hand:5});
  await db.updateTable('sale_price_overrides').set({price_vnd:'8000'}).where('price_list_id','=',listId).where('product_id','=',prod).where('unit_id','=',unit).execute();
  const saved=await post('/pos/checkout',payload);
  expect(saved.amount).toBe('14000');expect(await funds(saved.id)).toEqual(['14000']);
  expect(await post('/pos/checkout',payload)).toEqual(saved);expect(await before()).toEqual({on_hand:3});
  // Removal of a same-value override must never silently fall back on switched carts.
  await db.deleteFrom('sale_price_overrides').where('price_list_id','=',listId).where('product_id','=',prod).where('unit_id','=',unit).execute();
  const same=sale({priceListId:listId,requireListPrice:true,lines:[{productId:prod,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
  expect((await call('POST','/pos/checkout',same)).json().code).toBe('POS_PRICE_MISSING');
  const delivery={requestId:randomUUID(),warehouseId:warehouse,customerId:customer,priceListId:listId,requireListPrice:true,recipient:'Người nhận mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines:same.lines};
  expect((await call('POST','/delivery-invoices',delivery)).json().code).toBe('POS_PRICE_MISSING');
  expect(await before()).toEqual({on_hand:3});
});

it('169.3 saves invoice notes once in shared metadata for POS and delivery',async()=>{
  const prod=(await db.insertInto('products').values({sku:'POS169-NOTE',name:'Note fixture',base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:prod,quantityBase:4,unitCost:'2000'}]));
  const lines=[{productId:prod,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}];
  const note='Giao chú ý',payload=sale({note,lines});
  expect((await call('POST','/pos/checkout',{...payload,note:'x'.repeat(501)})).statusCode).toBe(422);
  const pos=await post('/pos/checkout',payload);
  expect(await post('/pos/checkout',payload)).toEqual(pos);
  expect((await call('POST','/pos/checkout',{...payload,note:'Changed'})).statusCode).toBe(409);
  expect((await call('GET','/invoices/'+pos.id)).json()).toMatchObject({note,metadataVersion:1});
  expect(await funds(pos.id)).toEqual(['10000']);
  const delivery={requestId:randomUUID(),warehouseId:warehouse,customerId:customer,recipient:'Fixture',phone:'0900000000',address:'Fixture address',shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines,note};
  expect((await call('POST','/delivery-invoices',{...delivery,note:'x'.repeat(501)})).statusCode).toBe(422);
  const delivered=await post('/delivery-invoices',delivery);
  expect(await post('/delivery-invoices',delivery)).toEqual(delivered);
  expect((await call('POST','/delivery-invoices',{...delivery,note:'Changed'})).statusCode).toBe(409);
  expect((await call('GET','/invoices/'+delivered.invoiceId+'?sourceKind=DELIVERY')).json()).toMatchObject({note,metadataVersion:1});
  const rows=await db.selectFrom('sales_document_metadata').select(['note','version']).where('directory','=','INVOICE').where('document_id','in',[pos.id,delivered.invoiceId]).execute();
  expect(rows).toEqual([{note,version:1},{note,version:1}]);
  expect(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',prod).executeTakeFirstOrThrow()).toEqual({on_hand:3});
});

it('rolls back stock and money separately on posting failure and protects history from migration rollback',async()=>{
  const invoice=await post('/pos/checkout',sale());
  const line=(await call('GET','/invoices/'+invoice.id)).json().lines[0].id;
  const input={invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'10000',confirmedSellable:true,
    reason:'Kiểm tra rollback',lines:[{invoiceLineId:line,quantity:1}]};
  const before=await stock();
  await sql`alter table sales_pos_return_postings add constraint reject_posting_for_test check(false) not valid`.execute(db);
  try {
    expect((await call('POST','/sales-returns',input)).statusCode).toBe(500);
    expect(await stock()).toBe(before);
    expect((await sql`select id from sales_pos_returns where request_id=${input.requestId}`.execute(db)).rows).toEqual([]);
  }finally{await sql`alter table sales_pos_return_postings drop constraint reject_posting_for_test`.execute(db);}
  const r=await post('/sales-returns',input);
  const url='/sales-returns/'+r.id;
  const {receipts}=(await call('GET',url+'/refund-options')).json();
  const refund={requestId:randomUUID(),receiptId:receipts[0].receiptId,amountVnd:'10000',reason:'Đã thực chi',confirmedDisbursed:true};
  await sql`alter table sales_pos_return_disbursements add constraint reject_disbursement_for_test check(false) not valid`.execute(db);
  try {
    expect((await call('POST',url+'/refunds',refund)).statusCode).toBe(500);
    expect((await call('GET',url)).json().paidRefundVnd).toBe('0');
  }finally{await sql`alter table sales_pos_return_disbursements drop constraint reject_disbursement_for_test`.execute(db);}
  const paid=await post(url+'/refunds',refund);
  expect(paid.amountVnd).toBe('10000');
  expect((await call('POST','/cashbook/vouchers/'+paid.voucherId+'/void',
    {requestId:randomUUID(),reason:'Không được đảo riêng',confirmed:true})).statusCode).toBe(409);
  expect(await stock()).toBe(before+1);
  await expect(db.transaction().execute(trx=>rollbackReturnDisbursements(trx))).rejects.toThrow('Posted refund vouchers exist');
  await expect(db.transaction().execute(trx=>rollbackReturnPostings(trx))).rejects.toThrow('Posted sales returns exist');
  const off=await createApp({...cfg,LOCAL_POS_FIXTURE:undefined,ENABLED_MODULES:''},db,storage);
  try {
    await off.init();
    expect((await off.inject({url:'/api/v1/sales-returns',headers:{cookie:admin}})).statusCode).toBe(404);
    expect((await off.inject({method:'POST',url:'/api/v1'+url+'/refunds',payload:refund,headers:{cookie:admin,origin}})).statusCode).toBe(404);
  }finally{await off.close();}
  await db.deleteFrom('sessions').where('user_id','=',actor).execute();
  expect((await call('GET',url)).statusCode).toBe(401);
  expect((await call('POST',url+'/refunds',refund)).statusCode).toBe(401);
});
