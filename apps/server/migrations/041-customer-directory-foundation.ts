import { sql, type Kysely } from 'kysely';

// Match String.trim() even on databases using the C locale.
const whitespace = sql.lit('\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff');

export async function up(db: Kysely<unknown>) {
  await sql`
    create table customers (
      id uuid primary key default gen_random_uuid(),
      code text not null check (code = btrim(code, ${whitespace}) and char_length(code) between 1 and 50),
      name text not null check (name = btrim(name, ${whitespace}) and char_length(name) between 1 and 150),
      primary_phone text check (primary_phone ~ '^[+]?[0-9]{7,15}$'),
      secondary_phone text check (secondary_phone ~ '^[+]?[0-9]{7,15}$'),
      active boolean not null default true,
      version integer not null default 1 check (version >= 1),
      created_by uuid not null references users(id),
      created_at timestamptz not null default now()
    );
    create function protect_customer_identity() returns trigger language plpgsql as $$
    begin
      raise exception 'Customer ID and creation metadata are immutable' using errcode = '23514';
    end $$;
    create trigger customer_identity_immutable before update on customers
      for each row when (old.id is distinct from new.id or old.created_by is distinct from new.created_by
        or old.created_at is distinct from new.created_at)
      execute function protect_customer_identity();
    create unique index customers_code_unique on customers (lower(code));
    create index customers_primary_phone on customers (primary_phone) where primary_phone is not null;
    create index customers_secondary_phone on customers (secondary_phone) where secondary_phone is not null;
    create table customer_addresses (
      id uuid primary key default gen_random_uuid(),
      customer_id uuid not null references customers(id),
      purpose text not null check (purpose in ('PROFILE','BILLING','SHIPPING')),
      label text not null check (label = btrim(label, ${whitespace}) and char_length(label) between 1 and 150),
      recipient text check (char_length(recipient) between 1 and 150 and btrim(recipient, ${whitespace}) <> ''),
      phone text check (phone ~ '^[+]?[0-9]{7,15}$'),
      address_line text not null check (char_length(address_line) between 1 and 500 and btrim(address_line, ${whitespace}) <> ''),
      province_code text check (province_code ~ '^[0-9]{2}$'),
      ward_code text check (ward_code is null or (ward_code ~ '^[0-9]{5}$' and province_code is not null)),
      active boolean not null default true,
      is_default boolean not null default false check (not is_default or (purpose = 'SHIPPING' and active)),
      created_at timestamptz not null default now(),
      check (purpose <> 'SHIPPING' or (recipient is not null and phone is not null and ward_code is not null))
    );
    create index customer_addresses_customer on customer_addresses (customer_id);
    create unique index customer_addresses_single_use on customer_addresses (customer_id, purpose)
      where active and purpose in ('PROFILE','BILLING');
    create unique index customer_addresses_default_shipping on customer_addresses (customer_id)
      where active and purpose = 'SHIPPING' and is_default;
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table customers, customer_addresses in access exclusive mode;
    do $$ begin
      if exists (select 1 from customers) or exists (select 1 from customer_addresses) then
        raise exception 'Cannot remove a populated customer directory';
      end if;
    end $$;
    drop table customer_addresses;
    drop table customers;
    drop function protect_customer_identity();
  `.execute(db);
}
