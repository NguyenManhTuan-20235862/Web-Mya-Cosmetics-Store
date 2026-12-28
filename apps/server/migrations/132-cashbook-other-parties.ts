import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
 create table cashbook_other_parties(
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 1 and 150),
  phone text not null default '', address text not null default '', province_code text, ward_code text, note text not null default '',
  version integer not null default 1 check(version>0),
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  check(ward_code is null or province_code is not null)
 );
 alter table cashbook_cash_entries add column other_party_id uuid references cashbook_other_parties(id),
  add constraint cashbook_other_party_manual check(other_party_id is null or entry_kind is not distinct from 'MANUAL');
 create index cashbook_other_party_entries on cashbook_cash_entries(other_party_id) where other_party_id is not null;
 create function guard_cash_other_party() returns trigger language plpgsql as $$ begin
  if tg_op='UPDATE' then
   if new.other_party_id is distinct from old.other_party_id or (old.other_party_id is not null and new.counterparty is distinct from old.counterparty)
    then raise exception 'Cash other party snapshot immutable' using errcode='23514'; end if;
  elsif new.other_party_id is not null and not exists(select 1 from cashbook_other_parties p where p.id=new.other_party_id and p.name=new.counterparty)
    then raise exception 'Cash other party snapshot mismatch' using errcode='23514'; end if;
  return new;
 end $$;
 create trigger cash_other_party_guard before insert or update on cashbook_cash_entries for each row execute function guard_cash_other_party();
 `.execute(db);
}

export async function down(db:Kysely<unknown>){
 await sql`
 lock table cashbook_other_parties,cashbook_cash_entries in access exclusive mode;
 do $$ begin if exists(select 1 from cashbook_other_parties) then raise exception 'Cash party history exists; keep the schema'; end if; end $$;
 drop trigger cash_other_party_guard on cashbook_cash_entries;
 drop function guard_cash_other_party();
 alter table cashbook_cash_entries drop constraint cashbook_other_party_manual,drop column other_party_id;
 drop table cashbook_other_parties;
 `.execute(db);
}
