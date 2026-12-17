import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table bookings (
      id uuid primary key default gen_random_uuid(),
      code text not null unique,
      status text not null default 'DRAFT' check (status in ('DRAFT','OPEN','CANCELLED')),
      created_by uuid not null references users(id),
      created_at timestamptz not null default now(),
      cancelled_at timestamptz,
      cancelled_by uuid references users(id),
      cancellation_reason text,
      origin_order_code text unique,
      note text not null,
      request_id uuid not null,
      input_hash text not null,
      unique(created_by, request_id),
      check ((status = 'CANCELLED') = (cancelled_at is not null and cancelled_by is not null and cancellation_reason is not null))
    );
    create index bookings_recent on bookings(created_at desc, id desc);
    create index bookings_owner on bookings(created_by, created_at desc, id desc);
    create table booking_lines (
      id uuid primary key default gen_random_uuid(),
      booking_id uuid not null references bookings(id) on delete restrict,
      product_id uuid not null references products(id) on delete restrict,
      unit_id uuid not null references units(id) on delete restrict,
      position integer not null check (position >= 0),
      sku_snapshot text not null, name_snapshot text not null, unit_snapshot text not null,
      quantity integer not null check (quantity > 0),
      unit_factor integer not null check (unit_factor > 0),
      quantity_base integer generated always as (quantity * unit_factor) stored,
      unit_price_vnd numeric(18,0) not null check (unit_price_vnd >= 0),
      unique(booking_id,product_id), unique(booking_id,position)
    );
    create index booking_lines_product on booking_lines(product_id,booking_id) include(quantity_base);
    insert into permissions(code) values ('booking.view'), ('booking.view.others'), ('booking.create'), ('booking.cancel'), ('booking.cancel.others');
    insert into role_permissions(role, permission_code) select 'ADMIN', code from permissions where code like 'booking.%';
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table bookings, booking_lines in access exclusive mode;
    do $$ begin
      if exists (select 1 from bookings) then
        raise exception 'Booking data exists; use a verified backup and forward repair';
      end if;
    end $$;
    delete from user_permissions where permission_code like 'booking.%';
    delete from role_permissions where permission_code like 'booking.%';
    delete from permissions where code like 'booking.%';
    drop table booking_lines, bookings;
  `.execute(db);
}
