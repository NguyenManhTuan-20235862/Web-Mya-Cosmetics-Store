import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
 create table export_security (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  version integer not null default 1 check(version>0),
  enabled_at timestamptz,
  check(enabled=(enabled_at is not null))
 );
 insert into export_security(singleton) values(true);
 create table export_security_activity(
  actor_id uuid primary key references users(id),
  settings_version integer not null check(settings_version>0),
  last_time bigint not null check(last_time>=0),
  last_ids text[] not null default '{}',
  failures integer not null default 0 check(failures between 0 and 4),
  locked_until timestamptz
 );
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`
 lock table export_security,export_security_activity in access exclusive mode;
 do $$ begin
  if exists(select 1 from export_security where enabled or version<>1) or exists(select 1 from export_security_activity)
  then raise exception 'Export security history exists; keep the schema'; end if;
 end $$;
 drop table export_security_activity;
 drop table export_security;
 `.execute(db);
}

