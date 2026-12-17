import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table stocktakes (
      id uuid primary key default gen_random_uuid(),
      code text not null unique,
      status text not null default 'DRAFT' check (status in ('DRAFT','BALANCED','CANCELLED')),
      warehouse_id uuid not null references warehouses(id),
      created_by uuid not null references users(id),
      assigned_to uuid references users(id),
      created_at timestamptz not null default now(),
      note text not null,
      request_id uuid not null,
      input_hash text not null,
      unique (created_by, request_id)
    );
    create index stocktakes_created on stocktakes(created_at desc, id desc);
    create index stocktakes_owner on stocktakes(created_by, created_at desc, id desc);
    create index stocktakes_assignee on stocktakes(assigned_to, created_at desc, id desc) where assigned_to is not null;
    create table stocktake_lines (
      id uuid primary key default gen_random_uuid(),
      stocktake_id uuid not null references stocktakes(id) on delete restrict,
      product_id uuid not null references products(id) on delete restrict,
      position integer not null check(position >= 0),
      sku_snapshot text not null,
      name_snapshot text not null,
      unit_id uuid not null references units(id),
      unit_snapshot text not null,
      active_snapshot boolean not null,
      quantity_before integer not null,
      balance_version integer not null check(balance_version >= 0),
      actual_quantity integer check(actual_quantity >= 0),
      unique (stocktake_id, product_id),
      unique (stocktake_id, position)
    );
    create index stocktake_lines_product on stocktake_lines(product_id);
    insert into permissions(code) values ('stocktake.view'), ('stocktake.view.others'), ('stocktake.create');
    insert into role_permissions(role,permission_code)
      select 'ADMIN',code from permissions where code in ('stocktake.view','stocktake.view.others','stocktake.create');
  `.execute(db);
}

// Do not discard stocktake data in a schema rollback. Revert executable code first.
export async function down(db: Kysely<unknown>) {
  await sql`
    lock table stocktakes, stocktake_lines in access exclusive mode;
    do $$ begin
      if exists (select 1 from stocktakes) then
        raise exception 'Stocktake data exists; use a verified backup and forward repair';
      end if;
    end $$;
    delete from user_permissions where permission_code in ('stocktake.view','stocktake.view.others','stocktake.create');
    delete from role_permissions where permission_code in ('stocktake.view','stocktake.view.others','stocktake.create');
    delete from permissions where code in ('stocktake.view','stocktake.view.others','stocktake.create');
    drop table stocktake_lines, stocktakes;
  `.execute(db);
}
