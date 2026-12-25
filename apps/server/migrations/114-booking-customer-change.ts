import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
  await sql`
    create or replace function protect_booking_customer() returns trigger language plpgsql as $$
    begin
      if old.status not in ('DRAFT','OPEN') or new.status not in ('DRAFT','OPEN')
        or old.origin_order_code is not null or new.origin_order_code is not null
        or old.completed_invoice_id is not null or new.completed_invoice_id is not null
        or old.completed_delivery_invoice_id is not null or new.completed_delivery_invoice_id is not null
        or exists(select 1 from cashbook_cash_entries e where e.booking_id=old.id and e.entry_kind='DEPOSIT')
        or exists(select 1 from delivery_invoices i where i.booking_id=old.id)
        or exists(select 1 from sales_pos_invoice_lines il join booking_lines bl on bl.id=il.booking_line_id where bl.booking_id=old.id)
      then raise exception 'Booking customer cannot change after financial or invoice history' using errcode='23514';
      end if;
      return new;
    end $$;

    -- The booking update locks the row; direct deposit inserts use the same
    -- lock, so a receipt cannot be inserted concurrently under the old customer.
    create function lock_booking_customer_for_deposit() returns trigger language plpgsql as $$
    begin
      if new.entry_kind='DEPOSIT' then
        perform 1 from bookings where id=new.booking_id and status='OPEN'
          and origin_order_code is null and customer_id is not null for update;
        if not found then
          raise exception 'Booking deposit requires an open identified manual booking' using errcode='23514';
        end if;
      end if;
      return new;
    end $$;
    create trigger booking_deposit_customer_lock before insert on cashbook_cash_entries
      for each row execute function lock_booking_customer_for_deposit();
  `.execute(db);
}

export async function down(db:Kysely<unknown>){
  await sql`
    drop trigger booking_deposit_customer_lock on cashbook_cash_entries;
    drop function lock_booking_customer_for_deposit();
    create or replace function protect_booking_customer() returns trigger language plpgsql as $$
    begin
      raise exception 'Booking customer snapshot is immutable' using errcode='23514';
    end $$;
  `.execute(db);
}
