// 169.8: read-only directory benchmarks on guarded synthetic base and additional 30,000 drafts.
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {deepStrictEqual,equal,ok} from 'node:assert/strict';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';

const raw=process.env.TEST_DATABASE_URL;if(!raw)throw Error('Explicit disposable test DB required');
const url=new URL(raw);if(url.hostname!=='127.0.0.1'||url.port!=='55486'||url.pathname!=='/mya_stage164_169_test')throw Error('Only stage169 performance fixture');
const db=makeDb(url.href),origin='http://localhost:5173';
const id=(label:string)=>{const h=createHash('md5').update('164-'+label).digest('hex');return(h.slice(0,12)+'4'+h.slice(13,16)+'8'+h.slice(17)).replace(/^(........)(....)(....)(....)(............)$/u,'$1-$2-$3-$4-$5');};
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const args=process.argv.slice(2),out=args.find(x=>x.startsWith('--out='))?.slice(6);
const samples=args.includes('--smoke')?1:30,admin=id('admin'),token=randomUUID();
let app:Awaited<ReturnType<typeof createApp>>|undefined,storage:Storage|undefined;
try{
 if(args.includes('--seed')){
  await migrate(db);
  equal(Number((await db.selectFrom('products').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n),0);
  await sql.raw(await readFile(new URL('./stage164-seed.sql',import.meta.url),'utf8')).execute(db);
  await sql.raw(await readFile(new URL('./stage164-receipt-proof.sql',import.meta.url),'utf8')).execute(db);
  // Additional draft documents use real FK/snapshot fields. No posting, no stock or debt changes.
  await sql.raw(await readFile(new URL('./stage169-drafts.sql',import.meta.url),'utf8')).execute(db);
 }
 await db.insertInto('sessions').values({user_id:admin,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+8*3600000)}).execute();
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage169-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
 const call=async(method:'GET'|'POST',path:string,data?:object)=>{
  const r=await app!.inject({method,url:'/api/v1'+path,headers:{origin,cookie:'mya_session='+token},...(data?{payload:data}:{})});
  equal(r.statusCode,method==='POST'&&['/purchase-returns','/purchase-receipts/workspace'].includes(path)?201:200,path+' '+r.body.slice(0,400));return r.json();
 };
 if(args.includes('--seed')||args.includes('--seed-returns')){
  // Legacy 164 receipts are not workspace-eligible for return. Create actual new
  // posted sources via business APIs; no retroactive edits to legacy receipts.
  equal(Number((await db.selectFrom('purchase_returns').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n),0);
  equal(Number((await db.selectFrom('purchase_receipts').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n),15100);
  const products=await db.selectFrom('products').select(['id','base_unit_id']).orderBy('sku').limit(100).execute();
  equal(products.length,100);
  for(const product of products){
    const pn=await call('POST','/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:id('supplier'),lines:[{productId:product.id,unitId:product.base_unit_id,quantity:2,unitPriceMinor:'1000'}],note:'Synthetic 169 eligible source'});
    await call('POST','/purchase-receipts/'+pn.id+'/post',{expectedVersion:pn.version,operationId:randomUUID(),paidVnd:'0'});
    const source=await call('GET','/purchase-return-sources/'+pn.id);
    equal(source.lines.length,1);
    for(let n=0;n<2;n++){const result=await call('POST','/purchase-returns',{requestId:randomUUID(),receiptId:pn.id,lines:[{receiptLineId:source.lines[0].id,quantity:1}],note:'Synthetic 169 return'});await call('POST','/purchase-returns/'+result.id+'/post',{expectedVersion:result.version,operationId:randomUUID()});}
  }
  await sql.raw('analyze').execute(db);
 }
 const proof=(await sql<Record<string,unknown>>`
 select (select count(*)::int from bookings) bookings,(select count(*)::int from shipments) shipments,
 (select count(*)::int from purchase_receipts) receipts,(select count(*)::int from purchase_returns where status='RETURNED') returns,
 (select count(*)::int from suppliers) suppliers,(select count(*)::int from cashbook_cash_entries) cash_vouchers,
 (select count(*)::int from bookings where code like 'PD169%') extra_bookings,(select count(*)::int from purchase_receipts where code like 'PN169%') extra_receipts,
 (select count(*)::int from (select receipt_id from purchase_returns where status='RETURNED' group by receipt_id having count(*)>1)q) multi_returns,
 (select sum(on_hand)::text from stock_balances) stock,(select sum(delta)::text from stock_movements) ledger,
 (select count(*)::int from stock_balances b where b.on_hand<>(select coalesce(sum(m.delta),0) from stock_movements m where m.product_id=b.product_id and m.warehouse_id=b.warehouse_id)) bad_stock,
 (select sum(amount_vnd)::text from cashbook_cash_entries) cash,
 (select sum(amount_vnd)::text from supplier_debt_ledger) supplier_debt,
 (select sum(total_minor)::text from purchase_returns where status='RETURNED') returned_value,
 (select sum(remaining_vnd)::text from customer_pos_debt_remaining) customer_debt
 `.execute(db)).rows[0]!;
 console.log('FIXTURE '+JSON.stringify(proof));
 equal(proof.extra_bookings,15000);equal(proof.extra_receipts,15000);equal(proof.returns,200);equal(proof.multi_returns,100);equal(proof.stock,proof.ledger);equal(proof.bad_stock,0);
 equal(BigInt(String(proof.supplier_debt)),0n);equal(BigInt(String(proof.returned_value)),200000n);
 const cases=[
 ['booking first','/bookings'],['booking deep','/bookings?page=750'],['booking month','/bookings?from=2026-12-01&to=2026-12-31'],
 ['shipment first','/shipments'],['shipment deep','/shipments?page=450'],['shipment month','/shipments?from=2026-12-01&to=2026-12-31'],
 ['cashbook first','/cashbook/vouchers'],['cashbook deep','/cashbook/vouchers?page=2400'],['cashbook month posted','/cashbook/vouchers?from=2026-12-01&to=2026-12-31&status=POSTED'],
 ['supplier list','/suppliers'],['supplier deep','/suppliers?page=20'],['supplier finance','/supplier-finance'],
 ['receipt first','/purchase-receipts/directory?status=DRAFT&status=COMPLETED'],['receipt deep','/purchase-receipts/directory?page=700'],
 ['receipt posted multi-return','/purchase-receipts/directory?status=COMPLETED'],['receipt product','/purchase-receipts/directory?product=kem+duong']
 ] as const;
 const results=[];
 for(const [label,path] of (args.includes('--seed-only')?[]:cases)){
  const first=await call('GET',path);const hash=digest(first),times:number[]=[];
  for(let i=0;i<samples;i++){const start=performance.now(),r=await call('GET',path);times.push(performance.now()-start);equal(digest(r),hash,label+' changed response');}
  times.sort((a,b)=>a-b);const p95=times[Math.ceil(.95*samples)-1]!;
  const row={label,path,p95:+p95.toFixed(2),p50:+times[Math.ceil(.5*samples)-1]!.toFixed(2),max:+times.at(-1)!.toFixed(2),total:first.total??null,rows:first.items?.length??null,digest:hash,status:p95<500?'Đạt':'Chưa đạt'};
  if(label==='receipt posted multi-return'){ok(first.items.length>0);ok(first.items.every((item:{returnCodes:string|null})=>item.returnCodes?.split(', ').length===2));}
  results.push(row);console.log('MEASURE '+JSON.stringify(row));
 }
 const after=(await sql<Record<string,unknown>>`select (select sum(on_hand)::text from stock_balances) stock,(select sum(delta)::text from stock_movements) ledger,(select sum(amount_vnd)::text from cashbook_cash_entries) cash,(select sum(amount_vnd)::text from supplier_debt_ledger) supplier_debt`.execute(db)).rows[0]!;
 deepStrictEqual(after,{stock:proof.stock,ledger:proof.ledger,cash:proof.cash,supplier_debt:proof.supplier_debt});
 if(out)await writeFile(out,JSON.stringify({proof,results,after},null,2));
 if(results.some(r=>r.status!=='Đạt'))process.exitCode=1;
}finally{await app?.close();storage?.destroy();await db.destroy();}
