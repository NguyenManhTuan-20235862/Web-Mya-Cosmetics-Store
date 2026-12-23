import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
 create table origin_reconciliation_runs(
  id uuid primary key default gen_random_uuid(),client_id uuid not null references origin_integration_clients(id),
  kind text not null check(kind in ('NIGHTLY','ON_DEMAND')),run_day date,captured_at timestamptz not null,
  expires_at timestamptz,watermark bigint not null check(watermark>=0),settings_version bigint not null check(settings_version>0),item_count int not null check(item_count between 0 and 100000),
  diagnostics jsonb not null,
  check((kind='NIGHTLY' and run_day is not null and expires_at is null) or (kind='ON_DEMAND' and run_day is null and expires_at>captured_at))
 );
 create unique index origin_reconciliation_nightly_day on origin_reconciliation_runs(client_id,run_day) where kind='NIGHTLY';
 create index origin_reconciliation_expiry on origin_reconciliation_runs(expires_at) where kind='ON_DEMAND';
 create table origin_reconciliation_items(
  run_id uuid not null references origin_reconciliation_runs(id) on delete cascade,
  ordinal int not null check(ordinal>0),cursor uuid not null unique default gen_random_uuid(),
  manifest jsonb not null,primary key(run_id,ordinal),
  check(jsonb_typeof(manifest)='object' and manifest->>'kind' in ('catalog','order'))
 );
 create function guard_origin_reconciliation_run() returns trigger language plpgsql as $$
 begin
  if old.kind='NIGHTLY' or tg_op='UPDATE' then raise exception 'Origin reconciliation history is immutable'; end if;
  return old;
 end $$;
 create trigger origin_reconciliation_run_guard before update or delete on origin_reconciliation_runs
 for each row execute function guard_origin_reconciliation_run();
 create function guard_origin_reconciliation_item() returns trigger language plpgsql as $$
 declare run_kind text; bound int;
 begin
  if tg_op='UPDATE' then raise exception 'Origin reconciliation items are immutable'; end if;
  if tg_op='INSERT' then
   select kind,item_count into run_kind,bound from origin_reconciliation_runs where id=new.run_id;
   if new.ordinal>bound then raise exception 'Origin reconciliation manifest exceeds captured count'; end if;
   return new;
  end if;
  select kind into run_kind from origin_reconciliation_runs where id=old.run_id;
  if run_kind is not null then raise exception 'Delete only by expiring an ephemeral reconciliation snapshot'; end if;
  return old;
 end $$;
 create trigger origin_reconciliation_item_guard before insert or update or delete on origin_reconciliation_items
 for each row execute function guard_origin_reconciliation_item();
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`
 lock table origin_reconciliation_runs,origin_reconciliation_items in access exclusive mode;
 do $$ begin
  if exists(select 1 from origin_reconciliation_runs where kind='NIGHTLY') then raise exception 'Cannot discard nightly reconciliation history'; end if;
 end $$;
 drop table origin_reconciliation_items,origin_reconciliation_runs;
 drop function guard_origin_reconciliation_item(),guard_origin_reconciliation_run();
 `.execute(db);
}
