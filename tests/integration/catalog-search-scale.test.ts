import {createHash,randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {up as addSearchIndexes,down as dropSearchIndexes} from '../../apps/server/migrations/065-catalog-search-trgm.js';
import {Storage} from '../../apps/server/src/platform/storage.js';

const schema='catalog146_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5173';
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
type Db=ReturnType<typeof makeDb>;
type Compiled=ReturnType<ReturnType<Db['getExecutor']>['compileQuery']>;
type Plan={'Node Type':string;'Index Name'?:string;Plans?:Plan[]};
type Explain={Plan:Plan;'Planning Time':number;'Execution Time':number};
let root:Db,db:Db,app:Awaited<ReturnType<typeof createApp>>,storage:Storage,compiled:Compiled|undefined;
let ownerCookie:string,staffCookie:string,brandId:string,categoryId:string;
const actorId='00000000-0000-4000-8000-000000000146';
const staffId='00000000-0000-4000-8000-000000000147';

beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Only isolated loopback *_test database');
  root=makeDb(u.href);
  await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema+' -cTimeZone=Asia/Bangkok');
  db=makeDb(u.href);await migrate(db,schema);
  // Model 10,000 existing SKUs receiving migration 065, rather than an empty GIN with a large pending list.
  await db.transaction().execute(dropSearchIndexes);
  const unit=(await db.insertInto('units').values({id:'00000000-0000-4000-8000-000000000148',name:'Hộp',normalized_name:'hộp'}).returning('id').executeTakeFirstOrThrow()).id;
  const warehouse=(await db.insertInto('warehouses').values({id:'00000000-0000-4000-8000-000000000149',code:'SKU146',name:'Kho thử'}).returning('id').executeTakeFirstOrThrow()).id;
  brandId=(await db.insertInto('brands').values({id:'00000000-0000-4000-8000-000000000150',name:'Nhãn thử'}).returning('id').executeTakeFirstOrThrow()).id;
  const parent=(await db.insertInto('categories').values({id:'00000000-0000-4000-8000-000000000151',name:'Mỹ phẩm'}).returning('id').executeTakeFirstOrThrow()).id;
  categoryId=(await db.insertInto('categories').values({id:'00000000-0000-4000-8000-000000000152',name:'Chăm sóc da',parent_id:parent}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('users').values([{id:actorId,issuer:'fixture',subject:'owner',display_name:'Admin thử',role:'ADMIN'},
    {id:staffId,issuer:'fixture',subject:'staff',display_name:'Staff thử',role:'STAFF'}]).execute();
  await db.insertInto('user_permissions').values({user_id:staffId,permission_code:'product.view'}).execute();
  for(const [id,isOwner] of [[actorId,true],[staffId,false]] as const){
    const token=randomUUID();await db.insertInto('sessions').values({user_id:id,token_hash:createHash('sha256').update(token).digest('hex'),expires_at:new Date(Date.now()+30*60_000)}).execute();
    if(isOwner)ownerCookie='mya_session='+token;else staffCookie='mya_session='+token;
  }
  await sql`insert into product_groups(id,name,created_at)
    select md5('group146-'||i)::uuid, 'Bộ đặc biệt cụm '||lpad(i::text,4,'0'), timestamptz '2026-01-01 00:00:00+00'+i*interval '1 minute'
    from generate_series(1,100) i`.execute(db);
  await sql`insert into products(id,sku,name,product_group_id,base_unit_id,active,created_at,category_id,brand_id,barcode,sale_price_vnd,description,order_note)
    select md5('sku146-'||i)::uuid,'SKU-'||lpad(i::text,6,'0'),
      case when i=8731 then normalize('Đỏ Dài độc nhất 08731',NFD)
        when i%5=0 then 'Sữa rửa mặt '||i when i%5=1 then 'Kem dưỡng ẩm '||i
        when i%5=2 then 'Son lì '||i when i%5=3 then 'Tẩy trang '||i else 'Mặt nạ '||i end,
      case when i<=400 then md5('group146-'||((i-1)/4+1))::uuid end,
      case when i%41<>0 then ${unit}::uuid end,i%13<>0,
      timestamptz '2026-02-01 00:00:00+00'+i*interval '1 minute',
      case when i%2=0 then ${categoryId}::uuid else ${parent}::uuid end,
      case when i%3=0 then ${brandId}::uuid end,
      case when i=777 then ${'LIT%_\\TAIL'} else 'BC'||lpad(i::text,6,'0') end,
      case when i%17<>0 then 10000+i*20 end,
      'Ghi chú độc đáo '||lpad(i::text,5,'0'),case when i%4=0 then 'Lô thử nhanh '||i else '' end
    from generate_series(1,10000) i`.execute(db);
  await sql`insert into stock_balances(warehouse_id,product_id,on_hand,avg_cost)
    select ${warehouse}::uuid,id,(right(sku,6)::int%16),1234.567890 from products`.execute(db);
  await sql`insert into product_favorites(user_id,product_id)
    select ${actorId}::uuid,id from products where right(sku,6)::int%97=0`.execute(db);
  await db.transaction().execute(addSearchIndexes);
  await sql`analyze products, product_groups, stock_balances, product_favorites, units, product_units, categories, brands, warehouses, booking_lines, bookings, product_variant_values, product_attributes, suppliers, product_suppliers, product_locations, locations, product_images`.execute(db);
  const traced=db.withPlugin({
    transformQuery(args){
      const query=db.getExecutor().compileQuery(args.node,args.queryId);
      if(query.sql.includes('with recursive category_tree'))compiled=query;
      return args.node;
    },
    async transformResult(args){return args.result;},
  });
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',LOCAL_POS_FIXTURE:'1',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:u.href,
    OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage146-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);app=await createApp(config,traced,storage);await app.init();
},120000);
afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

function indexes(plan:Plan):string[]{return [...(plan['Index Name']?[plan['Index Name']]:[]),...(plan.Plans??[]).flatMap(indexes)];}
// Locally captured baseline at 7561685 on the exact deterministic seed. Fixed DB timezone preserves timestamps across hosts.
const baselineDigests:Record<string,string> = {
  "SKU exact": "6b32c87968f8629d9a44969d73a30c1d73c48fef1c02d666430a751a2f40e62b",
  "Barcode exact": "6b32c87968f8629d9a44969d73a30c1d73c48fef1c02d666430a751a2f40e62b",
  "Barcode lowercase": "5d0c13cfdcd480aff96d746fa10dabb65f6833ffbb7de4dedbfb70462d67e313",
  "Vietnamese folded": "6b32c87968f8629d9a44969d73a30c1d73c48fef1c02d666430a751a2f40e62b",
  "Vietnamese NFC uppercase": "6b32c87968f8629d9a44969d73a30c1d73c48fef1c02d666430a751a2f40e62b",
  "Group name only": "f3fe2a6c6557892e17528b6624cdf37f1efefd1a19838d7eda9b5d6bc2ad12b3",
  "CodeName": "6b32c87968f8629d9a44969d73a30c1d73c48fef1c02d666430a751a2f40e62b",
  "Notes": "6b32c87968f8629d9a44969d73a30c1d73c48fef1c02d666430a751a2f40e62b",
  "Broad named query": "5068356f2a33283ff36031e52485ec49d392ced048107fea8fc2cbafbc8c44b1",
  "Literal wildcard": "04d3bab4e8d6d522862342a16dbbd5f2091363e379e20dfb488ff6376d4c40a5",
  "Mark only": "5d0c13cfdcd480aff96d746fa10dabb65f6833ffbb7de4dedbfb70462d67e313",
  "No match": "5d0c13cfdcd480aff96d746fa10dabb65f6833ffbb7de4dedbfb70462d67e313",
  "One-letter broad": "e405050657e6107401e050f1b3a81d6da84ae4a8c1cc8edaf91c022669f69452",
  "All active page 2": "e4f192d7449daeefd6e0b8646b7cee260f083d9f640705b6c959726c3f3debed",
  "Filtered stock/brand/category": "97f755584462989485df170259a7a8c7a31b432c754457f069a2ad8b3817550e",
  "Staff hidden prices": "469dd08fe43322699fd707db7603caa2ef319b1d7350e004a04beb8b58cd68e0"
};

const cases: {label:string;query:Record<string,string>;staff?:boolean;selective?:boolean;expected?:number}[]=[
  {label:'SKU exact',query:{q:'SKU-008731'},selective:true,expected:1},
  {label:'Barcode exact',query:{q:'BC008731'},selective:true,expected:1},
  {label:'Barcode lowercase',query:{q:'bc008731'},expected:0},
  {label:'Vietnamese folded',query:{q:'do dai doc nhat'},selective:true,expected:1},
  {label:'Vietnamese NFC uppercase',query:{q:'ĐỎ DÀI ĐỘC NHẤT'},selective:true,expected:1},
  {label:'Group name only',query:{q:'bo dac biet cum 0073'},selective:true,expected:4},
  {label:'CodeName',query:{codeName:'sku-008731'},selective:true,expected:1},
  {label:'Notes',query:{notes:'ghi chu doc dao 08731'},selective:true,expected:1},
  {label:'Broad named query',query:{q:'sua rua mat'},expected:1847},
  {label:'Literal wildcard',query:{q:'%_\\'},expected:1},
  {label:'Mark only',query:{q:'\u0301'},expected:0},
  {label:'No match',query:{q:'KHONG-TON-TAI-146'},expected:0,selective:true},
  {label:'One-letter broad',query:{q:'a'}},
  {label:'All active page 2',query:{page:'2'},expected:9231},
  {label:'Filtered stock/brand/category',query:{q:'kem duong',stock:'range',stockFrom:'3',stockTo:'8',page:'2'},},
  {label:'Staff hidden prices',query:{q:'do dai doc nhat'},staff:true,expected:1},
];

it('benchmarks actual catalog HTTP on 10,000 synthetic SKUs and checks stable paginated results',async()=>{
  expect(Number((await db.selectFrom('products').select(eb=>eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n)).toBe(10000);
  const repeats=process.env.CATALOG_BENCHMARK==='1'?30:2;
  const data:unknown[]=[];
  for(const c of cases){
    const query={...c.query,includeFilters:'true',includePrimaryImage:'true'};
    if(c.label==='Filtered stock/brand/category')Object.assign(query,{brandId,categoryId});
    const path='/api/v1/product-catalog?'+new URLSearchParams(query);
    const call=async()=>{
      const t=performance.now();const reply=await app.inject({method:'GET',url:path,headers:{cookie:c.staff?staffCookie:ownerCookie}});
      const ms=performance.now()-t;expect(reply.statusCode,c.label+' '+reply.body.slice(0,300)).toBe(200);
      return {body:reply.json(),ms};
    };
    const first=await call();
    if(c.expected!==undefined)expect(first.body.totalSkus,c.label).toBe(c.expected);
    if(c.staff)expect(first.body.items[0].skus[0]).not.toHaveProperty('salePrice');
    const hash=digest(first.body);
    expect(hash,c.label+' baseline payload').toBe(baselineDigests[c.label]);
    const times:number[]=[];
    await call();
    for(let i=0;i<repeats;i++){
      const sample=await call();expect(digest(sample.body),c.label).toBe(hash);times.push(sample.ms);
    }
    if(!compiled)throw Error('No catalog SQL captured');
    const plan=await db.executeQuery<{'QUERY PLAN':Explain[]}>({...compiled,sql:'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+compiled.sql});
    const explained=plan.rows[0]!['QUERY PLAN'][0]!;
    const used=[...new Set(indexes(explained.Plan))].sort();
    if(process.env.CATALOG_EXPECT_INDEX==='1'&&c.selective&&c.label!=='Group name only'&&c.label!=='No match')
      expect.soft(used.some(name=>name.includes('catalog_search_trgm')),c.label+' '+used.join(',')).toBe(true);
    // A 100-row group table may be cheaper to scan; the member join must be indexed.
    if(process.env.CATALOG_EXPECT_INDEX==='1'&&c.label==='Group name only')
      expect.soft(used.some(name=>name==='products_product_group'||name==='groups_catalog_search_trgm'),c.label+' '+used.join(',')).toBe(true);
    times.sort((a,b)=>a-b);
    const p95=times[Math.ceil(times.length*.95)-1]!;
    if(process.env.CATALOG_EXPECT_INDEX==='1')expect.soft(p95,c.label).toBeLessThan(200);
    data.push({label:c.label,count:first.body.totalSkus,groups:first.body.totalGroups,page:first.body.page,
      digest:hash,p50:+times[Math.floor(times.length/2)]!.toFixed(2),p95:+p95.toFixed(2),max:+times.at(-1)!.toFixed(2),
      explainMs:explained['Execution Time'],indexes:used});
  }
  if(process.env.CATALOG_BENCHMARK==='1')console.log('CATALOG146_RESULT '+JSON.stringify(data));
},180000);


it('deduplicates SKU and group candidates and intersects search fields on the same SKU',async()=>{
  const group=await db.selectFrom('product_groups').select(['id','name']).where('name','=','Bộ đặc biệt cụm 0073').executeTakeFirstOrThrow();
  try{
    await db.updateTable('product_groups').set({name:'Bộ đặc biệt cụm 0073 SKU-000289'}).where('id','=',group.id).execute();
    const get=async(query:Record<string,string>)=>{
      const reply=await app.inject({method:'GET',url:'/api/v1/product-catalog?'+new URLSearchParams(query),headers:{cookie:ownerCookie}});
      expect(reply.statusCode).toBe(200);return reply.json();
    };
    const overlapping=await get({q:'SKU-000289'});
    expect(overlapping.totalGroups).toBe(1);
    expect(overlapping.totalSkus).toBe(4);
    expect(new Set(overlapping.items[0].skus.map((r:{id:string})=>r.id)).size).toBe(4);
    const intersection=await get({q:'SKU-000289',codeName:'SKU-000290',notes:'ghi chu doc dao 00290'});
    expect(intersection.totalSkus).toBe(1);
    expect(intersection.items[0].skus[0].sku).toBe('SKU-000290');
    expect((await get({q:'SKU-000289',codeName:'SKU-000290',notes:'ghi chu doc dao 00291'})).totalSkus).toBe(0);
  }finally{
    await db.updateTable('product_groups').set({name:group.name}).where('id','=',group.id).execute();
  }
});

it('rolls back and recreates search indexes without changing identifiers, pricing or stock',async()=>{
  const signature=async()=> (await sql<{digest:string}>`
    select md5(string_agg(concat_ws('|',p.id,p.sku,p.name,p.barcode,p.sale_price_vnd,b.on_hand,b.avg_cost,b.version),';' order by p.sku)) as digest
    from products p join stock_balances b on b.product_id=p.id
  `.execute(db)).rows[0]!.digest;
  const before=await signature();
  const get=async()=>digest((await app.inject({method:'GET',url:'/api/v1/product-catalog?q=SKU-008731&includeFilters=true&includePrimaryImage=true',headers:{cookie:ownerCookie}})).json());
  const payload=await get();
  await db.transaction().execute(dropSearchIndexes);
  expect((await sql<{index_exists:boolean;extension_exists:boolean}>`select to_regclass('products_catalog_search_trgm') is not null as index_exists,
    exists(select 1 from pg_extension where extname='pg_trgm') as extension_exists`.execute(db)).rows[0]).toEqual({index_exists:false,extension_exists:true});
  expect(await get()).toBe(payload);
  await db.transaction().execute(addSearchIndexes);
  expect(await get()).toBe(payload);
  expect(await signature()).toBe(before);
});


it('exports the same filtered rows, quantity and permitted prices from the shared search scope',async()=>{
  for(const cookie of [ownerCookie,staffCookie]){
    const prefs=await app.inject({method:'PUT',url:'/api/v1/product-list-columns',headers:{cookie,origin},
      payload:{columns:['sku','name','stock','salePrice']}});
    expect(prefs.statusCode).toBe(200);
    const response=await app.inject({method:'POST',url:'/api/v1/product-catalog/export',headers:{cookie,origin},
      payload:{format:'csv',filters:{q:'do dai doc nhat',codeName:'sku-008731',notes:'ghi chu doc dao 08731'}}});
    expect(response.statusCode).toBe(200);
    expect(response.body.trimEnd().split(/\r?\n/u)).toHaveLength(2);
    expect(response.body).toContain('SKU-008731');
    expect(response.body).toContain('11');
    if(cookie===ownerCookie){expect(response.body).toContain('Giá bán');expect(response.body).toContain('184620');}
    else {expect(response.body).not.toContain('Giá bán');expect(response.body).not.toContain('184620');}
  }
});
