import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    create table forecast_source_coverage (
      warehouse_id uuid primary key references warehouses(id),
      sales_from timestamptz not null, sales_until timestamptz not null,
      returns_from timestamptz not null, returns_until timestamptz not null,
      verified_by uuid not null references users(id), verified_at timestamptz not null default now(),
      source_reference text not null check(btrim(source_reference)<>''),
      check(sales_from<sales_until and returns_from<returns_until and sales_until<=verified_at and returns_until<=verified_at)
    );
    create index forecast_pos_return_completed_idx on sales_pos_returns(completed_at,invoice_id,id);
    create index forecast_delivery_completed_idx on shipment_events(at,shipment_id) where to_state='DELIVERED';
    create index forecast_delivery_return_posted_idx on delivery_sales_returns(posted_at,shipment_id,id);
    create index forecast_carrier_received_idx on shipment_returns(received_at,shipment_id);
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`lock table forecast_source_coverage in access exclusive mode;
    do $$ begin if exists(select 1 from forecast_source_coverage) then raise exception 'Verified forecast coverage exists; preserve evidence'; end if; end $$;
    drop table forecast_source_coverage;
    drop index forecast_pos_return_completed_idx,forecast_delivery_completed_idx,forecast_delivery_return_posted_idx,forecast_carrier_received_idx`.execute(db);
}
