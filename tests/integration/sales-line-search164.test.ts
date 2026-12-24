import {up as refundIndexUp,down as refundIndexDown} from '../../apps/server/migrations/112-delivery-return-cash-index.js';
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

it('delivery cash-source index 112 is partial and reversible without touching ledger rows',async()=>{
  const definition=async()=> (await sql<{indexdef:string}>`
    select indexdef from pg_indexes where schemaname=${schema} and indexname='cashbook_delivery_return_entries'
  `.execute(db)).rows[0]?.indexdef;
  const count=async()=> (await sql<{n:number}>`select count(*)::int n from cashbook_cash_entries`.execute(db)).rows[0]!.n;
  const before=await count();
  expect(await definition()).toMatch(/delivery_sales_return_id\).*WHERE \(delivery_sales_return_id IS NOT NULL\)/i);
  await db.transaction().execute(refundIndexDown);expect(await definition()).toBeUndefined();
  await db.transaction().execute(refundIndexUp);expect(await definition()).toContain('delivery_sales_return_id');
  expect(await count()).toBe(before);
});
