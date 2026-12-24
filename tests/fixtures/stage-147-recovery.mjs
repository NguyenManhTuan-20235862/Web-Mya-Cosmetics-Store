import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {basename,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createApp} from '../../apps/server/src/bootstrap/app.ts';
import {makeDb,sql} from '../../apps/server/src/platform/db.ts';
import {migrate,migrations} from '../../apps/server/src/platform/migrations.ts';
import {Storage} from '../../apps/server/src/platform/storage.ts';
import {processPdfJob} from '../../apps/server/src/platform/pdf-jobs.ts';
import {postStock} from '../../apps/server/src/modules/inventory/post.ts';

const [mode,runRoot,objectDir]=process.argv.slice(2);
assert.ok(['foundation','post','after','verify'].includes(mode));
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)),'.local');
const run=resolve(runRoot);
assert.equal(resolve(run,'..'),root,'Fixture root must be inside this checkout .local');
assert.match(basename(run),/^stage147-recovery-[a-f0-9]{8}$/u);
const objectsDir=resolve(objectDir);
assert.equal(resolve(objectsDir,'..'),run);
assert.ok(['source-objects','restored-objects'].includes(basename(objectsDir)));
const u=new URL(process.env.TEST_DATABASE_URL);
assert.equal(u.hostname,'127.0.0.1');
assert.equal(u.username,'stage147_fixture');
assert.match(u.pathname,/^\/stage147_[a-f0-9]{8}_test$/u);
assert.equal(u.pathname,'/stage147_'+basename(run).slice(-8)+'_test');
assert.equal(u.search,'');
assert.ok(/^([a-f0-9]{64})$/u.test(process.env.STAGE147_TOKEN??''));
const token=process.env.STAGE147_TOKEN;
const sha=x=>createHash('sha256').update(x).digest('hex');
const staffToken=sha(token+'staff');
const deniedToken=sha(token+'denied');
const origin='http://127.0.0.1:56147';
const bucket='mya-stage147-fixture';
const require=createRequire(new URL('../../apps/server/package.json',import.meta.url));
const pino=require('pino');
const db=makeDb(u.href);
await mkdir(objectsDir,{recursive:true});
const keyPattern=/^\/mya-stage147-fixture\/(receipts|purchase-returns)\/([a-f0-9-]{36})\/(staff-)?([a-f0-9]{64})\.pdf$/u;
const filename=(key)=>join(objectsDir,key.replaceAll('/','_'));
const objectServer=createServer(async(req,res)=>{
  try {
    const match=keyPattern.exec(new URL(req.url,'http://127.0.0.1').pathname);
    if(!match)return res.writeHead(404).end();
    const key=match.slice(1,3).join('/')+'/'+(match[3]??'')+match[4]+'.pdf';
    if(req.method==='PUT'&&mode!=='verify'){
      const chunks=[];let length=0;
      for await(const chunk of req){length+=chunk.length;if(length>10*1024*1024)return res.writeHead(413).end();chunks.push(chunk);}
      const bytes=Buffer.concat(chunks);
      assert.equal(sha(bytes),match[4]);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
      await writeFile(filename(key),bytes);
      return res.writeHead(200,{etag:'"fixture"'}).end();
    }
    if(req.method==='GET'){
      const bytes=await readFile(filename(key));
      return res.writeHead(200,{'content-type':'application/pdf','content-length':bytes.length}).end(bytes);
    }
    return res.writeHead(405).end();
  }catch(error){return res.writeHead(error.code==='ENOENT'?404:500).end();}
});
await new Promise((resolve,reject)=>{objectServer.on('error',reject);objectServer.listen(0,'127.0.0.1',resolve);});
const config={NODE_ENV:'test',LOCAL_POS_FIXTURE:'1',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:56147,DATABASE_URL:u.href,
  OIDC_ISSUER:origin+'/realms/disposable-fixture',OIDC_CLIENT_ID:'stage147-fixture',OIDC_CLIENT_SECRET:'fixture-only',
  S3_REGION:'us-east-1',S3_BUCKET:bucket,S3_ENDPOINT:'http://127.0.0.1:'+objectServer.address().port,
  S3_ACCESS_KEY:'fixture',S3_SECRET_KEY:'fixture-only',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
const storage=new Storage(config);let app;
const headers=(secret=token)=>({cookie:'mya_session='+secret,origin});
const http=async(method,path,payload,status=200,secret=token)=>{
  const response=await app.inject({method,url:'/api/v1'+path,headers:headers(secret),...(payload!==undefined?{payload}:{})});
  assert.equal(response.statusCode,status,path+' '+response.body.slice(0,500));
  return response;
};
const json=async(method,path,payload,status=200,secret=token)=>(await http(method,path,payload,status,secret)).json();
const post=(path,payload,status=200)=>json('POST',path,payload,status);
const get=(path,secret=token)=>json('GET',path,undefined,200,secret);
const findProduct=sku=>db.selectFrom('products').selectAll().where('sku','=',sku).executeTakeFirstOrThrow();
const stock=async(product)=>db.selectFrom('stock_balances').select(['on_hand','avg_cost','version']).where('product_id','=',product.id).executeTakeFirstOrThrow();
async function processAll(){
  const log=pino({level:'silent'});
  for(let i=0;i<10;i++){if(!await processPdfJob(db,storage,log))break;}
  const bad=await db.selectFrom('jobs').select('status').where('status','<>','DONE').execute();
  assert.equal(bad.length,0,'Every PDF fixture job must complete');
}
async function foundation(){
  assert.equal((await db.introspection.getTables()).some(t=>t.name==='products'),false);
  await migrate(db);
  const actor=(await db.insertInto('users').values({issuer:config.OIDC_ISSUER,subject:'fixture-admin',role:'ADMIN',display_name:'Admin thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const staff=(await db.insertInto('users').values({issuer:config.OIDC_ISSUER,subject:'fixture-staff',role:'STAFF',display_name:'Staff thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const denied=(await db.insertInto('users').values({issuer:config.OIDC_ISSUER,subject:'fixture-denied',role:'STAFF',display_name:'Staff không quyền'}).returning('id').executeTakeFirstOrThrow()).id;
  for(const [id,secret] of [[actor,token],[staff,staffToken],[denied,deniedToken]])await db.insertInto('sessions').values({user_id:id,token_hash:sha(secret),expires_at:new Date(Date.now()+7_200_000)}).execute();
  await db.insertInto('user_permissions').values(['purchase.view','purchase.view.others','purchase.print','purchase.return.view','product.view'].map(permission_code=>({user_id:staff,permission_code}))).execute();
  const unit=(await db.insertInto('units').values({name:'Hộp thử',normalized_name:'hộp thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const wh=(await db.insertInto('warehouses').values({code:'ST147',name:'Kho thử chặng 147'}).returning('id').executeTakeFirstOrThrow()).id;
  const category=(await db.insertInto('categories').values({name:'Nhóm thử chặng 147'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('suppliers').values({name:'NCC tổng hợp fixture'}).execute();
  await db.insertInto('customers').values({code:'KH-ST147',name:'Khách tổng hợp fixture',created_by:actor}).execute();
  await db.insertInto('products').values([
    {sku:'ST147-RECEIPT',name:'Hàng nhập thử',base_unit_id:unit,product_group_id:null,category_id:category,sale_price_vnd:'9000'},
    {sku:'ST147-POS',name:'Hàng bán thử',base_unit_id:unit,product_group_id:null,category_id:category,sale_price_vnd:'10000'},
    {sku:'ST147-NEG',name:'Hàng đầu kỳ âm thử',base_unit_id:unit,product_group_id:null,category_id:category,sale_price_vnd:'5000'},
  ]).execute();
  await sql`insert into products(sku,name,base_unit_id,category_id,sale_price_vnd)
    select 'ST147-BULK-'||lpad(i::text,5,'0'),'SKU tổng hợp '||i,${unit}::uuid,${category}::uuid,10000+i
    from generate_series(1,9997) i`.execute(db);
  const sale=await findProduct('ST147-POS'),neg=await findProduct('ST147-NEG');
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:wh,documentId:randomUUID()},[
    {lineId:randomUUID(),productId:sale.id,quantityBase:10,unitCost:'2000'},
    {lineId:randomUUID(),productId:neg.id,quantityBase:-2,unitCost:'1200'},
  ]));
  assert.equal(await db.selectFrom('products').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow().then(r=>Number(r.n)),10000);
}
async function transactions(){
  const warehouse=(await db.selectFrom('warehouses').select('id').where('code','=','ST147').executeTakeFirstOrThrow()).id;
  const unit=(await db.selectFrom('units').select('id').where('normalized_name','=','hộp thử').executeTakeFirstOrThrow()).id;
  const supplier=(await db.selectFrom('suppliers').select('id').where('name','=','NCC tổng hợp fixture').executeTakeFirstOrThrow()).id;
  const customer=(await db.selectFrom('customers').select('id').where('code','=','KH-ST147').executeTakeFirstOrThrow()).id;
  const sale=await findProduct('ST147-POS'),recv=await findProduct('ST147-RECEIPT'),neg=await findProduct('ST147-NEG');
  const cash=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ thử',note:''},201)).id;
  const bank=(await post('/cashbook/accounts',{requestId:randomUUID(),kind:'BANK',bankCode:'VCB',bankNumber:'000147',holder:'Fixture',name:'COD thử',note:'',isDefault:true},201)).id;
  const saleRequest={requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'20000',cashTenderVnd:'20000',bankVnd:'0',confirmed:true,
    lines:[{productId:sale.id,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'10000'}]};
  const invoice=await post('/pos/checkout',saleRequest);assert.deepEqual(await post('/pos/checkout',saleRequest),invoice);
  const receipt=await post('/purchase-receipts/workspace',{requestId:randomUUID(),supplierId:supplier,note:'Fixture',lines:[{productId:recv.id,unitId:unit,quantity:6,unitPriceMinor:'3000'}]},201);
  const postReceipt={expectedVersion:receipt.version,operationId:randomUUID(),paidVnd:'5000',cashAccountId:cash};
  const posted=await post('/purchase-receipts/'+receipt.id+'/post',postReceipt);assert.deepEqual(await post('/purchase-receipts/'+receipt.id+'/post',postReceipt),posted);
  const receiptLine=(await db.selectFrom('purchase_receipt_lines').select('id').where('receipt_id','=',receipt.id).executeTakeFirstOrThrow()).id;
  const returned=await post('/purchase-returns',{requestId:randomUUID(),receiptId:receipt.id,lines:[{receiptLineId:receiptLine,quantity:1}]},201);
  const returnPost={expectedVersion:returned.version,operationId:randomUUID()};
  const returnResult=await post('/purchase-returns/'+returned.id+'/post',returnPost);assert.deepEqual(await post('/purchase-returns/'+returned.id+'/post',returnPost),returnResult);
  const count=await post('/stocktakes',{requestId:randomUUID(),note:'Fixture',lines:[{productId:recv.id,version:(await stock(recv)).version,actual:4}]},201);
  const version=(await db.selectFrom('stocktakes').select('version').where('id','=',count.id).executeTakeFirstOrThrow()).version;
  const preview=await post('/stocktakes/'+count.id+'/balance-preview',{expectedVersion:version});
  assert.equal(preview.canBalance,true);
  const balance={expectedVersion:version,operationId:randomUUID(),previewToken:preview.previewToken};
  const balanced=await post('/stocktakes/'+count.id+'/balance',balance);assert.deepEqual(await post('/stocktakes/'+count.id+'/balance',balance),balanced);
  const invoiceLine=(await db.selectFrom('sales_pos_invoice_lines').select('id').where('invoice_id','=',invoice.id).executeTakeFirstOrThrow()).id;
  const returnSale={invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'10000',confirmedSellable:true,reason:'Fixture',lines:[{invoiceLineId:invoiceLine,quantity:1}]};
  const sr=await post('/sales-returns',returnSale);assert.deepEqual(await post('/sales-returns',returnSale),sr);
  const options=await get('/sales-returns/'+sr.id+'/refund-options');
  const refund={requestId:randomUUID(),receiptId:options.receipts[0].receiptId,amountVnd:'10000',reason:'Fixture',confirmedDisbursed:true};
  const refundResult=await post('/sales-returns/'+sr.id+'/refunds',refund);assert.deepEqual(await post('/sales-returns/'+sr.id+'/refunds',refund),refundResult);
  const book=await post('/bookings',{requestId:randomUUID(),customerId:customer,lines:[{productId:sale.id,quantity:1}]},201);
  await post('/bookings/'+book.id+'/open',{});
  const bookingPath='/bookings/'+book.id+'/deposits';
  const deposit=await post(bookingPath,{requestId:randomUUID(),accountId:cash,expectedVersion:(await get(bookingPath)).version,amountVnd:'3000',note:'Fixture',confirmed:true},201);
  await post(bookingPath+'/'+deposit.id+'/refund',{requestId:randomUUID(),expectedVersion:(await get(bookingPath)).version,amountVnd:'3000',note:'Fixture',confirmed:true});
  await post('/settings/delivery',{expectedVersion:1,defaultDelivery:true});
  const ship=await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,recipient:'Người nhận thử',
    phone:'0900000147',address:'Địa chỉ thử',shippingVnd:'0',expectedTotalVnd:'10000',
    lines:[{productId:sale.id,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'10000'}]});
  for(const [i,to] of ['PICKING','PICKED_UP','IN_TRANSIT','DELIVERED'].entries()){
    const transition={requestId:randomUUID(),to,expectedVersion:i+1,confirmed:true};
    const result=await post('/shipments/'+ship.id+'/transitions',transition);
    assert.deepEqual(await post('/shipments/'+ship.id+'/transitions',transition),result);
  }
  const cod={rows:[{shipmentId:ship.id,expectedVersion:5,netVnd:'9000',feeVnd:'1000'}],reference:'ST147-FIXTURE',requestId:randomUUID(),confirmed:true,accountId:bank};
  const codResult=await post('/delivery/cod',cod);assert.deepEqual(await post('/delivery/cod',cod),codResult);
  assert.deepEqual([(await stock(recv)).on_hand,(await stock(sale)).on_hand,(await stock(neg)).on_hand],[4,8,-2]);
  assert.equal((await stock(recv)).avg_cost,'3000.000000');
  assert.equal((await stock(sale)).avg_cost,'2000.000000');
  assert.equal((await stock(neg)).avg_cost,'1200.000000');
  assert.equal((await get('/cashbook/reconciliation')).ok,true);
  await processAll();
}
async function snapshot(){
  // The source is a newly created synthetic database only. Hash each actual table without exporting rows.
  const tables=(await sql`select tablename from pg_tables where schemaname='public' order by tablename`.execute(db)).rows;
  const ledger={};
  for(const {tablename} of tables){
    assert.match(tablename,/^[a-z_][a-z0-9_]*$/u);
    const r=(await sql`select count(*)::int as count,md5(coalesce(string_agg(to_jsonb(t)::text,E'\\n' order by to_jsonb(t)::text),'')) as hash from ${sql.id('public',tablename)} t`.execute(db)).rows[0];
    ledger[tablename]=r;
  }
  const balances=(await sql`select coalesce(sum(on_hand),0)::text as units,count(*)::int as rows,coalesce(sum(on_hand*avg_cost),0)::text as value from stock_balances`.execute(db)).rows[0];
  const funds=(await sql`select coalesce(sum(amount_vnd),0)::text as net,count(*)::int as rows from cashbook_cash_entries`.execute(db)).rows[0];
  const docs=await db.selectFrom('documents').selectAll().orderBy('id').execute();
  const manifest={};
  for(const file of (await readdir(objectsDir)).sort()){const bytes=await readFile(join(objectsDir,file));manifest[file]={bytes:bytes.length,sha256:sha(bytes)};}
  for(const doc of docs){
    assert.equal(doc.status,'READY');assert.ok(doc.object_key&&doc.sha256);
    const body=manifest[basename(filename(doc.object_key))];assert.equal(body.sha256,doc.sha256);
    if(doc.staff_object_key)assert.equal(manifest[basename(filename(doc.staff_object_key))].sha256,doc.staff_object_key.match(/([a-f0-9]{64})\.pdf$/u)[1]);
  }
  return {migration:Object.keys(migrations).at(-1),tables:ledger,balances,funds,manifest};
}
async function verifyHttp(){
  assert.equal((await app.inject({method:'GET',url:'/health/ready'})).statusCode,200);
  const catalog=await get('/product-catalog?q=ST147-RECEIPT');
  assert.equal(catalog.totalSkus,1);assert.equal(catalog.items[0].skus[0].onHand,4);
  const receipt=await db.selectFrom('purchase_receipts').select('id').where('status','=','COMPLETED').executeTakeFirstOrThrow();
  const ret=await db.selectFrom('purchase_returns').select('id').where('status','=','RETURNED').executeTakeFirstOrThrow();
  const count=await db.selectFrom('stocktakes').select('id').where('status','=','BALANCED').executeTakeFirstOrThrow();
  const invoice=await db.selectFrom('sales_pos_invoices').select('id').executeTakeFirstOrThrow();
  const sr=await db.selectFrom('sales_pos_returns').select('id').executeTakeFirstOrThrow();
  const ship=await db.selectFrom('shipments').select('id').executeTakeFirstOrThrow();
  for(const path of ['/purchase-receipts/'+receipt.id+'/workspace','/purchase-returns/'+ret.id,'/stocktakes/'+count.id,'/invoices/'+invoice.id,'/sales-returns/'+sr.id,'/shipments/'+ship.id])await get(path);
  assert.equal((await get('/cashbook/reconciliation')).ok,true);
  const docs=await db.selectFrom('documents').selectAll().execute();
  for(const d of docs){
    const path=d.purchase_return_id?'/purchase-returns/'+d.purchase_return_id+'/pdf':'/documents/'+d.id+'/pdf';
    assert.equal((await app.inject({url:'/api/v1'+path})).statusCode,401);
    await http('GET',path,undefined,403,deniedToken);
    assert.equal(sha((await http('GET',path)).rawPayload),d.sha256);
    const allowed=await http('GET',path,undefined,200,staffToken);
    assert.equal(sha(allowed.rawPayload),d.staff_object_key?d.staff_object_key.match(/([a-f0-9]{64})\.pdf$/u)[1]:d.sha256);
  }
  return {health:true,catalog:true,documents:docs.length,protectedPdf:true,staffPdf:true,cashbook:true};
}
try{
  if(mode==='foundation'){await foundation();console.log('ST147_FOUNDATION '+JSON.stringify({skuCount:10000,migration:Object.keys(migrations).at(-1)}));}
  else {
    app=await createApp(config,db,storage);await app.init();
    if(mode==='post'){
      await transactions();const evidence=await snapshot();const http=await verifyHttp();
      await writeFile(join(run,'expected.json'),JSON.stringify({evidence,http},null,2));
      console.log('ST147_SOURCE '+JSON.stringify({tables:Object.keys(evidence.tables).length,balances:evidence.balances,funds:evidence.funds,objects:Object.keys(evidence.manifest).length,http}));
    }else if(mode==='after'){
      const unit=(await db.selectFrom('units').select('id').where('normalized_name','=','hộp thử').executeTakeFirstOrThrow()).id;
      const p=(await db.insertInto('products').values({sku:'ST147-AFTER-TARGET',name:'Không được phục hồi',base_unit_id:unit,product_group_id:null}).returning('id').executeTakeFirstOrThrow()).id;
      const receipt=await post('/purchase-receipts',{supplier:'Fixture sau target',lines:[{productId:p,quantity:1,unitPriceMinor:'100'}]},201);
      await post('/purchase-receipts/'+receipt.id+'/complete',{});await processAll();console.log('ST147_AFTER_TARGET '+receipt.id);
    }else{
      const expected=JSON.parse(await readFile(join(run,'expected.json'),'utf8'));
      assert.equal(await db.selectFrom('products').select('id').where('sku','=','ST147-AFTER-TARGET').executeTakeFirst(),undefined);
      const evidence=await snapshot();assert.deepEqual(evidence,expected.evidence);
      const http=await verifyHttp();assert.deepEqual(http,expected.http);
      assert.deepEqual(await migrate(db),[]);
      console.log('ST147_RESTORED '+JSON.stringify({sameTables:Object.keys(evidence.tables).length,
        skuCount:evidence.tables.products.count,stock:evidence.balances,cashbook:evidence.funds,documents:evidence.tables.documents.count,objects:Object.keys(evidence.manifest).length,
        objectBytes:Object.values(evidence.manifest).reduce((n,v)=>n+v.bytes,0),manifestSha256:sha(JSON.stringify(evidence.manifest)),afterTargetAbsent:true,http}));
    }
  }
}finally{await app?.close();storage.destroy();await db.destroy();await new Promise(resolve=>objectServer.close(resolve));}
