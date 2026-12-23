import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrate, migrations } from '../../apps/server/src/platform/migrations.js';
import { up, down } from '../../apps/server/migrations/070-audit-log-indexes.js';

const schema='audit150_'+randomUUID().replaceAll('-','');
type Db=ReturnType<typeof makeDb>;
type Plan={'Node Type':string;'Index Name'?:string;Plans?:Plan[];'Shared Hit Blocks'?:number;'Shared Read Blocks'?:number};
type Explain={Plan:Plan;'Planning Time':number;'Execution Time':number};
let root:Db,db:Db,created=false;

beforeAll(async()=>{
  const u=new URL(process.env.TEST_DATABASE_URL!);
  if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw Error('Only isolated loopback *_test database');
  root=makeDb(u.href);
  await root.schema.createSchema(schema).execute();created=true;
  u.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(u.href);
  await migrate(db,schema);
});
afterAll(async()=>{
  await db?.destroy();
  if(created)await root.schema.dropSchema(schema).cascade().execute();
  await root?.destroy();
});

const base=sql`select id,actor_id,entity_id,created_at from audit_logs`;
const order=sql`order by created_at desc,id desc limit 50`;
const cases=[
  {name:'date',index:'audit_logs_created_at_idx',query:sql`${base} where created_at>=timestamptz '2026-03-10 00:00:00+00' ${order}`},
  {name:'actor',index:'audit_logs_actor_created_at_idx',query:sql`${base} where actor_id=md5('staff-42')::uuid and created_at>=timestamptz '2026-01-02 00:00:00+00' ${order}`},
  {name:'entity',index:'audit_logs_entity_created_at_idx',query:sql`${base} where entity_id=md5('object-42')::uuid and created_at>=timestamptz '2026-01-02 00:00:00+00' ${order}`},
];
function indexes(p:Plan):string[] {
  return [...(p['Index Name']?[p['Index Name']]:[]),...(p.Plans??[]).flatMap(indexes)];
}
async function metrics(query:typeof cases[number]['query']) {
  const runs:Explain[]=[];
  for(let i=0;i<3;i++){
    const row=(await sql<{'QUERY PLAN':Explain[]}>`explain (analyze,buffers,format json) ${query}`.execute(db)).rows[0];
    runs.push(row!['QUERY PLAN'][0]!);
  }
  const times=runs.map(row=>row['Execution Time']).sort((a,b)=>a-b);
  const row=runs[1]!;
  return {indexes:indexes(row.Plan),medianMs:times[1]!,
    sharedBlocks:(row.Plan['Shared Hit Blocks']??0)+(row.Plan['Shared Read Blocks']??0)};
}
async function readCases() {
  return Promise.all(cases.map(test=>test.query.execute(db).then(result=>result.rows)));
}
async function rowCount() {
  return Number((await sql<{n:string}>`select count(*)::text as n from audit_logs`.execute(db)).rows[0]!.n);
}

it('registers 070, naturally uses date/actor/entity indexes, preserves result and rolls back without data loss',async()=>{
  expect(migrations['070_audit_log_indexes'].up).toBe(up);
  await db.transaction().execute(down);
  await sql`insert into users(id,issuer,subject,display_name,role)
    select md5('staff-'||i)::uuid,'audit-fixture','staff-'||i,'Staff fixture '||i,'STAFF'
    from generate_series(0,99) i`.execute(db);
  await sql`insert into audit_logs(id,actor_id,entity_id,action,details,created_at)
    select md5('audit-'||i)::uuid,md5('staff-'||(i%100))::uuid,md5('object-'||((i*103)%1000))::uuid,
      'fixture.write',jsonb_build_object('n',i),timestamptz '2026-01-01 00:00:00+00'+i*interval '1 minute'
    from generate_series(1,100000) i`.execute(db);
  await sql`analyze audit_logs`.execute(db);
  expect(await rowCount()).toBe(100000);
  const original=await readCases();
  expect(original.map(rows=>rows.length)).toEqual([50,50,50]);
  const before=[];
  for(const test of cases)before.push(await metrics(test.query));
  await db.transaction().execute(up);
  await sql`analyze audit_logs`.execute(db);
  expect(await readCases()).toEqual(original);
  const after=[];
  for(const test of cases){
    const result=await metrics(test.query);
    expect(result.indexes).toContain(test.index);
    after.push(result);
  }
  console.log('AUDIT_150_3_BENCHMARK',JSON.stringify(cases.map((test,i)=>({query:test.name,before:before[i],after:after[i]}))));
  await db.transaction().execute(down);
  expect(await rowCount()).toBe(100000);
  expect(await readCases()).toEqual(original);
  await db.transaction().execute(up);
  expect(await readCases()).toEqual(original);
},120000);

it('documents actual migrated prices, money and cost precision without changing columns',async()=>{
  const {rows}=await sql<{table_name:string;column_name:string;data_type:string;numeric_precision:number|null;numeric_scale:number|null}>`
    select table_name,column_name,data_type,numeric_precision,numeric_scale
    from information_schema.columns where table_schema=${schema} and (table_name,column_name) in
      (('products','sale_price_vnd'),('product_units','sale_price_vnd'),('sale_price_overrides','price_vnd'),
       ('purchase_receipt_lines','unit_price_minor'),('stock_balances','avg_cost'),('stock_movements','unit_cost'),
       ('stock_movements','avg_cost_after'),('receipt_last_purchase_costs','cost'),('receipt_last_purchase_costs','net_vnd'),
       ('purchase_return_lines','stock_unit_cost'),('purchase_returns','stock_cost_vnd'),('cashbook_cash_entries','amount_vnd'))
  `.execute(db);
  const found=Object.fromEntries(rows.map(r=>[r.table_name+'.'+r.column_name,[r.data_type,r.numeric_precision,r.numeric_scale]]));
  expect(found).toEqual({
    'products.sale_price_vnd':['bigint',64,0],
    'product_units.sale_price_vnd':['bigint',64,0],
    'sale_price_overrides.price_vnd':['bigint',64,0],
    'purchase_receipt_lines.unit_price_minor':['numeric',null,null],
    'stock_balances.avg_cost':['numeric',18,6],
    'stock_movements.unit_cost':['numeric',18,6],
    'stock_movements.avg_cost_after':['numeric',18,6],
    'receipt_last_purchase_costs.cost':['numeric',18,6],
    'receipt_last_purchase_costs.net_vnd':['numeric',18,0],
    'purchase_return_lines.stock_unit_cost':['numeric',18,6],
    'purchase_returns.stock_cost_vnd':['numeric',30,6],
    'cashbook_cash_entries.amount_vnd':['numeric',18,0],
  });
});
