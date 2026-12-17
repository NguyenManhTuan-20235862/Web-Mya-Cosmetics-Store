import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table bookings
      drop constraint bookings_status_check,
      add column completed_invoice_id uuid unique references sales_pos_invoices(id),
      add constraint bookings_status_check check (status in ('DRAFT','OPEN','CANCELLED','COMPLETED')),
      add constraint bookings_completed_invoice_check check ((status = 'COMPLETED') = (completed_invoice_id is not null));

    alter table sales_pos_invoice_lines
      add column booking_line_id uuid unique references booking_lines(id);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table bookings, sales_pos_invoice_lines in access exclusive mode;
    do $$ begin
      if exists (select 1 from bookings where completed_invoice_id is not null)
        or exists (select 1 from sales_pos_invoice_lines where booking_line_id is not null) then
        raise exception 'Booking invoice history exists; use a verified backup and forward repair';
      end if;
    end $$;
    alter table sales_pos_invoice_lines drop column booking_line_id;
    alter table bookings drop constraint bookings_completed_invoice_check, drop constraint bookings_status_check,
      drop column completed_invoice_id,
      add constraint bookings_status_check check (status in ('DRAFT','OPEN','CANCELLED'));
  `.execute(db);
}
