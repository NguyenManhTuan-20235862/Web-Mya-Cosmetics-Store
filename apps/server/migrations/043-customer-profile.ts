import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    insert into permissions (code) values ('customer.create'), ('customer.edit');
    alter table customers add column email text, add column gender text check (gender in ('MALE','FEMALE','OTHER')),
      add column birth_date text check (birth_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
      add column facebook text, add column notes text, add column create_request_id uuid, add column create_request_hash text,
      add check ((create_request_id is null) = (create_request_hash is null));
    create unique index customers_create_request on customers (created_by, create_request_id) where create_request_id is not null;
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    do $$ begin
      if exists (select 1 from customers where create_request_id is not null or email is not null or gender is not null
        or birth_date is not null or facebook is not null or notes is not null)
        or exists (select 1 from user_permissions where permission_code in ('customer.create','customer.edit'))
      then raise exception 'Cannot remove customer profile fields or granted permissions in use'; end if;
    end $$;
    alter table customers drop column email, drop column gender, drop column birth_date, drop column facebook, drop column notes,
      drop column create_request_id, drop column create_request_hash;
    delete from permissions where code in ('customer.create','customer.edit');
  `.execute(db);
}
