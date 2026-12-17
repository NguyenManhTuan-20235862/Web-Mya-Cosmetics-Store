import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table units (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 100),
    normalized_name text not null constraint units_normalized_name_key unique
  )`.execute(db);
  await sql`alter table products add column base_unit_id uuid references units(id) on delete restrict`.execute(db);
  await sql`create index products_base_unit on products (base_unit_id)`.execute(db);
}
