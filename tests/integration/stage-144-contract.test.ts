import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';

type Shape={$ref?:string;allOf?:Shape[];type?:string;nullable?:boolean;enum?:unknown[];required?:string[];
  properties?:Record<string,Shape>;additionalProperties?:boolean;items?:Shape;pattern?:string;format?:string;maxItems?:number;
  minItems?:number;minimum?:number;maximum?:number;maxLength?:number;uniqueItems?:boolean};
type Content={content?:Record<string,{schema?:Shape}>};
const spec=JSON.parse(readFileSync(new URL('../../docs/openapi.yaml',import.meta.url),'utf8')) as {
  paths:Record<string,Record<string,{responses:Record<string,Content>}>>;components:{schemas:Record<string,Shape>}
};
function checkShape(shape:Shape,value:unknown,at:string):void{
  if(shape.$ref){checkShape(spec.components.schemas[shape.$ref.split('/').at(-1)!]!,value,at);return;}
  if(value===null){expect(shape.nullable,at).toBe(true);return;}
  shape.allOf?.forEach(s=>checkShape(s,value,at));
  if(shape.enum)expect(shape.enum,at).toContain(value);
  if(shape.type==='object'){
    expect(value,at).toBeTypeOf('object');expect(Array.isArray(value),at).toBe(false);
    const record=value as Record<string,unknown>;
    for(const field of shape.required??[])expect(Object.hasOwn(record,field),at+'.'+field).toBe(true);
    for(const [field,s] of Object.entries(shape.properties??{}))if(Object.hasOwn(record,field))checkShape(s,record[field],at+'.'+field);
    if(shape.additionalProperties===false)for(const field of Object.keys(record))expect(Object.hasOwn(shape.properties??{},field),at+'.'+field).toBe(true);
  }else if(shape.type==='array'){
    expect(Array.isArray(value),at).toBe(true);
    const items=value as unknown[];
    if(shape.maxItems!==undefined)expect(items.length,at).toBeLessThanOrEqual(shape.maxItems);
    if(shape.minItems!==undefined)expect(items.length,at).toBeGreaterThanOrEqual(shape.minItems);
    if(shape.uniqueItems)expect(new Set(items.map(i=>JSON.stringify(i))).size,at).toBe(items.length);
    if(shape.items)items.forEach((item,i)=>checkShape(shape.items!,item,at+'['+i+']'));
  }else if(shape.type==='integer'||shape.type==='number'){
    expect(typeof value,at).toBe('number');
    if(shape.type==='integer')expect(Number.isInteger(value),at).toBe(true);
    if(shape.minimum!==undefined)expect(value as number,at).toBeGreaterThanOrEqual(shape.minimum);
    if(shape.maximum!==undefined)expect(value as number,at).toBeLessThanOrEqual(shape.maximum);
  }else if(shape.type==='string'||shape.type==='boolean'){
    expect(typeof value,at).toBe(shape.type);
    if(shape.pattern)expect(value as string,at).toMatch(new RegExp(shape.pattern));
    if(shape.maxLength!==undefined)expect((value as string).length,at).toBeLessThanOrEqual(shape.maxLength);
    if(shape.format==='uuid')expect(value,at).toMatch(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu);
    if(shape.format==='date-time')expect(Number.isFinite(Date.parse(value as string)),at).toBe(true);
  }
}
const schema='api144_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let admin:{id:string;cookie:string},staff:{id:string;cookie:string},warehouse:string,product:string;
const account=async(role:'ADMIN'|'STAFF')=>{
  const {id}=await db.insertInto('users').values({issuer:'api144',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow();
  const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+300000)}).execute();
  return {id,cookie:'mya_session='+token};
};
beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Only isolated test DB');
  root=makeDb(u.href);await root.schema.createSchema(schema).execute();
  u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'api144-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,db,storage);await app.init();
  admin=await account('ADMIN');staff=await account('STAFF');
  warehouse=(await db.insertInto('warehouses').values({code:'API144',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const unit=(await db.insertInto('units').values({name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  product=(await db.insertInto('products').values({sku:'API-144',name:'Hàng thử',base_unit_id:unit,product_group_id:null,sale_price_vnd:'10000'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:product,quantityBase:2,unitCost:'3000'}]));
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
type Verb='GET'|'POST'|'PUT'|'PATCH'|'DELETE';
async function check(method:Verb,path:string,url:string,status:number,body?:object,cookie=admin.cookie,from=origin){
  const response=await app.inject({method,url,headers:{cookie,origin:from},...(body?{payload:body}:{})});
  expect(response.statusCode,method+' '+url+' '+response.body.slice(0,500)).toBe(status);
  const contract=spec.paths[path]?.[method.toLowerCase()]?.responses;
  expect(contract,method+' '+path).toBeDefined();
  const definition=contract?.[String(status)]??contract?.default;
  expect(definition,method+' '+path+' '+status).toBeDefined();
  if(status===204){expect(response.body).toBe('');return undefined;}
  const type=String(response.headers['content-type']).split(';')[0]!;
  const schema=definition?.content?.[type]?.schema;
  expect(schema,method+' '+path+' '+type).toBeDefined();
  // Binary outputs are checked by status, MIME and content-disposition rather than JSON.
  if(type==='application/json'||type==='application/problem+json'){
    const data=response.json();checkShape(schema!,data,method+' '+path);return data;
  }
  expect(response.rawPayload.length).toBeGreaterThan(0);
  expect(response.headers['content-disposition']).toMatch(/attachment/iu);
  return undefined;
}
const catalog='/api/v1/catalog-settings/{kind}',item=catalog+'/{id}';
const u=(kind:string)=>catalog.replace('{kind}',kind);
it('matches catalog list, create, rename, reorder and delete contracts with actual JSON',async()=>{
  const ids:string[]=[];
  for(const kind of ['categories','brands','locations']){
    const url=u(kind);
    await check('GET',catalog,url,401,undefined,'');
    await check('GET',catalog,url,403,undefined,staff.cookie);
    const created=await check('POST',catalog,url,201,{name:'Mẫu '+kind});
    if(kind==='categories')ids.push(created.id);
    if(kind==='locations')expect(created.warehouseId).toBe(warehouse);
    await check('POST',catalog,url,409,{name:'Mẫu '+kind});
    const listed=await check('GET',catalog,url+'?q=Mẫu',200);
    expect(listed).toEqual([expect.objectContaining({id:created.id,skuCount:0})]);
    const path=url+'/'+created.id;
    await check('PATCH',item,path,403,{name:'Đổi'},staff.cookie);
    await check('PATCH',item,path,200,{name:'Đổi '+kind});
    if(kind==='categories'){
      const second=await check('POST',catalog,url,201,{name:'Nhóm hai'});
      ids.push(second.id);
      await check('PUT',catalog.replace('{kind}','categories')+'/order','/api/v1/catalog-settings/categories/order',204,{parentId:null,ids:[...ids].reverse()});
      await check('DELETE',item,url+'/'+second.id,204);
    }
    await check('DELETE',item,path,204);
  }
});
it('checks supplier projection, group and column contracts without leaking contact data',async()=>{
  const groups='/api/v1/supplier-groups',suppliers='/api/v1/suppliers',detail=suppliers+'/{id}',columns='/api/v1/supplier-list-columns';
  const matrix='/api/v1/users/{id}/permissions',staffRoute=matrix.replace('{id}',staff.id);
  const rights=await check('GET',matrix,staffRoute,200);
  await check('PUT',matrix,staffRoute,200,{version:rights.version,permissions:['supplier.view','product.view','product.ledger.view']});
  const group=await check('POST',groups,groups,201,{name:'Nhóm thử',notes:'Chỉ Admin'});
  const supplier=await check('POST',suppliers,suppliers,201,{requestId:randomUUID(),name:'Nhà cung cấp thử',groupId:group.id,phone:'0901234567'});
  const id=supplier.id;
  await check('PATCH',detail,suppliers+'/'+id,200,{expectedVersion:supplier.version,name:'NCC thử 144'});
  const view=await check('GET',detail,suppliers+'/'+id,200,undefined,staff.cookie);
  expect(view).not.toHaveProperty('phone');expect(view).not.toHaveProperty('notes');
  const staffGroups=await check('GET',groups,groups,200,undefined,staff.cookie);
  expect(staffGroups[0]).not.toHaveProperty('notes');
  await check('GET',suppliers,suppliers+'?pageSize=10',200,undefined,staff.cookie);
  await check('GET',detail+'/receipts',suppliers+'/'+id+'/receipts',200);
  await check('GET',detail+'/purchase-returns',suppliers+'/'+id+'/purchase-returns',200);
  await check('GET','/api/v1/product-suppliers','/api/v1/product-suppliers?q=NCC',200,undefined,staff.cookie);
  await check('GET',columns,columns,200,undefined,staff.cookie);
  await check('PUT',columns,columns,200,{columns:['name']},staff.cookie);
  await check('POST',suppliers+'/export',suppliers+'/export',403,{format:'xlsx'},staff.cookie);
  await check('GET',matrix,staffRoute,403,undefined,staff.cookie);
});
it('matches ledger and revocation contract; staff never receives cost',async()=>{
  const path='/api/v1/products/{id}/stock-ledger',url=path.replace('{id}',product);
  const owner=await check('GET',path,url,200);expect(owner).toMatchObject([{kind:'OPENING',unitCost:'3000.000000',delta:2}]);
  const view=await check('GET',path,url,200,undefined,staff.cookie);
  expect(view[0]).not.toHaveProperty('unitCost');expect(view[0]).not.toHaveProperty('avgCostAfter');
  await check('POST',path+'/export',url+'/export',200,{format:'csv'},staff.cookie);
  const matrix='/api/v1/users/{id}/permissions',route=matrix.replace('{id}',staff.id);
  const snapshot=await check('GET',matrix,route,200);
  await check('PUT',matrix,route,200,{version:snapshot.version,permissions:[]});
  await check('GET',path,url,403,undefined,staff.cookie);
});
