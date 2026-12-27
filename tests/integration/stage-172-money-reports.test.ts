import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage172_money_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,admin:string,warehouse:string,chai:string,hop:string,cash:string,bank:string,supplier:string;
const call=(method:'GET'|'POST'|'PATCH',path:string,payload?:object)=>app.inject({method,url:'/api/v1'+path,headers:{cookie:admin,origin},...(payload&&{payload})});
async function post(path:string,payload:object,status=200){
  const r=await call('POST',path,payload);
  expect(r.statusCode,path+' '+r.body).toBe(status);
  return r.json();
}
async function get(path:string){
  const r=await call('GET',path);
  expect(r.statusCode,path+' '+r.body).toBe(200);
  return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3182,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage172-money-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'stage172',subject:randomUUID(),display_name:'Admin báo cáo thử',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();admin='mya_session='+token;
  await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600_000)}).execute();
  warehouse=(await db.insertInto('warehouses').values({code:'ST172',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  chai=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  hop=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  supplier=(await db.insertInto('suppliers').values({name:'NCC mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt mẫu',note:''},201)).id;
  bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',holder:'Mẫu',name:'Ngân hàng mẫu',note:'',isDefault:true},201)).id;
},120000);
afterAll(async()=>{
  vi.useRealTimers();await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

async function sku(code:string,price:string,unitId:string,cost?:string){
  const id=(await db.insertInto('products').values({sku:code,name:code,base_unit_id:unitId,sale_price_vnd:price}).returning('id').executeTakeFirstOrThrow()).id;
  if(cost!==undefined)await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID(),postedAt:new Date('2024-01-01T00:00:00Z')},
    [{lineId:randomUUID(),productId:id,quantityBase:20,unitCost:cost}]));
  return id;
}
const line=(productId:string,unitId:string,price:string,quantity=1)=>({productId,unitId,quantity,expectedFactor:1,expectedUnitPriceVnd:price});
const sale=(total:string,lines:ReturnType<typeof line>[])=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,lines});
const report=(kind:string,from:string,to=from,extra:object={})=>post('/reports/snapshots',{report:kind,from,to,...extra},201);
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
async function returnSale(invoiceId:string,value:string,lines:{invoiceLineId:string;quantity:number}[]){
  return post('/sales-returns',{invoiceId,requestId:randomUUID(),expectedValueVnd:value,confirmedSellable:true,reason:'Hàng mẫu còn tốt',lines});
}
type InvoiceLine={id:string;productId:string;sku:string;quantity:number;unitPriceVnd:string;unitName:string};
type ReportRow={id:string;code:string;label:string;amountVnd:string;values:string[]};

// Post actual sales on the real business day. Neither changing catalog price nor
// non-sale cash movements may rewrite the original line amount or sale-date reports.
it('172.3 AC-REPORT-025 AC-REPORT-028 AC-REPORT-029 AC-RSALES-028 AC-RSALES-031: historical sale price, separate units, capital and internal transfers, distinct customer and supplier returns',async()=>{
  const a=await sku('172-CHAI','100000',chai,'40000'), b=await sku('172-HOP','60000',hop,'20000');
  const invoice=await sale('260000',[line(a,chai,'100000',2),line(b,hop,'60000')]);
  const old=await get('/invoices/'+invoice.id),oldLines=old.lines as InvoiceLine[];
  expect(oldLines).toEqual(expect.arrayContaining([
    expect.objectContaining({sku:'172-CHAI',quantity:2,unitName:'Chai',unitPriceVnd:'100000'}),
    expect.objectContaining({sku:'172-HOP',quantity:1,unitName:'Hộp',unitPriceVnd:'60000'})
  ]));
  const changed=await call('PATCH','/products/'+a,{salePriceVnd:120000});
  expect(changed.statusCode,changed.body).toBe(200);
  expect(await db.selectFrom('products').select('sale_price_vnd').where('id','=',a).executeTakeFirstOrThrow()).toEqual({sale_price_vnd:'120000'});
  expect((await get('/invoices/'+invoice.id)).lines).toEqual(oldLines);
  const dailyGoods=await report('DAILY_GOODS',today());
  expect(dailyGoods).toMatchObject({totalVnd:'260000',count:2});
  expect(dailyGoods.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({amountVnd:'200000',values:['172-CHAI','172-CHAI','2','80000.000000']}),
    expect.objectContaining({amountVnd:'60000',values:['172-HOP','172-HOP','1','20000.000000']})
  ]));
  expect(dailyGoods.projection.stats.filter((s:{label:string})=>s.label.startsWith('Bán ròng'))).toEqual([
    {label:'Bán ròng · 172-CHAI',value:'2'},{label:'Bán ròng · 172-HOP',value:'1'}
  ]);
  const goods=await report('GOODS_SALES',today());
  expect(goods.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({code:'172-CHAI',amountVnd:'200000',values:['Chai','2','200000','0','0']}),
    expect.objectContaining({code:'172-HOP',amountVnd:'60000',values:['Hộp','1','60000','0','0']})
  ]));
  const contribution=await post('/cashbook/vouchers',{requestId:randomUUID(),accountId:cash,direction:'receipt',categoryId:'CAPITAL_IN',amountVnd:'2000000',
    counterparty:'Chủ shop mẫu',note:'Góp vốn mẫu',confirmed:true},201);
  const transfer=await post('/cashbook/transfers',{requestId:randomUUID(),fromAccountId:cash,toAccountId:bank,amountVnd:'500000',note:'Chuyển quỹ mẫu',confirmed:true},201);
  expect(transfer.entries.map((v:{amountVnd:string})=>v.amountVnd)).toEqual(['-500000','500000']);
  const ledger=await report('DAILY_CASH',today());
  expect(ledger).toMatchObject({totalVnd:'2260000',count:4});
  expect(ledger.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({id:contribution.id,amountVnd:'2000000',values:['Tiền mặt mẫu','2000000',null,null]}),
    expect.objectContaining({id:transfer.entries[0].id,amountVnd:'0',values:['Tiền mặt mẫu',null,null,'-500000']}),
    expect.objectContaining({id:transfer.entries[1].id,amountVnd:'0',values:['Ngân hàng mẫu',null,null,'500000']})
  ]));
  expect(ledger.projection.stats[0]).toEqual({label:'Thu và chi toàn kỳ (không gộp chuyển nội bộ)',value:'Thu 2260000 ₫ · Chi 0 ₫ · Chênh lệch ngoài quỹ 2260000 ₫ · Chuyển nội bộ 0 ₫ · Biến động quỹ 2260000 ₫'});
  for(const mode of ['DAILY_SALES','DAILY_GOODS','SALES_TIME','SALES_GROSS_PROFIT','GOODS_SALES'])
    expect((await report(mode,today())).totalVnd).toBe('260000');

  // Purchase return is generated by the actual receipt/draft/post APIs. It is
  // deliberately in the same period as the customer return, not a forged row.
  const p=await sku('172-NCC','50000',hop);
  const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,lines:[{productId:p,quantity:2,unitPriceMinor:'37000'}]},201);
  await post('/purchase-receipts/'+receipt.id+'/post',{expectedVersion:receipt.version,operationId:randomUUID()});
  const source=await get('/purchase-return-sources/'+receipt.id);
  const draft=await post('/purchase-returns',{receiptId:receipt.id,requestId:randomUUID(),note:'Trả NCC mẫu',lines:[{receiptLineId:source.lines[0].id,quantity:1}]},201);
  expect(await post('/purchase-returns/'+draft.id+'/post',{expectedVersion:draft.version,operationId:randomUUID()})).toMatchObject({status:'RETURNED',totalMinor:'37000'});
  const returned=await returnSale(invoice.id,'260000',oldLines.map(l=>({invoiceLineId:l.id,quantity:l.quantity})));
  expect(returned).toMatchObject({returnValueVnd:'260000',debtOffsetVnd:'0',refundDueVnd:'260000'});
  const options=await get('/sales-returns/'+returned.id+'/refund-options');
  await post('/sales-returns/'+returned.id+'/refunds',{requestId:randomUUID(),receiptId:options.receipts[0].receiptId,amountVnd:'100000',confirmedDisbursed:true,reason:'Hoàn một phần mẫu'});
  const returns=await report('SALES_RETURNS',today());
  expect(returns).toMatchObject({count:1,totalVnd:'260000',series:[{day:today(),amountVnd:'260000'}],rows:[
    expect.objectContaining({id:returned.id,amountVnd:'260000',values:['0','100000','160000',expect.any(String)]})
  ]});
  expect(returns.projection.amountLabel).toBe('Giá trị hàng trả (VND)');
  expect(returns.projection.columns.map((c:{label:string})=>c.label)).toEqual(['Giảm công nợ (VND)','Đã hoàn (VND)','Còn phải hoàn (VND)','Người bán gốc']);
  expect((returns.rows as ReportRow[]).some(r=>r.id===draft.id||r.code===draft.code)).toBe(false);
  const after=await report('DAILY_GOODS',today());
  expect(after).toMatchObject({totalVnd:'0',count:4});
  expect(after.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({amountVnd:'-200000',values:['172-CHAI','172-CHAI','-2','-80000.000000']}),
    expect.objectContaining({amountVnd:'-60000',values:['172-HOP','172-HOP','-1','-20000.000000']})
  ]));
  expect(after.projection.stats.filter((s:{label:string})=>s.label.startsWith('Bán ròng'))).toEqual([
    {label:'Bán ròng · 172-CHAI',value:'0'},{label:'Bán ròng · 172-HOP',value:'0'}
  ]);
  expect(await get('/cashbook/reconciliation')).toMatchObject({ok:true});
},60000);

async function atDay<T>(day:string,fn:()=>Promise<T>):Promise<T>{
  vi.useFakeTimers({toFake:['Date']});
  vi.setSystemTime(new Date(day+'T10:00:00+07:00'));
  try{return await fn();}finally{vi.useRealTimers();}
}

// Only the process clock is simulated, never edit business timestamps after
// posting. Real API writes invoices/returns and stock movements.
it('172.3 AC-RSALES-011 AC-RGOODS-017: 13,189,300 minus 2,235,000 yields 10,954,300, day 04/12 and Goods Top stay signed',async()=>{
  const a=await sku('172-NEG','2235000',chai,'1000000'),b=await sku('172-POS','10954300',hop,'5000000');
  const invoice=await atDay('2025-12-03',()=>sale('13189300',[line(a,chai,'2235000'),line(b,hop,'10954300')]));
  const lines=(await get('/invoices/'+invoice.id)).lines as InvoiceLine[];
  const returned=await atDay('2025-12-04',()=>returnSale(invoice.id,'2235000',[{invoiceLineId:lines.find(l=>l.sku==='172-NEG')!.id,quantity:1}]));
  const sales=await report('SALES_TIME','2025-12-03','2025-12-04');
  expect(sales).toMatchObject({totalVnd:'10954300',count:2,series:[
    {day:'2025-12-03',amountVnd:'13189300'},{day:'2025-12-04',amountVnd:'-2235000'}
  ]});
  expect(sales.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({id:invoice.id,amountVnd:'13189300'}),expect.objectContaining({id:returned.id,amountVnd:'-2235000'})
  ]));
  const goods=await report('GOODS_SALES','2025-12-04');
  expect(goods).toMatchObject({totalVnd:'-2235000',count:1,rows:[expect.objectContaining({code:'172-NEG',amountVnd:'-2235000',values:['Chai','0','0','1','-2235000']})],
    top10:[expect.objectContaining({label:'172-NEG · 172-NEG',unit:'Chai',amountVnd:'-2235000'})],
    projection:{quantityTop:[{label:'172-NEG · 172-NEG',unit:'Chai',quantity:'-1'}]}
  });
},60000);

it('172.3 AC-RSALES-024: zero and negative revenue yield N/A margin, actual 100k revenue with 150k cost loses 50k',async()=>{
  const zero=await sku('172-ZERO','100000',chai,'60000'),loss=await sku('172-LOSS','100000',hop,'150000');
  const invoice=await atDay('2025-11-03',()=>sale('100000',[line(zero,chai,'100000')]));
  const firstLine=(await get('/invoices/'+invoice.id)).lines[0].id;
  await atDay('2025-11-04',()=>returnSale(invoice.id,'100000',[{invoiceLineId:firstLine,quantity:1}]));
  const soldLoss=await atDay('2025-11-05',()=>sale('100000',[line(loss,hop,'100000')]));
  const nil=await report('SALES_GROSS_PROFIT','2025-11-03','2025-11-04');
  expect(nil).toMatchObject({totalVnd:'0',projection:{stats:[
    {label:'Giá vốn ròng (VND)',value:'0.000000'},{label:'Lợi nhuận gộp (VND)',value:'0.000000'},{label:'Tỷ suất gộp (%)',value:'N/A'}
  ]}});
  const neg=await report('SALES_GROSS_PROFIT','2025-11-04');
  expect(neg).toMatchObject({totalVnd:'-100000',projection:{stats:[
    {label:'Giá vốn ròng (VND)',value:'-60000.000000'},{label:'Lợi nhuận gộp (VND)',value:'-40000.000000'},{label:'Tỷ suất gộp (%)',value:'N/A'}
  ]},rows:[expect.objectContaining({amountVnd:'-100000',values:[null,null,'-60000.000000','-40000.000000',null]})]});
  const actual=await report('SALES_GROSS_PROFIT','2025-11-05');
  expect(actual).toMatchObject({totalVnd:'100000',projection:{stats:[
    {label:'Giá vốn ròng (VND)',value:'150000.000000'},{label:'Lợi nhuận gộp (VND)',value:'-50000.000000'},{label:'Tỷ suất gộp (%)',value:'-50.00'}
  ]},rows:[expect.objectContaining({id:soldLoss.id,amountVnd:'100000',values:['100000','0','150000.000000','-50000.000000','-50.00']})]});
},60000);
