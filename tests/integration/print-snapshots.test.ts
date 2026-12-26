import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {processPrintJob} from '../../apps/server/src/platform/print-jobs.js';
import {processPrintBankRefresh} from '../../apps/server/src/modules/documents/print-bank-refresh.js';
import {renderPrintHtml} from '../../apps/server/src/modules/documents/print-pdf.js';
import {vietQrDataUrl,vietQrPayload} from '../../apps/server/src/modules/documents/vietqr.js';
import {down as rollbackPrintBankRefresh,up as installPrintBankRefresh} from '../../apps/server/migrations/111-print-bank-refresh.js';
import {Readable} from 'node:stream';
const schema='print151_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,staffId:string,bank:string,actor:string,warehouse:string,unit:string,product:string,customer:string;
async function session(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),
    expires_at:new Date(Date.now()+300000)}).execute();
  if(role==='ADMIN') actor=id;else staffId=id;
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST'|'PUT'|'PATCH',url:string,payload?:object,cookie=admin,requestOrigin=origin)=>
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
async function drainBankRefresh(){
  for(let i=0;i<20;i++){if(!(await processPrintBankRefresh(db)))return;}
  throw Error('Print bank refresh did not finish the test queue');
}
const sale=(extra:object={})=>({requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'10000',
  cashTenderVnd:'10000',bankVnd:'0',confirmed:true,
  lines:[{productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}],...extra});

it('captures private immutable invoice snapshots and produces actual A4/K80 PDFs',async()=>{
  const invoice=await post('/pos/checkout',sale({cashTenderVnd:'0',allowReceivable:true,customerId:customer}));
  const url='/print-documents/source/POS_INVOICE/'+invoice.id;
  expect((await call('GET',url,undefined,'')).statusCode).toBe(401);
  expect((await call('GET',url,undefined,staff)).statusCode).toBe(403);
  const pending=await call('GET',url);
  expect(pending.statusCode,pending.body).toBe(200);
  expect(pending.json()).toEqual(expect.arrayContaining([
    expect.objectContaining({format:'A4',status:'PENDING'}),
    expect.objectContaining({format:'K80',status:'PENDING'}),
  ]));
  expect(pending.body).not.toMatch(/snapshot|object_key|0012345/);
  const documents=await db.selectFrom('print_documents').selectAll().where('source_id','=',invoice.id).execute();
  expect(documents).toHaveLength(2);
  expect(documents[0]!.snapshot).toMatchObject({bank:{amount:'10000',bankCode:'VCB',account:'0012345'}});
  const snap=documents[0]!.snapshot;
  const html=renderPrintHtml('POS_INVOICE','A4',snap);
  expect(html).toContain('data:image/gif;base64,');
  await expect(db.updateTable('print_documents').set({snapshot:{changed:true}}).where('id','=',documents[0]!.id).execute()).rejects.toMatchObject({code:'23514'});
  await sql`update store_profile set name='Changed after invoice'`.execute(db);
  const unchanged=await db.selectFrom('print_documents').select('snapshot').where('id','=',documents[0]!.id).executeTakeFirstOrThrow();
  expect(unchanged.snapshot).toEqual(snap);
  const files=new Map<string,Buffer>();
  vi.spyOn(storage,'putPdf').mockImplementation(async(key,bytes)=>{files.set(key,bytes);});
  vi.spyOn(storage,'getPdf').mockImplementation(async(key)=>({Body:Readable.from([files.get(key)!])}) as Awaited<ReturnType<Storage['getPdf']>>);
  const log={error:vi.fn()};
  for(let i=0;i<2;i++)expect(await processPrintJob(db,storage,log)).toBe(true);
  expect(log.error).not.toHaveBeenCalled();
  expect(await processPrintJob(db,storage,log)).toBe(false);
  const ready=await db.selectFrom('print_documents').selectAll().where('source_id','=',invoice.id).execute();
  for(const document of ready){
    expect(document.status).toBe('READY');
    const bytes=files.get(document.object_key!)!;
    expect(bytes.subarray(0,5).toString()).toBe('%PDF-');
    expect(document.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
    const width=Number(bytes.toString('latin1').match(/\/MediaBox \[0 0 ([\d.]+) [\d.]+\]/)?.[1]);
    expect(width).toBeCloseTo(document.format==='A4'?595:227,-1);
    const downloaded=await call('GET','/print-documents/'+document.id+'/pdf');
    expect(downloaded.statusCode).toBe(200);
    expect(downloaded.headers['content-type']).toContain('application/pdf');
    expect(downloaded.rawPayload).toEqual(bytes);
    expect((await call('GET','/print-documents/'+document.id+'/pdf',undefined,'')).statusCode).toBe(401);
    expect((await call('GET','/print-documents/'+document.id+'/pdf',undefined,staff)).statusCode).toBe(403);
  }
  const paid=await post('/pos/checkout',sale());
  const paidRows=()=>db.selectFrom('print_documents').selectAll().where('source_id','=',paid.id).orderBy('format').execute();
  const paidBefore=await paidRows();
  expect(paidBefore[0]!.snapshot).toMatchObject({bank:null});
  expect(renderPrintHtml('POS_INVOICE','A4',paidBefore[0]!.snapshot)).not.toContain('data:image/gif;base64,');

  // Default-bank setting commits during the object fetch of a previously READY PDF.
  // An old link must not return bytes after that completed switch.
  const oldA4=ready.find(r=>r.format==='A4')!;
  let replacement:{id:string;version:number}|undefined;
  let body:Readable|undefined;
  vi.mocked(storage.getPdf).mockImplementationOnce(async key=>{
    replacement=await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'BIDV',bankNumber:'0012346',
      holder:'Fixture new',name:'Race fixture bank',note:'',isDefault:true},201);
    body=Readable.from([files.get(key)!]);
    return {Body:body} as Awaited<ReturnType<Storage['getPdf']>>;
  });
  const raced=await call('GET','/print-documents/'+oldA4.id+'/pdf');
  expect(raced.statusCode).toBe(409);expect(raced.json().code).toBe('PRINT_SUPERSEDED');
  expect(body?.destroyed).toBe(true);
  const waiting=await call('GET',url);
  expect(waiting.json()).toEqual(expect.arrayContaining([expect.objectContaining({id:oldA4.id,status:'PENDING',sourceVersion:oldA4.source_version})]));
  expect(waiting.json().every((r:{status:string})=>r.status==='PENDING')).toBe(true);
  await drainBankRefresh();
  const latest=()=>db.selectFrom('print_documents').selectAll().where('source_id','=',invoice.id).where('format','=','A4')
    .orderBy('source_version','desc').executeTakeFirstOrThrow();
  const switched=await latest();
  expect(switched.source_version).toBe(oldA4.source_version+1);
  expect(switched.snapshot).toMatchObject({bank:{bankCode:'BIDV',account:'0012346',holder:'Fixture new',amount:'10000'}});
  const qr=vietQrPayload({bankCode:'BIDV',account:'0012346',amount:'10000'},(switched.snapshot as {code:string}).code);
  expect(qr).not.toBeNull();
  expect(renderPrintHtml('POS_INVOICE','A4',switched.snapshot)).toContain(vietQrDataUrl(qr!));
  // Prioritize just this technical PDF job in the isolated test queue; the
  // real worker still claims/renders/stores it, using the current snapshot.
  await db.updateTable('print_documents').set({run_at:new Date(0)}).where('id','=',switched.id).execute();
  expect(await processPrintJob(db,storage,log)).toBe(true);
  const switchedReady=await latest();expect(switchedReady.status).toBe('READY');
  const switchedBytes=files.get(switchedReady.object_key!)!;
  expect(switchedBytes.subarray(0,5).toString()).toBe('%PDF-');
  expect(switchedReady.sha256).toBe(createHash('sha256').update(switchedBytes).digest('hex'));
  expect(switchedReady.sha256).not.toBe(oldA4.sha256);
  const freshPdf=await call('GET','/print-documents/'+switchedReady.id+'/pdf');
  expect(freshPdf.statusCode).toBe(200);expect(freshPdf.rawPayload).toEqual(switchedBytes);
  expect(await paidRows()).toEqual(paidBefore);
  expect(await db.selectFrom('print_documents').selectAll().where('id','=',oldA4.id).executeTakeFirstOrThrow()).toEqual(oldA4);
  expect(createHash('sha256').update(files.get(oldA4.object_key!)!).digest('hex')).toBe(oldA4.sha256);

  // Remove an unused default account through the actual API, then restore the
  // original bank. No stale QR can be downloaded in either pending interval.
  expect(replacement).toBeDefined();
  await post('/cashbook/accounts/'+replacement!.id+'/remove',{requestId:randomUUID(),expectedVersion:replacement!.version});
  expect((await call('GET','/print-documents/'+switched.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  await drainBankRefresh();
  expect((await latest()).snapshot).toMatchObject({bank:null});
  const original=(await call('GET','/cashbook/accounts')).json().accounts.find((r:{id:string})=>r.id===bank);
  const update={requestId:randomUUID(),expectedVersion:original.version,name:original.name,note:original.note,active:true,isDefault:true};
  const restored=await call('PATCH','/cashbook/accounts/'+bank,update);expect(restored.statusCode,restored.body).toBe(200);
  await drainBankRefresh();
  expect((await latest()).snapshot).toMatchObject({bank:{bankCode:'VCB',account:'0012345'}});
  const generation=await db.selectFrom('print_bank_refresh').select('generation').executeTakeFirstOrThrow();
  const noteOnly=await call('PATCH','/cashbook/accounts/'+bank,{...update,requestId:randomUUID(),expectedVersion:restored.json().version,note:'Fixture note'});
  expect(noteOnly.statusCode,noteOnly.body).toBe(200);
  expect(await db.selectFrom('print_bank_refresh').select('generation').executeTakeFirstOrThrow()).toEqual(generation);
  expect(await paidRows()).toEqual(paidBefore);
},60000);

it('generates the official VietQR sample, rejects zero and missing or unsupported banks',()=>{
  expect(vietQrPayload({bankCode:'VIETINBANK',account:'113366668888',amount:'79000'},'Ung Ho Quy Vac Xin'))
    .toBe('00020101021238560010A0000007270126000697041501121133666688880208QRIBFTTA53037045405790005802VN62220818Ung Ho Quy Vac Xin63043ACF');
  expect(vietQrPayload({bankCode:'VCB',account:'0012345',amount:'0'},'POS-123')).toBeNull();
  expect(vietQrPayload({bankCode:'UNKNOWN',account:'0012345',amount:'1'},'POS-123')).toBeNull();
});

it('revises discounted invoice totals and QR after actual debt allocations without mutating history',async()=>{
  const invoice=await post('/pos/checkout',sale({customerId:customer,allowReceivable:true,cashTenderVnd:'0',
    expectedTotalVnd:'9000',documentDiscount:{kind:'AMOUNT',value:'1000'}}));
  const url='/print-documents/source/POS_INVOICE/'+invoice.id;
  const all=()=>db.selectFrom('print_documents').selectAll().where('source_id','=',invoice.id).where('format','=','A4')
    .orderBy('source_version').execute();
  const initial=(await all())[0]!;
  expect(initial.snapshot).toMatchObject({sourceVersion:1,lines:[{discount:'1000',amount:'9000'}],bank:{amount:'9000'}});
  const pay=async(amount:string)=>post('/customers/'+customer+'/debt/receipts',{requestId:randomUUID(),accountId:bank,
    amountVnd:amount,confirmed:true,reason:'Print fixture',allocations:[{invoiceId:invoice.id,amountVnd:amount}]},201);
  await pay('4000');
  let rows=await all();
  expect(rows).toHaveLength(2);
  expect(rows[0]!.snapshot).toEqual(initial.snapshot);
  expect(rows[1]!.snapshot).toMatchObject({sourceVersion:2,bank:{amount:'5000'}});
  expect((await call('GET','/print-documents/'+initial.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  await pay('5000');
  rows=await all();
  expect(rows).toHaveLength(3);
  expect(rows[2]!.snapshot).toMatchObject({sourceVersion:3,bank:null});
  expect(renderPrintHtml('POS_INVOICE','A4',rows[2]!.snapshot)).not.toContain('data:image/gif;base64,');
  expect((await call('GET',url)).json()).toEqual(expect.arrayContaining([expect.objectContaining({sourceVersion:3,format:'A4'})]));
});

it('requires current explicit print grant and own invoice scope at both PDF endpoints',async()=>{
  const rights=['product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.view','invoice.create','invoice.payment.collect'];
  async function grant(permissions:string[]) {
    const version=(await call('GET','/users/'+staffId+'/permissions')).json().version;
    const r=await call('PUT','/users/'+staffId+'/permissions',{permissions,version});
    expect(r.statusCode,r.body).toBe(200);
  }
  const other=await post('/pos/checkout',sale());
  const otherUrl='/print-documents/source/POS_INVOICE/'+other.id;
  const otherPdf=(await call('GET',otherUrl)).json()[0].id;
  await grant(rights);
  const own=await call('POST','/pos/checkout',sale(),staff);
  expect(own.statusCode,own.body).toBe(200);
  const ownUrl='/print-documents/source/POS_INVOICE/'+own.json().id;
  const ownPdf=(await call('GET',ownUrl)).json()[0].id;
  expect((await call('GET',ownUrl,undefined,staff)).statusCode).toBe(403);
  await grant([...rights,'invoice.print']);
  expect((await call('GET',ownUrl,undefined,staff)).statusCode).toBe(200);
  expect((await call('GET','/print-documents/'+ownPdf+'/pdf',undefined,staff)).json().code).toBe('PDF_UNAVAILABLE');
  expect((await call('GET',otherUrl,undefined,staff)).statusCode).toBe(404);
  expect((await call('GET','/print-documents/'+otherPdf+'/pdf',undefined,staff)).statusCode).toBe(404);
  expect((await call('GET','/print-documents/source/CASH_RECEIPT/'+randomUUID(),undefined,staff)).statusCode).toBe(403);
  await grant([...rights,'invoice.print','invoice.view.others']);
  expect((await call('GET',otherUrl,undefined,staff)).statusCode).toBe(200);
  await grant(rights);
  expect((await call('GET',ownUrl,undefined,staff)).statusCode).toBe(403);
  expect((await call('GET','/print-documents/'+ownPdf+'/pdf',undefined,staff)).statusCode).toBe(403);
});

it('refreshes unpaid QR when default bank changes and suppresses unsupported internal code',async()=>{
  const invoice=await post('/pos/checkout',sale({customerId:customer,allowReceivable:true,cashTenderVnd:'0'}));
  const rows=()=>db.selectFrom('print_documents').selectAll().where('source_id','=',invoice.id).where('format','=','A4').orderBy('source_version').execute();
  const initial=(await rows())[0]!;
  expect(initial.snapshot).toMatchObject({bank:{bankCode:'VCB',amount:'10000'}});
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'BIDV',bankNumber:'0015678',holder:'Fixture',
    name:'Replacement bank',note:'',isDefault:true},201);
  expect(await rows()).toEqual([initial]);
  const pending=await call('GET','/print-documents/source/POS_INVOICE/'+invoice.id);
  expect(pending.statusCode).toBe(200);
  expect(pending.json()).toEqual(expect.arrayContaining([expect.objectContaining({id:initial.id,status:'PENDING',sourceVersion:initial.source_version})]));
  expect((await call('GET','/print-documents/'+initial.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  await expect(db.transaction().execute(rollbackPrintBankRefresh)).rejects.toThrow('Print bank refresh has stale snapshots');
  await drainBankRefresh();
  let versions=await rows();
  expect(versions).toHaveLength(2);
  expect(versions[0]!.snapshot).toEqual(initial.snapshot);
  expect(versions[1]!.snapshot).toMatchObject({bank:{bankCode:'BIDV',account:'0015678',amount:'10000'}});
  const unsupported={requestId:randomUUID(),kind:'BANK',bankCode:'INTERNAL',bankNumber:'0019999',holder:'Fixture',name:'Unsupported bank code',note:'',isDefault:true};
  expect((await call('POST','/cashbook/accounts',unsupported)).statusCode).toBe(422);
  // Historic data imported before catalogue validation must remain safe.
  await db.transaction().execute(async trx=>{
    await sql`update cashbook_cash_accounts set is_default=false where is_default`.execute(trx);
    await sql`insert into cashbook_cash_accounts(kind,name,bank_code,bank_number,holder,note,is_default,created_at)
      values('BANK','Legacy unsupported','INTERNAL','0019999','Fixture','',true,now())`.execute(trx);
  });
  expect((await call('GET','/print-documents/'+versions[1]!.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  await drainBankRefresh();
  versions=await rows();
  expect(versions).toHaveLength(3);
  expect(versions[2]!.snapshot).toMatchObject({bank:null});
  const originalDefinition=(await sql<{source:string}>`select obj_description('print_bank_refresh'::regclass,'pg_class') source`.execute(db)).rows[0]!.source;
  await db.transaction().execute(rollbackPrintBankRefresh);
  expect((await sql<{source:string}>`select pg_get_functiondef('refresh_print_payment_bank()'::regprocedure) source`.execute(db)).rows[0]!.source).toBe(originalDefinition);
  expect(await rows()).toEqual(versions);
  await db.transaction().execute(installPrintBankRefresh);
});

it('reissues current QR for each allocated invoice after actual debt receipt reversal',async()=>{
  const payBank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'ACB',bankNumber:'0017777',holder:'Fixture',
    name:'Reversal bank',note:'',isDefault:true},201)).id;
  const first=await post('/pos/checkout',sale({customerId:customer,allowReceivable:true,cashTenderVnd:'0'}));
  const second=await post('/pos/checkout',sale({customerId:customer,allowReceivable:true,cashTenderVnd:'0'}));
  const receipt=await post('/customers/'+customer+'/debt/receipts',{requestId:randomUUID(),accountId:payBank,amountVnd:'20000',
    confirmed:true,reason:'Reversal fixture',allocations:[{invoiceId:first.id,amountVnd:'10000'},{invoiceId:second.id,amountVnd:'10000'}]},201);
  const current=async(id:string)=>(await db.selectFrom('print_documents').selectAll().where('source_id','=',id).where('format','=','A4')
    .orderBy('source_version','desc').limit(1).executeTakeFirstOrThrow());
  const settled=await Promise.all([current(first.id),current(second.id)]);
  expect(settled.map(r=>r.snapshot)).toEqual([expect.objectContaining({bank:null}),expect.objectContaining({bank:null})]);
  await post('/cashbook/vouchers/'+receipt.voucherId+'/void',{requestId:randomUUID(),confirmed:true,reason:'Reverse print fixture'});
  for(const [index,id] of [first.id,second.id].entries()){
    const revised=await current(id);
    expect(revised.source_version).toBeGreaterThan(settled[index]!.source_version);
    expect(revised.snapshot).toMatchObject({bank:{bankCode:'ACB',amount:'10000'}});
    expect((await call('GET','/print-documents/'+settled[index]!.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  }
  const original=await current(receipt.voucherId);
  expect(original.snapshot).toMatchObject({note:expect.stringContaining('Đã hủy qua bút toán đảo')});
});
it('lists default print templates for Admin and renders a real trial PDF without document or cash changes',async()=>{
 const url='/settings/print-templates';
 expect((await call('GET',url,undefined,'')).statusCode).toBe(401);
 expect((await call('GET',url,undefined,staff)).statusCode).toBe(403);
 const list=await call('GET',url);expect(list.statusCode).toBe(200);expect(list.json()).toHaveLength(9);
 expect(list.json()).toContainEqual({kind:'POS_INVOICE',label:'Hóa đơn bán hàng',formats:['A4','K80']});
 expect((await call('GET',url+'/RECEIPT/K80/pdf')).statusCode).toBe(422);
 expect((await call('GET',url+'/POS_INVOICE/A4/pdf',undefined,staff)).statusCode).toBe(403);
 const counts=async()=> (await sql`select (select count(*) from print_documents) as docs,(select count(*) from cashbook_cash_entries) as cash,(select count(*) from sales_pos_invoices) as invoices,(select count(*) from stock_movements) as stock`.execute(db)).rows[0];
 const before=await counts();
  for(const [kind,format,width] of [
   ['POS_INVOICE','A4',595],['POS_INVOICE','K80',227],['SALES_RETURN','A4',595],['SALES_RETURN','K80',227],
   ['BOOKING','A4',595],['SHIPMENT','A4',595],['RECEIPT','A4',595],['PURCHASE_RETURN','A4',595],
   ['STOCKTAKE','A4',595],['CASH_RECEIPT','A4',595],['CASH_PAYMENT','A4',595],
 ] as const){
   const pdf=await call('GET',`${url}/${kind}/${format}/pdf`);expect(pdf.statusCode).toBe(200);expect(pdf.headers['content-type']).toContain('application/pdf');
   expect(pdf.rawPayload.subarray(0,5).toString()).toBe('%PDF-');
   expect(Number(pdf.rawPayload.toString('latin1').match(/\/MediaBox \[0 0 ([\d.]+) [\d.]+\]/)?.[1])).toBeCloseTo(width,-1);
   expect(pdf.headers['content-disposition']).toContain('ban-in-thu');
 }
 expect(await counts()).toEqual(before);
},120000);


it('drains bounded batches, resets cursor on a later bank switch and reconciles a temporarily locked source',async()=>{
  await drainBankRefresh();
  const bulkProduct=(await db.insertInto('products').values({sku:'POS-164-BULK',name:'Fixture refresh batch',product_group_id:null,
    base_unit_id:unit,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{lineId:randomUUID(),productId:bulkProduct,quantityBase:25,unitCost:'2000'}]));
  const invoiceIds:string[]=[];
  for(let i=0;i<13;i++)invoiceIds.push((await post('/pos/checkout',sale({customerId:customer,allowReceivable:true,cashTenderVnd:'0',
    lines:[{productId:bulkProduct,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]}))).id);
  const switchBank=(bankCode:string,bankNumber:string)=>post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode,bankNumber,
    holder:'Fixture batch bank',name:'Fixture batch bank '+bankNumber,note:'',isDefault:true},201);
  const state=()=>db.selectFrom('print_bank_refresh').select(['generation','pending','cursor_kind','cursor_source_id']).executeTakeFirstOrThrow();
  await switchBank('BIDV','0012381');
  expect(await processPrintBankRefresh(db)).toBe(12);
  const intermediate=await state();expect(intermediate.pending).toBe(true);expect(intermediate.cursor_source_id).not.toBeNull();
  await switchBank('VCB','0012382');
  const reset=await state();expect(BigInt(reset.generation)).toBeGreaterThan(BigInt(intermediate.generation));
  expect(reset).toMatchObject({pending:true,cursor_kind:null,cursor_source_id:null});
  const lockedId=invoiceIds[0]!;
  // Keep one genuine unpaid invoice's existing advisory lock held, as during
  // a financial posting. A refresh batch must not block on it; the cursor can
  // advance and periodic reconciliation must later pick it up.
  await db.transaction().execute(async trx=>{
    await sql`select pg_advisory_xact_lock(hashtextextended(${'POS_INVOICE:'+lockedId},0))`.execute(trx);
    await drainBankRefresh();
    const row=await db.selectFrom('print_documents').selectAll().where('source_id','=',lockedId).where('format','=','A4')
      .orderBy('source_version','desc').executeTakeFirstOrThrow();
    expect(row.snapshot).not.toMatchObject({bank:{account:'0012382'}});
    expect((await call('GET','/print-documents/'+row.id+'/pdf')).json().code).toBe('PRINT_SUPERSEDED');
  });
  // Simulate the periodic rescan becoming due; no real-time wait.
  await db.updateTable('print_bank_refresh').set({completed_at:sql<Date>`now()-interval '2 minutes'`}).where('id','=',true).execute();
  await drainBankRefresh();
  for(const id of invoiceIds){
    const row=await db.selectFrom('print_documents').selectAll().where('source_id','=',id).where('format','=','A4')
      .orderBy('source_version','desc').executeTakeFirstOrThrow();
    expect(row.snapshot).toMatchObject({bank:{bankCode:'VCB',account:'0012382',amount:'10000'}});
  }
  expect((await state()).pending).toBe(false);
},60000);


it('recognizes previous receipt-total labels and never treats carrier debt, cancelled orders or oversized amounts as QR candidates',async()=>{
  const eligible=async(kind:string,label:string,amount:string,note='')=>(await sql<{valid:boolean}>`
    select print_bank_snapshot_receivable(${kind},${JSON.stringify({totals:[{label,amount}],note})}::jsonb) valid
  `.execute(db)).rows[0]!.valid;
  expect(await eligible('POS_INVOICE','Còn phải trả','10000')).toBe(true);
  expect(await eligible('DELIVERY_INVOICE','Còn phải trả (COD)','10000')).toBe(true);
  expect(await eligible('POS_INVOICE','Còn phải thu','10000')).toBe(true);
  expect(await eligible('DELIVERY_INVOICE','Còn phải thu (COD)','10000')).toBe(true);
  expect(await eligible('DELIVERY_INVOICE','Còn phải thu (COD)','10000','Đã chuyển hoàn')).toBe(false);
  expect(await eligible('DELIVERY_INVOICE','Còn phải thu (COD)','10000','Đã hủy')).toBe(false);
  expect(await eligible('DELIVERY_INVOICE','Nợ hãng còn phải thu','10000')).toBe(false);
  expect(await eligible('POS_INVOICE','Còn phải thu','10000000000000')).toBe(false);
  expect(await eligible('POS_INVOICE','Còn phải thu','0')).toBe(false);
  expect(await eligible('BOOKING','Còn phải trả','10000')).toBe(false);
});
