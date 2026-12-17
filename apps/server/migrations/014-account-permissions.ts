import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table users drop constraint users_role_check;
    update users set role = 'STAFF' where role <> 'ADMIN';
    alter table users add constraint users_role_check check (role in ('ADMIN','STAFF')),
      add constraint owner_active check (role <> 'ADMIN' or active);
    create unique index users_one_owner on users(role) where role = 'ADMIN';
    create function protect_owner() returns trigger language plpgsql as $$
    begin
      if tg_op = 'DELETE' or new.role <> 'ADMIN' then
        raise exception 'Cannot remove the store owner' using errcode = '23514';
      end if;
      return new;
    end $$;
    create trigger keep_owner before delete or update of role on users
      for each row when (old.role = 'ADMIN') execute function protect_owner();

    create table employees (
      id uuid primary key default gen_random_uuid(),
      display_name text not null check (btrim(display_name) <> ''),
      user_id uuid unique references users(id) on delete set null,
      active boolean not null default true
    );
    insert into employees(display_name,user_id,active) select display_name,id,active from users;

    alter table purchase_receipts add column assigned_to uuid references users(id);
    create index receipts_creator_created on purchase_receipts(created_by, created_at desc, id desc);
    create index receipts_assignee_created on purchase_receipts(assigned_to, created_at desc, id desc)
      where assigned_to is not null;

    create table permissions (code text primary key);
    create table role_permissions (
      role text not null check (role = 'ADMIN'),
      permission_code text not null references permissions(code),
      primary key (role, permission_code)
    );
    create table user_permissions (
      user_id uuid not null references users(id) on delete cascade,
      permission_code text not null references permissions(code),
      primary key (user_id, permission_code)
    );
    insert into permissions(code) values
      ('product.view'),
      ('product.inactive.view'),
      ('product.create'),
      ('product.edit'),
      ('product.saleprice.view'),
      ('price.edit'),
      ('supplier.view'),
      ('product.ledger.view'),
      ('purchase.view'),
      ('purchase.view.others'),
      ('purchase.edit.others'),
      ('purchase.create'),
      ('purchase.complete'),
      ('purchase.print');
    insert into role_permissions(role,permission_code) select 'ADMIN',code from permissions;`.execute(db);
}
