import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table shipments add column assignee_id uuid references employees(id),
      add column assignee_name text,
      add constraint shipment_assignee_pair check ((assignee_id is null)=(assignee_name is null));
    create table shipment_assignment_events (
      shipment_id uuid not null references shipments(id),
      actor_id uuid not null references users(id),request_id uuid not null,input_hash text not null,
      version integer not null check(version>1),assignee_id uuid references employees(id),assignee_name text,
      at timestamptz not null,
      check ((assignee_id is null)=(assignee_name is null)),
      primary key(shipment_id,actor_id,request_id),unique(shipment_id,version)
    );
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table shipments,shipment_assignment_events in access exclusive mode;
    do $$ begin if exists(select 1 from shipment_assignment_events) or exists(select 1 from shipments where assignee_id is not null)
      then raise exception 'Existing shipment assignment history must be preserved'; end if; end $$;
    drop table shipment_assignment_events;
    alter table shipments drop constraint shipment_assignee_pair,drop column assignee_name,drop column assignee_id;
  `.execute(db);
}
