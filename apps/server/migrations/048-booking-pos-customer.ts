import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table sales_pos_invoices
      add column customer_id uuid references customers(id),
      add column customer_snapshot jsonb,
      add constraint sales_pos_customer_snapshot check (
        (customer_id is null and customer_snapshot is null) or
        (customer_id is not null and customer_snapshot is not null
          and jsonb_typeof(customer_snapshot) = 'object'
          and customer_snapshot->>'id' is not distinct from customer_id::text)
      );
    create index sales_pos_customer_time on sales_pos_invoices(customer_id,completed_at,id) where customer_id is not null;
    create function protect_pos_customer() returns trigger language plpgsql as $$
    begin
      raise exception 'POS customer snapshot is immutable' using errcode = '23514';
    end $$;
    create trigger pos_customer_immutable before update on sales_pos_invoices
      for each row when (old.customer_id is distinct from new.customer_id or old.customer_snapshot is distinct from new.customer_snapshot)
      execute function protect_pos_customer();
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table sales_pos_invoices in access exclusive mode;
    do $$ begin
      if exists (select 1 from sales_pos_invoices where customer_id is not null)
      then raise exception 'Cannot remove customer identity from posted POS invoices'; end if;
    end $$;
    drop trigger pos_customer_immutable on sales_pos_invoices;
    drop function protect_pos_customer();
    alter table sales_pos_invoices drop column customer_snapshot, drop column customer_id;
  `.execute(db);
}
