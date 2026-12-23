import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { crc32 } from 'node:zlib';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import { imageLimit } from '../../apps/server/src/platform/image-validation.js';
import { replaceProductImages } from '../../apps/server/src/modules/catalog/product-images.js';
import { testPng } from '../product-image-fixture.js';

const fixture=randomUUID().replaceAll('-','');
const schema='sec150_'+fixture;
const bucket='mya-sec150-'+fixture;
const endpoint='http://127.0.0.1:59000'; // Disposable loopback RustFS from infra/compose.yaml, never .env/S3 production.
const origin='http://localhost:5173';
const sdk=createRequire(new URL('../../apps/server/package.json',import.meta.url))('@aws-sdk/client-s3');
const s3=new sdk.S3Client({endpoint,region:'us-east-1',forcePathStyle:true,
  credentials:{accessKeyId:'mya-dev',secretAccessKey:'mya-storage-local-only'}});
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let schemaCreated=false,bucketCreated=false,admin:string,staff:string,actor:string;

async function account(role:'ADMIN'|'STAFF') {
  const {id}=await db.insertInto('users').values({issuer:'sec150-fixture',subject:randomUUID(),role,display_name:'Test'}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();
  await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();
  if(role==='ADMIN')actor=id;
  return 'mya_session='+token;
}
async function objects():Promise<string[]> {
  const {Contents=[]}=await s3.send(new sdk.ListObjectsV2Command({Bucket:bucket}));
  return Contents.map((item:{Key:string})=>item.Key).sort();
}
beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Only isolated loopback *_test database');
  root=makeDb(u.href);
  await root.schema.createSchema(schema).execute();schemaCreated=true;
  u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);
  await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:u.href,OIDC_ISSUER:origin,
    OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_ENDPOINT:endpoint,S3_REGION:'us-east-1',S3_BUCKET:bucket,
    S3_ACCESS_KEY:'mya-dev',S3_SECRET_KEY:'mya-storage-local-only',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  await s3.send(new sdk.CreateBucketCommand({Bucket:bucket}));bucketCreated=true;
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  admin=await account('ADMIN');staff=await account('STAFF');
},90000);
afterAll(async()=>{
  try{
    await app?.close();storage?.destroy();
    if(bucketCreated){
      if(!/^mya-sec150-[a-f0-9]{32}$/u.test(bucket))throw Error('Refusing cleanup outside test bucket');
      for(const key of await objects())await s3.send(new sdk.DeleteObjectCommand({Bucket:bucket,Key:key}));
      await s3.send(new sdk.DeleteBucketCommand({Bucket:bucket}));
    }
  }finally{
    s3.destroy();await db?.destroy();
    if(schemaCreated)await root.schema.dropSchema(schema).cascade().execute();
    await root?.destroy();
  }
},90000);

function dimensions(w:number,h:number){
  const png=testPng();
  png.writeUInt32BE(w,16);png.writeUInt32BE(h,20);
  // Valid IHDR CRC, so this is rejected by the dimension check, not a corrupt header.
  png.writeUInt32BE(crc32(png.subarray(12,29)),29);
  return png;
}
function upload(payload:Buffer,type='application/octet-stream',cookie=admin){
  return app.inject({method:'POST',url:'/api/v1/product-image-uploads',headers:{origin,cookie,'content-type':type},payload});
}
it('rejects disguised type, corrupt image, over 2 MiB and both pixel bounds before storage',async()=>{
  expect(await objects()).toEqual([]);
  const cases=[
    {data:testPng(),type:'image/gif',status:415},
    {data:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),status:422},
    {data:testPng(0,true),status:422},
    {data:Buffer.alloc(imageLimit+1),status:413},
    {data:dimensions(8193,1),status:422},
    {data:dimensions(6000,6000),status:422},
  ];
  for(const sample of cases){
    const response=await upload(sample.data,sample.type);
    expect(response.statusCode,response.body).toBe(sample.status);
  }
  const mismatch=await app.inject({method:'PUT',url:'/api/v1/settings/store-profile/logo?expectedVersion=1',
    headers:{origin,cookie:admin,'content-type':'image/jpeg'},payload:testPng()});
  expect(mismatch.statusCode,mismatch.body).toBe(422);
  expect(await db.selectFrom('product_images').select('id').execute()).toEqual([]);
  expect(await db.selectFrom('store_logo_assets').select('id').execute()).toEqual([]);
  expect(await objects()).toEqual([]);
},45000);

it('writes a real private image and receipt fixture, proves signed reads succeed but anonymous GET and LIST are denied',async()=>{
  const png=testPng();
  const response=await upload(png);
  expect(response.statusCode,response.body).toBe(201);
  const {id}=response.json() as {id:string};
  const product=await db.insertInto('products').values({sku:'SEC150-IMAGE',name:'Fixture image',base_unit_id:null,product_group_id:null}).returning('id').executeTakeFirstOrThrow();
  await db.transaction().execute(trx=>replaceProductImages(trx,actor,product.id,[id]));
  const path='/api/v1/product-images/'+id;
  expect((await app.inject({method:'GET',url:path})).statusCode).toBe(401);
  expect((await app.inject({method:'GET',url:path,headers:{cookie:staff}})).statusCode).toBe(403);
  const allowed=await app.inject({method:'GET',url:path,headers:{cookie:admin}});
  expect(allowed.statusCode,allowed.body).toBe(200);
  expect(allowed.rawPayload).toEqual(png);
  expect(allowed.headers['content-type']).toContain('image/png');
  expect(allowed.headers['cache-control']).toBe('no-store');
  const imageKey='product-images/'+id,pdfKey='receipts/security-fixture.pdf';
  const pdf=Buffer.from('%PDF-1.4\n%synthetic test object\n%%EOF\n');
  await storage.putPdf(pdfKey,pdf);
  expect(await objects()).toEqual([imageKey,pdfKey]);
  const proof=await storage.getPdf(pdfKey);
  expect(Buffer.from(await proof.Body!.transformToByteArray())).toEqual(pdf);
  for(const target of [imageKey,pdfKey,'?list-type=2']){
    const targetUrl=endpoint+'/'+bucket+(target.startsWith('?')?target:'/'+target);
    const anonymous=await fetch(targetUrl,{method:'GET',redirect:'error',signal:AbortSignal.timeout(5000)});
    expect(anonymous.status).toBe(403);
    const body=await anonymous.text();
    if(target.startsWith('?')) {
      expect(body).not.toContain(imageKey);
      expect(body).not.toContain(pdfKey);
    }
    expect(body).not.toContain('%synthetic test object');
  }
},45000);
