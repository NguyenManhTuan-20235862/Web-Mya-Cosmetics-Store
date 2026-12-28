import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
  await sql`
    create table quick_sales_returns(
      id uuid primary key,code text not null unique,warehouse_id uuid not null references warehouses(id),actor_id uuid not null references users(id),
      request_id uuid not null,input_hash text not null,reason text not null check(btrim(reason)<>''),posted_at timestamptz not null,
      return_value_vnd numeric(18,0) not null check(return_value_vnd>=0),unique(actor_id,request_id)
    );
    create table quick_sales_return_lines(
      id uuid primary key,return_id uuid not null references quick_sales_returns(id),product_id uuid not null references products(id),
      unit_id uuid not null references units(id),sku text not null,name text not null,unit_name text not null,factor integer not null check(factor>0),
      quantity integer not null check(quantity>0),quantity_base integer not null check(quantity_base=quantity::bigint*factor),
      unit_refund_vnd numeric(18,0) not null check(unit_refund_vnd>=0),net_vnd numeric(18,0) not null check(net_vnd=quantity*unit_refund_vnd),
      sellable boolean not null,unique(return_id,product_id,unit_id)
    );
    create index quick_sales_returns_time on quick_sales_returns(posted_at,id);
    create index quick_sales_return_lines_product on quick_sales_return_lines(product_id);
    alter table cashbook_cash_entries add column quick_return_id uuid unique references quick_sales_returns(id);
    do $$ declare previous text; begin
      select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (
        (quick_return_id is null and (%s)) or (quick_return_id is not null and entry_kind=''QUICK_RETURN'' and amount_vnd<0
          and num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,reverses_id,booking_id,refunds_id,delivery_cod_id,supplier_debt_operation_id,customer_debt_receipt_id,delivery_sales_return_id,delivery_invoice_payment_id,customer_debt_reversal_id,counterparty)=0
          and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))',previous);
      execute format('comment on column cashbook_cash_entries.quick_return_id is %L',previous);
    end $$;
    do $$ declare previous text; begin
      select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint where conrelid='stock_movements'::regclass and conname='stock_movement_kind_quantity';
      execute 'alter table stock_movements drop constraint stock_movement_kind_quantity';
      execute format('alter table stock_movements add constraint stock_movement_kind_quantity check ((%s) or (kind=''QUICK_RETURN'' and document_type=''QUICK_RETURN'' and delta>0))',previous);
      execute format('comment on table quick_sales_return_lines is %L',previous);
    end $$;
    create trigger quick_sales_returns_immutable before update or delete on quick_sales_returns for each row execute function guard_exchange_immutable();
    create trigger quick_sales_return_lines_immutable before update or delete on quick_sales_return_lines for each row execute function guard_exchange_immutable();
    create function assert_quick_return_pair() returns trigger language plpgsql as $$ begin
      if new.return_value_vnd<>coalesce((select sum(net_vnd) from quick_sales_return_lines where return_id=new.id),0)
        or new.return_value_vnd<>coalesce((select -sum(amount_vnd) from cashbook_cash_entries where quick_return_id=new.id),0)
        or exists(select 1 from quick_sales_return_lines l where l.return_id=new.id and l.sellable is distinct from exists(
          select 1 from stock_movements m where m.document_id=new.id and m.line_id=l.id and m.kind='QUICK_RETURN' and m.document_type='QUICK_RETURN'
          and m.warehouse_id=new.warehouse_id and m.product_id=l.product_id and m.delta=l.quantity_base and m.unit_cost is not null and m.unit_cost=m.avg_cost_after))
      then raise exception 'Quick return requires exact lines and disbursement' using errcode='23514';end if;return null;end $$;
    create constraint trigger quick_return_pair after insert on quick_sales_returns deferrable initially deferred for each row execute function assert_quick_return_pair();
    create function guard_quick_return_cash() returns trigger language plpgsql as $$ begin
      if tg_op<>'INSERT' then
        if old.quick_return_id is not null then raise exception 'Quick return cash immutable' using errcode='23514';end if;
        if tg_op='DELETE' then return old;end if;
        if new.quick_return_id is not null then raise exception 'Quick return cannot attach later' using errcode='23514';end if;
      end if;
      if new.reverses_id is not null and exists(select 1 from cashbook_cash_entries where id=new.reverses_id and quick_return_id is not null)
      then raise exception 'Quick return cash source-only' using errcode='23514';end if;return new;end $$;
    create trigger quick_return_cash_guard before insert or update or delete on cashbook_cash_entries for each row execute function guard_quick_return_cash();
  `.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`
    lock table quick_sales_returns,quick_sales_return_lines,cashbook_cash_entries,stock_movements in access exclusive mode;
    do $$ begin if exists(select 1 from quick_sales_returns) then raise exception 'Quick returns exist; preserve history';end if;end $$;
    do $$ declare previous text; begin
      select col_description('cashbook_cash_entries'::regclass,attnum) into strict previous from pg_attribute where attrelid='cashbook_cash_entries'::regclass and attname='quick_return_id';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
      previous:=obj_description('quick_sales_return_lines'::regclass,'pg_class');
      execute 'alter table stock_movements drop constraint stock_movement_kind_quantity';
      execute format('alter table stock_movements add constraint stock_movement_kind_quantity check (%s)',previous);
    end $$;
    drop trigger quick_return_cash_guard on cashbook_cash_entries;
    alter table cashbook_cash_entries drop column quick_return_id;
    drop table quick_sales_return_lines,quick_sales_returns;
    drop function assert_quick_return_pair(),guard_quick_return_cash();
  `.execute(db);
}
