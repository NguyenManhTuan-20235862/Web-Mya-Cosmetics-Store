import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>) {
 await sql`
  create table delivery_sales_returns (
    id uuid primary key,shipment_id uuid not null references shipments(id),code text not null unique,
    kind text not null check(kind in ('CUSTOMER_RETURN','CARRIER_RETURN')),
    request_id uuid not null,input_hash text not null,actor_id uuid not null references users(id),posted_at timestamptz not null,reason text not null check(btrim(reason)<>''),
    return_value_vnd numeric(18,0) not null check(return_value_vnd>=0),debt_offset_vnd numeric(18,0) not null check(debt_offset_vnd>=0),
    refund_due_vnd numeric(18,0) not null check(refund_due_vnd>=0),check(return_value_vnd=debt_offset_vnd+refund_due_vnd),
    unique(actor_id,request_id));
  create index delivery_sales_returns_shipment on delivery_sales_returns(shipment_id);
  create unique index delivery_sales_returns_carrier on delivery_sales_returns(shipment_id) where kind='CARRIER_RETURN';
  create table delivery_sales_return_lines (
    id uuid primary key,return_id uuid not null references delivery_sales_returns(id),invoice_line_id uuid not null references delivery_invoice_lines(id),
    quantity integer not null check(quantity>0),quantity_base integer not null check(quantity_base>0),
    source_movement_id uuid not null references stock_movements(id),net_vnd numeric(18,0) not null check(net_vnd>=0),unique(return_id,invoice_line_id));
  alter table cashbook_cash_entries add column delivery_sales_return_id uuid references delivery_sales_returns(id);
  do $$ declare previous text; begin
    select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
      ((delivery_sales_return_id is null and (%s)) or (delivery_sales_return_id is not null and entry_kind=''DELIVERY_SALES_REFUND'' and amount_vnd<0
        and num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,reverses_id,booking_id,refunds_id,delivery_cod_id,supplier_debt_operation_id,customer_debt_receipt_id,counterparty)=0
        and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))',previous);
    execute format('comment on column cashbook_cash_entries.delivery_sales_return_id is %L',previous);
  end $$;
  create table delivery_sales_return_disbursements (
    voucher_id uuid primary key references cashbook_cash_entries(id),return_id uuid not null references delivery_sales_returns(id),
    receipt_id uuid not null references cashbook_cash_entries(id),actor_id uuid not null references users(id),request_id uuid not null,input_hash text not null,
    unique(actor_id,request_id));
  create index delivery_sales_disbursement_receipt on delivery_sales_return_disbursements(receipt_id);
  create view delivery_refund_sources as
    select a.shipment_id,e.id as receipt_id,e.account_id,a.gross_vnd as amount_vnd,'COD'::text as source_kind
    from delivery_cod_allocations a join cashbook_cash_entries e on e.delivery_cod_id=a.id and e.account_id=a.account_id and e.entry_kind='DELIVERY_COD' and e.amount_vnd=a.gross_vnd
    where not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
      and a.fee_vnd=coalesce((select -sum(f.amount_vnd) from cashbook_cash_entries f where f.delivery_cod_id=a.id and f.entry_kind='DELIVERY_COD_FEE' and f.account_id=a.account_id),0)
    union all
    select s.id,e.id,e.account_id,a.amount_vnd,'DEPOSIT'
    from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id and i.booking_id=a.booking_id
    join shipments s on s.invoice_id=i.id join bookings b on b.id=a.booking_id and b.completed_delivery_invoice_id=i.id and b.status='COMPLETED' and b.customer_id=i.customer_id
    join cashbook_cash_entries e on e.id=a.receipt_id and e.booking_id=b.id and e.account_id=a.account_id
    where a.released_at is null and e.entry_kind='DEPOSIT' and a.amount_vnd=e.amount_vnd+coalesce((select sum(x.amount_vnd) from cashbook_cash_entries x where x.refunds_id=e.id),0)
      and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id);
  create function guard_delivery_sales_append_only() returns trigger language plpgsql as $$ begin
    raise exception 'Delivery sales return history is immutable' using errcode='23514'; end $$;
  create trigger delivery_sales_returns_immutable before update or delete on delivery_sales_returns for each row execute function guard_delivery_sales_append_only();
  create trigger delivery_sales_return_lines_immutable before update or delete on delivery_sales_return_lines for each row execute function guard_delivery_sales_append_only();
  create trigger delivery_sales_disbursements_immutable before update or delete on delivery_sales_return_disbursements for each row execute function guard_delivery_sales_append_only();
  create function guard_delivery_sales_cash() returns trigger language plpgsql as $$ begin
    if tg_op<>'INSERT' then
      if old.delivery_sales_return_id is not null then raise exception 'Delivery refund cash is immutable' using errcode='23514'; end if;
      if tg_op='DELETE' then return old; end if;
      if new.delivery_sales_return_id is not null then raise exception 'Delivery refund cannot be attached later' using errcode='23514'; end if;
    end if;
    if new.reverses_id is not null and exists(select 1 from cashbook_cash_entries e where e.id=new.reverses_id and e.delivery_sales_return_id is not null) then
      raise exception 'Delivery refund is source-only' using errcode='23514'; end if;
    return new;
  end $$;
  create trigger delivery_refund_cash_guard before insert or update or delete on cashbook_cash_entries for each row execute function guard_delivery_sales_cash();
  create function guard_delivery_disbursement() returns trigger language plpgsql as $$
    declare target delivery_sales_returns%rowtype; paid numeric; available numeric; leg numeric; used numeric;
    begin
      select * into strict target from delivery_sales_returns where id=new.return_id;
      perform 1 from shipments where id=target.shipment_id for update;
      select -amount_vnd into strict leg from cashbook_cash_entries where id=new.voucher_id and delivery_sales_return_id=new.return_id and created_by=new.actor_id;
      select amount_vnd into available from delivery_refund_sources where shipment_id=target.shipment_id and receipt_id=new.receipt_id;
      select coalesce(-sum(e.amount_vnd),0) into paid from delivery_sales_return_disbursements d join cashbook_cash_entries e on e.id=d.voucher_id where d.return_id=new.return_id;
      select coalesce(-sum(e.amount_vnd),0) into used from delivery_sales_return_disbursements d join cashbook_cash_entries e on e.id=d.voucher_id where d.receipt_id=new.receipt_id;
      if leg<=0 or available is null or leg+paid>target.refund_due_vnd or leg+used>available then raise exception 'Delivery refund exceeds verified source' using errcode='23514'; end if;
      return new;
    end $$;
  create trigger delivery_refund_disbursement_guard before insert on delivery_sales_return_disbursements for each row execute function guard_delivery_disbursement();
  create function assert_delivery_refund_pair() returns trigger language plpgsql as $$ begin
    if new.delivery_sales_return_id is not null and not exists(select 1 from delivery_sales_return_disbursements d where d.voucher_id=new.id and d.return_id=new.delivery_sales_return_id) then
      raise exception 'Delivery refund requires verified disbursement' using errcode='23514'; end if; return new; end $$;
  create constraint trigger delivery_refund_cash_pair after insert on cashbook_cash_entries deferrable initially deferred for each row execute function assert_delivery_refund_pair();
 `.execute(db);
}
export async function down(db:Kysely<unknown>) {
 await sql`lock table delivery_sales_returns,delivery_sales_return_lines,delivery_sales_return_disbursements,cashbook_cash_entries in access exclusive mode;
  do $$ declare previous text; begin
    if exists(select 1 from delivery_sales_returns) then raise exception 'Delivery return history exists; preserve it'; end if;
    select col_description('cashbook_cash_entries'::regclass,attnum) into strict previous from pg_attribute where attrelid='cashbook_cash_entries'::regclass and attname='delivery_sales_return_id';
    execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
    execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
  end $$;
  drop trigger delivery_refund_cash_guard on cashbook_cash_entries;drop trigger delivery_refund_cash_pair on cashbook_cash_entries;
  drop view delivery_refund_sources;drop table delivery_sales_return_disbursements,delivery_sales_return_lines;
  alter table cashbook_cash_entries drop column delivery_sales_return_id;drop table delivery_sales_returns;
  drop function guard_delivery_sales_append_only(),guard_delivery_sales_cash(),guard_delivery_disbursement(),assert_delivery_refund_pair();`.execute(db);
}
