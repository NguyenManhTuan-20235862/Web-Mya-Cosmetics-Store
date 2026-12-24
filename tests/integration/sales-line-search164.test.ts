import {randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {indexedLineMatches,matches} from '../../apps/server/src/modules/sales/sales-directory-query.js';
import {up,down} from '../../apps/server/migrations/110-invoice-line-search-trgm.js';

type Db=ReturnType<typeof makeDb>;
const schema='sales164search_'+randomUUID().replaceAll('-','');
let root:Db,db:Db;
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('isolated loopback *_test database required');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema+' -cTimeZone=UTC');
  db=makeDb(url.href);await migrate(db,schema);
},120000);
afterAll(async()=>{
  await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});
it('keeps folded substring semantics including all literal LIKE metacharacters',async()=>{
  const values=['Đồ dưỡng độc nhất','DỒ DUỠNG ĐỘC NHẤT'.normalize('NFD'),'100%_\\t','100ABt','Hồ Khánh','Đ','A','',null];
  for(const query of ['đồ dưỡng','DO DUONG','dồ'.normalize('NFD'),'%','_','\\','%_\\','100','đ','a','\u0301','','absent']){
    const {rows}=await sql<{ordinal:number;old:boolean;indexed:boolean}>`
      select n::int ordinal,${matches(sql`s.value`,query)} old,${indexedLineMatches(sql`s.value`,query)} indexed
      from unnest(${values}::text[]) with ordinality s(value,n) order by n
    `.execute(db);
    expect(rows.map(r=>r.indexed),query).toEqual(rows.map(r=>r.old));
  }
});
it('installs and reverses only the two indexed invoice-line expressions',async()=>{
  const indexes=async()=> (await sql<{indexname:string}>`
    select indexname from pg_indexes where schemaname=${schema} and indexname in ('sales_pos_invoice_lines_search_trgm','delivery_invoice_lines_search_trgm') order by indexname
  `.execute(db)).rows.map(r=>r.indexname);
  expect(await indexes()).toEqual(['delivery_invoice_lines_search_trgm','sales_pos_invoice_lines_search_trgm']);
  await db.transaction().execute(down);
  expect(await indexes()).toEqual([]);
  await db.transaction().execute(up);
  expect(await indexes()).toEqual(['delivery_invoice_lines_search_trgm','sales_pos_invoice_lines_search_trgm']);
});
