import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {deepStrictEqual, equal} from 'node:assert/strict';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {readDailyReport} from '../../apps/server/src/modules/reports/daily.js';
import {readSalesReport} from '../../apps/server/src/modules/reports/sales.js';
import {ReportSnapshots} from '../../apps/server/src/modules/reports/snapshots.js';
import type {ReportActor,ReportInput} from '../../apps/server/src/modules/reports/contract.js';

const raw=process.env.TEST_DATABASE_URL;
if(!raw)throw Error('Set TEST_DATABASE_URL to a fresh disposable loopback *_test database');
const url=new URL(raw);
// Never defaults to the dev database. Opt-in and a deliberately named database.
if(url.hostname!=='127.0.0.1'||!/^\/mya_stage164_[a-z0-9_]+_test$/u.test(url.pathname))throw Error('Stage164 needs an isolated loopback mya_stage164_*_test database');
if(process.argv.includes('--bank-timeout'))url.searchParams.set('options','-cstatement_timeout=5000');
const origin='http://localhost:5173',db=makeDb(url.href);
const actorId=(label:string)=>{const h=createHash('md5').update('164-'+label).digest('hex');return (h.slice(0,12)+'4'+h.slice(13,16)+'8'+h.slice(17)).replace(/^(........)(....)(....)(....)(............)$/u,'$1-$2-$3-$4-$5');};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const option=(name:string)=>process.argv.find(v=>v.startsWith(name+'='))?.slice(name.length+1);
const repeats=Number(option('--samples')??30);
if(!Number.isInteger(repeats)||repeats<1||repeats>30)throw Error('Invalid sample count');
const mode=option('--group')??'all';
const output=option('--out'),baseline=option('--compare');
type ResponseRow={label:string;digest:string;count:unknown;p95:number;p50:number;max:number};
let app:Awaited<ReturnType<typeof createApp>>|undefined,storage:Storage|undefined;
try{
  if(process.argv.includes('--seed')){
    await migrate(db);
    const empty=await db.selectFrom('products').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow();
    if(Number(empty.n)!==0)throw Error('Refuse to seed a nonempty database');
    await sql.raw(await readFile(new URL('./stage164-seed.sql',import.meta.url),'utf8')).execute(db);
    await sql.raw(await readFile(new URL('./stage164-receipt-proof.sql',import.meta.url),'utf8')).execute(db);
  }
  const proof=(await sql<Record<string,unknown>>`
    select (select count(*)::int from products) skus,(select count(*)::int from customers) customers,
      (select count(*)::int from sales_pos_invoices) pos,(select count(*)::int from delivery_invoices) delivery,
      (select count(*)::int from bookings) bookings,(select count(*)::int from sales_pos_returns) returns,
      (select count(*)::int from cashbook_cash_entries) vouchers,
      (select count(*)::int from print_documents) prints,
      (select count(*)::int from purchase_receipts) purchases,(select count(*)::int from stock_movements) movements,
      (select sum(on_hand)::int from stock_balances) stock,(select sum(delta)::int from stock_movements) ledger_stock,
      (select count(*)::int from stock_balances b join lateral(select sum(delta) qty,max(balance_version) ver from stock_movements m where m.product_id=b.product_id and m.warehouse_id=b.warehouse_id) m on true where b.on_hand<>m.qty or b.version<>m.ver) stock_errors,
      (select sum(amount_vnd)::text from sales_pos_receivables) credit,
      (select sum(amount_vnd)::text from customer_debt_allocations) collections,
      (select sum(amount_vnd)::text from cashbook_cash_entries) cash,
      (select sum(total_vnd)::text from sales_pos_invoices) pos_total,
      (select sum(total_vnd)::text from delivery_invoices) delivery_total,
      (select sum(amount_vnd)::text from cashbook_cash_entries where invoice_id is not null) pos_cash,
      (select sum(amount_vnd)::text from cashbook_cash_entries where entry_kind='DELIVERY_COD') cod_cash,
      (select sum(amount_vnd)::text from cashbook_cash_entries where entry_kind='DELIVERY_COD_FEE') cod_fee,
      (select sum(amount_vnd)::text from cashbook_cash_entries where purchase_receipt_id is not null) purchase_cash,
      (select sum(amount_vnd)::text from cashbook_cash_entries where return_id is not null) return_cash,
      (select sum(refund_vnd)::text from sales_pos_returns) returned,
      (select sum(remaining_vnd)::text from customer_pos_debt_remaining) customer_remaining,
      (select sum(amount_vnd)::text from supplier_receipt_debt_entries where kind='PAYABLE') supplier_payable,
      (select sum(amount_vnd)::text from supplier_receipt_debt_entries where kind='PAYMENT') supplier_payment,
      (select sum(amount_vnd)::text from supplier_debt_ledger) supplier_debt,
      (select sum(quantity*unit_price_minor)::numeric(18,0)::text from purchase_receipt_lines) purchase_total,
      (select count(*)::int from documents where receipt_id is not null) purchase_documents,
      (select count(*)::int from (select quantity_before,balance_version,lag(quantity_after,1,0) over(partition by warehouse_id,product_id order by balance_version) previous,row_number() over(partition by warehouse_id,product_id order by balance_version) sequence from stock_movements) x where x.quantity_before<>x.previous or x.sequence<>x.balance_version) chain_errors
  `.execute(db)).rows[0]!;
  equal(proof.skus,10000);equal(proof.customers,5000);equal(Number(proof.pos)+Number(proof.delivery),40000);
  equal(proof.stock,proof.ledger_stock);equal(proof.stock_errors,0);
  const n=(key:string)=>BigInt(String(proof[key]));
  equal(n('pos_total'),n('pos_cash')+n('credit'));equal(n('delivery_total'),n('cod_cash'));
  equal(n('returned'),-n('return_cash'));equal(n('customer_remaining'),n('credit')-n('collections'));
  equal(n('supplier_debt'),0n);equal(n('supplier_payable'),n('purchase_total'));equal(n('supplier_payment'),n('purchase_cash'));equal(n('purchase_total'),-n('purchase_cash'));
  equal(proof.purchase_documents,100);equal(proof.chain_errors,0);
  equal(n('cash'),300000000n+n('purchase_cash')+n('pos_cash')+n('cod_cash')+n('cod_fee')+n('collections')+n('return_cash'));
  console.log('FIXTURE '+JSON.stringify(proof));
  const cookies:Record<string,string>={};
  for(const role of ['admin','staff']){
    const token=randomUUID();
    await db.insertInto('sessions').values({user_id:actorId(role),token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+8*3600000)}).execute();
    cookies[role]='mya_session='+token;
  }
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage164-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);
  type Query=ReturnType<ReturnType<typeof db.getExecutor>['compileQuery']>;
  const profileQueries=new Map<unknown,{start:number;query:Query}>();
  let compiled:Query|undefined,compiledPage:Query|undefined,reportQuery:Query|undefined;
  const traced=db.withPlugin({
    transformQuery(args){
      const query=db.getExecutor().compileQuery(args.node,args.queryId);
      if(process.argv.includes('--profile-receivable'))profileQueries.set(args.queryId,{start:performance.now(),query});
      if(query.sql.includes('count(*)')&&(query.sql.includes('sales_pos_invoice_lines')||query.sql.includes('sales_pos_returns')))compiled=query;
      if(query.sql.includes('select d.seller_id')&&query.sql.includes('sales_pos_returns')&&query.sql.includes('limit'))compiledPage=query;
      if(query.sql.includes('with events as materialized')&&query.sql.includes('cost_totals as')){
        reportQuery=query;
        if(mode==='report-diagnose'&&process.argv.includes('--diagnostic-result'))throw Error('CAPTURE_REPORT_QUERY');
      }
      return args.node;
    },
    async transformResult(args){
      const measured=profileQueries.get(args.queryId);
      if(measured){profileQueries.delete(args.queryId);console.log('QUERY_PROFILE '+JSON.stringify({ms:+(performance.now()-measured.start).toFixed(2),rows:args.result.rows.length,sql:measured.query.sql.replace(/\s+/gu,' ').trim().slice(0,140)}));}
      return args.result;
    },
  });
  app=await createApp(config,traced,storage);await app.init();
  if(mode==='bank'){
    const sampleId=actorId('invoice11'),settledId=actorId('invoice3');
    const latest=async(id:string)=>db.selectFrom('print_documents').select(['id','source_version','snapshot']).where('source_id','=',id).where('format','=','A4').orderBy('source_version','desc').executeTakeFirstOrThrow();
    const initial=await latest(sampleId),settled=await latest(settledId);
    const number=option('--bank-number')??'00000003';
    const t=performance.now();
    const response=await app.inject({method:'POST',url:'/api/v1/cashbook/accounts',headers:{cookie:cookies.admin!,origin},
      payload:{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:number,holder:'SYNTHETIC',name:'Synthetic replacement '+number,note:'',isDefault:true}});
    console.log('BANK '+JSON.stringify({ms:+(performance.now()-t).toFixed(2),status:response.statusCode,code:response.statusCode===201?'SUCCESS':response.json().code,
      changed:(await db.selectFrom('cashbook_cash_accounts').select('bank_number').where('is_default','=',true).executeTakeFirst())?.bank_number===number}));
    if(process.argv.includes('--drain-bank')){
      equal(response.statusCode,201);
      const currentState=async()=> (await sql<{pending:boolean;generation:string;stale:number}>`
        select r.pending,r.generation::text,(select count(*)::int from print_documents d where d.format='A4' and d.kind in ('POS_INVOICE','DELIVERY_INVOICE')
        and not exists(select 1 from print_documents newer where newer.kind=d.kind and newer.source_id=d.source_id and newer.source_version>d.source_version)
        and not print_bank_snapshot_matches(d.kind,d.snapshot,r.destination)) stale from print_bank_refresh r where r.id
      `.execute(db)).rows[0]!;
      const queued=await currentState();
      const stale=await app.inject({method:'GET',url:'/api/v1/print-documents/'+initial.id+'/pdf',headers:{cookie:cookies.admin!,origin}});
      equal(stale.statusCode,409);equal(stale.json().code,'PRINT_SUPERSEDED');
      const source=await app.inject({method:'GET',url:'/api/v1/print-documents/source/POS_INVOICE/'+sampleId,headers:{cookie:cookies.admin!,origin}});
      equal(source.statusCode,200);equal(source.json()[0].status,'PENDING');
      const {processPrintBankRefresh}=await import('../../apps/server/src/modules/documents/print-bank-refresh.js');
      const start=performance.now();let processed=0;
      for(let batch=0;batch<1000;batch++){
        const n=await processPrintBankRefresh(db);processed+=n;
        if(n===0){const state=await currentState();if(!state.pending)break;}
      }
      const finished=await currentState(),next=await latest(sampleId),paid=await latest(settledId);
      equal(finished.stale,0);equal(finished.pending,false);
      const old=await db.selectFrom('print_documents').select('snapshot').where('id','=',initial.id).executeTakeFirstOrThrow();
      equal(hash(old.snapshot),hash(initial.snapshot));equal(hash(settled.snapshot),hash(paid.snapshot));equal(paid.source_version,settled.source_version);
      const nextSnapshot=next.snapshot as {bank?:{account?:string}};
      equal(nextSnapshot.bank?.account,number);equal(next.source_version,initial.source_version+1);
      console.log('BANK_REFRESH '+JSON.stringify({queued,finished,processed,ms:+(performance.now()-start).toFixed(2),oldPdfRejected:true,oldSnapshotUnchanged:true,settledUnchanged:true,newBankMatches:true}));
    }
  }
  if(mode==='report-cap'){
    const projection=(await readDailyReport(db,{id:actorId('admin'),role:'ADMIN'},{report:'DAILY_SALES',from:'2026-06-01',to:'2026-06-30'},new Date()));
    const {rows,...columns}=projection;
    const snapshots=new ReportSnapshots(), filter:ReportInput={report:'DAILY_SALES',from:'2026-06-01',to:'2026-06-30'};
    const owners:ReportActor[]=Array.from({length:5},(_,i)=>({id:'fixture-'+i,role:'STAFF',permissions:['report.daily.view','report.daily.view.others','report.daily.money']}));
    const measurements:unknown[]=[];
    for(const owner of owners){
      global.gc?.();const before=process.memoryUsage().heapUsed;
      const start=performance.now();
      try{
        const snapshot=snapshots.create(owner,filter,rows,new Date(),columns);
        global.gc?.();measurements.push({status:'ok',rows:snapshot.rows.length,encodedBytes:Buffer.byteLength(JSON.stringify(snapshot)),heapDelta:process.memoryUsage().heapUsed-before,ms:+(performance.now()-start).toFixed(2)});
      }catch(error){measurements.push({status:'error',code:error instanceof Error?error.message:'Unknown'});}
    }
    console.log('REPORT_CAP '+JSON.stringify(measurements));
  }
  if(mode==='export50k'){
    const start=performance.now();
    const res=await app.inject({method:'POST',url:'/api/v1/cashbook/vouchers/export',headers:{cookie:cookies.admin!,origin},payload:{scope:'filtered',format:'csv',filters:{from:'2025-12-24',to:'2026-12-23'}}});
    equal(res.statusCode,200);
    const lines=res.body.trimEnd().split(/\r?\n/u).length;
    equal(lines,50001,'50,000 exported data rows + header');
    console.log('EXPORT50K '+JSON.stringify({status:res.statusCode,dataRows:lines-1,bytes:Buffer.byteLength(res.body),ms:+(performance.now()-start).toFixed(2)}));
  }
  if(mode==='debt-diagnose'){
    const {customerLedgerEvents,customerDebtSummarySet}=await import('../../apps/server/src/modules/parties/customer-ledger-query.js');
    const {invoiceSettlement,invoiceSettlementBulk}=await import('../../apps/server/src/modules/cashbook/invoice-settlement.js');
    const {deliveryDebtSourceQuery}=await import('../../apps/server/src/modules/parties/customer-delivery-debt.js');
    const queries=[
      ['ledger',sql`select customer_id,sum(amount) from (${customerLedgerEvents(undefined,true)}) events group by customer_id`],
      ['invalid POS settlement',sql`select i.customer_id from sales_pos_invoices i left join (${invoiceSettlement}) s on s.id=i.id where i.customer_id is not null and s.balanced is not true`],
      ['invalid POS settlement bulk',sql`select i.customer_id from sales_pos_invoices i left join (${invoiceSettlementBulk}) s on s.id=i.id where i.customer_id is not null and s.balanced is not true`],
      ['invalid POS returns',sql`select i.customer_id from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where i.customer_id is not null and not exists(select 1 from sales_pos_return_postings p where p.return_id=r.id)`],
      ['missing shipment',sql`select i.customer_id from delivery_invoices i where i.customer_id is not null and not exists(select 1 from shipments s where s.invoice_id=i.id)`],
      ['invalid delivery proof',sql`select p.customer_id from (${deliveryDebtSourceQuery(undefined,true)}) p where p.verified is not true`],
      ['full summary',sql`select d.id from (${customerDebtSummarySet()}) d where d.debt::numeric>=10000`],
    ] as const;
    for(const [label,query] of queries){
      const result=await db.transaction().setAccessMode('read only').execute(async trx=>{
        await sql`set local jit=off`.execute(trx);
        return sql<{ 'QUERY PLAN':unknown }>`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`.execute(trx);
      });
      type Node={'Node Type':string;'Actual Total Time':number;'Actual Loops':number;'Relation Name'?:string;Plans?:Node[]};
      const plan=(result.rows[0]?.['QUERY PLAN'] as {Plan:Node;'Execution Time':number;'Planning Time':number}[])[0]!;
      const walk=(node:Node):{type:string;relation?:string;time:number;loops:number}[]=>[
        {type:node['Node Type'],relation:node['Relation Name'],time:+(node['Actual Total Time']*node['Actual Loops']).toFixed(2),loops:node['Actual Loops']},
        ...(node.Plans??[]).flatMap(walk)];
      console.log('DEBT_DIAGNOSE '+JSON.stringify({label,executionMs:plan['Execution Time'],planningMs:plan['Planning Time'],hot:walk(plan.Plan).sort((a,b)=>b.time-a.time).slice(0,8)}));
    }
  }
  if(mode==='debt-proof'){
    const start=performance.now();
    const proof=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
      await sql`set local jit=off`.execute(trx);
      const {knownCustomerDebt,customerDebtSummarySet}=await import('../../apps/server/src/modules/parties/customer-ledger-query.js');
      if(typeof customerDebtSummarySet!=='function')throw Error('Grouped debt proof is only available after its verified optimization');
      return sql<{compared:number;mismatches:number}>`
        select count(*)::int compared,count(*) filter(where p.debt is distinct from (${knownCustomerDebt(sql`c.id`)})::text)::int mismatches
        from customers c join (${customerDebtSummarySet()}) p on p.id=c.id
      `.execute(trx);
    });
    equal(proof.rows[0]?.compared,5000);equal(proof.rows[0]?.mismatches,0);
    console.log('DEBT_PROOF '+JSON.stringify({...proof.rows[0],ms:+(performance.now()-start).toFixed(2)}));
  }
  if(mode==='report-diagnose'){
    for(const kind of (['SALES_TIME','SALES_GROSS_PROFIT'] as const).filter(kind=>!option('--diagnose-kind')||kind===option('--diagnose-kind'))){
      const start=performance.now();reportQuery=undefined;
      try{
        const result=await readSalesReport(traced,{id:actorId('admin'),role:'ADMIN'},{report:kind,from:'2026-06-01',to:'2026-06-30'},new Date());
        console.log('REPORT_READER '+JSON.stringify({kind,rows:result.rows.length,ms:+(performance.now()-start).toFixed(2)}));
      }catch(error){
        if(error instanceof Error&&error.message==='CAPTURE_REPORT_QUERY')console.log('REPORT_QUERY_CAPTURED '+kind);
        else console.log('REPORT_READER_ERROR '+JSON.stringify({kind,sqlstate:(error as {code?:string}).code??'unknown',ms:+(performance.now()-start).toFixed(2)}));
      }
      const query=reportQuery as Query|undefined;
      if(query&&process.argv.includes('--diagnostic-result')){
        const start=performance.now();
        const result=await db.transaction().setAccessMode('read only').execute(async trx=>{
          await sql`set local statement_timeout='30s'`.execute(trx);await sql`set local jit=off`.execute(trx);
          return trx.executeQuery<{id:string;kind:string;code:string}>(query);
        });
        const ordered=[...result.rows].sort((a,b)=>a.id.localeCompare(b.id)||a.kind.localeCompare(b.kind)||a.code.localeCompare(b.code));
        console.log('REPORT_DIAGNOSE_RESULT '+JSON.stringify({kind,rows:ordered.length,digest:hash(ordered),ms:+(performance.now()-start).toFixed(2)}));
      }
      if(query&&process.argv.includes('--diagnostic-explain')){
        try{
          const result=await db.transaction().setAccessMode('read only').execute(async trx=>{
            // Diagnostic only, not an API timeout change. Actual reader above uses its normal 8s.
            await sql`set local statement_timeout='30s'`.execute(trx);
            await sql`set local jit=off`.execute(trx);
            return trx.executeQuery<{'QUERY PLAN':unknown}>({...query,sql:'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+query.sql});
          });
          type Node={'Node Type':string;'Actual Total Time':number;'Actual Loops':number;'Actual Rows':number;'Plan Rows':number;'Subplan Name'?:string;'Relation Name'?:string;'Index Name'?:string;Plans?:Node[]};
          const plan=(result.rows[0]?.['QUERY PLAN'] as { Plan:Node;'Execution Time':number;'Planning Time':number;JIT?:unknown }[])[0]!;
          const walk=(node:Node):{type:string;relation?:string;subplan?:string;index?:string;time:number;loops:number;rows:number;estimate:number}[]=>[
            {type:node['Node Type'],relation:node['Relation Name'],subplan:node['Subplan Name'],index:node['Index Name'],time:+(node['Actual Total Time']*node['Actual Loops']).toFixed(2),loops:node['Actual Loops'],rows:node['Actual Rows'],estimate:node['Plan Rows']},
            ...(node.Plans??[]).flatMap(walk)];
          console.log('REPORT_DIAGNOSE '+JSON.stringify({kind,executionMs:plan['Execution Time'],planningMs:plan['Planning Time'],jit:plan.JIT,hot:walk(plan.Plan).sort((a,b)=>b.time-a.time).slice(0,18)}));
        }catch(error){console.log('REPORT_DIAGNOSE_ERROR '+JSON.stringify({kind,sqlstate:(error as {code?:string}).code??'unknown'}));}
      }
    }
  }
  if(mode==='supported-load'){
    // Report/CSV work now finishes quickly; repeat waves rather than report a p95
    // from the four checkouts that happened to overlap one short run.
    let nextSku=1;
    const checkout=async()=>{
      const response=await app!.inject({method:'POST',url:'/api/v1/pos/checkout',headers:{cookie:cookies.admin!,origin},payload:{
        requestId:randomUUID(),warehouseId:actorId('warehouse'),confirmed:true,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',
        lines:[{productId:actorId('sku'+nextSku++),unitId:actorId('unit'),quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]}});
      return response;
    };
    const warmAt=performance.now(),warm=await checkout();
    equal(warm.statusCode,200,'warm-up POS failed');
    console.log('LOAD_WARMUP '+JSON.stringify({status:warm.statusCode,ms:+(performance.now()-warmAt).toFixed(2)}));
    const samples:{ms:number;active:number;status:number}[]=[],allThree:number[]=[],waves:unknown[]=[];
    for(let wave=1;wave<=30&&allThree.length<30;wave++){
      const active=new Set(['sales','gross','export']);
      const task=async(name:string,fn:()=>Promise<object>)=>{
        const start=performance.now();
        try{const result=await fn();return {name,ms:+(performance.now()-start).toFixed(2),...result};}
        finally{active.delete(name);}
      };
      const report=async(kind:'SALES_TIME'|'SALES_GROSS_PROFIT')=>{
        const res=await app!.inject({method:'POST',url:'/api/v1/reports/snapshots',headers:{cookie:cookies.admin!,origin},
          payload:{report:kind,from:'2026-06-01',to:'2026-06-30'}});
        return {status:res.statusCode,rows:res.statusCode===201?res.json().count:0};
      };
      const results=Promise.allSettled([task('sales',()=>report('SALES_TIME')),task('gross',()=>report('SALES_GROSS_PROFIT')),
        task('export',async()=>{
          const res=await app!.inject({method:'POST',url:'/api/v1/cashbook/vouchers/export',headers:{cookie:cookies.admin!,origin},
            payload:{scope:'filtered',format:'csv',filters:{from:'2025-12-24',to:'2026-12-23'}}});
          return {status:res.statusCode,dataRows:res.statusCode===200?res.body.trimEnd().split(/\r?\n/u).length-1:0};
        })]);
      while(active.size>0&&allThree.length<30&&samples.length<1000){
        const busy=active.size,start=performance.now(),response=await checkout(),ms=+(performance.now()-start).toFixed(2);
        samples.push({ms,active:busy,status:response.statusCode});
        if(busy===3)allThree.push(ms);
        equal(response.statusCode,200,'busy POS failed');
      }
      const result=await results;waves.push({wave,result});
      for(const r of result){
        if(r.status==='rejected')throw r.reason;
        const value=r.value as {name:string;status?:number;rows?:number;dataRows?:number};
        if(value.name==='export'){equal(value.status,200);equal(value.dataRows,50000);}
        else {equal(value.status,201);equal(value.rows,3452);}
      }
      console.log('LOAD_WAVE '+JSON.stringify({wave,allThree:allThree.length,samples:samples.length,result}));
    }
    equal(allThree.length,30,'Need 30 POS requests beginning with all three workloads active');
    const sorted=allThree.sort((a,b)=>a-b);
    console.log('LOAD_SUPPORTED '+JSON.stringify({waves:waves.length,samples:samples.length,overlapAllThree:sorted.length,p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1),allSucceeded:samples.every(s=>s.status===200),results:waves}));
  }
  if(mode==='contention'){
    const from='2025-12-24',to='2026-12-23';
    const appActor:ReportActor={id:actorId('admin'),role:'ADMIN'};
    const annual=await app.inject({method:'POST',url:'/api/v1/reports/snapshots',headers:{cookie:cookies.admin!,origin},payload:{report:'SALES_TIME',from,to}});
    console.log('ANNUAL_HTTP '+JSON.stringify({status:annual.statusCode,code:annual.json().code}));
    // The public report contract rejects >31 days. Stress its actual reader with a year,
    // without changing business limits or representing these as annual HTTP snapshots.
    for(const run of ['annual-readers','supported-http'] as const){
      const active=new Set(['sales-time','gross-profit','export']);
      const background=async<T,>(name:string,operation:()=>Promise<T>)=>{
        const start=performance.now();
        try{const result=await operation();return {name,ms:+(performance.now()-start).toFixed(2),result};}
        finally{active.delete(name);}
      };
      const report=async(kind:'SALES_TIME'|'SALES_GROSS_PROFIT')=>{
        if(run==='annual-readers'){const result=await readSalesReport(db,appActor,{report:kind,from,to},new Date());return {rows:result.rows.length};}
        const reply=await app!.inject({method:'POST',url:'/api/v1/reports/snapshots',headers:{cookie:cookies.admin!,origin},payload:{report:kind,from:'2026-06-01',to:'2026-06-30'}});
        return {status:reply.statusCode,rows:reply.statusCode===201?reply.json().count:0};
      };
      const work=[background('sales-time',()=>report('SALES_TIME')),background('gross-profit',()=>report('SALES_GROSS_PROFIT')),
        background('export',async()=>{
          const res=await app!.inject({method:'POST',url:'/api/v1/cashbook/vouchers/export',headers:{cookie:cookies.admin!,origin},payload:{scope:'filtered',filters:{from,to},format:'csv'}});
          return {status:res.statusCode,bytes:Buffer.byteLength(res.body),dataRows:res.statusCode===200?res.body.trimEnd().split(/\r?\n/u).length-1:0};
        })];
      const outcomes=Promise.allSettled(work);
      const samples:{ms:number;active:number;status:number}[]=[];
      for(let i=1;i<=30;i++){
        const concurrent=active.size,start=performance.now();
        const response=await app.inject({method:'POST',url:'/api/v1/pos/checkout',headers:{cookie:cookies.admin!,origin},payload:{
          requestId:randomUUID(),warehouseId:actorId('warehouse'),confirmed:true,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',
          lines:[{productId:actorId('sku'+i),unitId:actorId('unit'),quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]}});
        samples.push({ms:+(performance.now()-start).toFixed(2),active:concurrent,status:response.statusCode});
        if(response.statusCode!==200)console.log('POS_ERROR '+JSON.stringify({status:response.statusCode,code:response.json().code}));
      }
      const result=await outcomes,overlap=samples.filter(x=>x.active>0).map(x=>x.ms).sort((a,b)=>a-b);
      console.log('CONTENTION '+JSON.stringify({run,background:result,samples,overlapping:overlap.length,allThree:samples.filter(x=>x.active===3).length,p95:overlap[Math.ceil(overlap.length*.95)-1]??null}));
    }
  }
  type Case={label:string;path:string;role?:string;payload?:object;report?:boolean};
  const c=(label:string,path:string,role?:string,payload?:object):Case=>({label,path,...(role?{role}:{}),...(payload?{payload}:{})});
  const cases:Case[]=[
    c('invoice first','/invoices'),c('invoice receivable total','/invoices?receivableTotal=true'),c('invoice receivable broad product','/invoices?receivableTotal=true&product=kem+duong'),c('invoice receivable paid method','/invoices?receivableTotal=true&paymentMethods=CASH'),c('invoice deep','/invoices?page=1900'),
    c('invoice accented','/invoices?product='+encodeURIComponent('Đồ dưỡng độc nhất')),c('invoice folded','/invoices?product=do+duong+doc+nhat'),
    c('invoice broad product','/invoices?product=kem+duong'),c('invoice literal wildcard','/invoices?product='+encodeURIComponent('%_\\')),
    c('invoice staff own','/invoices','staff'),c('invoice staff product','/invoices?product=do+duong+doc+nhat','staff'),c('invoice staff matching product','/invoices?product=PERF-08730','staff'),
    c('invoice paid method','/invoices?paymentMethods=CASH'),c('invoice returned','/invoices?hasReturn=true'),
    c('invoice customer','/invoices?customer=khach+mau+1873'),c('invoice multi creator/product','/invoices?creatorIds='+actorId('admin')+'&creatorIds='+actorId('staff')+'&product=PERF-08731'),c('invoice date and status','/invoices?status=COMPLETED&from=2026-06-01&to=2026-06-30&sourceKind=DELIVERY'),
    c('return selective','/sales-returns?product=PERF-00003'),c('return first','/sales-returns'),c('return deep','/sales-returns?page=90'),c('return product','/sales-returns?product=son+fixture'),c('return folded','/sales-returns?product=do+duong+doc+nhat'),
    c('booking first','/bookings'),c('booking deep','/bookings?page=95'),c('booking product','/bookings?product=kem+duong&status=OPEN'),c('booking staff','/bookings','staff'),c('booking payment filter','/bookings?paymentMethod=CASH'),
    c('shipment first','/shipments'),c('shipment deep','/shipments?page=450'),c('shipment code','/shipments?q=VD16410000&hasCod=true'),c('delivery overview','/delivery/overview?from=2026-06-01&to=2026-06-30'),
    c('cash first','/cashbook/vouchers'),c('cash deep','/cashbook/vouchers?page=2400'),c('cash receipt/category','/cashbook/vouchers?direction=receipt&from=2026-06-01&to=2026-06-30'),
    c('cash note filter','/cashbook/vouchers?note=Fixture+COD'),c('customer first','/customers/search','admin',{}),c('customer deep','/customers/search','admin',{page:240}),
    c('customer text','/customers/search','admin',{q:'Khách mẫu 1873'}),c('customer debt range','/customers/search','admin',{debtMinVnd:'10000'}),
    c('customer staff','/customers/search','staff',{}),c('customer invoice filter','/customers/search','admin',{invoiceCode:'HD164P18731'}),
    c('receipt first','/purchase-receipts/directory'),c('receipt product','/purchase-receipts/directory?product=do+duong+doc+nhat'),c('stock ledger','/products/'+actorId('sku8731')+'/stock-ledger'),
    c('products first','/product-catalog'),c('products deep','/product-catalog?page=480'),c('products folded','/product-catalog?q=do+duong+doc+nhat'),
    c('products staff folded','/product-catalog?q=do+duong+doc+nhat','staff'),c('POS folded','/pos/items?warehouseId='+actorId('warehouse')+'&q=do+duong+doc+nhat','staff'),
  ];
  if(mode==='supplier'){
    const suppliers=await db.selectFrom('suppliers').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow();
    console.log('SUPPLIER_DISTRIBUTION '+JSON.stringify({suppliers:Number(suppliers.n),purchases:proof.purchases}));
    const filter='from=2025-12-23&to=2025-12-23&grossMinVnd=200000000&grossMaxVnd=200000000&debtMinVnd=0&debtMaxVnd=0';
    cases.push(c('supplier ranged directory','/suppliers?'+filter),c('supplier ranged finance','/supplier-finance?'+filter),
      c('supplier excluded directory','/suppliers?'+filter.replace('grossMinVnd=200000000','grossMinVnd=200000001').replace('grossMaxVnd=200000000','grossMaxVnd=200000001')));
  }
  const reports=['DAILY_SALES','DAILY_GOODS','DAILY_CASH','SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','GOODS_SALES'];
  if(mode==='stage175')reports.push('BOOKING_GOODS','CUSTOMER_SALES','CUSTOMER_PROFIT','CUSTOMER_DEBT','CUSTOMER_GOODS','SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS','EMPLOYEE_SALES','EMPLOYEE_PROFIT','EMPLOYEE_GOODS','SALES_DISCOUNTS','SALES_EMPLOYEES','GOODS_PROFIT','GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL');
  for(const report of reports)cases.push({...c('report '+report,'/reports/snapshots','admin',{report,from:'2026-06-01',to:report==='DAILY_GOODS'?'2026-06-07':'2026-06-30'}),report:true});
  if(mode==='stage175')for(const report of ['SUPPLIER_PURCHASES','SUPPLIER_DEBT','SUPPLIER_GOODS'])cases.push({...c('report '+report+' purchase month','/reports/snapshots','admin',{report,from:'2025-12-01',to:'2025-12-31'}),report:true});
  for(const report of ['SALES_TIME','SALES_GROSS_PROFIT'] as const)cases.push({...c('report '+report+' 7d','/reports/snapshots','admin',{report,from:'2026-06-01',to:'2026-06-07'}),report:true});
  const results:ResponseRow[]=[];let failed=false;
  const previous=baseline?JSON.parse(await readFile(baseline,'utf8')) as ResponseRow[]:undefined;
  const selected=option('--case')?.split('|');
  const groupMatches=(t:Case)=>mode==='all'||(mode==='supplier'&&t.label.startsWith('supplier '))||(mode==='search'&&/^(invoice|return)/u.test(t.label))||((mode==='reports'||mode==='stage175')&&t.report)||(mode==='other'&&!t.report&&!/^(invoice|return)/u.test(t.label));
  for(const test of cases.filter(t=>(!selected||selected.includes(t.label))&&groupMatches(t))){
    try{
    const samples:number[]=[];let digest='',count:unknown;
    for(let i=-1;i<repeats;i++){
      const at=performance.now(),res=await app.inject({method:test.payload?'POST':'GET',url:'/api/v1'+test.path,headers:{cookie:cookies[test.role??'admin']!,origin},...(test.payload?{payload:test.payload}:{})});
      const elapsed=performance.now()-at;
      equal(res.statusCode,test.report?201:200,test.label+' '+res.body.slice(0,300));
      const body=res.json();
      if(test.label==='supplier ranged directory')equal(body.total,1);
      if(test.label==='supplier ranged finance'){equal(body.items.length,1);deepStrictEqual(body.totals,{grossVnd:'200000000',netVnd:'200000000',debtVnd:'0'});}
      if(test.label==='supplier excluded directory')equal(body.total,0);
      // Report request time and snapshot IDs are generated by design; all data, totals and filters still match.
      if(test.report){delete body.id;delete body.asOf;delete body.expiresAt;}
      if(test.label==='delivery overview')delete body.asOf;
      const next=hash(body);if(digest)equal(next,digest,test.label+' repeat payload');else {digest=next;count=body.total??body.count??body.totalSkus??body.totals?.count;}
      if(i>=0)samples.push(elapsed);
    }
    const sorted=samples.sort((a,b)=>a-b),p=(fraction:number)=>+sorted[Math.ceil(sorted.length*fraction)-1]!.toFixed(2);
    const result={label:test.label,digest,count,p95:p(.95),p50:p(.5),max:p(1)};
    if(previous){const before=previous.find(row=>row.label===test.label);if(before)deepStrictEqual({digest,count},{digest:before.digest,count:before.count},test.label+' exact before/after payload');else console.log('NO_BASELINE '+test.label);}
    results.push(result);console.log('RESULT '+JSON.stringify(result));
    if(process.argv.includes('--explain')&&(/product|accented|folded|selective|deep/u.test(test.label))&&compiled){
      for(const [queryType,query] of [['totals',compiled],['page',compiledPage]] as const){
      if(!query)continue;
      const plan=await db.executeQuery<{ 'QUERY PLAN':unknown }>({...query,sql:'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+query.sql});
      type Plan={'Node Type':string;'Index Name'?:string;Plans?:Plan[]};
      type Explain={Plan:Plan;'Planning Time':number;'Execution Time':number;JIT?:unknown};
      const natural=(plan.rows[0]?.['QUERY PLAN'] as Explain[])[0]!;
      const indexes=(node:Plan):string[]=>[...(node['Index Name']?[node['Index Name']]:[]),...(node.Plans??[]).flatMap(indexes)];
      console.log('EXPLAIN '+JSON.stringify({label:test.label,queryType,executionMs:natural['Execution Time'],planningMs:natural['Planning Time'],jit:natural.JIT,indexes:[...new Set(indexes(natural.Plan))].sort()}));
      }
      compiled=undefined;compiledPage=undefined;
    }
    if(output)await writeFile(output,JSON.stringify(results,null,2)+'\n');
    }catch(error){failed=true;console.log('CASE_ERROR '+JSON.stringify({label:test.label,message:error instanceof Error?error.message:'Unknown'}));}
  }
  if(failed)process.exitCode=1;
}finally{
  await app?.close();storage?.destroy();await db.destroy();
}
