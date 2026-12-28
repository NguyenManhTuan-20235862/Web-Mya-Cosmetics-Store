import {createHash,randomUUID} from 'node:crypto';
import {crc32,deflateSync} from 'node:zlib';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

const schema='stage177_customer_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5182';
type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,warehouse:string,unit:string,cookie:string,staff:string,staffCookie:string;
const images=new Map<string,Buffer>();
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only loopback *_test database');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,
    API_HOST:'127.0.0.1',PORT:3182,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',
    S3_REGION:'us-east-1',S3_BUCKET:'stage177-customer-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);
  Object.assign(storage,{
    putImage:async(key:string,bytes:Buffer)=>{images.set(key,bytes);},
    getImage:async(key:string)=>({ContentLength:images.get(key)?.length,Body:{transformToByteArray:async()=>images.get(key)}}),
    removeImage:async(key:string)=>{images.delete(key);},
  });
  app=await createApp(config,db,storage);await app.init();
  async function account(role:'ADMIN'|'STAFF'){
    const id=(await db.insertInto('users').values({issuer:'fixture-stage177',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow()).id;
    const token=randomUUID();
    await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+900_000)}).execute();
    return {id,cookie:'mya_session='+token};
  }
  const admin=await account('ADMIN'),other=await account('STAFF');
  actor=admin.id;cookie=admin.cookie;staff=other.id;staffCookie=other.cookie;
  warehouse=(await db.insertInto('warehouses').values({code:'ST177',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow()).id;
  unit=(await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow()).id;
  await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Tiền mặt mẫu',note:''},201);
},120000);
afterAll(async()=>{
  vi.useRealTimers();await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
const call=(method:'GET'|'POST'|'PUT'|'DELETE'|'PATCH',path:string,payload?:object,who=cookie,type?:string)=>
  app.inject({method,url:'/api/v1'+path,headers:{cookie:who,origin,...(type&&{'content-type':type})},...(payload&&{payload})});
async function post(path:string,payload:object,status=200){const r=await call('POST',path,payload);expect(r.statusCode,path+' '+r.body).toBe(status);return r.json();}
async function get(path:string){const r=await call('GET',path);expect(r.statusCode,path+' '+r.body).toBe(200);return r.json();}
const customer=(name:string)=>post('/customers',{requestId:randomUUID(),name},201);
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
function png(malformed=false,red=24){
  const chunk=(name:string,data:Buffer)=>{
    const n=Buffer.alloc(4),crc=Buffer.alloc(4),body=Buffer.concat([Buffer.from(name),data]);n.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));
    return Buffer.concat([n,body,crc]);
  };
  const header=Buffer.alloc(13);header.writeUInt32BE(1);header.writeUInt32BE(1,4);header[8]=8;header[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',malformed?Buffer.from([0,0,0,0]):deflateSync(Buffer.from([0,red,60,90]))),chunk('IEND',Buffer.alloc(0))]);
}

it('177.3 CUS-AC018: actual private customer photo API enforces permissions and validates bytes, type, size, version and replace/delete',async()=>{
  const c=await customer('Khách ảnh mẫu');
  const path='/customers/'+c.id+'/photo';
  const upload=(bytes:Buffer,type='image/png',version=c.version,who=cookie)=>call('PUT',path+'?expectedVersion='+version,bytes,who,type);
  expect((await call('GET',path,undefined,staffCookie)).statusCode).toBe(403);
  expect((await upload(png(),'image/png',c.version,staffCookie)).statusCode).toBe(403);
  expect((await upload(Buffer.alloc(3*1024*1024))).statusCode).toBe(413);
  expect((await upload(png(),'image/jpeg')).statusCode).toBe(422);
  expect((await upload(png(true))).statusCode).toBe(422);
  expect(images.size).toBe(0);
  const created=await upload(png());expect(created.statusCode,created.body).toBe(200);
  const v2=created.json();expect(v2).toEqual({hasPhoto:true,version:c.version+1});
  expect((await get('/customers/'+c.id)).hasPhoto).toBe(true);
  const photo=await call('GET',path);expect(photo.statusCode).toBe(200);expect(photo.headers['cache-control']).toContain('no-store');expect(photo.rawPayload).toEqual(png());
  await db.insertInto('user_permissions').values({user_id:staff,permission_code:'customer.view'}).execute();
  expect((await call('GET',path,undefined,staffCookie)).statusCode).toBe(403);
  const limited=await call('GET','/customers/'+c.id,undefined,staffCookie);expect(limited.statusCode).toBe(200);expect(limited.json()).not.toHaveProperty('hasPhoto');
  await db.insertInto('user_permissions').values({user_id:staff,permission_code:'customer.sensitive.view'}).execute();
  expect((await call('GET',path,undefined,staffCookie)).statusCode).toBe(200);
  expect((await upload(png(),'image/png',v2.version,staffCookie)).statusCode).toBe(403);
  expect((await upload(png())).statusCode).toBe(409);
  const replaced=await upload(png(false,200),'image/png',v2.version);expect(replaced.statusCode,replaced.body).toBe(200);
  expect(images.size).toBe(1);expect((await call('GET',path)).rawPayload).toEqual(png(false,200));
  const removed=await call('DELETE',path+'?expectedVersion='+replaced.json().version);
  expect(removed.statusCode,removed.body).toBe(200);expect(images.size).toBe(0);
  expect((await call('GET',path)).statusCode).toBe(404);
  const audits=await db.selectFrom('audit_logs').select('action').where('entity_id','=',c.id).where('action','=','customer.photo').execute();
  expect(audits).toHaveLength(3);
});

it('177.4 CUS-AC024–027: customer period ID and return dates agree with CUSTOMER_SALES, omit shipping, unconverted booking and other customer',async()=>{
  const c=await customer('Khách trùng thử'),b=await customer('Khách trùng thử');
  const product=(await db.insertInto('products').values({sku:'TEST-177',name:'Hàng mẫu',base_unit_id:unit,sale_price_vnd:'100000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID(),postedAt:new Date('2024-01-01T00:00:00Z')},
    [{lineId:randomUUID(),productId:product,quantityBase:20,unitCost:'40000'}]));
  const seller=(await db.insertInto('employees').values({display_name:'Nhân viên thử',user_id:actor}).returning('id').executeTakeFirstOrThrow()).id;
  const line={productId:product,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'};
  const sale=(id:string)=>post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,customerId:id,expectedTotalVnd:'100000',cashTenderVnd:'100000',bankVnd:'0',confirmed:true,lines:[line]});
  const day=today(),previous=new Date(Date.now()+7*3600000-86400000).toISOString().slice(0,10);
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(previous+'T10:00:00+07:00'));
  let invoice;
  try{invoice=await sale(c.id);}finally{vi.useRealTimers();}
  const lines=(await get('/invoices/'+invoice.id)).lines;
  await post('/sales-returns',{invoiceId:invoice.id,requestId:randomUUID(),expectedValueVnd:'100000',confirmedSellable:true,reason:'Hàng mẫu còn tốt',lines:[{invoiceLineId:lines[0].id,quantity:1}]});
  await post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:c.id,sellerId:seller,recipient:'Mẫu',phone:'0901770001',address:'Địa chỉ mẫu',shippingVnd:'20000',expectedTotalVnd:'120000',confirmed:true,lines:[line]});
  await post('/bookings',{requestId:randomUUID(),customerId:c.id,sellerId:seller,lines:[{productId:product,unitId:unit,quantity:1}]},201);
  await sale(b.id);
  const period=async(from:string,to:string)=>{
    const result=await get('/customers/'+c.id+'/sales-period?from='+from+'&to='+to);
    const report=await post('/reports/snapshots',{report:'CUSTOMER_SALES',from,to,customerId:c.id},201);
    expect(result.netVnd).toBe(report.totalVnd);
    expect(report.rows[0].values).toEqual([result.grossVnd,result.returnedVnd]);
    return result;
  };
  expect(await period(previous,previous)).toMatchObject({grossVnd:'100000',returnedVnd:'0',netVnd:'100000'});
  expect(await period(day,day)).toMatchObject({grossVnd:'100000',returnedVnd:'100000',netVnd:'0'});
  expect(await period(previous,day)).toMatchObject({grossVnd:'200000',returnedVnd:'100000',netVnd:'100000'});
  expect((await call('GET','/customers/'+c.id+'/sales-period?from=2000-01-01&to='+day)).statusCode).toBe(422);
  expect((await call('GET','/customers/'+c.id+'/sales-period?from='+day+'&to='+previous)).statusCode).toBe(422);
  expect((await call('GET','/customers/'+c.id+'/sales-period?from='+day+'&to='+day,undefined,staffCookie)).statusCode).toBe(403);
});
