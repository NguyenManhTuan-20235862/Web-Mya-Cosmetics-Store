import { sql, type Kysely } from 'kysely';

const previous = sql`(
  (entry_kind is null and transfer_id is null and reverses_id is null and
   num_nonnulls(invoice_id,return_id,purchase_receipt_id)=1 and
   ((invoice_id is not null and amount_vnd>0) or (invoice_id is null and amount_vnd<0)))
  or (entry_kind is not null and num_nonnulls(invoice_id,return_id,purchase_receipt_id)=0
   and amount_vnd<>0 and btrim(coalesce(account_name_snapshot,''))<>'' and btrim(coalesce(note,''))<>'' and
   ((entry_kind='MANUAL' and transfer_id is null and reverses_id is null and btrim(coalesce(counterparty,''))<>'') or
    (entry_kind='TRANSFER' and transfer_id is not null and reverses_id is null and counterparty is null) or
    (entry_kind='REVERSAL' and transfer_id is null and reverses_id is not null and counterparty is null))))`;

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source,
      add column booking_id uuid references bookings(id), add column refunds_id uuid,
      add constraint cashbook_deposit_identity unique(id,booking_id,account_id),
      add constraint cashbook_deposit_refund_source foreign key(refunds_id,booking_id,account_id)
        references cashbook_cash_entries(id,booking_id,account_id),
      add constraint cashbook_cash_entries_source check (
        (booking_id is null and refunds_id is null and ${previous}) or (
          booking_id is not null and entry_kind is not null and
          num_nonnulls(invoice_id,return_id,purchase_receipt_id,reverses_id,transfer_id,counterparty)=0
          and btrim(coalesce(account_name_snapshot,''))<>'' and btrim(coalesce(note,''))<>''
          and ((entry_kind='DEPOSIT' and amount_vnd>0 and refunds_id is null)
            or (entry_kind='DEPOSIT_REFUND' and amount_vnd<0 and refunds_id is not null and refunds_id<>id))));
    create index cashbook_deposits_by_booking on cashbook_cash_entries(booking_id,posted_at,id) where booking_id is not null;
    create index cashbook_deposit_refunds_idx on cashbook_cash_entries(refunds_id) where refunds_id is not null;
    create table cashbook_deposit_allocations (
      receipt_id uuid primary key, booking_id uuid not null, account_id uuid not null,
      invoice_id uuid not null references sales_pos_invoices(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),
      actor_id uuid not null references users(id), posted_at timestamptz not null,
      foreign key(receipt_id,booking_id,account_id) references cashbook_cash_entries(id,booking_id,account_id)
    );
    create index cashbook_allocations_invoice on cashbook_deposit_allocations(invoice_id);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table cashbook_cash_entries,cashbook_deposit_allocations in access exclusive mode;
    do $$ begin if exists(select 1 from cashbook_cash_entries where booking_id is not null)
      or exists(select 1 from cashbook_deposit_allocations) then
      raise exception 'Booking deposit data exists; keep the schema'; end if; end $$;
    drop table cashbook_deposit_allocations;
    drop index cashbook_deposits_by_booking,cashbook_deposit_refunds_idx;
    alter table cashbook_cash_entries drop constraint cashbook_deposit_refund_source,
      drop constraint cashbook_cash_entries_source, drop constraint cashbook_deposit_identity,
      drop column booking_id,drop column refunds_id, add constraint cashbook_cash_entries_source check (${previous});
  `.execute(db);
}
