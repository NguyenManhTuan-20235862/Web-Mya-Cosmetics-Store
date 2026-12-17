import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table supplier_groups (
      id uuid primary key default gen_random_uuid(),
      name text not null check (char_length(catalog_name(name)) between 1 and 100),
      notes text,
      created_at timestamptz not null default now()
    );
    create unique index supplier_groups_name on supplier_groups(lower(catalog_name(name)));

    alter table suppliers
      add column code text check (code ~ '^NCC[0-9]{6,62}$'),
      add column group_id uuid references supplier_groups(id) on delete restrict,
      add column phone text,
      add column email text,
      add column address text,
      add column notes text,
      add column company_name text,
      add column tax_code text,
      add column identity_number text,
      add column created_at timestamptz,
      add column version integer not null default 1 check (version >= 1),
      add column create_request_id uuid,
      add column create_request_hash text,
      add constraint suppliers_request_pair check ((create_request_id is null) = (create_request_hash is null));
    -- Preexisting supplier IDs, codes from the external system, and original creation dates are not inferred.
    alter table suppliers alter column created_at set default now();
    create unique index suppliers_code on suppliers(code) where code is not null;
    create unique index suppliers_create_request on suppliers(create_request_id) where create_request_id is not null;
    create index suppliers_group on suppliers(group_id);
    create index suppliers_recent on suppliers(created_at desc nulls last, id desc);

    create function protect_supplier_code() returns trigger language plpgsql as $$
    begin
      if old.code is not null and old.code is distinct from new.code then
        raise exception 'Supplier code is immutable' using errcode = '23514';
      end if;
      return new;
    end $$;
    create trigger keep_supplier_code before update of code on suppliers
      for each row execute function protect_supplier_code();
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table suppliers, supplier_groups in access exclusive mode;
    do $$ begin
      if exists (select 1 from supplier_groups) or exists (
        select 1 from suppliers where code is not null or group_id is not null or version <> 1
          or created_at is not null or create_request_id is not null or phone is not null or email is not null
          or address is not null or notes is not null or company_name is not null or tax_code is not null or identity_number is not null
      ) then raise exception 'Supplier profile data exists; rollback application only or use a verified backup';
      end if;
    end $$;
    drop trigger keep_supplier_code on suppliers;
    drop function protect_supplier_code();
    alter table suppliers drop constraint suppliers_request_pair, drop column code, drop column group_id,
      drop column phone, drop column email, drop column address, drop column notes, drop column company_name,
      drop column tax_code, drop column identity_number, drop column created_at, drop column version,
      drop column create_request_id, drop column create_request_hash;
    drop table supplier_groups;
  `.execute(db);
}
