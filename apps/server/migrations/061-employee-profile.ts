import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table employees add column create_request_id uuid unique,add column create_request_input text,
      add column avatar_id uuid,add column avatar_type text check(avatar_type in ('image/jpeg','image/png','image/webp')),
      add constraint employee_avatar_pair check((avatar_id is null)=(avatar_type is null)),
      add constraint employee_request_pair check((create_request_id is null)=(create_request_input is null));
    create table employee_codes (code text primary key,employee_id uuid not null references employees(id));
  `.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`
    lock table employees,employee_codes in access exclusive mode;
    do $$ begin
      if exists(select 1 from employee_codes) or exists(select 1 from employees where create_request_id is not null or avatar_id is not null) then
        raise exception 'Cannot remove populated employee profiles';
      end if;
    end $$;
    drop table employee_codes;
    alter table employees drop constraint employee_request_pair,drop constraint employee_avatar_pair,
      drop column create_request_id,drop column create_request_input,drop column avatar_id,drop column avatar_type;
  `.execute(db);
}
