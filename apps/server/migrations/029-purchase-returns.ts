import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    insert into permissions(code) values ('purchase.return.view'), ('purchase.return.create'), ('purchase.return.complete');
    insert into role_permissions(role,permission_code)
      select 'ADMIN',code from permissions where code in ('purchase.return.view','purchase.return.create','purchase.return.complete');

    alter table purchase_receipt_lines add constraint purchase_receipt_line_owning_receipt unique(id,receipt_id);
    create table purchase_returns (
      id uuid primary key default gen_random_uuid(),
      code text not null unique,
      status text not null default 'DRAFT' check (status in ('DRAFT','RETURNED','CANCELLED')),
      receipt_id uuid not null references purchase_receipts(id),
      receipt_code text not null,
      supplier_id uuid not null references suppliers(id),
      supplier_name text not null,
      warehouse_id uuid not null references warehouses(id),
      created_by uuid not null references users(id),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      completed_at timestamptz,
      version integer not null default 1 check (version > 0),
      note text not null default '',
      cancel_reason text,
      create_request_id uuid not null,
      create_request_hash text not null,
      posting_operation_id uuid,
      posting_hash text,
      posted_by uuid references users(id),
      total_minor numeric(18,0) check (total_minor >= 0),
      unique (id,receipt_id),
      unique (created_by,create_request_id),
      unique (posted_by,posting_operation_id),
      check ((status = 'CANCELLED') = (cancel_reason is not null)),
      check ((status = 'RETURNED' and completed_at is not null and posting_operation_id is not null
        and posting_hash is not null and posted_by is not null and total_minor is not null)
        or (status <> 'RETURNED' and completed_at is null and posting_operation_id is null
          and posting_hash is null and posted_by is null and total_minor is null))
    );
    create index purchase_return_receipt on purchase_returns(receipt_id,status);
    create index purchase_return_supplier on purchase_returns(supplier_id,completed_at desc,id desc) where status = 'RETURNED';
    create index purchase_return_created on purchase_returns(created_at desc,id desc);
    create index purchase_return_creator on purchase_returns(created_by,created_at desc,id desc);

    create table purchase_return_lines (
      id uuid primary key default gen_random_uuid(),
      return_id uuid not null,
      receipt_id uuid not null,
      receipt_line_id uuid not null,
      source_movement_id uuid not null references stock_movements(id),
      product_id uuid not null references products(id),
      sku_snapshot text not null,
      name_snapshot text not null,
      unit_id uuid,
      unit_name text,
      unit_factor integer not null check (unit_factor > 0),
      quantity integer not null check (quantity between 1 and 1000000),
      quantity_base integer generated always as (quantity * unit_factor) stored,
      position integer not null check (position between 1 and 100),
      note text not null default '',
      net_minor numeric(18,0) check (net_minor >= 0),
      foreign key (return_id,receipt_id) references purchase_returns(id,receipt_id),
      foreign key (receipt_line_id,receipt_id) references purchase_receipt_lines(id,receipt_id),
      unique (return_id, receipt_line_id),
      unique (return_id, position)
    );
    create index purchase_return_line_source on purchase_return_lines(receipt_line_id,return_id);

    create function keep_purchase_return_source() returns trigger language plpgsql as $$
    begin
      if (old.code,old.receipt_id,old.receipt_code,old.supplier_id,old.supplier_name,old.warehouse_id,old.created_by,old.created_at,old.create_request_id,old.create_request_hash)
         is distinct from (new.code,new.receipt_id,new.receipt_code,new.supplier_id,new.supplier_name,new.warehouse_id,new.created_by,new.created_at,new.create_request_id,new.create_request_hash)
        then raise exception 'Purchase return source and identifiers are immutable' using errcode = '23514'; end if;
      if old.status <> 'DRAFT' and
         (old.status,old.completed_at,old.cancel_reason,old.total_minor,old.posting_operation_id,old.posting_hash,old.posted_by)
         is distinct from (new.status,new.completed_at,new.cancel_reason,new.total_minor,new.posting_operation_id,new.posting_hash,new.posted_by)
        then raise exception 'Final purchase return data are immutable' using errcode = '23514'; end if;
      return new;
    end $$;
    create trigger keep_purchase_return_source before update on purchase_returns
      for each row execute function keep_purchase_return_source();

    create function only_draft_purchase_return_line_change() returns trigger language plpgsql as $$
    declare return_id_to_check uuid;
      current_status text;
    begin
      if tg_op = 'UPDATE' and old.return_id <> new.return_id then
        raise exception 'Cannot change return line owner' using errcode = '23514';
      end if;
      if tg_op = 'DELETE' then return_id_to_check := old.return_id; else return_id_to_check := new.return_id; end if;
      select status into current_status from purchase_returns where id = return_id_to_check for update;
      if current_status <> 'DRAFT' then raise exception 'Final purchase return lines are immutable' using errcode = '23514'; end if;
      if tg_op = 'DELETE' then return old; else return new; end if;
    end $$;
    create trigger only_draft_purchase_return_line_change before insert or update or delete on purchase_return_lines
      for each row execute function only_draft_purchase_return_line_change();
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table purchase_returns,purchase_return_lines in access exclusive mode;
    do $$ begin
      if exists (select 1 from purchase_returns) or exists (
        select 1 from user_permissions where permission_code in ('purchase.return.view','purchase.return.create','purchase.return.complete')
      ) then raise exception 'Cannot roll back operational purchase returns or permissions'; end if;
    end $$;
    drop table purchase_return_lines, purchase_returns;
    drop function keep_purchase_return_source(), only_draft_purchase_return_line_change();
    alter table purchase_receipt_lines drop constraint purchase_receipt_line_owning_receipt;
    delete from role_permissions where permission_code in ('purchase.return.view','purchase.return.create','purchase.return.complete');
    delete from permissions where code in ('purchase.return.view','purchase.return.create','purchase.return.complete');
  `.execute(db);
}
