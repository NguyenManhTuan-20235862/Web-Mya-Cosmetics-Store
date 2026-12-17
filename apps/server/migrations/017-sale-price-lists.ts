import { sql, type Kysely } from 'kysely';
export async function up(db: Kysely<unknown>) {
  await sql`create table sale_price_lists (
    id uuid primary key default gen_random_uuid(), name text not null check (catalog_name(name) <> ''),
    active boolean not null default false, starts_at timestamptz not null, ends_at timestamptz not null,
    created_by uuid not null references users(id) on delete restrict, created_at timestamptz not null default now(),
    check (starts_at < ends_at)
  )`.execute(db);
  await sql`create unique index sale_price_lists_name on sale_price_lists(lower(catalog_name(name)))`.execute(db);
  await sql`create table sale_price_overrides (
    price_list_id uuid not null references sale_price_lists(id) on delete restrict,
    product_id uuid not null, unit_id uuid not null, price_vnd bigint not null check (price_vnd between 0 and 999999999999),
    primary key (price_list_id, product_id, unit_id),
    foreign key (product_id, unit_id) references product_units(product_id, unit_id) on delete restrict
  )`.execute(db);
  await sql`create index sale_price_overrides_product on sale_price_overrides(product_id, unit_id, price_list_id)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`lock table sale_price_lists, sale_price_overrides in access exclusive mode`.execute(db);
  await sql`do $$ begin
    if exists (select 1 from sale_price_lists) then
      raise exception 'Refusing to roll back a nonempty sale price list';
    end if;
  end $$`.execute(db);
  await sql`drop table sale_price_overrides`.execute(db);
  await sql`drop table sale_price_lists`.execute(db);
}
