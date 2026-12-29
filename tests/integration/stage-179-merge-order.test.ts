import {reconcileCashbook} from '../../apps/server/src/modules/cashbook/reconciliation.js';
import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage179merge_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5319';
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
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3219,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage179merge-test',PINO_LEVEL:'error',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  actor=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Admin mẫu',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const token=randomUUID();await db.insertInto('sessions').values({user_id:actor,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
  cookie='mya_session='+token;
  warehouse=(await db.insertInto('warehouses').values({code:'R179M',name:'Kho kiểm thử'}).returning('id').executeTakeFirstOrThrow()).id;
  cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ mẫu',note:''},201)).id;
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  customer=(await db.insertInto('customers').values({code:'KH-179-M',name:'Khách mẫu',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,name:string,price='10000',categoryId:string|null=null,stock=20,cost='1000'){
  const id=(await db.insertInto('products').values({sku:code,name,base_unit_id:unit,sale_price_vnd:price,category_id:categoryId}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:stock,unitCost:cost}]));
  return id;
}
type BookingLine={id:string;productId:string;unitId:string;quantity:number;unitFactor:number;unitPriceVnd:string;netVnd:string;sku:string};
type Booking={id:string;version:number;status:string;totalVnd:string;lines:BookingLine[]};
const bookingDetails=async(id:string):Promise<Booking>=>(await get('/bookings?id='+id)).items[0];
async function booking(lines:{productId:string;unitId:string;quantity:number}[]){
 const draft=await post('/bookings',{requestId:randomUUID(),customerId:customer,documentDiscount:{kind:'AMOUNT',value:'1'},lines},201);
 await post('/bookings/'+draft.id+'/open',{});return bookingDetails(draft.id);
}
const deposit=async(id:string)=>{const info=await get('/bookings/'+id+'/deposits');return post('/bookings/'+id+'/deposits',{requestId:randomUUID(),expectedVersion:info.version,accountId:cash,amountVnd:'1000',note:'Fixture deposit',confirmed:true},201);};
const facts=(rows:BookingLine[])=>rows.map(l=>({sku:l.sku,quantity:l.quantity,netVnd:l.netVnd}));
async function latestPrint(kind:'BOOKING'|'POS_INVOICE'|'DELIVERY_INVOICE'|'SHIPMENT',id:string){
 return (await db.selectFrom('print_documents').select('snapshot').where('kind','=',kind).where('source_id','=',id).where('format','=','A4').orderBy('source_version','desc').executeTakeFirstOrThrow()).snapshot;
}
const printLines=(lines:BookingLine[])=>lines.map(l=>expect.objectContaining({sku:l.sku,quantity:String(l.quantity),amount:l.netVnd}));

it.each(['POS','DELIVERY'] as const)('179.8 %s: highest UUID primary first, then booked date, source-local order, immutable original prints and exact invoice/deposit lineage',async(kind)=>{
 const z=await sku('179-'+kind+'-Z','Z','10000',null,100),a=await sku('179-'+kind+'-A','A','10000',null,100);
 const created=[];
 for(let i=0;i<3;i++)created.push(await booking([{productId:z,unitId:unit,quantity:2*i+1},{productId:a,unitId:unit,quantity:2*i+2}]));
 const receipts=[];for(const b of created)receipts.push(await deposit(b.id));
 const sources=(await Promise.all(created.map(b=>bookingDetails(b.id)))).sort((x,y)=>x.id.localeCompare(y.id));
 // Booked dates run against UUID order, so sorting by internal ID cannot pass.
 for(const [i,b] of sources.entries())await db.updateTable('bookings').set({booked_at:new Date(Date.now()-(i+1)*3600000)}).where('id','=',b.id).execute();
 const primary=sources[2]!,ordered=[primary,sources[1]!,sources[0]!],expected=ordered.flatMap(b=>b.lines),expectedIds=expected.map(l=>l.id);
 for(const b of sources){expect(b.lines.map(l=>l.sku)).toEqual(['179-'+kind+'-Z','179-'+kind+'-A']);}
 const beforeCash=await db.selectFrom('cashbook_cash_entries').select('id').orderBy('id').execute();
 const originalPrints=await db.selectFrom('print_documents').select(['id','snapshot']).where('kind','=','BOOKING').where('source_id','in',sources.map(b=>b.id)).orderBy('id').execute();
 const input={requestId:randomUUID(),primaryId:primary.id,confirmed:true,sources:[sources[1]!,sources[2]!,sources[0]!].map(b=>({id:b.id,expectedVersion:b.version}))};
 const result=await post('/bookings/merge',input);
 expect(await post('/bookings/merge',{...input,sources:[...input.sources].reverse()})).toEqual(result);
 const merged=await bookingDetails(result.id);
 expect(merged.totalVnd).toBe('209997');
 expect(facts(merged.lines)).toEqual(facts(expected));
 expect(new Set(merged.lines.map(l=>l.id)).size).toBe(6);
 const lineage=await sql<{id:string;originalId:string;position:number}>`select b.id,m.original_line_id as "originalId",b.position from booking_lines b join booking_merge_line_sources m on m.new_line_id=b.id where b.booking_id=${merged.id} order by b.position`.execute(db);
 expect(lineage.rows).toEqual(merged.lines.map((l,i)=>({id:l.id,originalId:expectedIds[i],position:i})));
 expect(await latestPrint('BOOKING',merged.id)).toMatchObject({lines:printLines(expected)});
 for(const prev of originalPrints)expect(await db.selectFrom('print_documents').select('snapshot').where('id','=',prev.id).executeTakeFirstOrThrow()).toEqual({snapshot:prev.snapshot});
 const deposits=await get('/bookings/'+merged.id+'/deposits');
 expect(deposits.availableVnd).toBe('3000');expect(deposits.receipts.map((r:{id:string})=>r.id).sort()).toEqual(receipts.map(r=>r.id).sort());
 expect(await db.selectFrom('cashbook_cash_entries').select('id').orderBy('id').execute()).toEqual(beforeCash);
 let invoiceId:string;
 if(kind==='POS'){
   const invoice=await post('/bookings/'+merged.id+'/confirm-local-pos',{requestId:randomUUID(),warehouseId:warehouse,expectedVersion:merged.version,receivedCashVnd:'206997'});
   invoiceId=invoice.id;
 }else{
   const order=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,bookingId:merged.id,expectedBookingVersion:merged.version,recipient:'Fixture customer',phone:'0900000000',address:'Fixture address',shippingVnd:'0',expectedTotalVnd:'209997',confirmed:true,lines:[...merged.lines].reverse().map(l=>({bookingLineId:l.id,productId:l.productId,unitId:l.unitId,quantity:l.quantity,expectedFactor:l.unitFactor,expectedUnitPriceVnd:l.unitPriceVnd}))});
   invoiceId=order.invoiceId;
   expect(facts((await get('/shipments/'+order.id)).lines)).toEqual(facts(expected));
   expect(await latestPrint('SHIPMENT',order.id)).toMatchObject({lines:printLines(expected)});
 }
 const invoice=await get('/invoices/'+invoiceId);
 expect(invoice.totalVnd).toBe('209997');expect(facts(invoice.lines)).toEqual(facts(expected));
 expect(await latestPrint(kind==='POS'?'POS_INVOICE':'DELIVERY_INVOICE',invoiceId)).toMatchObject({lines:printLines(expected)});
 const links=kind==='POS'?await sql<{id:string;bookingId:string}>`select id,booking_line_id as "bookingId" from sales_pos_invoice_lines where invoice_id=${invoiceId}`.execute(db):await sql<{id:string;bookingId:string}>`select id,booking_line_id as "bookingId" from delivery_invoice_lines where invoice_id=${invoiceId}`.execute(db);
 expect(invoice.lines.map((l:{id:string})=>links.rows.find(r=>r.id===l.id)?.bookingId)).toEqual(merged.lines.map(l=>l.id));
 expect((await bookingDetails(merged.id)).status).toBe('COMPLETED');
 expect((await get('/bookings/'+merged.id+'/deposits')).availableVnd).toBe('0');
 expect((await reconcileCashbook(db)).ok).toBe(true);
},120000);
