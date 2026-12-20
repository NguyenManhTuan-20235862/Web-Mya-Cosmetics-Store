import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table cashbook_transfers (
      id uuid primary key default gen_random_uuid(),
      from_account_id uuid not null references cashbook_cash_accounts(id),
      to_account_id uuid not null references cashbook_cash_accounts(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),
      created_by uuid not null references users(id), posted_at timestamptz not null,
      reason text not null check(btrim(reason)<>''), check(from_account_id<>to_account_id)
    );
    alter table cashbook_cash_entries add column entry_kind text,
      add column transfer_id uuid references cashbook_transfers(id),
      add column reverses_id uuid unique references cashbook_cash_entries(id),
      add column account_name_snapshot text, add column note text, add column counterparty text;
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source,
      add constraint cashbook_cash_entries_source check (
        (entry_kind is null and transfer_id is null and reverses_id is null and
         num_nonnulls(invoice_id,return_id,purchase_receipt_id)=1 and
         ((invoice_id is not null and amount_vnd>0) or (invoice_id is null and amount_vnd<0)))
        or (entry_kind is not null and num_nonnulls(invoice_id,return_id,purchase_receipt_id)=0
         and amount_vnd<>0 and btrim(coalesce(account_name_snapshot,''))<>'' and btrim(coalesce(note,''))<>'' and
         ((entry_kind='MANUAL' and transfer_id is null and reverses_id is null and btrim(coalesce(counterparty,''))<>'') or
          (entry_kind='TRANSFER' and transfer_id is not null and reverses_id is null and counterparty is null) or
          (entry_kind='REVERSAL' and transfer_id is null and reverses_id is not null and counterparty is null))));
    create unique index cashbook_transfer_direction on cashbook_cash_entries(transfer_id,(amount_vnd>0)) where transfer_id is not null;
    create index cashbook_entries_date on cashbook_cash_entries(posted_at desc,id desc);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table cashbook_cash_entries,cashbook_transfers in access exclusive mode;
    do $$ begin
      if exists(select 1 from cashbook_transfers)
        or exists(select 1 from cashbook_cash_entries where entry_kind is not null or account_name_snapshot is not null)
      then raise exception 'Cashbook workflow data exists; keep the schema'; end if;
    end $$;
    drop index cashbook_entries_date,cashbook_transfer_direction;
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source,drop column entry_kind,
      drop column transfer_id,drop column reverses_id,drop column account_name_snapshot,drop column note,drop column counterparty,
      add constraint cashbook_cash_entries_source check (
        (invoice_id is not null and return_id is null and purchase_receipt_id is null and amount_vnd>0) or
        (invoice_id is null and return_id is not null and purchase_receipt_id is null and amount_vnd<0) or
        (invoice_id is null and return_id is null and purchase_receipt_id is not null and amount_vnd<0));
    drop table cashbook_transfers;
  `.execute(db);
}
