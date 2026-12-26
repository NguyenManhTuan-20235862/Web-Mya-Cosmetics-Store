import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {deepStrictEqual,equal,ok} from 'node:assert/strict';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';

// Reuse the guarded 164 historical sample: 10k SKU, 5k customers, 40k invoices.
// Additional customer/price data is synthetic only; no financial transaction is backdated or changed.
const raw=process.env.TEST_DATABASE_URL;if(!raw)throw Error('Explicit disposable test DB required');
const url=new URL(raw);if(url.hostname!=='127.0.0.1'||url.port!=='55486'||url.pathname!=='/mya_stage164_170_test')throw Error('Only isolated stage170 fixture');
const db=makeDb(url.href),origin='http://localhost:5173';
const id=(label:string)=>{const h=createHash('md5').update('164-'+label).digest('hex');return(h.slice(0,12)+'4'+h.slice(13,16)+'8'+h.slice(17)).replace(/^(........)(....)(....)(....)(............)$/u,'$1-$2-$3-$4-$5');};
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const out=process.argv.find(x=>x.startsWith('--out='))?.slice(6),samples=process.argv.includes('--smoke')?1:30;
const token=randomUUID(),admin=id('admin');
let app:Awaited<ReturnType<typeof createApp>>|undefined,storage:Storage|undefined;
try{
 if(process.argv.includes('--seed')){
  await migrate(db);
  equal(Number((await db.selectFrom('products').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n),0);
  await sql.raw(await readFile(new URL('./stage164-seed.sql',import.meta.url),'utf8')).execute(db);
  await sql.raw(await readFile(new URL('./stage164-receipt-proof.sql',import.meta.url),'utf8')).execute(db);
  await sql`insert into customer_addresses(customer_id,purpose,label,address_line,province_code,ward_code)
    select id,'PROFILE','Synthetic profile','Synthetic address',
      case when right(code,1) in ('0','2','4','6','8') then '01' else '79' end,
      case when right(code,1) in ('0','2','4','6','8') then '00004' else '25747' end from customers`.execute(db);
  await sql`insert into customer_addresses(customer_id,purpose,label,recipient,phone,address_line,province_code,ward_code)
    select id,'SHIPPING','Synthetic second address','Sample recipient','0900000000','Synthetic duplicate region','01','00004'
    from customers where right(code,1) in ('0','2','4','6','8')`.execute(db);
  await sql`update customers set gender=case when right(code,1) in ('0','2') then 'MALE' when right(code,1) in ('1','3') then 'FEMALE' else null end`.execute(db);
 }
 await db.insertInto('sessions').values({user_id:admin,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+8*3600000)}).execute();
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage170-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
 const call=async(method:'GET'|'POST',path:string,data?:object,status=200)=>{
  const r=await app!.inject({method,url:'/api/v1'+path,headers:{origin,cookie:'mya_session='+token},...(data?{payload:data}:{})});
  equal(r.statusCode,status,path+' '+r.body.slice(0,400));return r.json();
 };
 if(process.argv.includes('--seed')){
  await sql.raw(await readFile(new URL('./stage170-price-seed.sql',import.meta.url),'utf8')).execute(db);
 }
 const lists=await db.selectFrom('sale_price_lists').select(['id']).where('name','like','170 benchmark %').orderBy('name').execute();equal(lists.length,2);
 const listParams=lists.map(r=>'listId='+r.id).join('&');
 const proof=async()=> (await sql<Record<string,unknown>>`select
  (select count(*)::int from products) products,(select count(*)::int from customers) customers,
  (select count(*)::int from customer_addresses) addresses,(select count(*)::int from shipments) shipments,
  (select count(*)::int from sale_price_overrides) overrides,
  (select sum(on_hand)::text from stock_balances) stock,(select sum(delta)::text from stock_movements) ledger,
  (select count(*)::int from stock_balances b where b.on_hand<>(select coalesce(sum(m.delta),0) from stock_movements m where m.product_id=b.product_id and m.warehouse_id=b.warehouse_id)) bad_stock,
  (select sum(amount_vnd)::text from cashbook_cash_entries) cash,
  (select sum(amount_vnd)::text from supplier_debt_ledger) supplier_debt,
  (select sum(remaining_vnd)::text from customer_pos_debt_remaining) customer_debt`.execute(db)).rows[0]!;
 const initial=await proof();console.log('FIXTURE '+JSON.stringify(initial));equal(initial.products,10000);equal(initial.customers,5000);equal(initial.addresses,7500);equal(initial.shipments,10000);equal(initial.overrides,9000);equal(initial.stock,initial.ledger);equal(initial.bad_stock,0);
 const def={status:'all',page:1,pageSize:20};
 const cases:{label:string;method:'GET'|'POST';path:string;data?:object;expectedTotal?:number}[]=[
  {label:'customer province',method:'POST',path:'/customers/search',data:{...def,provinceCode:'01'},expectedTotal:2500},
  {label:'customer ward',method:'POST',path:'/customers/search',data:{...def,provinceCode:'01',wardCode:'00004'},expectedTotal:2500},
  {label:'customer region deep',method:'POST',path:'/customers/search',data:{...def,page:100,provinceCode:'01',wardCode:'00004'},expectedTotal:2500},
  {label:'customer region gender',method:'POST',path:'/customers/search',data:{...def,provinceCode:'01',wardCode:'00004',gender:'MALE'},expectedTotal:1000},
  {label:'shipment first',method:'GET',path:'/shipments',expectedTotal:10000},
  {label:'shipment deep',method:'GET',path:'/shipments?page=450',expectedTotal:10000},
  {label:'shipment customer',method:'GET',path:'/shipments?customerName=khach+mau'},
  {label:'shipment advanced AND',method:'GET',path:'/shipments?customerName=khach+mau&invoiceCode=HD164D',expectedTotal:10000},
  {label:'shipment selective AND',method:'GET',path:'/shipments?customerName=khach+mau&invoiceCode=HD164D00004',expectedTotal:1},
  {label:'shipment wrong AND',method:'GET',path:'/shipments?customerName=khach+khong+ton+tai&invoiceCode=HD164D00004',expectedTotal:0},
  {label:'prices common first',method:'GET',path:'/price-list-matrix',expectedTotal:10000},
  {label:'prices multiple',method:'GET',path:'/price-list-matrix?'+listParams,expectedTotal:10000},
  {label:'prices multiple deep',method:'GET',path:'/price-list-matrix?page=450&'+listParams,expectedTotal:10000},
  {label:'prices stock in',method:'GET',path:'/price-list-matrix?stock=in&'+listParams},
  {label:'prices parent group below min',method:'GET',path:'/price-list-matrix?categoryId=17000000-0000-4000-8000-000000000001&stock=below-min&'+listParams},
  {label:'prices common vs cost',method:'GET',path:'/price-list-matrix?source=COST&comparison=GT&'+listParams},
  {label:'prices common vs last receipt',method:'GET',path:'/price-list-matrix?source=LAST_RECEIPT&comparison=GT&'+listParams},
 ];
 const results=[];
 for(const c of (process.argv.includes('--seed-only')?[]:cases)){
  const first=await call(c.method,c.path,c.data),hash=digest(first),times:number[]=[];
  if(c.expectedTotal!==undefined)equal(first.total,c.expectedTotal,c.label);
  if(c.label.startsWith('customer')){ok(first.items.length>0);equal(new Set(first.items.map((r:{id:string})=>r.id)).size,first.items.length);}
  for(let i=0;i<samples;i++){const t=performance.now();const r=await call(c.method,c.path,c.data);times.push(performance.now()-t);equal(digest(r),hash,c.label+' payload drift');}
  times.sort((a,b)=>a-b);const p95=times[Math.ceil(.95*samples)-1]!;
  const row={label:c.label,p95:+p95.toFixed(2),p50:+times[Math.ceil(.50*samples)-1]!.toFixed(2),max:+times.at(-1)!.toFixed(2),total:first.total??null,rows:first.items?.length??first.rows?.length??null,digest:hash,status:p95<500?'Đạt':'Chưa đạt'};
  results.push(row);console.log('MEASURE '+JSON.stringify(row));
 }
 const after=await proof();deepStrictEqual(after,initial);
 if(out)await writeFile(out,JSON.stringify({initial,results,after,samples},null,2));
 if(results.some(r=>r.p95>=500))process.exitCode=1;
}finally{await app?.close();storage?.destroy();await db.destroy();}
