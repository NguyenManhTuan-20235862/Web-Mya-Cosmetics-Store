import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table employees add column code text, add column created_at timestamptz,
      add column created_by uuid references users(id), add column creator_name text, add column updated_at timestamptz,
      add column version integer not null default 1 check(version > 0), add column gender text check(gender in ('MALE','FEMALE','OTHER')),
      add column birth_date date, add column address text, add column notes text;
    create unique index employee_code_ci on employees (upper(btrim(code) collate "C")) where code is not null;
    create index employee_default_order on employees(active, created_at desc nulls last, id desc);
    create table employee_list_columns (user_id uuid primary key references users(id) on delete cascade, columns text[] not null);
  `.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`
    lock table employees, employee_list_columns in access exclusive mode;
    do $$ begin
      if exists(select 1 from employee_list_columns) or exists(select 1 from employees where
        code is not null or created_at is not null or created_by is not null or creator_name is not null or
        updated_at is not null or version <> 1 or gender is not null or birth_date is not null or address is not null or notes is not null) then
        raise exception 'Cannot remove populated employee profile fields';
      end if;
    end $$;
    drop table employee_list_columns;
    drop index employee_default_order;
    drop index employee_code_ci;
    alter table employees drop column code,drop column created_at,drop column created_by,drop column creator_name,
      drop column updated_at,drop column version,drop column gender,drop column birth_date,drop column address,drop column notes;
  `.execute(db);
}
