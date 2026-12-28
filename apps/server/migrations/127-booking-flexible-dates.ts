import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
  await sql`
    alter table bookings add column booked_at timestamptz,add column expected_at timestamptz,
      add column price_list_id uuid references sale_price_lists(id),add column price_list_name text;
    -- Backfill only: deferred print-snapshot triggers would otherwise stay queued and block the next ALTER,
    -- and copying the creation date must not produce a new printed revision.
    alter table bookings disable trigger user;
    update bookings set booked_at=created_at;
    alter table bookings enable trigger user;
    alter table bookings alter column booked_at set not null,alter column booked_at set default now();
    create index bookings_booked_recent on bookings(booked_at desc,id desc);
    create index bookings_booked_owner on bookings(created_by,booked_at desc,id desc);
    create index delivery_invoices_booking_history on delivery_invoices(booking_id) where booking_id is not null;
    alter table delivery_invoice_lines add column booking_line_id uuid references booking_lines(id);
    create index delivery_invoice_lines_booking on delivery_invoice_lines(booking_line_id) where booking_line_id is not null;
  `.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`
    lock table bookings,delivery_invoice_lines in access exclusive mode;
    do $$begin if exists(select 1 from bookings where booked_at<>created_at or expected_at is not null or price_list_id is not null or price_list_name is not null)
      or exists(select 1 from delivery_invoice_lines where booking_line_id is not null) then raise exception 'Flexible booking history exists; preserve it';end if;end$$;
    drop index delivery_invoices_booking_history,delivery_invoice_lines_booking,bookings_booked_recent,bookings_booked_owner;
    alter table delivery_invoice_lines drop column booking_line_id;
    alter table bookings drop column booked_at,drop column expected_at,drop column price_list_id,drop column price_list_name;
  `.execute(db);
}
