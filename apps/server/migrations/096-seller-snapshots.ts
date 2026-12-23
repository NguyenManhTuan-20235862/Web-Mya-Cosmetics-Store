import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
 for(const table of ['bookings','sales_pos_invoices','delivery_invoices']){
  await sql`alter table ${sql.table(table)}
    add column seller_employee_id uuid references employees(id),add column seller_user_id uuid references users(id),
    add column seller_name text,
    add column seller_id uuid generated always as (coalesce(seller_employee_id,seller_user_id)) stored,
    add check(num_nonnulls(seller_employee_id,seller_user_id)<=1 and
      ((seller_id is null and seller_name is null) or (seller_id is not null and seller_name is not null and btrim(seller_name)<>'')))`.execute(db);
  await sql`create index ${sql.id(table+'_seller')} on ${sql.table(table)}(seller_id)`.execute(db);
 }
}
export async function down(db:Kysely<unknown>){
 for(const table of ['bookings','sales_pos_invoices','delivery_invoices']){
  await sql`lock table ${sql.table(table)} in access exclusive mode`.execute(db);
  const {rows}=await sql`select 1 from ${sql.table(table)} where seller_id is not null limit 1`.execute(db);
  if(rows.length)throw Error('Seller snapshots exist; retain history');
  await sql`alter table ${sql.table(table)} drop column seller_id,drop column seller_name,
    drop column seller_employee_id,drop column seller_user_id`.execute(db);
 }
}
