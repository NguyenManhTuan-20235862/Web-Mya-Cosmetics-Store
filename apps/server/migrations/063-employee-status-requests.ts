import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`create table employee_status_requests (
    request_id uuid primary key, employee_id uuid not null references employees(id), actor_id uuid not null references users(id),
    target_active boolean not null, expected_version integer not null check(expected_version>0),
    applied_version integer not null check(applied_version>=expected_version)
  )`.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`lock table employee_status_requests in access exclusive mode;
    do $$ begin
      if exists(select 1 from employee_status_requests) then raise exception 'Cannot remove recorded employee lifecycle commands'; end if;
    end $$;
    drop table employee_status_requests`.execute(db);
}
