import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
 await sql`
  alter table supplier_debt_operations add column reverses_id uuid unique references supplier_debt_operations(id),
    drop constraint supplier_debt_operation_shape,
    add constraint supplier_debt_operation_shape check (
      (kind='REVERSAL' and reverses_id is not null and reverses_id<>id and account_id is not null)
      or (reverses_id is null and (
        (kind='REFUND' and amount_vnd>0 and account_id is not null and purchase_return_id is not null)
        or (purchase_return_id is null and ((kind='PAYMENT' and amount_vnd<0 and account_id is not null)
        or (kind='DISCOUNT' and amount_vnd<0 and account_id is null) or (kind='ADJUSTMENT' and account_id is null))))));
  do $$ declare previous text; begin
    select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint
      where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
      ((%s) or (supplier_debt_operation_id is not null and entry_kind=''REVERSAL'' and amount_vnd<>0 and reverses_id is not null
      and reverses_id<>id and num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,booking_id,refunds_id,delivery_cod_id,counterparty)=0
      and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))',previous);
    execute format('comment on column supplier_debt_operations.reverses_id is %L',previous);
  end $$;
  create function guard_supplier_debt_operation() returns trigger language plpgsql as $$
  declare original supplier_debt_operations%rowtype;
  begin
    if tg_op<>'INSERT' then raise exception 'Supplier debt ledger is append-only' using errcode='23514'; end if;
    if new.kind='REVERSAL' then
      select * into strict original from supplier_debt_operations where id=new.reverses_id;
      if original.kind not in ('PAYMENT','REFUND') or original.supplier_id<>new.supplier_id
        or original.account_id is distinct from new.account_id or original.purchase_return_id is distinct from new.purchase_return_id
        or original.amount_vnd<>-new.amount_vnd then
        raise exception 'Supplier reversal must exactly match original' using errcode='23514'; end if;
    end if;
    return new;
  end $$;
  create trigger guard_supplier_debt_operation before insert or update or delete on supplier_debt_operations
    for each row execute function guard_supplier_debt_operation();
  create function guard_supplier_debt_cash_entry() returns trigger language plpgsql as $$
  declare op supplier_debt_operations%rowtype; original_entry uuid;
  begin
    if tg_op<>'INSERT' then
      if old.supplier_debt_operation_id is not null then raise exception 'Supplier linked cash voucher is append-only' using errcode='23514'; end if;
      if tg_op='DELETE' then return old; end if;
      if new.supplier_debt_operation_id is not null then raise exception 'Do not attach supplier debt to existing cash voucher' using errcode='23514'; end if;
      if new.reverses_id is not null and exists(select 1 from cashbook_cash_entries e where e.id=new.reverses_id and e.supplier_debt_operation_id is not null)
        then raise exception 'Supplier linked cash reversal cannot be attached later' using errcode='23514'; end if;
      return new;
    end if;
    if new.supplier_debt_operation_id is null then
      if new.reverses_id is not null and exists (select 1 from cashbook_cash_entries e where e.id=new.reverses_id and e.supplier_debt_operation_id is not null)
        then raise exception 'Supplier voucher requires linked debt reversal' using errcode='23514'; end if;
      return new;
    end if;
    -- 071 may precede this migration on an integrated install; standalone supplier fixtures lack that column.
    if to_jsonb(new)->>'customer_debt_receipt_id' is not null then
      raise exception 'Supplier voucher cannot also link customer debt' using errcode='23514'; end if;
    select * into strict op from supplier_debt_operations where id=new.supplier_debt_operation_id;
    if op.account_id is distinct from new.account_id or op.amount_vnd<>new.amount_vnd or op.kind not in ('PAYMENT','REFUND','REVERSAL')
      or new.entry_kind is distinct from (case op.kind when 'PAYMENT' then 'SUPPLIER_PAYMENT' when 'REFUND' then 'SUPPLIER_REFUND' else 'REVERSAL' end)
      then raise exception 'Cash voucher and supplier debt operation must match' using errcode='23514'; end if;
    if op.kind='REVERSAL' then
      select id into strict original_entry from cashbook_cash_entries where supplier_debt_operation_id=op.reverses_id;
      if new.reverses_id is distinct from original_entry then raise exception 'Supplier debt and cash reversal source must match' using errcode='23514'; end if;
    end if;
    return new;
  end $$;
  create trigger guard_supplier_debt_cash_entry before insert or update or delete on cashbook_cash_entries
    for each row execute function guard_supplier_debt_cash_entry();
  create function assert_supplier_debt_cash_pair() returns trigger language plpgsql as $$
  begin
    if new.kind in ('PAYMENT','REFUND','REVERSAL') and not exists(select 1 from cashbook_cash_entries c where c.supplier_debt_operation_id=new.id)
      then raise exception 'Supplier debt cash counterpart required' using errcode='23514'; end if;
    return new;
  end $$;
  create constraint trigger assert_supplier_debt_cash_pair after insert on supplier_debt_operations
    deferrable initially deferred for each row execute function assert_supplier_debt_cash_pair();
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table supplier_debt_operations,cashbook_cash_entries in access exclusive mode;
  do $$ declare previous text; begin
    if exists(select 1 from supplier_debt_operations where kind='REVERSAL') then raise exception 'Supplier reversal history exists; use forward repair'; end if;
    select col_description('supplier_debt_operations'::regclass,attnum) into strict previous from pg_attribute
      where attrelid='supplier_debt_operations'::regclass and attname='reverses_id';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
  end $$;
  drop trigger guard_supplier_debt_operation on supplier_debt_operations;
  drop trigger guard_supplier_debt_cash_entry on cashbook_cash_entries;
  drop trigger assert_supplier_debt_cash_pair on supplier_debt_operations;
  drop function guard_supplier_debt_operation(),guard_supplier_debt_cash_entry(),assert_supplier_debt_cash_pair();
  alter table supplier_debt_operations drop constraint supplier_debt_operation_shape,drop column reverses_id,
    add constraint supplier_debt_operation_shape check (
      (kind='REFUND' and amount_vnd>0 and account_id is not null and purchase_return_id is not null)
      or (purchase_return_id is null and ((kind='PAYMENT' and amount_vnd<0 and account_id is not null)
      or (kind='DISCOUNT' and amount_vnd<0 and account_id is null) or (kind='ADJUSTMENT' and account_id is null))));
 `.execute(db);
}
