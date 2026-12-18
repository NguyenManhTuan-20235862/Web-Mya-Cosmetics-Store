import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table store_profile (
      id uuid primary key check (id = '00000000-0000-4000-8000-000000000001'),
      name text not null check (char_length(name) between 1 and 150 and length(btrim(name)) > 0),
      phone text check (phone ~ '^0([35789][0-9]{8}|2[0-9]{9})$'),
      address_line text check (char_length(address_line) between 1 and 500),
      province_code text check (province_code ~ '^[0-9]{2}$'),
      ward_code text check (ward_code is null or (ward_code ~ '^[0-9]{5}$' and province_code is not null)),
      version integer not null default 1 check (version >= 1),
      updated_at timestamptz not null default now()
    );
    insert into store_profile(id, name) values ('00000000-0000-4000-8000-000000000001', 'Mya Cosmetics');
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table store_profile in access exclusive mode;
    do $$ begin
      if exists (select 1 from store_profile where version <> 1 or name <> 'Mya Cosmetics'
        or phone is not null or address_line is not null or province_code is not null or ward_code is not null)
        or exists (select 1 from audit_logs where action = 'store_profile.updated') then
        raise exception 'Cannot remove populated store profile';
      end if;
    end $$;
    drop table store_profile;
  `.execute(db);
}
