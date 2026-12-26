import {createHash,randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {processPrintJob} from '../../apps/server/src/platform/print-jobs.js';
import type {PrintKind} from '../../apps/server/src/modules/documents/print-pdf.js';

const schema='print170_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,actor:string,warehouse:string,unit:string,product:string,customer:string,fund:string;
async function session(role:'ADMIN'|'STAFF'){
  const {id}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  if(role==='ADMIN')actor=id;
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  return 'mya_session='+token;
}
const call=(method:'GET'|'POST',path:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload&&{payload})});
async function post(path:string,payload:object,status=200){
  const r=await call('POST',path,payload);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();
}
async function get(path:string){
  const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(200);return r.json();
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const cfg:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,
    API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',
    S3_REGION:'us-east-1',S3_BUCKET:'stage170-print-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'PRINT170',name:'Kho thử in'}).returning('id').executeTakeFirstOrThrow()).id;
  fund=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Món',normalized_name:'mon'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'PRINT170-01',name:'Hàng thử in',base_unit_id:unit,sale_price_vnd:'10000',product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-PRINT170',name:'Khách thử in',primary_phone:'0901000110',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:20,unitCost:'2000'}]));
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

const tables=['bookings','sales_pos_invoices','sales_pos_returns','delivery_invoices','shipments','delivery_sales_returns',
  'stock_balances','stock_movements','cashbook_cash_entries','sales_pos_receivables','customer_debt_receipts','customer_debt_allocations','supplier_debt_ledger','audit_logs'] as const;
// Compare all rows, not just net sums (a duplicate and an offsetting write must still fail).
async function businessSnapshot(){
  return Promise.all(tables.map(async name=>(await sql<{value:string}>`select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb)::text as value from ${sql.id(name)} t`.execute(db)).rows[0]!.value));
}
const line={get productId(){return product;},get unitId(){return unit;},quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'};
const sell=(extra:object={})=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[line],...extra});

it('170.4 saved booking, customer receipt, return and shipment print reads never post or mutate business rows, pending, error and repeated ready PDFs',async()=>{
  const draft=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:1}]},201);
  const bookingPath='/print-documents/source/BOOKING/'+draft.id;
  const draftBefore=await businessSnapshot();
  expect((await call('GET',bookingPath)).statusCode).toBe(404);
  expect(await businessSnapshot()).toEqual(draftBefore);
  await post('/bookings/'+draft.id+'/open',{});
  const convertedDraft=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:product,unitId:unit,quantity:1}]},201);
  await post('/bookings/'+convertedDraft.id+'/open',{});
  const version=(await db.selectFrom('bookings').select('version').where('id','=',convertedDraft.id).executeTakeFirstOrThrow()).version;
  const converted=await post('/bookings/'+convertedDraft.id+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'10000',expectedVersion:version});
  const debtInvoice=await sell({cashTenderVnd:'0',allowReceivable:true});
  const receipt=await post('/customers/'+customer+'/debt/receipts',{requestId:randomUUID(),accountId:fund,amountVnd:'10000',confirmed:true,
    reason:'Thu nợ thử in',allocations:[{invoiceId:debtInvoice.id,amountVnd:'10000'}]},201);
  const paidInvoice=await sell();
  const options=await get('/invoices/'+paidInvoice.id+'/sales-return-options');
  const returned=await post('/sales-returns',{invoiceId:paidInvoice.id,requestId:randomUUID(),expectedValueVnd:'10000',confirmedSellable:true,
    reason:'Trả thử in',lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
  const shipment=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,
    recipient:'Khách thử in',phone:'0901000110',address:'Địa chỉ mẫu',shippingVnd:'0',expectedTotalVnd:'10000',lines:[line]});
  const sources:[PrintKind,string][]=[['BOOKING',draft.id],['POS_INVOICE',converted.id],['CASH_RECEIPT',receipt.voucherId],['SALES_RETURN',returned.id],['SHIPMENT',shipment.id],['DELIVERY_INVOICE',shipment.invoiceId]];
  const before=await businessSnapshot(),documents:{id:string;status:string;format:string}[]=[];
  for(const [kind,id] of sources){
    const path='/print-documents/source/'+kind+'/'+id, rows=await get(path);
    expect(rows.length).toBeGreaterThan(0);
    for(const row of rows){
      expect(row.status).toBe('PENDING');const pdf='/print-documents/'+row.id+'/pdf';
      expect((await call('GET',pdf)).json().code).toBe('PDF_UNAVAILABLE');
      expect((await call('GET',pdf)).statusCode).toBe(409);
      documents.push(row);
    }
    expect(await get(path)).toEqual(rows);
    expect((await call('GET',path,undefined,staff)).statusCode).toBe(403);
  }
  expect(await businessSnapshot()).toEqual(before);
  const files=new Map<string,Buffer>();
  vi.spyOn(storage,'putPdf').mockImplementation(async(key,bytes)=>{files.set(key,bytes);});
  const read=vi.spyOn(storage,'getPdf').mockImplementation(async(key)=>({Body:Readable.from([files.get(key)!])}) as Awaited<ReturnType<Storage['getPdf']>>);
  const log={error:vi.fn()};
  for(let i=0;i<40;i++){if(!(await processPrintJob(db,storage,log)))break;}
  expect(log.error).not.toHaveBeenCalled();
  const readyBefore=await businessSnapshot();
  expect(readyBefore.slice(0,-1)).toEqual(before.slice(0,-1));
  // The actual worker legitimately writes a PDF-readiness audit row. Assert that
  // this is the only audit addition; subsequent GETs must preserve even those rows.
  const originalAudit=JSON.parse(before.at(-1)!) as {id:string;action:string}[];
  const currentAudit=JSON.parse(readyBefore.at(-1)!) as {id:string;action:string}[];
  const originalIds=new Set(originalAudit.map(r=>r.id));
  expect(currentAudit.filter(r=>originalIds.has(r.id))).toEqual(originalAudit);
  const addedAudit=currentAudit.filter(r=>!originalIds.has(r.id));
  expect(addedAudit.length).toBeGreaterThan(0);
  expect(addedAudit.every(r=>r.action==='document.pdf_ready')).toBe(true);
  const docsAfter=await db.selectFrom('print_documents').selectAll().orderBy('id').execute();
  for(const row of documents){
    const pdf='/print-documents/'+row.id+'/pdf';
    const first=await call('GET',pdf);expect(first.statusCode,first.body.slice(0,100)).toBe(200);
    expect(first.rawPayload.subarray(0,5).toString()).toBe('%PDF-');
    expect((await call('GET',pdf)).rawPayload).toEqual(first.rawPayload);
    read.mockImplementationOnce(async()=>({Body:undefined}) as Awaited<ReturnType<Storage['getPdf']>>);
    const missing=await call('GET',pdf);expect(missing.statusCode).toBe(503);expect(missing.json().code).toBe('PDF_UNAVAILABLE');
    expect((await call('GET',pdf)).rawPayload).toEqual(first.rawPayload);
    expect((await call('GET',pdf,undefined,staff)).statusCode).toBe(403);
    expect(await businessSnapshot()).toEqual(readyBefore);
  }
  expect(await db.selectFrom('print_documents').selectAll().orderBy('id').execute()).toEqual(docsAfter);
},90000);
