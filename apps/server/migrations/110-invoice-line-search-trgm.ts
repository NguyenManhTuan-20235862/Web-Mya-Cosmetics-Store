import {sql,type Kysely} from 'kysely';

// Exact folded substring predicate from 164.1: lower/normalize/translate, including
// coalesce. Freeze the SQL expression here; never edit a historical migration.
const characters='Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323';
const fold=(column:string)=>sql`lower(translate(normalize(coalesce(${sql.ref(column)},''),NFD),${sql.lit(characters)},'Dd'))`;
export async function up(db:Kysely<unknown>){
  await sql`select pg_advisory_xact_lock(20261224,110)`.execute(db);
  await sql`create extension if not exists pg_trgm with schema public`.execute(db);
  const result=await sql<{schema_name:string}>`select n.nspname schema_name from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='pg_trgm'`.execute(db);
  const schema=result.rows[0]?.schema_name;
  if(!schema)throw Error('pg_trgm unavailable');
  const opclass=sql.id(schema,'gin_trgm_ops');
  for(const table of ['sales_pos_invoice_lines','delivery_invoice_lines']){
    await sql`create index ${sql.id(table+'_search_trgm')} on ${sql.table(table)} using gin ((${fold('sku')}) ${opclass}, (${fold('name')}) ${opclass})`.execute(db);
  }
}
export async function down(db:Kysely<unknown>){
  await sql`drop index sales_pos_invoice_lines_search_trgm,delivery_invoice_lines_search_trgm`.execute(db);
}
