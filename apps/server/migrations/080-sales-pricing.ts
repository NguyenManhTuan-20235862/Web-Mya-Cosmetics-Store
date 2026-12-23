import { sql,type Kysely } from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table bookings add column pricing_snapshot jsonb;
    alter table sales_pos_invoices add column pricing_snapshot jsonb;
    alter table delivery_invoices add column pricing_snapshot jsonb;
    alter table booking_lines add column net_vnd numeric(18,0) check(net_vnd between 0 and quantity::numeric*unit_price_vnd);
    alter table sales_pos_invoice_lines add column net_vnd numeric(18,0) check(net_vnd between 0 and quantity::numeric*unit_price_vnd);
    alter table delivery_invoice_lines add column net_vnd numeric(18,0) check(net_vnd between 0 and quantity::numeric*unit_price_vnd);
    alter table sales_pos_return_lines add column net_vnd numeric(18,0) check(net_vnd>=0);
    alter table delivery_invoices add column booking_id uuid references bookings(id),add column deposit_vnd numeric(18,0) not null default 0 check(deposit_vnd between 0 and goods_vnd);
    create unique index delivery_booking_active on delivery_invoices(booking_id) where booking_id is not null and status<>'CANCELLED';
    alter table bookings add column completed_delivery_invoice_id uuid unique references delivery_invoices(id),drop constraint bookings_completed_invoice_check,
      add constraint bookings_completed_invoice_check check ((status='COMPLETED')=(num_nonnulls(completed_invoice_id,completed_delivery_invoice_id)=1)
        and num_nonnulls(completed_invoice_id,completed_delivery_invoice_id)<=1);
    create table cashbook_delivery_deposit_allocations (
      receipt_id uuid not null, booking_id uuid not null,account_id uuid not null,invoice_id uuid not null references delivery_invoices(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),actor_id uuid not null references users(id),posted_at timestamptz not null,
      released_at timestamptz,released_by uuid references users(id),primary key(receipt_id,invoice_id),
      foreign key(receipt_id,booking_id,account_id) references cashbook_cash_entries(id,booking_id,account_id),
      check((released_at is null)=(released_by is null)));
    create unique index delivery_deposit_active_receipt on cashbook_delivery_deposit_allocations(receipt_id) where released_at is null;
    create index delivery_deposits_by_invoice on cashbook_delivery_deposit_allocations(invoice_id);
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table bookings,booking_lines,sales_pos_invoices,sales_pos_invoice_lines,delivery_invoices,delivery_invoice_lines,sales_pos_return_lines in access exclusive mode;
    do $$ begin if exists(select 1 from bookings where pricing_snapshot is not null)
      or exists(select 1 from sales_pos_invoices where pricing_snapshot is not null)
      or exists(select 1 from delivery_invoices where pricing_snapshot is not null) then
      raise exception 'Captured pricing history must be preserved'; end if; end $$;
    drop table cashbook_delivery_deposit_allocations;
    alter table bookings drop constraint bookings_completed_invoice_check,drop column completed_delivery_invoice_id,
      add constraint bookings_completed_invoice_check check ((status='COMPLETED')=(completed_invoice_id is not null));
    drop index delivery_booking_active;
    alter table delivery_invoices drop column booking_id,drop column deposit_vnd;
    alter table bookings drop column pricing_snapshot;
    alter table sales_pos_invoices drop column pricing_snapshot;
    alter table delivery_invoices drop column pricing_snapshot;
    alter table booking_lines drop column net_vnd;
    alter table sales_pos_invoice_lines drop column net_vnd;
    alter table delivery_invoice_lines drop column net_vnd;
    alter table sales_pos_return_lines drop column net_vnd;
  `.execute(db);
}
