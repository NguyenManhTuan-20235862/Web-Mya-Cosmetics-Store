import {sql,type Kysely} from 'kysely';

// Preserve all pre-existing sources verbatim; COD legs are allowed only with their own allocation.
const old=sql`(
  (booking_id is null and refunds_id is null and (
    (entry_kind is null and transfer_id is null and reverses_id is null and
      num_nonnulls(invoice_id,return_id,purchase_receipt_id)=1 and
      ((invoice_id is not null and amount_vnd>0) or (invoice_id is null and amount_vnd<0)))
    or (entry_kind is not null and num_nonnulls(invoice_id,return_id,purchase_receipt_id)=0
      and amount_vnd<>0 and btrim(coalesce(account_name_snapshot,''))<>'' and btrim(coalesce(note,''))<>'' and
      ((entry_kind='MANUAL' and transfer_id is null and reverses_id is null and btrim(coalesce(counterparty,''))<>'') or
       (entry_kind='TRANSFER' and transfer_id is not null and reverses_id is null and counterparty is null) or
       (entry_kind='REVERSAL' and transfer_id is null and reverses_id is not null and counterparty is null)))))
  or (booking_id is not null and entry_kind is not null and
      num_nonnulls(invoice_id,return_id,purchase_receipt_id,reverses_id,transfer_id,counterparty)=0
      and btrim(coalesce(account_name_snapshot,''))<>'' and btrim(coalesce(note,''))<>'' and
      ((entry_kind='DEPOSIT' and amount_vnd>0 and refunds_id is null)
       or (entry_kind='DEPOSIT_REFUND' and amount_vnd<0 and refunds_id is not null and refunds_id<>id))))`;
export async function up(db:Kysely<unknown>) {
  await sql`
    create table shipment_returns (
      shipment_id uuid primary key references shipments(id), received_at timestamptz not null,
      actor_id uuid not null references users(id), cod_reduction_vnd numeric(18,0) not null check(cod_reduction_vnd>=0)
    );
    create table shipment_return_items (
      shipment_id uuid not null references shipment_returns(shipment_id), invoice_line_id uuid not null references delivery_invoice_lines(id),
      good_quantity integer not null check(good_quantity>=0), gap_quantity integer not null check(gap_quantity>=0),
      gap_reason text, source_movement_id uuid not null references stock_movements(id),
      primary key(shipment_id,invoice_line_id),
      check((gap_quantity>0)=(btrim(coalesce(gap_reason,''))<>''))
    );
    create table delivery_cod_batches (
      id uuid primary key, actor_id uuid not null references users(id), request_id uuid not null, input_hash text not null,
      account_id uuid not null references cashbook_cash_accounts(id), reference text not null check(btrim(reference)<>''),
      posted_at timestamptz not null, unique(actor_id,request_id), unique(account_id,reference), unique(id,account_id)
    );
    create table delivery_cod_allocations (
      id uuid primary key, batch_id uuid not null, shipment_id uuid not null references shipments(id), account_id uuid not null,
      net_vnd numeric(18,0) not null check(net_vnd>=0), fee_vnd numeric(18,0) not null check(fee_vnd>=0),
      gross_vnd numeric(18,0) not null check(gross_vnd=net_vnd+fee_vnd and gross_vnd>0),
      foreign key(batch_id,account_id) references delivery_cod_batches(id,account_id),
      unique(batch_id,shipment_id), unique(id,account_id)
    );
    create index delivery_cod_by_shipment on delivery_cod_allocations(shipment_id);
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source,
      add column delivery_cod_id uuid,
      add constraint cashbook_delivery_cod_source foreign key(delivery_cod_id,account_id) references delivery_cod_allocations(id,account_id),
      add constraint cashbook_cash_entries_source check (
        (delivery_cod_id is null and ${old})
        or (delivery_cod_id is not null and entry_kind is not null and
          num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,reverses_id,booking_id,refunds_id,counterparty)=0
          and btrim(coalesce(account_name_snapshot,''))<>'' and btrim(coalesce(note,''))<>''
          and ((entry_kind='DELIVERY_COD' and amount_vnd>0) or (entry_kind='DELIVERY_COD_FEE' and amount_vnd<0))));
    create unique index cashbook_cod_legs on cashbook_cash_entries(delivery_cod_id,entry_kind) where delivery_cod_id is not null;
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table shipment_returns,shipment_return_items,delivery_cod_batches,delivery_cod_allocations,cashbook_cash_entries in access exclusive mode;
    do $$ begin if exists(select 1 from shipment_returns) or exists(select 1 from delivery_cod_batches) then
      raise exception 'Delivery settlement history exists; keep the schema'; end if; end $$;
    drop index cashbook_cod_legs;
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source,
      drop constraint cashbook_delivery_cod_source, drop column delivery_cod_id,
      add constraint cashbook_cash_entries_source check (${old});
    drop table delivery_cod_allocations,delivery_cod_batches,shipment_return_items,shipment_returns;
  `.execute(db);
}
