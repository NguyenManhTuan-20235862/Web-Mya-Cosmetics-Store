import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';

const schema='stage155_settings_'+randomUUID().replaceAll('-',''),origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:string,staff:string,editor:string,staffId:string;
async function session(role:'ADMIN'|'STAFF',permissions:string[]=[]){
 const {id}=await db.insertInto('users').values({issuer:'settings-155',subject:randomUUID(),display_name:'Fixture',role}).returning('id').executeTakeFirstOrThrow();
 if(role==='STAFF'&&!permissions.length)staffId=id;
 if(permissions.length)await db.insertInto('user_permissions').values(permissions.map(permission_code=>({user_id:id,permission_code}))).execute();
 const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+600000)}).execute();return 'mya_session='+token;
}
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:url.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'settings-155-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);app=await createApp(config,db,storage);await app.init();admin=await session('ADMIN');staff=await session('STAFF');editor=await session('STAFF',['product.view','product.create','product.edit']);
},60000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
type Method='GET'|'POST'|'PATCH'|'PUT'|'DELETE';
const call=(method:Method,path:string,cookie:string,payload?:object)=>app.inject({method,url:'/api/v1'+path,headers:{cookie,origin},...(payload?{payload}:{})});

it('155.3 denies unauthenticated and default Staff settings writes at the actual API before mutation',async()=>{
 const id=randomUUID(),routes:[Method,string][]=[
 ['POST','/units'],['PATCH','/units/'+id],['DELETE','/units/'+id],['POST','/catalog-settings/categories'],['PATCH','/catalog-settings/categories/'+id],['DELETE','/catalog-settings/categories/'+id],['PUT','/catalog-settings/categories/order'],
 ['POST','/product-attributes'],['PATCH','/product-attributes/'+id],['DELETE','/product-attributes/'+id],['POST','/price-lists'],['POST','/price-lists/'+id+'/operations/apply'],['PUT','/price-lists/'+id+'/items/'+id+'/'+id],['POST','/users'],['PATCH','/users/'+staffId],['POST','/users/'+staffId+'/status'],['POST','/users/'+staffId+'/reset-password'],['PUT','/users/'+staffId+'/permissions'],
 ['PATCH','/settings/store-profile'],['PUT','/settings/store-profile/logo'],['DELETE','/settings/store-profile/logo'],['PATCH','/settings/customers'],['POST','/settings/delivery'],
 ['POST','/cashbook/accounts'],['PATCH','/cashbook/accounts/'+id],['POST','/cashbook/accounts/'+id+'/remove'],['POST','/cashbook/categories'],['POST','/cashbook/categories/'+id+'/disable'],
 ];
 const count=async()=> (await db.selectFrom('audit_logs').select(eb=>eb.fn.countAll<string>().as('n')).executeTakeFirstOrThrow()).n;
 const before=await count();
 for(const [method,path] of routes)for(const [cookie,status] of [['',401],[staff,403]] as const){
  const r=await call(method,path,cookie,method==='DELETE'?undefined:{});expect(r.statusCode,`${method} ${path}: ${r.body}`).toBe(status);
 }
 // Product editor quick-add has explicitly granted authority to create a category, not edit/remove existing settings.
 for(const [method,path] of [['PATCH','/catalog-settings/categories/'+id],['DELETE','/catalog-settings/categories/'+id],['PUT','/catalog-settings/categories/order'],['POST','/units'],['PATCH','/product-attributes/'+id],['DELETE','/product-attributes/'+id]] as const)
  expect((await call(method,path,editor,method==='DELETE'?undefined:{})).statusCode,path).toBe(403);
 expect(await count()).toBe(before);
});
it('155.3 read-only currency/orders/purchase and deferred security/locking expose no write API',async()=>{
 for(const path of ['/settings/currency','/settings/orders','/settings/purchase','/settings/security','/settings/lock','/settings/locking','/settings/bao-mat','/settings/khoa-so']){
  for(const method of ['POST','PATCH','PUT','DELETE'] as const){const r=await call(method,path,admin,method==='DELETE'?undefined:{});expect(r.statusCode,`${method} ${path}`).toBe(404);}
 }
});
it('155.3 integrated audit and print reads are Admin-only with no document edit/delete/export mutation',async()=>{
 for(const path of ['/settings/audit','/settings/audit/columns','/settings/print-templates']){
  expect((await call('GET',path,'')).statusCode,path).toBe(401);expect((await call('GET',path,staff)).statusCode,path).toBe(403);expect((await call('GET',path,admin)).statusCode,path).toBe(200);
 }
 expect((await call('PATCH','/settings/audit/columns',staff,{})).statusCode).toBe(403);
 for(const [method,path] of [['POST','/settings/audit/export'],['DELETE','/settings/audit/'+randomUUID()],['POST','/settings/print-templates'],['PATCH','/settings/print-templates'],['DELETE','/settings/print-templates']] as const)
  expect((await call(method,path,admin,method==='DELETE'?undefined:{})).statusCode,path).toBe(404);
});
