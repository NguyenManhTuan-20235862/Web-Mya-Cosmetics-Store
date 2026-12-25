import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const schema='booking163_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173', base='/api/v1/bookings';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,cfg:Config;
let admin:Awaited<ReturnType<typeof account>>,staff:Awaited<ReturnType<typeof account>>,retired:Awaited<ReturnType<typeof account>>;
let productId:string,customerId:string,own: {id:string;code:string}[],adminBooking:{id:string;code:string},retiredBooking:{id:string;code:string},cancelled:{id:string;code:string};
const permissions=['product.view','product.saleprice.view','booking.view','booking.create','booking.cancel','customer.view'];
async function account(role:'ADMIN'|'STAFF'){
  const {id}=await db.insertInto('users').values({role,issuer:'fixture',subject:randomUUID(),display_name:role==='ADMIN'?'Chủ cửa hàng':'Nhân viên thử'}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
  return {id,cookie:'mya_session='+token};
}
const get=(cookie:string,query='')=>app.inject({url:base+query,headers:{cookie}});
const post=(cookie:string,path:string,payload:object,from=origin)=>app.inject({method:'POST',url:path,headers:{cookie,origin:from},payload});
async function grant(user:Awaited<ReturnType<typeof account>>,codes:string[]){
  const path='/api/v1/users/'+user.id+'/permissions';
  const {version}=(await app.inject({url:path,headers:{cookie:admin.cookie}})).json();
  const res=await app.inject({method:'PUT',url:path,headers:{cookie:admin.cookie,origin},payload:{version,permissions:codes}});
  expect(res.statusCode,res.body).toBe(200);
}
async function create(cookie:string,note:string,quantity=1,discount?:string){
  const res=await post(cookie,base,{requestId:randomUUID(),note,customerId,lines:[{productId,quantity}],
    ...(discount&&{documentDiscount:{kind:'AMOUNT',value:discount}})});
  expect(res.statusCode,res.body).toBe(201);
  return res.json() as {id:string;code:string};
}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated local test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);
  await migrate(db,schema);
  cfg={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'booking163-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(cfg);app=await createApp(cfg,db,storage);await app.init();
  admin=await account('ADMIN');staff=await account('STAFF');retired=await account('STAFF');
  await grant(staff,permissions);await grant(retired,permissions);
  const unit=(await db.insertInto('units').values({name:'Món',normalized_name:'mon'}).returning('id').executeTakeFirstOrThrow()).id;
  productId=(await db.insertInto('products').values({product_group_id:null,base_unit_id:unit,sku:'TEST-BOOKING',name:'Dầu gội thử',sale_price_vnd:'12000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({product_id:productId,unit_id:unit,factor:1,direct_sale:true,sale_price_vnd:'12000'}).onConflict(c=>c.columns(['product_id','unit_id']).doNothing()).execute();
  customerId=(await db.insertInto('customers').values({name:'Nguyễn Thử',code:'KH-BOOK',primary_phone:'0900000001',created_by:admin.id}).returning('id').executeTakeFirstOrThrow()).id;
  own=[];
  for(let i=0;i<11;i++)own.push(await create(staff.cookie,i===0?'=1+1 Ghi chú thử':'Dòng thông thường',1,i===0?'2000':undefined));
  cancelled=await create(staff.cookie,'Phiếu hủy thử',100);
  expect((await post(staff.cookie,base+'/'+cancelled.id+'/cancel',{reason:'Không lấy'})).statusCode).toBe(200);
  adminBooking=await create(admin.cookie,'Admin riêng',2);
  retiredBooking=await create(retired.cookie,'Nhân viên nghỉ',3);
  await db.updateTable('users').set({active:false}).where('id','=',retired.id).execute();
  await db.insertInto('sales_list_stars').values({user_id:staff.id,directory:'BOOKING',document_id:own[0]!.id}).execute();
  await db.insertInto('sales_list_stars').values({user_id:admin.id,directory:'BOOKING',document_id:adminBooking.id}).execute();
  const warehouse=(await db.insertInto('warehouses').values({code:'BOOK163',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const fund=await post(admin.cookie,'/api/v1/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Quỹ thử',note:''});
  expect(fund.statusCode,fund.body).toBe(201);
  const open=await post(staff.cookie,base+'/'+own[0]!.id+'/open',{});
  expect(open.statusCode,open.body).toBe(200);
  const version=()=>app.inject({url:base+'/'+own[0]!.id+'/deposits',headers:{cookie:admin.cookie}}).then(r=>r.json().version);
  const receipt=await post(admin.cookie,base+'/'+own[0]!.id+'/deposits',{requestId:randomUUID(),expectedVersion:await version(),confirmed:true,amountVnd:'5000',accountId:fund.json().id,note:'Cọc thử'});
  expect(receipt.statusCode,receipt.body).toBe(201);
  const refund=await post(admin.cookie,base+'/'+own[0]!.id+'/deposits/'+receipt.json().id+'/refund',{requestId:randomUUID(),expectedVersion:await version(),confirmed:true,amountVnd:'1000',note:'Hoàn thử'});
  expect(refund.statusCode,refund.body).toBe(200);
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

it('counts and totals the entire owner-authorized filtered dataset, not the page or cancelled obligations',async()=>{
  const first=await get(staff.cookie,'?pageSize=10'),second=await get(staff.cookie,'?pageSize=10&page=2'),empty=await get(staff.cookie,'?pageSize=10&page=3');
  for(const result of [first,second,empty]){
    expect(result.statusCode,result.body).toBe(200);
    expect(result.json()).toMatchObject({total:12,totals:{totalVnd:'130000'}});
    expect(result.json().totals).not.toHaveProperty('paidVnd');
  }
  expect(first.json().hasNext).toBe(true);expect(second.json().hasNext).toBe(false);expect(empty.json().items).toEqual([]);
  expect([...first.json().items,...second.json().items].map((r:{id:string})=>r.id).sort()).toEqual([...own,cancelled].map(x=>x.id).sort());
  const cancelledOnly=await get(staff.cookie,'?status=CANCELLED');
  expect(cancelledOnly.json()).toMatchObject({total:1,totals:{totalVnd:'0'}});
  expect((await get(admin.cookie)).json().totals).toEqual({totalVnd:'190000',paidVnd:'4000'});
  expect((await get(staff.cookie,'?id='+adminBooking.id)).json().total).toBe(0);
  expect((await get(staff.cookie,'?id='+own[0]!.id)).json()).toMatchObject({total:1,items:[{id:own[0]!.id}]});
  expect((await get(admin.cookie,'?id='+adminBooking.id)).json()).toMatchObject({total:1,items:[{id:adminBooking.id}]});
  expect((await get(admin.cookie,'?id=not-a-uuid')).statusCode).toBe(422);
});
it('filters name/customer/note AND accent-insensitively, and OR across inactive seller and creator selections',async()=>{
  const query=new URLSearchParams({product:'dau goi',customer:'nguyen thu',note:'ghi chu',status:'OPEN'});
  const combined=await get(admin.cookie,'?'+query);
  expect(combined.statusCode,combined.body).toBe(200);
  expect(combined.json()).toMatchObject({total:1,totals:{totalVnd:'10000',paidVnd:'4000'},items:[{id:own[0]!.id,paymentMethods:['CASH'],paidVnd:'4000'}]});
  expect((await get(admin.cookie,'?product=nonexistent&customer=nguyen')).json().total).toBe(0);
  const people=new URLSearchParams();people.append('sellerIds',staff.id);people.append('sellerIds',retired.id);people.append('creatorIds',retired.id);people.append('creatorIds',admin.id);
  const multi=await get(admin.cookie,'?'+people);
  expect(multi.statusCode,multi.body).toBe(200);
  expect(multi.json().items.map((r:{id:string})=>r.id)).toEqual([retiredBooking.id]);
  expect(multi.json().creatorOptions).toContainEqual(expect.objectContaining({id:retired.id,active:false}));
  expect((await get(admin.cookie,'?sellerId='+retired.id)).json().items[0]).toMatchObject({id:retiredBooking.id});
  expect((await get(staff.cookie,'?creatorIds='+retired.id)).json().total).toBe(0);
  const malformed=await get(admin.cookie,'?sellerId='+admin.id+'&sellerIds='+retired.id);
  expect(malformed.statusCode).toBe(422);
});
it('filters only actual receipt methods and user-owned stars; does not allow field-filter or export permission bypass',async()=>{
  let list=await get(admin.cookie,'?paymentMethod=CASH');
  expect(list.statusCode,list.body).toBe(200);expect(list.json().items.map((r:{id:string})=>r.id)).toEqual([own[0]!.id]);
  expect((await get(admin.cookie,'?paymentMethod=BANK')).json().total).toBe(0);
  expect((await get(staff.cookie,'?paymentMethod=CASH')).statusCode).toBe(403);
  list=await get(staff.cookie,'?starred=true');expect(list.json().items).toMatchObject([{id:own[0]!.id,starred:true}]);
  list=await get(admin.cookie,'?starred=true');expect(list.json().items).toMatchObject([{id:adminBooking.id,starred:true}]);
  expect((await get(staff.cookie,'?starred=false')).json().total).toBe(11);
  const payload={scope:'filtered',format:'csv',filters:{}};
  expect((await post(staff.cookie,base+'/export',payload)).statusCode).toBe(403);
  await grant(staff,permissions.filter(p=>p!=='customer.view').concat('booking.export'));
  expect((await get(staff.cookie,'?customer=nguyen')).statusCode).toBe(403);
  expect((await get(staff.cookie,'?q=nguyen')).json().total).toBe(0);
  const exported=await post(staff.cookie,base+'/export',payload);
  expect(exported.statusCode,exported.body).toBe(200);
  expect(exported.body).not.toContain('KH-BOOK');expect(exported.body).not.toContain('Nguyễn Thử');expect(exported.body).not.toContain('0900000001');expect(exported.body).not.toContain('Phương thức thanh toán');
  expect(exported.body).toContain(own[0]!.code);expect(exported.body).not.toContain(adminBooking.code);
  expect(exported.body).toContain("'=1+1 Ghi chú thử");
  await grant(staff,permissions.concat('booking.export'));
});
it('exports whole filter and selected intersection in CSV/XLSX, rejects foreign or stale selections and wrong Origin',async()=>{
  const all=await post(admin.cookie,base+'/export',{scope:'filtered',format:'csv',filters:{creatorIds:[staff.id]}});
  expect(all.statusCode,all.body).toBe(200);expect(all.headers['content-type']).toContain('text/csv');
  for(const row of [...own,cancelled])expect(all.body).toContain(row.code);
  expect(all.body).not.toContain(adminBooking.code);
  const selected={scope:'selected',format:'xlsx',filters:{product:'dau goi',starred:true},ids:[own[0]!.id]};
  const xlsx=await post(staff.cookie,base+'/export',selected);
  expect(xlsx.statusCode,xlsx.body.slice(0,100)).toBe(200);expect(xlsx.headers['content-type']).toContain('spreadsheetml');
  const sheet=zipEntry(xlsx.rawPayload,'xl/worksheets/sheet1.xml');
  expect(sheet).toContain(own[0]!.code);expect(sheet).not.toContain(own[1]!.code);expect(sheet).not.toContain(adminBooking.code);
  expect(sheet).toContain("'=1+1 Ghi chú thử");expect(sheet).not.toContain('<f>');
  expect((await post(staff.cookie,base+'/export',{...selected,ids:[own[0]!.id,adminBooking.id]})).statusCode).toBe(409);
  expect((await post(staff.cookie,base+'/export',{...selected,filters:{note:'không khớp'}})).statusCode).toBe(409);
  expect((await post(staff.cookie,base+'/export',selected,'https://untrusted.test')).statusCode).toBe(403);
  await grant(staff,permissions);
  expect((await post(staff.cookie,base+'/export',selected)).statusCode).toBe(403);
  const audit=await db.selectFrom('audit_logs').select('details').where('action','=','booking.export').execute();
  expect(audit).toContainEqual({details:{scope:'selected',format:'xlsx',count:1}});
  const {rows:[stock]}=await sql<{n:number}>`select count(*)::int as n from stock_movements`.execute(db);
  expect(stock!.n).toBe(0);
});

it('keeps directory and export unavailable when the sales module is disabled',async()=>{
  const off=await createApp({...cfg,ENABLED_MODULES:'goods'},db,storage);
  try{
    await off.init();
    const headers={cookie:admin.cookie,origin};
    expect((await off.inject({url:base,headers})).statusCode).toBe(404);
    expect((await off.inject({method:'POST',url:base+'/export',headers,payload:{scope:'filtered',format:'csv',filters:{}}})).statusCode).toBe(404);
  }finally{await off.close();}
});
