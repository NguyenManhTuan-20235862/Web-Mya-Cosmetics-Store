import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    create table delivery_invoices (
      id uuid primary key default gen_random_uuid(),
      code text not null unique, warehouse_id uuid not null references warehouses(id),
      customer_id uuid not null references customers(id), customer_code text not null, customer_name text not null,
      created_by uuid not null references users(id), request_id uuid not null, input_hash text not null,
      created_at timestamptz not null, goods_vnd numeric(18,0) not null check(goods_vnd>=0),
      shipping_vnd numeric(18,0) not null check(shipping_vnd>=0),
      total_vnd numeric(18,0) not null check(total_vnd=goods_vnd+shipping_vnd),
      cod_vnd numeric(18,0) not null check(cod_vnd between 0 and total_vnd),
      status text not null check(status in ('PROCESSING','COMPLETED','FAILED_DELIVERY','CANCELLED')),
      unique(created_by,request_id)
    );
    create table delivery_invoice_lines (
      id uuid primary key, invoice_id uuid not null references delivery_invoices(id),
      product_id uuid not null references products(id), unit_id uuid not null references units(id),
      sku text not null, name text not null, unit_name text not null,
      factor integer not null check(factor>0), quantity integer not null check(quantity>0),
      quantity_base integer not null check(quantity_base=quantity::bigint*factor),
      unit_price_vnd numeric(18,0) not null check(unit_price_vnd>=0), unique(invoice_id,product_id,unit_id)
    );
    create table shipments (
      id uuid primary key default gen_random_uuid(), invoice_id uuid not null unique references delivery_invoices(id),
      code text not null unique, state text not null check(state in (
        'PENDING','PICKING','PICKUP_RETRY','PICKED_UP','IN_TRANSIT','DELIVERY_RETRY','DELIVERED','RETURN_PENDING','RETURNING','RETURN_RETRY','RETURNED','CANCELLED')),
      version integer not null default 1 check(version>0),
      recipient text not null check(btrim(recipient)<>''), phone text not null check(btrim(phone)<>''),
      address text not null check(btrim(address)<>''), created_at timestamptz not null,
      expected_at timestamptz, picked_up_at timestamptz
    );
    create index shipments_time on shipments(created_at desc,id desc);
    create index shipments_state_time on shipments(state,created_at desc,id desc);
    create table shipment_events (
      id uuid primary key default gen_random_uuid(), shipment_id uuid not null references shipments(id),
      actor_id uuid not null references users(id), request_id uuid not null,
      input_hash text not null, version integer not null check(version>0),
      from_state text, to_state text not null, reason text, at timestamptz not null,
      unique(shipment_id,version), unique(shipment_id,actor_id,request_id)
    );
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table delivery_invoices,delivery_invoice_lines,shipments,shipment_events in access exclusive mode;
    do $$ begin if exists(select 1 from delivery_invoices) or exists(select 1 from shipments) then
      raise exception 'Existing delivery history must be preserved'; end if; end $$;
    drop table shipment_events,shipments,delivery_invoice_lines,delivery_invoices;
  `.execute(db);
}
