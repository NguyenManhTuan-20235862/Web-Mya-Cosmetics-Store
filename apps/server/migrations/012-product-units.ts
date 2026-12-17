import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table product_units (
    product_id uuid not null references products(id) on delete cascade,
    unit_id uuid not null references units(id) on delete restrict,
    factor integer not null check (factor >= 1),
    sale_price_vnd bigint check (sale_price_vnd between 0 and 999999999999),
    active boolean not null default true,
    direct_sale boolean not null default true,
    used boolean not null default false,
    primary key (product_id, unit_id)
  )`.execute(db);
  await sql`create index product_units_by_unit on product_units(unit_id)`.execute(db);
  await sql`create unique index product_units_one_base on product_units(product_id) where factor = 1`.execute(db);
  await sql`insert into product_units(product_id, unit_id, factor, sale_price_vnd)
    select id, base_unit_id, 1, sale_price_vnd from products where base_unit_id is not null`.execute(db);

  // Keep existing SKU create, copy, variant and price writers authoritative for the base unit.
  await sql`create function sync_base_product_unit() returns trigger language plpgsql as $$
    begin
      if tg_op = 'UPDATE' and old.base_unit_id is not null and old.base_unit_id is distinct from new.base_unit_id then
        raise exception 'Base unit already assigned' using errcode = '23514';
      end if;
      if new.base_unit_id is not null then
        insert into product_units(product_id, unit_id, factor, sale_price_vnd)
          values(new.id, new.base_unit_id, 1, new.sale_price_vnd)
          on conflict (product_id, unit_id) do update set sale_price_vnd = excluded.sale_price_vnd;
      end if;
      return null;
    end $$`.execute(db);
  await sql`create trigger product_base_unit_sync after insert or update of base_unit_id, sale_price_vnd on products
    for each row execute function sync_base_product_unit()`.execute(db);

  await sql`create function guard_product_unit() returns trigger language plpgsql as $$
    declare base_id uuid; base_price bigint;
    begin
      if tg_op = 'DELETE' then
        if old.used or (old.factor = 1 and exists (select 1 from products where id = old.product_id)) then
          raise exception 'Cannot remove base or used unit' using errcode = '23514';
        end if;
        return old;
      end if;
      if tg_op = 'UPDATE' and (
        (old.product_id, old.unit_id) is distinct from (new.product_id, new.unit_id)
        or (old.used and (not new.used or new.factor <> old.factor))
      ) then
        raise exception 'Unit identity or used factor is locked' using errcode = '23514';
      end if;
      select base_unit_id, sale_price_vnd into base_id, base_price from products where id = new.product_id;
      if base_id is null or (new.unit_id = base_id) <> (new.factor = 1)
        or (new.factor = 1 and (not new.active or new.sale_price_vnd is distinct from base_price)) then
        raise exception 'Invalid product unit' using errcode = '23514';
      end if;
      return new;
    end $$`.execute(db);
  await sql`create trigger check_product_unit before insert or update or delete on product_units
    for each row execute function guard_product_unit()`.execute(db);

  // Old receipts were already in base units. Never infer their historical unit name from today's SKU.
  await sql`alter table purchase_receipt_lines
    add column unit_id uuid,
    add column unit_name text,
    add column unit_factor integer not null default 1 check (unit_factor >= 1),
    add constraint receipt_unit_snapshot check (
      (unit_id is null and unit_name is null and unit_factor = 1)
      or (unit_id is not null and unit_name is not null and unit_name <> '')
    ),
    add constraint receipt_product_unit foreign key (product_id, unit_id)
      references product_units(product_id, unit_id) on delete restrict`.execute(db);
  await sql`alter table purchase_receipt_lines add column quantity_base integer
    generated always as (quantity * unit_factor) stored`.execute(db);
  await sql`create index receipt_product_unit_idx on purchase_receipt_lines(product_id, unit_id)`.execute(db);
}
