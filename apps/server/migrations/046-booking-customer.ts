import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table bookings
      add column customer_id uuid references customers(id),
      add column customer_snapshot jsonb,
      add constraint bookings_customer_snapshot check (
        (customer_id is null and customer_snapshot is null) or
        (customer_id is not null and customer_snapshot is not null
          and jsonb_typeof(customer_snapshot) = 'object'
          and customer_snapshot ?& array['id','code','name']
          and customer_snapshot->>'id' is not distinct from customer_id::text)
      );
    create index bookings_customer on bookings(customer_id) where customer_id is not null;
    create function protect_booking_customer() returns trigger language plpgsql as $$
    begin
      raise exception 'Booking customer snapshot is immutable' using errcode = '23514';
    end $$;
    create trigger booking_customer_immutable before update on bookings
      for each row when (old.customer_id is distinct from new.customer_id or old.customer_snapshot is distinct from new.customer_snapshot)
      execute function protect_booking_customer();
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table bookings in access exclusive mode;
    do $$ begin
      if exists (select 1 from bookings where customer_id is not null)
      then raise exception 'Cannot remove customer snapshots from bookings'; end if;
    end $$;
    drop trigger booking_customer_immutable on bookings;
    drop function protect_booking_customer();
    alter table bookings drop column customer_snapshot, drop column customer_id;
  `.execute(db);
}
