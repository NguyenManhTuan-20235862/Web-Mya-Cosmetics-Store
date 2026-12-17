import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table purchase_receipts add column posting_operation_id uuid,
      add column posting_hash text,
      add column posted_by uuid references users(id),
      add constraint receipt_post_identity check ((posting_operation_id is null and posting_hash is null and posted_by is null)
        or (posting_operation_id is not null and posting_hash is not null and posted_by is not null and status = 'COMPLETED')),
      add constraint receipt_post_operation_unique unique (posted_by, posting_operation_id);
    alter table cashbook_cash_entries add column purchase_receipt_id uuid unique references purchase_receipts(id);
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_check;
    alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (
      (invoice_id is not null and return_id is null and purchase_receipt_id is null and amount_vnd > 0) or
      (invoice_id is null and return_id is not null and purchase_receipt_id is null and amount_vnd < 0) or
      (invoice_id is null and return_id is null and purchase_receipt_id is not null and amount_vnd < 0)
    );
    create table supplier_receipt_debt_entries (
      id uuid primary key default gen_random_uuid(),
      supplier_id uuid not null references suppliers(id),
      receipt_id uuid not null references purchase_receipts(id),
      kind text not null check (kind in ('PAYABLE','PAYMENT')),
      amount_vnd numeric(18,0) not null,
      cash_entry_id uuid unique references cashbook_cash_entries(id),
      posted_at timestamptz not null,
      actor_id uuid not null references users(id),
      unique (receipt_id, kind),
      check ((kind='PAYABLE' and cash_entry_id is null and amount_vnd > 0)
        or (kind='PAYMENT' and cash_entry_id is not null and amount_vnd < 0))
    );
    create index supplier_receipt_debt_entries_supplier on supplier_receipt_debt_entries(supplier_id, posted_at, id);
    create table receipt_last_purchase_costs (
      warehouse_id uuid not null references warehouses(id),
      product_id uuid not null references products(id),
      receipt_id uuid not null references purchase_receipts(id),
      quantity_base integer not null check (quantity_base > 0),
      net_vnd numeric(18,0) not null check (net_vnd >= 0),
      cost numeric(18,6) not null check (cost >= 0),
      posted_at timestamptz not null,
      primary key (warehouse_id, product_id)
    );
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table purchase_receipts, cashbook_cash_entries, supplier_receipt_debt_entries, receipt_last_purchase_costs in access exclusive mode;
    do $$ begin
      if exists (select 1 from purchase_receipts where posting_operation_id is not null)
        or exists (select 1 from supplier_receipt_debt_entries)
        or exists (select 1 from cashbook_cash_entries where purchase_receipt_id is not null)
        or exists (select 1 from receipt_last_purchase_costs) then
        raise exception 'Posted receipt workspace records exist; migration rollback is blocked';
      end if;
    end $$;
    drop table receipt_last_purchase_costs, supplier_receipt_debt_entries;
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source, drop column purchase_receipt_id;
    alter table cashbook_cash_entries add constraint cashbook_cash_entries_check check (
      (invoice_id is not null and return_id is null and amount_vnd > 0)
      or (invoice_id is null and return_id is not null and amount_vnd < 0));
    alter table purchase_receipts drop constraint receipt_post_identity, drop constraint receipt_post_operation_unique,
      drop column posting_operation_id, drop column posting_hash, drop column posted_by;
  `.execute(db);
}
