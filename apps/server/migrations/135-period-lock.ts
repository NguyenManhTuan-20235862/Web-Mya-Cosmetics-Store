import {sql,type Kysely} from 'kysely';
import {up as installGuards,down as removeGuards} from './period-lock-guards.js';
export async function up(db:Kysely<unknown>){
 await sql`create table period_lock_settings(
  id boolean primary key default true check(id), enabled boolean not null default false,
  lock_date date, version integer not null default 1 check(version>0),
  check(not enabled or lock_date is not null)
 ); insert into period_lock_settings(id) values(true);`.execute(db);
 await installGuards(db);
}
export async function down(db:Kysely<unknown>){
 await sql`do $$ begin if exists(select 1 from period_lock_settings where enabled or version<>1)
 then raise exception 'Period lock history exists; keep the schema'; end if; end $$;`.execute(db);
 await removeGuards(db);
 await sql`drop table period_lock_settings`.execute(db);
}
