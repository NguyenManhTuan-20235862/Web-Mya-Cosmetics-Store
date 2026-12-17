import { sql, type Kysely } from 'kysely';

// Keep the original supplier_name on every receipt, including unresolved names.
export async function backfillSuppliers(db: Kysely<unknown>) {
  await sql`
    insert into suppliers(name)
    select min(catalog_name(supplier_name))
    from purchase_receipts
    where catalog_name(supplier_name) <> ''
    group by lower(catalog_name(supplier_name))
    having count(distinct supplier_name) = 1
    on conflict do nothing
  `.execute(db);
  await sql`
    update purchase_receipts r set supplier_id = s.id
    from suppliers s
    where r.supplier_id is null and catalog_name(r.supplier_name) = s.name
      and not exists (select 1 from purchase_receipts other
        where lower(catalog_name(other.supplier_name)) = lower(s.name) and other.supplier_name <> r.supplier_name)
  `.execute(db);
  await sql`
    insert into product_suppliers(product_id, supplier_id)
    select distinct l.product_id, r.supplier_id
    from purchase_receipt_lines l join purchase_receipts r on r.id = l.receipt_id
    where r.status = 'COMPLETED' and r.supplier_id is not null
    on conflict do nothing
  `.execute(db);
}

export async function up(db: Kysely<unknown>) {
  const statements = [
    `create function catalog_name(text) returns text language sql immutable strict parallel safe
      as $$ select btrim(regexp_replace(normalize($1, NFC), '[[:space:]]+', ' ', 'g')) $$`,
    `create table categories (
      id uuid primary key default gen_random_uuid(),
      parent_id uuid references categories(id) on delete restrict,
      name text not null check (catalog_name(name) <> ''),
      sort_order integer not null default 0 check (sort_order >= 0)
    )`,
    `create unique index categories_siblings on categories (parent_id, lower(catalog_name(name))) nulls not distinct`,
    // Serialize structural writes before checking the final tree, including multi-row moves.
    `create function lock_category_tree() returns trigger language plpgsql as $$
      begin
        perform pg_advisory_xact_lock(20261212, tg_relid::int);
        return null;
      end $$`,
    `create trigger category_tree_lock before insert or update or delete on categories
      for each statement execute function lock_category_tree()`,
    `create function check_category_tree() returns trigger language plpgsql as $$
      begin
        if exists (with recursive ancestors(id) as (
          select new.parent_id union
          select c.parent_id from categories c join ancestors a on c.id = a.id
        ) select 1 from ancestors where id = new.id) then
          raise exception 'Category cycle' using errcode = '23514';
        end if;
        return null;
      end $$`,
    `create trigger category_tree_check after insert or update of parent_id on categories
      for each row when (new.parent_id is not null) execute function check_category_tree()`,
    `create table brands (id uuid primary key default gen_random_uuid(), name text not null check (catalog_name(name) <> ''))`,
    `create unique index brands_name on brands (lower(catalog_name(name)))`,
    `create table suppliers (id uuid primary key default gen_random_uuid(), name text not null check (catalog_name(name) <> ''))`,
    `create unique index suppliers_name on suppliers (lower(catalog_name(name)))`,
    `create table locations (
      id uuid primary key default gen_random_uuid(), warehouse_id uuid not null references warehouses(id) on delete restrict,
      name text not null check (catalog_name(name) <> '')
    )`,
    `create unique index locations_name on locations (warehouse_id, lower(catalog_name(name)))`,
    `alter table products
      add column category_id uuid references categories(id) on delete restrict,
      add column brand_id uuid references brands(id) on delete restrict,
      add column weight_grams integer check (weight_grams >= 0)`,
    `create index products_category on products(category_id)`,
    `create index products_brand on products(brand_id)`,
    `create table product_locations (
      product_id uuid not null references products(id) on delete cascade,
      location_id uuid not null references locations(id) on delete restrict,
      primary key (product_id, location_id)
    )`,
    `create index locations_products on product_locations(location_id, product_id)`,
    `create table product_suppliers (
      product_id uuid not null references products(id) on delete cascade,
      supplier_id uuid not null references suppliers(id) on delete restrict,
      primary key (product_id, supplier_id)
    )`,
    `create index suppliers_products on product_suppliers(supplier_id, product_id)`,
    `alter table purchase_receipts add column supplier_id uuid references suppliers(id) on delete restrict`,
    `create index receipts_supplier on purchase_receipts(supplier_id)`,
    `create index receipts_supplier_name on purchase_receipts(lower(catalog_name(supplier_name)))`,
  ];
  for (const statement of statements) await sql.raw(statement).execute(db);
  await backfillSuppliers(db);

  // Old clients still submit free text. A different spelling requires manual reconciliation.
  await sql`create function link_receipt_supplier() returns trigger language plpgsql as $$
    declare label text := catalog_name(new.supplier_name);
    begin
      if new.supplier_id is null and label <> '' and not exists (
        select 1 from purchase_receipts r where lower(catalog_name(r.supplier_name)) = lower(label)
          and r.supplier_name <> new.supplier_name
      ) then
        insert into suppliers(name) values(label) on conflict do nothing;
        select id into new.supplier_id from suppliers where lower(catalog_name(name)) = lower(label) and name = label;
      end if;
      if new.supplier_id is not null then
        insert into product_suppliers(product_id, supplier_id)
          select product_id, new.supplier_id from purchase_receipt_lines where receipt_id = new.id
          order by product_id on conflict do nothing;
      end if;
      return new;
    end $$`.execute(db);
  await sql`create trigger receipt_supplier before update of status on purchase_receipts
    for each row when (old.status = 'DRAFT' and new.status = 'COMPLETED')
    execute function link_receipt_supplier()`.execute(db);
}
