import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
 await sql`create table party_import_operations (
  actor_id uuid not null references users(id),kind text not null check(kind in ('customers','suppliers')),
  request_id uuid not null,fingerprint text not null,result jsonb not null,created_at timestamptz not null default now(),
  primary key(actor_id,kind,request_id)
 )`.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table party_import_operations in access exclusive mode;
 do $$ begin if exists(select 1 from party_import_operations) then raise exception 'Party import history must be preserved'; end if; end $$;
 drop table party_import_operations`.execute(db);
}
