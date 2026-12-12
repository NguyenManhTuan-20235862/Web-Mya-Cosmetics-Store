import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table product_groups (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 200),
    created_at timestamptz not null default now()
  )`.execute(db);
  await sql`alter table products add column product_group_id uuid references product_groups(id) on delete restrict`.execute(db);
  await sql`create index products_product_group on products(product_group_id)`.execute(db);
}
