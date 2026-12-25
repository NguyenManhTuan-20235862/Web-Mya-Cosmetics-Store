import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stocktake166_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
const path='/api/v1/stocktakes';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let warehouse:string,unit:string;
const users:Record<string,string>={},cookies:Record<string,string>={};

beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL??'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw new Error('Use a dedicated loopback test database');
  root=makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);
  await migrate(db,schema);
  warehouse=(await db.insertInto('warehouses').values({code:'ST166',name:'Kho kiểm thử'}).returning('id').executeTakeFirstOrThrow()).id;
  unit=(await db.insertInto('units').values({name:'Cái',normalized_name:'cái'}).returning('id').executeTakeFirstOrThrow()).id;
  for(const [name,permissions] of [
    ['admin',[]],['creator',['stocktake.view','stocktake.create']],['viewer',['stocktake.view','stocktake.view.others']],['denied',[]],
  ] as const){
    const user=await db.insertInto('users').values({subject:name,issuer:'stage166-stocktake',display_name:name,role:name==='admin'?'ADMIN':'STAFF'}).returning('id').executeTakeFirstOrThrow();
    users[name]=user.id;
    if(permissions.length)await db.insertInto('user_permissions').values(permissions.map(permission_code=>({user_id:user.id,permission_code}))).execute();
    const token=randomUUID();
    cookies[name]='mya_session='+token;
    await db.insertInto('sessions').values({user_id:user.id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
  }
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage166-stocktake-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);
  app=await createApp(config,db,storage);
  await app.init();
},90000);

afterAll(async()=>{
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

const request=(method:'POST'|'GET'|'PATCH',url:string,payload?:object,actor='admin')=>app.inject({
  method,url,headers:{origin,cookie:cookies[actor]!},...(payload===undefined?{}:{payload}),
});
const post=(url:string,payload:object,actor='admin')=>request('POST',url,payload,actor);
const get=async(url:string,actor='admin')=>{
  const res=await request('GET',url,undefined,actor);expect(res.statusCode,res.body).toBe(200);return res.json();
};
let serial=0;
async function sku(quantity=0,cost?:string){
  const id=(await db.insertInto('products').values({sku:'ST166-'+(++serial),name:'Hàng mẫu '+serial,base_unit_id:unit}).returning('id').executeTakeFirstOrThrow()).id;
  if(quantity!==0)await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},
    [{productId:id,lineId:randomUUID(),quantityBase:quantity,...(cost===undefined?{}:{unitCost:cost})}]));
  return id;
}
type Line={productId:string;actual:number|null;version:number};
async function draft(lines:Line[]){
  const res=await post(path,{requestId:randomUUID(),note:'Mẫu chặng 166',lines},'creator');
  expect(res.statusCode,res.body).toBe(201);
  return res.json() as {id:string;code:string;version:number};
}
const balances=(ids:string[])=>db.selectFrom('stock_balances').select(['product_id','on_hand','avg_cost','version']).where('product_id','in',ids).orderBy('product_id').execute();
const movements=(id:string)=>db.selectFrom('stock_movements').selectAll().where('document_id','=',id).orderBy('product_id').execute();

it('TC-ICC-004–006/017/028: rejects empty and invalid counts, separates zero from uncounted and provisional cost, never writes stock',async()=>{
  const known=await sku(2,'120000'),unknown=await sku();
  const before=await balances([known,unknown]);
  const docs=await db.selectFrom('stocktakes').select('id').execute();
  const input=(lines:Line[])=>({requestId:randomUUID(),note:'Mẫu',lines});
  for(const lines of [[],[{productId:known,actual:-1,version:1}],[{productId:known,actual:0.5,version:1}]]){
    const res=await post(path,input(lines),'creator');
    expect(res.statusCode,res.body).toBe(422);
  }
  expect(await db.selectFrom('stocktakes').select('id').execute()).toEqual(docs);
  const forged=await post(path,{...input([{productId:known,actual:0,version:1}]),code:'KK-FORGED',creatorId:users.admin,createdAt:'2020-01-01T00:00:00Z'},'creator');
  expect(forged.statusCode,forged.body).toBe(422);
  const row=await draft([{productId:known,actual:0,version:1},{productId:unknown,actual:null,version:0}]);
  expect(await get(path+'/'+row.id,'creator')).toMatchObject({status:'DRAFT',countedCount:1,lines:[
    {productId:known,onHand:2,actual:0,difference:-2},{productId:unknown,actual:null,difference:null},
  ]});
  const preview=await post(path+'/'+row.id+'/balance-preview',{expectedVersion:row.version});
  expect(preview.statusCode,preview.body).toBe(200);
  expect(preview.json()).toMatchObject({canBalance:false,previewToken:null,valueVnd:null,lines:[
    {productId:known,issue:null,valueVnd:'-240000.000000'},{productId:unknown,issue:'UNCOUNTED',valueVnd:null},
  ]});
  expect(preview.json().reason).toContain((await db.selectFrom('products').select('sku').where('id','=',unknown).executeTakeFirstOrThrow()).sku);
  const rejected=await post(path+'/'+row.id+'/balance',{expectedVersion:row.version,previewToken:'0'.repeat(64),operationId:randomUUID()});
  expect(rejected.statusCode,rejected.body).toBe(422);
  expect(rejected.json().code).toBe('STOCKTAKE_UNCOUNTED');

  const edited=await request('PATCH',path+'/'+row.id,{expectedVersion:row.version,note:'Mẫu',lines:[
    {productId:known,actual:0,version:1},{productId:unknown,actual:1,version:0},
  ]},'creator');
  expect(edited.statusCode,edited.body).toBe(200);
  const ver=edited.json().version;
  const needsCost=await post(path+'/'+row.id+'/balance-preview',{expectedVersion:ver});
  expect(needsCost.json()).toMatchObject({canBalance:false,valueVnd:null,lines:[
    {issue:null,valueVnd:'-240000.000000'},{productId:unknown,requiresInitialCost:true,issue:'COST_REQUIRED',valueVnd:null},
  ]});
  const withCost=await post(path+'/'+row.id+'/balance-preview',{expectedVersion:ver,initialCosts:[{productId:unknown,unitCost:'200000'}]});
  expect(withCost.json()).toMatchObject({canBalance:true,valueVnd:'-40000.000000',lines:[{valueVnd:'-240000.000000'},{valueVnd:'200000.000000'}]});
  expect(await get(path+'/'+row.id)).toMatchObject({status:'DRAFT',valueVnd:null});
  expect(await balances([known,unknown])).toEqual(before);
  expect(await movements(row.id)).toEqual([]);
});

it('TC-ICC-015/016 and AC-IC-015/016/055/056: negative opening, exact signed stocktake, dashboard and revenue reconcile',async()=>{
  const a=await sku(-5,'120000'),b=await sku(10,'200000');
  const before=await get('/api/v1/dashboard/inventory');
  const salesBefore=await get('/api/v1/dashboard/sales');
  const chartBefore=await get('/api/v1/dashboard/revenue?period=TODAY&group=day');
  const cashBefore=await db.selectFrom('cashbook_cash_entries').selectAll().execute();
  const debtBefore=await db.selectFrom('customer_debt_adjustments').selectAll().execute();
  const minusTwo=await draft([{productId:b,actual:8,version:1}]);
  expect(await get(path+'/'+minusTwo.id)).toMatchObject({totalIncrease:0,totalDecrease:2,netDelta:-2,lines:[{onHand:10,actual:8,difference:-2}]});
  const row=await draft([{productId:a,actual:11,version:1},{productId:b,actual:5,version:1}]);
  expect(await get(path+'/'+row.id)).toMatchObject({status:'DRAFT',totalIncrease:16,totalDecrease:5,netDelta:11,lines:[
    {productId:a,onHand:-5,actual:11,difference:16},{productId:b,onHand:10,actual:5,difference:-5},
  ]});
  const preview=await post(path+'/'+row.id+'/balance-preview',{expectedVersion:row.version});
  expect(preview.statusCode,preview.body).toBe(200);
  expect(preview.json()).toMatchObject({canBalance:true,netDelta:11,totalIncrease:16,totalDecrease:5,valueVnd:'920000.000000',lines:[
    {productId:a,valueVnd:'1920000.000000'},{productId:b,valueVnd:'-1000000.000000'},
  ]});
  const body={expectedVersion:row.version,previewToken:preview.json().previewToken,operationId:randomUUID()};
  const done=await post(path+'/'+row.id+'/balance',body);
  expect(done.statusCode,done.body).toBe(200);
  expect(done.json()).toMatchObject({status:'BALANCED',netDelta:11,totalIncrease:16,totalDecrease:5,valueVnd:'920000.000000',increaseValueVnd:'1920000.000000',decreaseValueVnd:'1000000.000000'});
  expect((await get(path+'?q='+row.code)).items).toMatchObject([{id:row.id,status:'BALANCED',netDelta:11,valueVnd:'920000.000000'}]);
  expect(await balances([a,b])).toEqual(expect.arrayContaining([
    {product_id:a,on_hand:11,avg_cost:'120000.000000',version:2},{product_id:b,on_hand:5,avg_cost:'200000.000000',version:2},
  ]));
  expect(await movements(row.id)).toEqual(expect.arrayContaining([
    expect.objectContaining({product_id:a,kind:'STOCKTAKE',quantity_before:-5,quantity_after:11,delta:16,unit_cost:'120000.000000'}),
    expect.objectContaining({product_id:b,kind:'STOCKTAKE',quantity_before:10,quantity_after:5,delta:-5,unit_cost:'200000.000000'}),
  ]));
  const after=await get('/api/v1/dashboard/inventory');
  expect(after).toMatchObject({quantity:String(BigInt(before.quantity)+11n),negative:before.negative-1,inStock:before.inStock+1,canSeeValue:true});
  const expected=(await sql<{quantity:string;value:string}>`select sum(on_hand)::text quantity,round(sum(on_hand::numeric*avg_cost),6)::text value from stock_balances`.execute(db)).rows[0]!;
  expect(after).toMatchObject({quantity:expected.quantity,valueVnd:expected.value});
  expect(BigInt(after.valueVnd.split('.')[0])-BigInt(before.valueVnd.split('.')[0])).toBe(920000n);
  const same=await get('/api/v1/dashboard/sales');
  expect(same).toMatchObject({receivedVnd:salesBefore.receivedVnd,refundedVnd:salesBefore.refundedVnd,netVnd:salesBefore.netVnd,invoiceCount:salesBefore.invoiceCount});
  expect((await get('/api/v1/dashboard/revenue?period=TODAY&group=day')).totalVnd).toBe(chartBefore.totalVnd);
  expect(await db.selectFrom('cashbook_cash_entries').selectAll().execute()).toEqual(cashBefore);
  expect(await db.selectFrom('customer_debt_adjustments').selectAll().execute()).toEqual(debtBefore);
  // Snapshot source is present for Admin, but the creator may not read either
  // the document metadata or its PDF. Do not need S3 to prove access denial.
  const sourcePath='/api/v1/print-documents/source/STOCKTAKE/'+row.id;
  const print=await get(sourcePath);
  expect(print).toMatchObject([{id:expect.any(String),format:'A4'}]);
  expect((await request('GET',sourcePath,undefined,'creator')).statusCode).toBe(403);
  expect((await request('GET','/api/v1/print-documents/'+print[0].id+'/pdf',undefined,'creator')).statusCode).toBe(403);
  // Copy after deactivation keeps the inactive SKU and current balance, not
  // the original count or note; obtaining a candidate is read-only.
  await db.updateTable('products').set({active:false}).where('id','=',a).execute();
  const previousDocs=await db.selectFrom('stocktakes').select('id').execute();
  const copy=await get(path+'/'+row.id+'/copy-candidate','creator');
  expect(copy).toMatchObject({omittedSkus:[],lines:[
    {id:a,active:false,onHand:11,version:2,actual:null},{id:b,onHand:5,version:2,actual:null},
  ]});
  expect(copy).not.toHaveProperty('note');
  expect(await db.selectFrom('stocktakes').select('id').execute()).toEqual(previousDocs);
  expect(await get(path+'/'+row.id,'creator')).toMatchObject({status:'BALANCED',valueVnd:null,lines:[
    {productId:a,onHand:-5,actual:11},{productId:b,onHand:10,actual:5},
  ]});

  // Two note editors cannot overwrite each other's version. Both the surviving
  // change and next edit are audited, with identical stock/ledger.
  const changedBefore=await balances([a,b]),movementBefore=await movements(row.id);
  const note=(expectedVersion:number,value:string)=>request('PATCH',path+'/'+row.id+'/note',{expectedVersion,note:value});
  const raced=await Promise.all([note(done.json().version,'Ghi A'),note(done.json().version,'Ghi B')]);
  expect(raced.map(x=>x.statusCode).sort()).toEqual([200,409]);
  const saved=raced.find(x=>x.statusCode===200)!.json();
  expect((await note(saved.version,'Ghi tiếp')).statusCode).toBe(200);
  expect(await db.selectFrom('audit_logs').select('details').where('entity_id','=',row.id).where('action','=','stocktake.note').orderBy('created_at').execute()).toEqual([
    {details:{before:{note:'Mẫu chặng 166'},after:{note:saved.note}}},
    {details:{before:{note:saved.note},after:{note:'Ghi tiếp'}}},
  ]);
  expect(await balances([a,b])).toEqual(changedBefore);
  expect(await movements(row.id)).toEqual(movementBefore);
});

it('AC-IC-028/054: enforces view/create/admin/other-scope separation and does not disclose cost or alter stock',async()=>{
  const productId=await sku(2,'500');
  const row=await draft([{productId,actual:3,version:1}]);
  const before=await balances([productId]);
  const detail=path+'/'+row.id;
  const attempt=(actor:string)=>post(detail+'/balance',{expectedVersion:row.version,previewToken:'0'.repeat(64),operationId:randomUUID()},actor);
  expect((await request('GET',path,undefined,'denied')).statusCode).toBe(403);
  expect((await request('GET',detail,undefined,'denied')).statusCode).toBe(403);
  expect(await get(detail,'viewer')).toMatchObject({canEdit:false,canCopy:false,canBalance:false,canCancel:false,valueVnd:null});
  expect((await post(path,{requestId:randomUUID(),note:'Mẫu',lines:[{productId,actual:2,version:1}]},'viewer')).statusCode).toBe(403);
  expect((await request('PATCH',detail,{expectedVersion:row.version,note:'Mẫu',lines:[{productId,actual:2,version:1}]},'viewer')).statusCode).toBe(403);
  expect((await request('GET',detail+'/copy-candidate',undefined,'viewer')).statusCode).toBe(403);
  expect((await post(detail+'/cancel',{reason:'Không phải người tạo'},'viewer')).statusCode).toBe(404);
  for(const actor of ['creator','viewer','denied']){
    expect((await post(detail+'/balance-preview',{expectedVersion:row.version},actor)).statusCode).toBe(403);
    expect((await attempt(actor)).statusCode).toBe(403);
    expect((await post(detail+'/export',{format:'csv'},actor)).statusCode).toBe(403);
    expect((await post(path+'/export',{format:'csv',scope:'selected',ids:[row.id]},actor)).statusCode).toBe(403);
  }
  // Revoking the cross-document grant takes effect with the same open session.
  await db.deleteFrom('user_permissions').where('user_id','=',users.viewer!).where('permission_code','=','stocktake.view.others').execute();
  expect((await request('GET',detail,undefined,'viewer')).statusCode).toBe(404);
  expect((await get(path,'viewer')).total).toBe(0);
  expect(await get(detail,'creator')).toMatchObject({status:'DRAFT',canEdit:true,canCancel:true,canBalance:false,valueVnd:null});
  await db.updateTable('users').set({active:false}).where('id','=',users.creator!).execute();
  try{
    const history=await get(path+'?creatorId='+users.creator);
    expect(history.people.creators).toContainEqual({id:users.creator,name:'creator',active:false});
    expect(history.items).toContainEqual(expect.objectContaining({id:row.id,creatorId:users.creator}));
  }finally{
    await db.updateTable('users').set({active:true}).where('id','=',users.creator!).execute();
  }
  expect(await balances([productId])).toEqual(before);
  expect(await movements(row.id)).toEqual([]);
});

it('TC-ICC-011 / AC-IC-077: second movement failure rolls back both SKUs, document, request key and audit, then same request succeeds once',async()=>{
  const ids=[await sku(3,'600'),await sku(4,'800')].sort();
  // Both rows have a valid preview. Fault injection is scoped to this ephemeral
  // schema and only this stocktake. The sequence survives rollback so that the
  // test proves INSERT reached the second row (not an earlier validation error).
  const row=await draft(ids.map(productId=>({productId,actual:8,version:1})));
  const before=await balances(ids);
  const preview=await post(path+'/'+row.id+'/balance-preview',{expectedVersion:row.version});
  expect(preview.json()).toMatchObject({canBalance:true});
  const body={expectedVersion:row.version,previewToken:preview.json().previewToken,operationId:randomUUID()};
  await sql`create sequence stage166_second_attempt; create function stage166_fail_second() returns trigger language plpgsql as $$ begin if nextval('stage166_second_attempt')=2 then raise exception 'synthetic second SKU write failure'; end if; return new; end $$; create trigger stage166_fail_second before insert on stock_movements for each row when (new.kind='STOCKTAKE') execute function stage166_fail_second()`.execute(db);
  try{
    const rejected=await post(path+'/'+row.id+'/balance',body);
    expect(rejected.statusCode,rejected.body).toBe(500);
    expect((await sql<{attempts:string}>`select last_value::text attempts from stage166_second_attempt`.execute(db)).rows[0]!.attempts).toBe('2');
    expect(await balances(ids)).toEqual(before);
    expect(await movements(row.id)).toEqual([]);
    expect(await db.selectFrom('stocktakes').select(['status','version','final_snapshot','final_operation_id']).where('id','=',row.id).executeTakeFirstOrThrow()).toMatchObject({
      status:'DRAFT',version:row.version,final_snapshot:null,final_operation_id:null,
    });
    expect(await db.selectFrom('inventory_posts').selectAll().where('document_id','=',row.id).execute()).toEqual([]);
    expect(await db.selectFrom('inventory_post_requests').selectAll().where('document_id','=',row.id).execute()).toEqual([]);
    expect(await db.selectFrom('audit_logs').select('action').where('entity_id','=',row.id).execute()).toEqual([{action:'stocktake.draft'}]);
  }finally{
    await sql`drop trigger stage166_fail_second on stock_movements; drop function stage166_fail_second(); drop sequence stage166_second_attempt`.execute(db);
  }
  const retried=await post(path+'/'+row.id+'/balance',body);
  expect(retried.statusCode,retried.body).toBe(200);
  expect(retried.json()).toMatchObject({status:'BALANCED'});
  expect((await post(path+'/'+row.id+'/balance',body)).json()).toEqual(retried.json());
  expect(await movements(row.id)).toHaveLength(2);
});

it('TC-ICC-026: stale Excel preview cannot post or save after another stocktake changes the SKU',async()=>{
  const productId=await sku(2,'3000');
  const {sku:code}=await db.selectFrom('products').select('sku').where('id','=',productId).executeTakeFirstOrThrow();
  const imported=await post('/api/v1/stocktake-import/preview',{lines:[{sku:code,actual:1}]},'creator');
  expect(imported.statusCode,imported.body).toBe(200);
  expect(imported.json()).toMatchObject({errors:[],items:[{id:productId,actual:1,version:1,onHand:2}]});
  const row=await draft([{productId,actual:3,version:1}]);
  const preview=await post(path+'/'+row.id+'/balance-preview',{expectedVersion:row.version});
  expect(preview.statusCode,preview.body).toBe(200);
  const balanced=await post(path+'/'+row.id+'/balance',{expectedVersion:row.version,previewToken:preview.json().previewToken,operationId:randomUUID()});
  expect(balanced.statusCode,balanced.body).toBe(200);
  const before=await balances([productId]);
  const docs=await db.selectFrom('stocktakes').select('id').execute();
  const stale=await post(path,{requestId:randomUUID(),note:'Nhập Excel đã cũ',lines:[{productId,actual:1,version:imported.json().items[0].version}]},'creator');
  expect(stale.statusCode,stale.body).toBe(409);
  expect(stale.json().code).toBe('STOCKTAKE_VERSION_CHANGED');
  expect(await balances([productId])).toEqual(before);
  expect(await db.selectFrom('stocktakes').select('id').execute()).toEqual(docs);
  expect(await movements(row.id)).toHaveLength(1);
});
