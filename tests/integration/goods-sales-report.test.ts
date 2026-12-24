import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {postStock} from '../../apps/server/src/modules/inventory/post.js';
import {confirmLocalPos,confirmLocalPosReturn} from '../../apps/server/src/modules/sales/pos-source.js';
import {readGoodsSalesReport} from '../../apps/server/src/modules/reports/goods-sales.js';
import {reportInput} from '../../apps/server/src/modules/reports/contract.js';

const schema='goods154_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5294';

type Db=ReturnType<typeof makeDb>;
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage;
let actor:string,warehouse:string,unit:string,pack:string,customer:string,admin:string,staffId:string;
const call=(method:'GET'|'POST',url:string,payload?:object,cookie=admin)=>app.inject({method,url:'/api/v1'+url,headers:{cookie,origin},...(payload&&{payload})});
async function post(url:string,payload:object,status=200){const r=await call('POST',url,payload);expect(r.statusCode,r.body).toBe(status);return r.json();}
async function session(role:'ADMIN'|'STAFF'){
 const id=(await db.insertInto('users').values({issuer:'forecast',subject:randomUUID(),display_name:role,role}).returning('id').executeTakeFirstOrThrow()).id;
 if(role==='ADMIN')actor=id;else staffId=id;
 const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
 return 'mya_session='+token;
}
beforeAll(async()=>{
 const u=new URL(process.env.TEST_DATABASE_URL!);if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Requires isolated loopback *_test');
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
 const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3194,DATABASE_URL:u.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'goods154-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(config);
 app=await createApp(config,db,storage);await app.init();admin=await session('ADMIN');await session('STAFF');
 warehouse=(await db.insertInto('warehouses').values({code:'RG154',name:'Goods fixture'}).returning('id').executeTakeFirstOrThrow()).id;
 await post('/cashbook/accounts',{requestId:randomUUID(),kind:'CASH',warehouseId:warehouse,name:'Cash fixture',note:''},201);
 unit=(await db.insertInto('units').values({name:'Single',normalized_name:'single'}).returning('id').executeTakeFirstOrThrow()).id;
 pack=(await db.insertInto('units').values({name:'Pack',normalized_name:'pack'}).returning('id').executeTakeFirstOrThrow()).id;
 customer=(await db.insertInto('customers').values({code:'RG-KH',name:'Goods customer',created_by:actor}).returning('id').executeTakeFirstOrThrow()).id;
},120000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
async function sku(code:string,name:string,categoryId:string,groupId:string|null){
 const id=(await db.insertInto('products').values({sku:code,name,base_unit_id:unit,sale_price_vnd:'100000',category_id:categoryId,product_group_id:groupId}).returning('id').executeTakeFirstOrThrow()).id;
 await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId:warehouse,documentId:randomUUID()},[{lineId:randomUUID(),productId:id,quantityBase:100,unitCost:'100'}]));return id;
}
it('AC-RGOODS-007/009/010/024–027/039: actual discounted POS, return and delivery invoice sale date; ancestor category filter OR + literal name, Admin only',async()=>{
 const parent=(await db.insertInto('categories').values({name:'Cha'}).returning('id').executeTakeFirstOrThrow()).id;
 const child=(await db.insertInto('categories').values({name:'Con',parent_id:parent}).returning('id').executeTakeFirstOrThrow()).id;
 const other=(await db.insertInto('categories').values({name:'Khác'}).returning('id').executeTakeFirstOrThrow()).id;
 const group=(await db.insertInto('product_groups').values({name:'Sản phẩm chung'}).returning('id').executeTakeFirstOrThrow()).id;
 const a=await sku('RG-A','Đỏ A',parent,group),b=await sku('RG-B','Đỏ B',child,group),c=await sku('RG-C','Khác C',other,null);
 await db.insertInto('product_units').values({product_id:b,unit_id:pack,factor:5,sale_price_vnd:'100000'}).execute();
 await post('/pos/checkout',{requestId:randomUUID(),warehouseId:warehouse,expectedTotalVnd:'450000',cashTenderVnd:'450000',bankVnd:'0',confirmed:true,documentDiscount:{kind:'AMOUNT',value:'50000'},lines:[{productId:a,unitId:unit,quantity:2,expectedFactor:1,expectedUnitPriceVnd:'100000'},{productId:b,unitId:pack,quantity:3,expectedFactor:5,expectedUnitPriceVnd:'100000'}]});
 const legacy=await confirmLocalPos(db,{environment:'test',actor:{id:actor,role:'ADMIN'}},{requestId:randomUUID(),warehouseId:warehouse,receivedCashVnd:'100000',lines:[{productId:c,unitId:unit,quantity:1}]});
 const l=(await sql<{id:string}>`select id from sales_pos_invoice_lines where invoice_id=${legacy.id}`.execute(db)).rows[0]!;
 await confirmLocalPosReturn(db,{environment:'test',actor:{id:actor,role:'ADMIN'}},{requestId:randomUUID(),invoiceId:legacy.id,refundedCashVnd:'100000',reason:'Fixture return',lines:[{invoiceLineId:l.id,quantity:1}]});
 const makeDelivery=()=>post('/delivery-invoices',{requestId:randomUUID(),warehouseId:warehouse,customerId:customer,confirmed:true,recipient:'Fixture',phone:'0901000110',address:'Fixture',shippingVnd:'20000',expectedTotalVnd:'120000',lines:[{productId:c,unitId:unit,quantity:1,expectedFactor:1,expectedUnitPriceVnd:'100000'}]});
 await makeDelivery();const cancelled=await makeDelivery();await post('/delivery-invoices/'+cancelled.invoiceId+'/cancel',{requestId:randomUUID(),expectedVersion:1,confirmed:true,reason:'Cancelled fixture'});
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10),at=new Date(Date.now()+1000);
 const filters={report:'GOODS_SALES' as const,from:day,to:day};
 const adminActor={id:actor,role:'ADMIN' as const};
 const grouped=await readGoodsSalesReport(db,adminActor,reportInput.parse({...filters,categoryIds:[parent,child],sku:'do',groupBy:'PRODUCT'}),at);
 expect(grouped.rows).toHaveLength(1);expect(grouped.rows[0]).toMatchObject({label:'Sản phẩm chung',amountVnd:'450000',values:['Single','17','450000','0','0']});
 const raw=await readGoodsSalesReport(db,adminActor,reportInput.parse({...filters,categoryIds:[parent,child],groupBy:'SKU'}),at);
 expect(raw.rows).toHaveLength(2);expect(raw.rows[0]).toMatchObject({code:'RG-B',amountVnd:'270000',values:['Pack','3','270000','0','0']});
 const all=await readGoodsSalesReport(db,adminActor,reportInput.parse(filters),at);expect(all.rows).toHaveLength(3);expect(all.rows.find(r=>r.code==='RG-C')).toMatchObject({amountVnd:'100000',values:['Single','2','200000','1','-100000']});
 expect(all.rows.reduce((sum,row)=>sum+BigInt(row.amountVnd!),0n)).toBe(550000n);
 await expect(readGoodsSalesReport(db,{id:staffId,role:'STAFF',permissions:['report.daily.view','report.daily.money','report.daily.view.others']},reportInput.parse(filters),at)).rejects.toMatchObject({status:403});
},120000);
