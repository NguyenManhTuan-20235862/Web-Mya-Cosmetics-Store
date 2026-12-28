import {reconcileCashbook} from '../../apps/server/src/modules/cashbook/reconciliation.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate,migrations} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage176_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5306';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,warehouse:string,unit:string,customer:string,cookie:string,cash:string;
const call=(method:'GET'|'POST'|'PATCH'|'DELETE',url:string,payload?:object)=>
  app.inject({method,url:'/api/v1'+url,headers:{cookie,origin},...(payload&&{payload})});
async function get(url:string){const r=await call('GET',url);expect(r.statusCode,r.body).toBe(200);return r.json();}
async function post(url:string,payload:object,status=200){const r=await call('POST',url,payload);expect(r.statusCode,r.body).toBe(status);return r.json();}
beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test');
  root=makeDb(u.href);await root.schema.createSchema(schema).execute();
  u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3206,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage176-test',PINO_LEVEL:'error',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin mẫu',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
  cookie='mya_session='+token;
  warehouse=(await db.insertInto('warehouses').values({code:'R176',name:'Kho kiểm thử'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-176-R',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,name:string,price='10000',categoryId:string|null=null,stock=20,cost='1000'){
  const id=(await db.insertInto('products').values({sku:code,name,base_unit_id:unit,sale_price_vnd:price,category_id:categoryId}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:stock,unitCost:cost}]));
  return id;
}
const line=(productId:string,quantity:number,price:string,overrideUnitPriceVnd?:string)=>({clientLineId:randomUUID(),productId,unitId:unit,quantity,expectedFactor:1,expectedUnitPriceVnd:price,...(overrideUnitPriceVnd===undefined?{}:{overrideUnitPriceVnd})});
const pos=(lines:ReturnType<typeof line>[],total:string,sellerId?:string)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:total,cashTenderVnd:total,bankVnd:'0',confirmed:true,lines,...(sellerId&&{sellerId})});
it('176.1/2: two immutable rows for one SKU, total stock guard, exact 324000 and original-line return 60000',async()=>{
  const a=await sku('176-SPLIT','Hàng mẫu tách','68000',null,5,'65000');
  const rows=[line(a,3,'68000'),line(a,2,'68000','60000')];
  const tooMany=await call('POST','/pos/checkout',pos([...rows,line(a,1,'68000')],'392000'));expect(tooMany.statusCode,tooMany.body).toBe(409);
  const body=pos(rows,'324000'),invoice=await post('/pos/checkout',body);expect(await post('/pos/checkout',body)).toEqual(invoice);
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',a).executeTakeFirstOrThrow()).on_hand).toBe(0);
  const detail=await get('/invoices/'+invoice.id);expect(detail.lines).toHaveLength(2);expect(new Set(detail.lines.map((x:{id:string})=>x.id)).size).toBe(2);
  const second=detail.lines.find((x:{unitPriceVnd:string})=>x.unitPriceVnd==='60000');expect(second).toMatchObject({quantity:2,unitPriceVnd:'60000',originalUnitPriceVnd:'68000'});
  const ret=await post('/sales-returns',{requestId:randomUUID(),invoiceId:invoice.id,expectedValueVnd:'60000',confirmedSellable:true,reason:'Trả đúng dòng mẫu',lines:[{invoiceLineId:second.id,quantity:1}]});expect(ret.returnValueVnd).toBe('60000');
  expect((await call('POST','/sales-returns',{requestId:randomUUID(),invoiceId:invoice.id,expectedValueVnd:'120000',confirmedSellable:true,reason:'Trả vượt dòng',lines:[{invoiceLineId:second.id,quantity:2}]})).statusCode).toBe(409);
  const replacement=await sku('176-EXCHANGE','Mẫu hàng đổi','60000',null,2);
  const posPrices=(await get('/sales-returns/exchange-source?sourceKind=POS&invoiceId='+invoice.id)).lines.map((l:{quantitySold:number;unitPriceVnd:string})=>[l.quantitySold,l.unitPriceVnd]).sort();
  expect(posPrices).toEqual([[2,'60000'],[3,'68000']]);
  const exchanged=await post('/sales-returns/exchange',{requestId:randomUUID(),sourceKind:'POS',invoiceId:invoice.id,expectedValueVnd:'60000',expectedDebtOffsetVnd:'0',expectedCreditVnd:'60000',expectedNewTotalVnd:'60000',cashTenderVnd:'0',bankVnd:'0',confirmed:true,reason:'Đổi đúng dòng thứ hai',lines:[{invoiceLineId:second.id,quantity:1,sellable:true}],newLines:[{productId:replacement,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'60000'}]});expect(exchanged.returnValueVnd).toBe('60000');
  const audit=await db.selectFrom('audit_logs').select('details').where('entity_id','=',invoice.id).where('action','=','pos.price_override').executeTakeFirstOrThrow();expect(JSON.stringify(audit.details)).toContain('68000');expect(JSON.stringify(audit.details)).toContain('60000');
  expect((await reconcileCashbook(db)).ok).toBe(true);
});const booking=async(productId:string,quantity:number,extra:object={})=>{const b=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId,unitId:unit,quantity}],...extra},201);await post('/bookings/'+b.id+'/open',{});return (await get('/bookings?id='+b.id)).items[0];};
const deposit=async(id:string,amountVnd:string)=>{const info=await get('/bookings/'+id+'/deposits');return post('/bookings/'+id+'/deposits',{requestId:randomUUID(),expectedVersion:info.version,accountId:cash,amountVnd,note:'Cọc mẫu',confirmed:true},201);};
const bookingDetails=async(id:string)=>(await get('/bookings?id='+id)).items[0];
const refund=async(id:string,receiptId:string,amountVnd:string)=>{const info=await get('/bookings/'+id+'/deposits');return post('/bookings/'+id+'/deposits/'+receiptId+'/refund',{requestId:randomUUID(),expectedVersion:info.version,amountVnd,note:'Hoàn mẫu',confirmed:true});};
const deliveryBody=(b:{id:string;version:number},lines:{id:string;productId:string;unitId:string;quantity:number;unitFactor:number;unitPriceVnd:string}[],total:string,extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,bookingId:b.id,expectedBookingVersion:b.version,recipient:'Khách thử',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:total,confirmed:true,lines:lines.map(l=>({bookingLineId:l.id,productId:l.productId,unitId:l.unitId,quantity:l.quantity,expectedFactor:l.unitFactor,expectedUnitPriceVnd:l.unitPriceVnd})),...extra});
it('176.1/4/7 booking split identities, price list snapshot, expected date before shipment and immutable created date',async()=>{
  const a=await sku('176-BOOK-SPLIT','Mẫu đặt','100000');
  const list=(await db.insertInto('sale_price_lists').values({name:'Bảng thử 176',active:true,starts_at:new Date(Date.now()-86400000),ends_at:new Date(Date.now()+86400000),created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('sale_price_overrides').values({price_list_id:list,product_id:a,unit_id:unit,price_vnd:'80000'}).execute();
  const expectedAt=new Date(Date.now()+48*3600000).toISOString();
  const b=await booking(a,1,{priceListId:list,expectedAt,lines:[{productId:a,unitId:unit,quantity:2,clientLineId:randomUUID(),note:'Dòng 1'},{productId:a,unitId:unit,quantity:1,clientLineId:randomUUID(),discount:{kind:'AMOUNT',value:'10000'},note:'Dòng 2'}]});
  expect(b.totalVnd).toBe('230000');expect(b.priceListId).toBe(list);expect(b.lines).toHaveLength(2);expect(b.lines[0].id).not.toBe(b.lines[1].id);
  const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10),expectedDay=new Date(Date.parse(expectedAt)+7*3600000).toISOString().slice(0,10);
  const report=await post('/reports/snapshots',{report:'BOOKING_GOODS',from:day,to:day,expectedFrom:expectedDay,expectedTo:expectedDay,sku:'176-BOOK-SPLIT'},201);expect(report.totalVnd).toBe('230000');
  const yesterday=new Date(Date.now()-86400000+7*3600000).toISOString().slice(0,10);
  await post('/bookings/'+b.id+'/deposits',{requestId:randomUUID(),expectedVersion:b.version,accountId:cash,amountVnd:'10000',note:'Cọc trước sửa ngày',confirmed:true},201);
  const prior=await bookingDetails(b.id),p=await get('/bookings/'+b.id+'/deposits');
  const body={requestId:randomUUID(),expectedVersion:prior.version,bookedDate:yesterday,confirmed:true};
  const changed=await call('PATCH','/bookings/'+b.id+'/booked-date',body);expect(changed.statusCode,changed.body).toBe(200);
  expect((await call('PATCH','/bookings/'+b.id+'/booked-date',body)).json()).toEqual(changed.json());
  expect((await call('PATCH','/bookings/'+b.id+'/booked-date',{...body,requestId:randomUUID(),expectedVersion:changed.json().version,bookedDate:'2099-01-01'})).statusCode).toBe(422);
  const after=await bookingDetails(b.id);expect(after.createdAt).toBe(prior.createdAt);expect(new Date(Date.parse(after.bookedAt)+7*3600000).toISOString().slice(0,10)).toBe(yesterday);
  expect((await get('/bookings/'+b.id+'/deposits')).history).toEqual(p.history);
  const filtered=await post('/reports/snapshots',{report:'BOOKING_GOODS',from:yesterday,to:yesterday,expectedFrom:expectedDay,expectedTo:expectedDay,sku:'176-BOOK-SPLIT'},201);expect(filtered.totalVnd).toBe('230000');
  await db.updateTable('sale_price_lists').set({active:false}).where('id','=',list).execute();
  const delivery=await post('/delivery-invoices',deliveryBody(after,after.lines,'230000'));
  const details=await get('/invoices/'+delivery.invoiceId);expect(details.lines).toHaveLength(2);expect(details.priceListId).toBe(list);
  const shipment=await get('/shipments/'+delivery.id);expect(shipment.expectedAt).toBe(expectedAt);
});
it('176.5/6 merge exact net and real deposit lineage; underfill, refund, pre-pickup cancel restore retained cash and stock demand',async()=>{
  const a=await sku('176-MERGE','Mẫu gộp','100000');
  const first=await booking(a,3,{documentDiscount:{kind:'AMOUNT',value:'1'}}),second=await booking(a,2);
  const p1=await deposit(first.id,'250000'),p2=await deposit(second.id,'150000');
  const oldDate=new Date(Date.now()-86400000+7*3600_000).toISOString().slice(0,10);const firstNow=await bookingDetails(first.id);const changedDate=await call('PATCH','/bookings/'+first.id+'/booked-date',{requestId:randomUUID(),expectedVersion:firstNow.version,bookedDate:oldDate,confirmed:true});expect(changedDate.statusCode).toBe(200);
  const prior1=await bookingDetails(first.id),prior2=await bookingDetails(second.id),before=await db.selectFrom('cashbook_cash_entries').select('id').execute();
  const body={requestId:randomUUID(),primaryId:first.id,confirmed:true,sources:[{id:first.id,expectedVersion:prior1.version},{id:second.id,expectedVersion:prior2.version}]};
  const merged=await post('/bookings/merge',body);expect(await post('/bookings/merge',body)).toEqual(merged);expect((await bookingDetails(first.id)).status).toBe('MERGED');expect((await bookingDetails(second.id)).status).toBe('MERGED');
  const detail=await bookingDetails(merged.id);expect(detail.bookedAt).toBe(prior1.bookedAt);expect(detail.totalVnd).toBe('499999');const denied=await call('PATCH','/bookings/'+merged.id,{requestId:randomUUID(),expectedVersion:detail.version,note:'Không được sửa số lượng',lines:detail.lines.map((l:{id:string;productId:string;quantity:number},i:number)=>({lineId:l.id,productId:l.productId,quantity:l.quantity+(i===0?1:0)}))});expect(denied.statusCode).toBe(409);await expect(sql`update booking_lines set quantity=quantity+1 where id=${detail.lines[0].id}`.execute(db)).rejects.toMatchObject({code:'23514'});expect(detail.lines.map((r:{netVnd:string})=>r.netVnd).sort()).toEqual(['200000','299999']);
  const d=await get('/bookings/'+merged.id+'/deposits');expect(d.availableVnd).toBe('400000');const mergedPrint=await db.selectFrom('print_documents').select('snapshot').where('kind','=','BOOKING').where('source_id','=',merged.id).where('format','=','A4').orderBy('source_version','desc').executeTakeFirstOrThrow();expect(mergedPrint.snapshot).toMatchObject({totals:expect.arrayContaining([expect.objectContaining({label:'Đã nhận cọc ròng',amount:'400000'})])});expect((await get('/product-catalog?q=176-MERGE')).items[0].skus[0].bookedQuantity).toBe('5');expect(d.receipts.map((r:{id:string})=>r.id).sort()).toEqual([p1.id,p2.id].sort());expect(await db.selectFrom('cashbook_cash_entries').select('id').execute()).toEqual(before);
  const source=detail.lines.find((l:{quantity:number})=>l.quantity===3),other=detail.lines.find((l:{quantity:number})=>l.quantity===2);
  const selected=[{...source,quantity:1},{...other,quantity:2}]; // 299999 × 1/3 half-up = 100000, plus 200000 = 300000.
  expect((await call('POST','/delivery-invoices',deliveryBody(detail,selected,'300000'))).statusCode).toBe(409);
  const converted=await post('/delivery-invoices',deliveryBody(detail,selected,'300000',{finishReason:'Kết thúc phần thiếu mẫu'}));
  const closed=await bookingDetails(merged.id);expect(closed.status).toBe('COMPLETED');expect((await get('/product-catalog?q=176-MERGE')).items[0].skus[0].bookedQuantity).toBe('0');expect(closed.hasPendingDeposit).toBe(true);expect(closed.lines.reduce((n:number,l:{quantity:number})=>n+l.quantity,0)).toBe(5);
  expect((await get('/bookings/'+merged.id+'/deposits')).availableVnd).toBe('100000');expect(await db.selectFrom('cashbook_cash_entries').select('id').execute()).toEqual(before);
  const remain=(await get('/bookings/'+merged.id+'/deposits')).receipts.find((r:{availableVnd:string})=>r.availableVnd==='100000');expect(remain).toBeTruthy();await refund(merged.id,remain.id,'100000');const over=await get('/bookings/'+merged.id+'/deposits');expect((await call('POST','/bookings/'+merged.id+'/deposits/'+remain.id+'/refund',{requestId:randomUUID(),expectedVersion:over.version,amountVnd:'1',note:'No duplicate refund',confirmed:true})).statusCode).toBe(409);
  expect((await get('/bookings/'+merged.id+'/deposits')).availableVnd).toBe('0');expect((await reconcileCashbook(db)).ok).toBe(true);
  await post('/delivery-invoices/'+converted.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Hủy trước lấy hàng'});
  const reopened=await bookingDetails(merged.id);expect(reopened.status).toBe('OPEN');expect((await get('/product-catalog?q=176-MERGE')).items[0].skus[0].bookedQuantity).toBe('5');expect(reopened.lines.reduce((n:number,l:{quantity:number})=>n+l.quantity,0)).toBe(5);expect((await get('/bookings/'+merged.id+'/deposits')).availableVnd).toBe('300000');
  expect((await reconcileCashbook(db)).ok).toBe(true);
  const finished=await post('/bookings/'+merged.id+'/finish',{requestId:randomUUID(),expectedVersion:reopened.version,reason:'Kết thúc không giao',confirmed:true});expect(finished.status).toBe('FINISHED');expect((await get('/bookings/'+merged.id+'/deposits')).availableVnd).toBe('300000');
},120000);
it('176.1/2 direct delivery split stock checked in total, pickup line identity, Staff forged override denied',async()=>{
  const a=await sku('176-DEL-SPLIT','Giao tách mẫu','68000',null,5,'65000'),rows=[line(a,3,'68000'),line(a,2,'68000','60000')];
  const make=(ls:ReturnType<typeof line>[],amount:string)=>({requestId:randomUUID(),warehouseId:warehouse,customerId:customer,recipient:'Khách mẫu',phone:'0900000000',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:amount,confirmed:true,lines:ls});
  expect((await call('POST','/delivery-invoices',make([...rows,line(a,1,'68000')],'392000'))).statusCode).toBe(409);
  const delivery=await post('/delivery-invoices',make(rows,'324000'));expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',a).executeTakeFirstOrThrow()).on_hand).toBe(5);
  for(const [to,expectedVersion] of [['PICKING',1],['PICKED_UP',2],['IN_TRANSIT',3],['DELIVERED',4]] as const)await post('/shipments/'+delivery.id+'/transitions',{requestId:randomUUID(),to,expectedVersion,confirmed:true});
  expect((await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',a).executeTakeFirstOrThrow()).on_hand).toBe(0);
  const details=await get('/invoices/'+delivery.invoiceId),second=details.lines.find((l:{unitPriceVnd:string})=>l.unitPriceVnd==='60000');expect(second).toMatchObject({quantity:2,originalUnitPriceVnd:'68000'});
  const bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'00176001',name:'Quỹ giao mẫu',holder:'Fixture',note:'',isDefault:true},201)).id;
  await post('/delivery/cod',{requestId:randomUUID(),reference:'176-split-COD',accountId:bank,confirmed:true,rows:[{shipmentId:delivery.id,expectedVersion:5,netVnd:'324000',feeVnd:'0'}]});
  const replacement=await sku('176-DEL-NEW','Hàng đổi mẫu','60000',null,2);
  const deliveryPrices=(await get('/sales-returns/exchange-source?sourceKind=DELIVERY&invoiceId='+delivery.invoiceId)).lines.map((l:{quantitySold:number;unitPriceVnd:string})=>[l.quantitySold,l.unitPriceVnd]).sort();
  expect(deliveryPrices).toEqual([[2,'60000'],[3,'68000']]);
  const exchange=await post('/sales-returns/exchange',{requestId:randomUUID(),sourceKind:'DELIVERY',invoiceId:delivery.invoiceId,expectedValueVnd:'60000',expectedDebtOffsetVnd:'0',expectedCreditVnd:'60000',expectedNewTotalVnd:'60000',cashTenderVnd:'0',bankVnd:'0',confirmed:true,reason:'Đổi dòng giao 60k',lines:[{invoiceLineId:second.id,quantity:1,sellable:true}],newLines:[{productId:replacement,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'60000'}]});expect(exchange.returnValueVnd).toBe('60000');
  const staff=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Staff sample',role:'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;
  for(const permission_code of ['invoice.view','invoice.create','invoice.payment.collect','product.view','product.saleprice.view','customer.view','customer.sensitive.view','finance.revenue.view','shipment.view','shipment.create'])await db.insertInto('user_permissions').values({user_id:staff,permission_code}).execute();
  const token=randomUUID();await db.insertInto('sessions').values({user_id:staff,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  const staffCall=(url:string,payload?:object)=>app.inject({method:payload?'POST':'GET',url:'/api/v1'+url,headers:{cookie:'mya_session='+token,origin},...(payload&&{payload})});
  expect((await staffCall('/pos/checkout',pos([line(replacement,1,'60000','1')],'1'))).statusCode).toBe(403);
  expect((await staffCall('/delivery-invoices',make([line(replacement,1,'60000','1')],'1'))).statusCode).toBe(403);
  const pick=await staffCall('/pos/items?warehouseId='+warehouse+'&q=176-DEL-NEW');expect(pick.statusCode).toBe(200);expect(pick.json().items[0]).not.toHaveProperty('unitCostVnd');
});it('176.5/6 Staff own booking only, no historical deposit, concurrent merge serialized without duplicate demand',async()=>{
 const a=await sku('176-STAFF-MERGE','Staff mẫu','10000');
 const staff=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Staff booking sample',role:'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;
 for(const permission_code of ['booking.view','booking.create','booking.edit','product.view','product.saleprice.view','customer.view'])await db.insertInto('user_permissions').values({user_id:staff,permission_code}).execute();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:staff,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 const request=(url:string,payload?:object,method:'POST'|'PATCH'='POST')=>app.inject({method:payload?method:'GET',url:'/api/v1'+url,headers:{cookie:'mya_session='+token,origin},...(payload&&{payload})});
 const make=async()=>{const created=await request('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:a,unitId:unit,quantity:2}]});expect(created.statusCode,created.body).toBe(201);const b=created.json();expect((await request('/bookings/'+b.id+'/open',{})).statusCode).toBe(200);const r=await request('/bookings?id='+b.id);expect(r.statusCode).toBe(200);return r.json().items[0];};
 const p=await make(),q=await make(),foreign=await booking(a,1);
 expect(p.canMerge).toBe(true);expect(p.canFinish).toBe(true);expect(p).not.toHaveProperty('paidVnd');
 const mergeCmd=(x:typeof p,y:typeof p)=>({requestId:randomUUID(),primaryId:x.id,confirmed:true,sources:[{id:x.id,expectedVersion:x.version},{id:y.id,expectedVersion:y.version}]});
 expect((await request('/bookings/merge',mergeCmd(p,foreign))).statusCode).toBe(404);
 const history=await make(),receipt=await deposit(history.id,'10000');await refund(history.id,receipt.id,'10000');
 const hasHistory=await bookingDetails(history.id);
 expect((await request('/bookings/merge',mergeCmd(p,hasHistory))).statusCode).toBe(403);
 const finishCmd=(x:typeof p)=>({requestId:randomUUID(),expectedVersion:x.version,reason:'Không giao mẫu',confirmed:true});
 expect((await request('/bookings/'+history.id+'/finish',finishCmd(hasHistory))).statusCode).toBe(403);
 expect((await request('/bookings/'+p.id+'/booked-date',{requestId:randomUUID(),expectedVersion:p.version,bookedDate:'2026-01-01',confirmed:true},'PATCH')).statusCode).toBe(403);
 const pair=await Promise.all([request('/bookings/merge',mergeCmd(p,q)),request('/bookings/merge',mergeCmd(p,q))]);expect(pair.map(r=>r.statusCode).sort()).toEqual([200,409]);
 const target=pair.find(r=>r.statusCode===200)!.json(),row=await bookingDetails(target.id);expect(row.lines.reduce((n:number,l:{quantity:number})=>n+l.quantity,0)).toBe(4);
 const before=await db.selectFrom('cashbook_cash_entries').selectAll().execute();
 const finish=finishCmd(row),done=await request('/bookings/'+target.id+'/finish',finish);expect(done.statusCode,done.body).toBe(200);expect((await request('/bookings/'+target.id+'/finish',finish)).json()).toEqual(done.json());
 expect(await db.selectFrom('cashbook_cash_entries').selectAll().execute()).toEqual(before);
 expect((await reconcileCashbook(db)).ok).toBe(true);
 expect((await get('/product-catalog?q=176-STAFF-MERGE')).items[0].skus[0].bookedQuantity).toBe('3');
},120000);
it('176.5 merge racing actual invoice conversion cannot both commit',async()=>{
 const a=await sku('176-MERGE-RACE','Mẫu đồng thời','10000',null,5);
 const first=await booking(a,2),second=await booking(a,1);
 const merge={requestId:randomUUID(),primaryId:first.id,confirmed:true,sources:[{id:first.id,expectedVersion:first.version},{id:second.id,expectedVersion:second.version}]};
 const sell={requestId:randomUUID(),warehouseId:warehouse,expectedVersion:first.version,receivedCashVnd:'20000'};
 const [m,s]=await Promise.all([call('POST','/bookings/merge',merge),call('POST','/bookings/'+first.id+'/confirm-local-pos',sell)]);
 expect([m.statusCode,s.statusCode].sort()).toEqual([200,409]);
 const state=await bookingDetails(first.id),stock=(await db.selectFrom('stock_balances').select('on_hand').where('product_id','=',a).executeTakeFirstOrThrow()).on_hand;
 if(m.statusCode===200){expect(state.status).toBe('MERGED');expect(stock).toBe(5);expect((await get('/product-catalog?q=176-MERGE-RACE')).items[0].skus[0].bookedQuantity).toBe('3');}
 else{expect(state.status).toBe('COMPLETED');expect(stock).toBe(3);expect((await get('/product-catalog?q=176-MERGE-RACE')).items[0].skus[0].bookedQuantity).toBe('1');}
 expect((await reconcileCashbook(db)).ok).toBe(true);
},120000);
it('176.6 authorized Staff underfills own delivery using real deposit; pending excess remains Admin-only',async()=>{
 const a=await sku('176-STAFF-UNDERFILL','Mẫu giao thiếu Staff','10000',null,5);
 const staff=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Staff delivery sample',role:'STAFF'}).returning('id').executeTakeFirstOrThrow()).id;
 for(const permission_code of ['booking.view','booking.create','booking.edit','product.view','product.saleprice.view','customer.view','customer.sensitive.view','invoice.view','invoice.create','shipment.view','shipment.create'])await db.insertInto('user_permissions').values({user_id:staff,permission_code}).execute();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:staff,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
 const request=(url:string,payload?:object)=>app.inject({method:payload?'POST':'GET',url:'/api/v1'+url,headers:{cookie:'mya_session='+token,origin},...(payload&&{payload})});
 const created=await request('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:a,unitId:unit,quantity:5}]});expect(created.statusCode,created.body).toBe(201);const id=created.json().id;
 expect((await request('/bookings/'+id+'/open',{})).statusCode).toBe(200);
 const receipt=await deposit(id,'40000'),before=await db.selectFrom('cashbook_cash_entries').selectAll().execute();
 const open=(await request('/bookings?id='+id)).json().items[0];expect(open.canConvertDelivery).toBe(true);expect(open.availableDepositVnd).toBe('40000');expect(open).not.toHaveProperty('paidVnd');
 const shipmentRequest=deliveryBody(open,[{...open.lines[0],quantity:3}],'30000',{finishReason:'Mẫu giao thiếu đúng quyền'});
 const shipment=await request('/delivery-invoices',shipmentRequest);expect(shipment.statusCode,shipment.body).toBe(200);
 expect((await request('/delivery-invoices',shipmentRequest)).json()).toEqual(shipment.json());
 const closed=(await request('/bookings?id='+id)).json().items[0];expect(closed.status).toBe('COMPLETED');expect(closed.hasPendingDeposit).toBe(true);expect(closed.availableDepositVnd).toBeNull();expect(closed).not.toHaveProperty('paidVnd');
 expect((await request('/bookings/'+id+'/deposits')).statusCode).toBe(403);
 expect((await request('/bookings/'+id+'/deposits/'+receipt.id+'/refund',{requestId:randomUUID(),expectedVersion:closed.version,amountVnd:'10000',note:'Forbidden Staff refund',confirmed:true})).statusCode).toBe(403);
 expect(await db.selectFrom('cashbook_cash_entries').selectAll().execute()).toEqual(before);
 expect((await get('/bookings/'+id+'/deposits')).availableVnd).toBe('10000');expect((await get('/product-catalog?q=176-STAFF-UNDERFILL')).items[0].skus[0].bookedQuantity).toBe('0');
 expect((await reconcileCashbook(db)).ok).toBe(true);
},120000);
it('176 review: finished booking leaves totals and default report together; a canceled invoice blocks merge up front',async()=>{
  const a=await sku('176-REVIEW','Mẫu soát lại','100000'),day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const done=await booking(a,3);await deposit(done.id,'100000');const current=await bookingDetails(done.id);
  await post('/bookings/'+done.id+'/finish',{requestId:randomUUID(),expectedVersion:current.version,reason:'Khách không lấy',confirmed:true});
  const open=await booking(a,2);await deposit(open.id,'50000');
  const list=await get('/bookings?page=1&pageSize=20&product=176-REVIEW');
  expect(list.items).toHaveLength(2);expect(list.totals).toEqual({totalVnd:'200000',paidVnd:'50000'});
  const report=(bookingStatuses?:string[])=>post('/reports/snapshots',{report:'BOOKING_GOODS',from:day,to:day,sku:'176-REVIEW',...(bookingStatuses&&{bookingStatuses})},201);
  expect((await report()).totalVnd).toBe('200000');expect((await report(['FINISHED'])).totalVnd).toBe('300000');
  const used=await bookingDetails(open.id);expect(used.canMerge).toBe(true);
  const invoice=await post('/delivery-invoices',deliveryBody(used,used.lines,'200000'));
  await post('/delivery-invoices/'+invoice.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Hủy trước lấy hàng'});
  expect(await bookingDetails(open.id)).toMatchObject({status:'OPEN',canMerge:false,canFinish:true});
  expect((await reconcileCashbook(db)).ok).toBe(true);
},60000);
it('176 review: upgrades a database that already has bookings, keeping dates and printed revisions',async()=>{
  const name='stage176up_'+randomUUID().replaceAll('-',''),u=new URL(process.env.TEST_DATABASE_URL!);
  u.searchParams.set('options','-csearch_path='+name);const old=makeDb(u.href);
  type MigrationDb=Parameters<typeof migrations['126_split_sale_lines']['up']>[0];
  const run=(keys:string[])=>old.transaction().execute(async trx=>{for(const key of keys)await migrations[key as keyof typeof migrations].up(trx as unknown as MigrationDb);});
  try{
    await root.schema.createSchema(name).execute();
    const keys=Object.keys(migrations).sort();await run(keys.filter(k=>k<'126_'));
    const user=(await old.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Cũ',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
    await sql`insert into bookings(code,status,created_by,note,request_id,input_hash,created_at) values
      ('DH-CU-1','OPEN',${user},'',${randomUUID()},'fixture','2026-01-02T03:04:05Z'),('DH-CU-2','DRAFT',${user},'',${randomUUID()},'fixture','2026-02-03T04:05:06Z')`.execute(old);
    const base=(await old.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
    const item=(await old.insertInto('products').values({sku:'CU-1',name:'Hàng cũ',base_unit_id:base,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
    await old.transaction().execute(async trx=>{
      await sql`insert into booking_lines(booking_id,product_id,unit_id,position,sku_snapshot,name_snapshot,unit_snapshot,quantity,unit_factor,unit_price_vnd)
        select id,${item},${base},0,'CU-1','Hàng cũ','Chai',1,1,10000 from bookings`.execute(trx);
      await sql`update bookings set version=version+1`.execute(trx);
    });
    const prints=async()=>(await sql`select * from print_documents order by id`.execute(old)).rows,before=await prints();expect(before.length).toBeGreaterThan(0);
    // Same as production: every pending migration runs in one transaction.
    await run(keys.filter(k=>k>='126_'));
    expect((await sql`select code,version,booked_at=created_at as same from bookings order by code`.execute(old)).rows).toEqual([{code:'DH-CU-1',version:2,same:true},{code:'DH-CU-2',version:2,same:true}]);
    expect(await prints()).toEqual(before);
    expect((await sql`select 1 from pg_trigger where tgrelid='bookings'::regclass and not tgisinternal and tgenabled='D'`.execute(old)).rows).toHaveLength(0);
  }finally{await old.destroy();await root.schema.dropSchema(name).ifExists().cascade().execute();}
},120000);
