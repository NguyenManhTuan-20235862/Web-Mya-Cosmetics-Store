import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table users add column username text;
    create unique index users_username_ci on users(lower(username collate "C")) where username is not null;
    alter table employees add column phone text, add column email text;
    create function staff_departure() returns trigger language plpgsql as $$
    begin
      update users set active = false where id = old.user_id and role = 'STAFF';
      if found then
        delete from sessions where user_id = old.user_id;
      end if;
      return new;
    end $$;
    create trigger staff_departure after update of active on employees
      for each row when (old.active and not new.active and old.user_id is not null)
      execute function staff_departure();
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table employees, users in access exclusive mode;
    do $$ begin
      if exists(select 1 from users where username is not null)
        or exists(select 1 from employees where phone is not null or email is not null) then
        raise exception 'Cannot remove populated staff account fields';
      end if;
    end $$;
    drop trigger staff_departure on employees;
    drop function staff_departure();
    alter table employees drop column phone, drop column email;
    alter table users drop column username;
  `.execute(db);
}
