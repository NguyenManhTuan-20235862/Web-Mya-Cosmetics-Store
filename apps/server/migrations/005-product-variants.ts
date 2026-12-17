import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table product_attributes (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 100),
    normalized_name text not null unique check (char_length(normalized_name) > 0)
  )`.execute(db);
  await sql`alter table products
    add column barcode text check (char_length(barcode) between 1 and 64),
    add column sale_price_vnd bigint check (sale_price_vnd between 0 and 999999999999),
    add column variant_key text,
    add constraint products_variant_requires_group check (
      variant_key is null or (product_group_id is not null and base_unit_id is not null and sale_price_vnd is not null)
    )`.execute(db);
  await sql`create unique index products_barcode_unique on products(barcode) where barcode is not null`.execute(db);
  await sql`create unique index products_group_variant_unique on products(product_group_id, variant_key) where variant_key is not null`.execute(db);
  await sql`create table product_variant_values (
    product_id uuid not null references products(id) on delete cascade,
    attribute_id uuid not null references product_attributes(id) on delete restrict,
    value text not null check (char_length(value) between 1 and 100),
    primary key (product_id, attribute_id)
  )`.execute(db);
  await sql`create index product_variant_values_attribute on product_variant_values(attribute_id)`.execute(db);
}
