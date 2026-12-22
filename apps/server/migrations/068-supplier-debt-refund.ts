import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
  alter table supplier_debt_operations add column purchase_return_id uuid references purchase_returns(id);
  do $$ declare c record; previous text; begin
    for c in select conname from pg_constraint where conrelid='supplier_debt_operations'::regclass and contype='c'
      and pg_get_expr(conbin,conrelid) like '%kind%' loop
      execute format('alter table supplier_debt_operations drop constraint %I',c.conname);
    end loop;
    select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
      ((%s) or (supplier_debt_operation_id is not null and entry_kind=''SUPPLIER_REFUND'' and amount_vnd>0
      and num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,reverses_id,booking_id,refunds_id,delivery_cod_id)=0
      and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))',previous);
    execute format('comment on column supplier_debt_operations.purchase_return_id is %L',previous);
  end $$;
  alter table supplier_debt_operations add constraint supplier_debt_operation_shape check (
    (kind='REFUND' and amount_vnd>0 and account_id is not null and purchase_return_id is not null)
    or (purchase_return_id is null and ((kind='PAYMENT' and amount_vnd<0 and account_id is not null)
    or (kind='DISCOUNT' and amount_vnd<0 and account_id is null) or (kind='ADJUSTMENT' and account_id is null))));
  create index supplier_debt_refunds_return on supplier_debt_operations(purchase_return_id) where purchase_return_id is not null;
  create or replace view supplier_debt_ledger as
    select d.id,d.supplier_id,case when d.kind='PAYABLE' then 'RECEIPT' else 'PAYMENT' end as kind,
      d.amount_vnd,d.posted_at,d.actor_id,p.id as source_id,p.code as source_code,d.cash_entry_id,
      null::text as reason,case when d.kind='PAYABLE' then 0 else 1 end as event_order
      from supplier_receipt_debt_entries d join purchase_receipts p on p.id=d.receipt_id
    union all
    select d.return_id,d.supplier_id,'RETURN',d.amount_vnd,d.posted_at,d.actor_id,p.id,p.code,
      null::uuid,null::text,0 from supplier_purchase_return_debt_entries d join purchase_returns p on p.id=d.return_id
    union all
    select d.id,d.supplier_id,d.kind,d.amount_vnd,d.posted_at,d.actor_id,coalesce(r.id,d.id),
      case when r.id is not null then d.code||' · '||r.code else d.code end,c.id,d.reason,0
      from supplier_debt_operations d left join cashbook_cash_entries c on c.supplier_debt_operation_id=d.id
      left join purchase_returns r on r.id=d.purchase_return_id;
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table supplier_debt_operations,cashbook_cash_entries in access exclusive mode;
  do $$ declare previous text; begin
    if exists(select 1 from supplier_debt_operations where kind='REFUND') then raise exception 'Supplier refund history exists; use forward repair'; end if;
    select col_description('supplier_debt_operations'::regclass,attnum) into strict previous from pg_attribute
      where attrelid='supplier_debt_operations'::regclass and attname='purchase_return_id';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
  end $$;
  create or replace view supplier_debt_ledger as
    select d.id,d.supplier_id,case when d.kind='PAYABLE' then 'RECEIPT' else 'PAYMENT' end as kind,
      d.amount_vnd,d.posted_at,d.actor_id,p.id as source_id,p.code as source_code,d.cash_entry_id,
      null::text as reason,case when d.kind='PAYABLE' then 0 else 1 end as event_order
      from supplier_receipt_debt_entries d join purchase_receipts p on p.id=d.receipt_id
    union all
    select d.return_id,d.supplier_id,'RETURN',d.amount_vnd,d.posted_at,d.actor_id,p.id,p.code,
      null::uuid,null::text,0 from supplier_purchase_return_debt_entries d join purchase_returns p on p.id=d.return_id
    union all
    select d.id,d.supplier_id,d.kind,d.amount_vnd,d.posted_at,d.actor_id,d.id,d.code,c.id,d.reason,0
      from supplier_debt_operations d left join cashbook_cash_entries c on c.supplier_debt_operation_id=d.id;
  drop index supplier_debt_refunds_return;
  alter table supplier_debt_operations drop constraint supplier_debt_operation_shape,drop column purchase_return_id,
    add constraint supplier_debt_kind check(kind in ('PAYMENT','ADJUSTMENT','DISCOUNT')),
    add constraint supplier_debt_shape check((kind='PAYMENT' and amount_vnd<0 and account_id is not null) or
      (kind='DISCOUNT' and amount_vnd<0 and account_id is null) or (kind='ADJUSTMENT' and account_id is null));
 `.execute(db);
}
