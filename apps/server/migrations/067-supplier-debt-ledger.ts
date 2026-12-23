import { sql, type Kysely } from 'kysely';

// Capture the existing source check unchanged; add the supplier-specific branch only.
export async function up(db: Kysely<unknown>) {
  await sql`create table supplier_debt_operations (
    id uuid primary key default gen_random_uuid(), supplier_id uuid not null references suppliers(id),
    code text not null unique, kind text not null check(kind in ('PAYMENT','ADJUSTMENT','DISCOUNT')),
    amount_vnd numeric(18,0) not null check(amount_vnd<>0),
    actor_id uuid not null references users(id), posted_at timestamptz not null,
    reason text not null check(btrim(reason)<>''), account_id uuid references cashbook_cash_accounts(id),
    check((kind='PAYMENT' and amount_vnd<0 and account_id is not null) or
      (kind='DISCOUNT' and amount_vnd<0 and account_id is null) or (kind='ADJUSTMENT' and account_id is null))
  );
  create index supplier_debt_operations_supplier on supplier_debt_operations(supplier_id,posted_at,id);
  insert into document_counters(prefix,last_number) values('NCD',0);
  alter table cashbook_cash_entries add column supplier_debt_operation_id uuid unique references supplier_debt_operations(id);
  do $$ declare previous text; begin
    select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint
      where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
      ((supplier_debt_operation_id is null and (%s)) or
      (supplier_debt_operation_id is not null and entry_kind=''SUPPLIER_PAYMENT'' and amount_vnd<0
        and num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,reverses_id,booking_id,refunds_id,delivery_cod_id)=0
        and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))', previous);
    execute format('comment on column cashbook_cash_entries.supplier_debt_operation_id is %L', previous);
  end $$;
  create view supplier_debt_ledger as
    select d.id,d.supplier_id,case when d.kind='PAYABLE' then 'RECEIPT' else 'PAYMENT' end as kind,
      d.amount_vnd,d.posted_at,d.actor_id,p.id as source_id,p.code as source_code, d.cash_entry_id,
      null::text as reason,case when d.kind='PAYABLE' then 0 else 1 end as event_order
      from supplier_receipt_debt_entries d join purchase_receipts p on p.id=d.receipt_id
    union all
    select d.return_id,d.supplier_id,'RETURN',d.amount_vnd,d.posted_at,d.actor_id,p.id,p.code,
      null::uuid,null::text,0 from supplier_purchase_return_debt_entries d join purchase_returns p on p.id=d.return_id
    union all
    select d.id,d.supplier_id,d.kind,d.amount_vnd,d.posted_at,d.actor_id,d.id,d.code,c.id,d.reason,0
      from supplier_debt_operations d left join cashbook_cash_entries c on c.supplier_debt_operation_id=d.id;
  `.execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql`lock table supplier_debt_operations,cashbook_cash_entries in access exclusive mode;
    do $$ declare previous text; begin
      if exists(select 1 from supplier_debt_operations) then raise exception 'Supplier debt history exists; use forward repair'; end if;
      select col_description('cashbook_cash_entries'::regclass,attnum) into strict previous from pg_attribute
        where attrelid='cashbook_cash_entries'::regclass and attname='supplier_debt_operation_id';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
    end $$;
    drop view supplier_debt_ledger;
    alter table cashbook_cash_entries drop column supplier_debt_operation_id;
    drop table supplier_debt_operations;
    delete from document_counters where prefix='NCD';
  `.execute(db);
}
