import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {processPrintJob} from '../../apps/server/src/platform/print-jobs.js';
import {renderPrintHtml} from '../../apps/server/src/modules/documents/print-pdf.js';
import {vietQrPayload} from '../../apps/server/src/modules/documents/vietqr.js';
import {Readable} from 'node:stream';
const schema='print151_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:string,staff:string,actor:string,warehouse:string,unit:string,product:string,customer:string;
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
  cfg={NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'pos-test',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await session('ADMIN');staff=await session('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'POS104',name:'Kho POS thử'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt thử',note:''},201);
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'0012345',
    holder:'Fixture',name:'Ngân hàng thử',note:'',isDefault:true},201);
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
    expect((await call('GET','/print-documents/'+document.id+'/pdf',undefined,staff)).statusCode).toBe(403);
  }
  const paid=await post('/pos/checkout',sale());
  const paidSnapshot=await db.selectFrom('print_documents').select('snapshot').where('source_id','=',paid.id).where('format','=','A4').executeTakeFirstOrThrow();
  expect(paidSnapshot.snapshot).toMatchObject({bank:null});
  expect(renderPrintHtml('POS_INVOICE','A4',paidSnapshot.snapshot)).not.toContain('data:image/gif;base64,');
},60000);

it('generates the official VietQR sample, rejects zero and missing or unsupported banks',()=>{
  expect(vietQrPayload({bankCode:'VIETINBANK',account:'113366668888',amount:'79000'},'Ung Ho Quy Vac Xin'))
    .toBe('00020101021238560010A0000007270126000697041501121133666688880208QRIBFTTA53037045405790005802VN62220818Ung Ho Quy Vac Xin63043ACF');
  expect(vietQrPayload({bankCode:'VCB',account:'0012345',amount:'0'},'POS-123')).toBeNull();
  expect(vietQrPayload({bankCode:'UNKNOWN',account:'0012345',amount:'1'},'POS-123')).toBeNull();
});
