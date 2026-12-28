import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table sales_pos_return_postings add column exchange_credit_vnd numeric(18,0) not null default 0 check(exchange_credit_vnd>=0);
    alter table sales_pos_return_lines add column sellable boolean not null default true;
    alter table delivery_sales_return_lines add column sellable boolean not null default true;
    alter table delivery_sales_returns add column exchange_credit_vnd numeric(18,0) not null default 0 check(exchange_credit_vnd>=0);
    do $$ declare chk text; begin
      select conname into strict chk from pg_constraint where conrelid='delivery_sales_returns'::regclass and contype='c' and pg_get_expr(conbin,conrelid) like '%return_value_vnd = (debt_offset_vnd + refund_due_vnd)%';
      execute format('alter table delivery_sales_returns drop constraint %I',chk);
      execute format('comment on column delivery_sales_returns.exchange_credit_vnd is %L',chk);
    end $$;
    alter table delivery_sales_returns add constraint delivery_sales_return_balance check(return_value_vnd=debt_offset_vnd+refund_due_vnd+exchange_credit_vnd);
    create table sales_exchanges(
      id uuid primary key,actor_id uuid not null references users(id),request_id uuid not null,input_hash text not null,
      pos_return_id uuid unique references sales_pos_return_postings(return_id),
      delivery_return_id uuid unique references delivery_sales_returns(id),
      new_invoice_id uuid not null unique references sales_pos_invoices(id),credit_vnd numeric(18,0) not null check(credit_vnd>=0),
      posted_at timestamptz not null,result jsonb not null,
      check(num_nonnulls(pos_return_id,delivery_return_id)=1),unique(actor_id,request_id)
    );
    create table sales_exchange_credit_sources(
      exchange_id uuid not null references sales_exchanges(id),receipt_id uuid not null references cashbook_cash_entries(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),primary key(exchange_id,receipt_id)
    );
    create index sales_exchange_credit_receipt on sales_exchange_credit_sources(receipt_id);
    create table sales_exchange_refunds(
      voucher_id uuid primary key references cashbook_cash_entries(id),exchange_id uuid not null unique references sales_exchanges(id),
      actor_id uuid not null references users(id),request_id uuid not null,input_hash text not null,unique(actor_id,request_id)
    );
    create table sales_exchange_refund_sources(
      voucher_id uuid not null references sales_exchange_refunds(voucher_id),receipt_id uuid not null references cashbook_cash_entries(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),primary key(voucher_id,receipt_id)
    );
    create index sales_exchange_refund_source_receipt on sales_exchange_refund_sources(receipt_id);
    alter view sales_pos_refund_sources rename to sales_pos_refund_sources_base;
    create view sales_pos_refund_sources as select * from sales_pos_refund_sources_base
      union all select x.new_invoice_id,c.receipt_id,e.account_id,c.amount_vnd,'EXCHANGE'
      from sales_exchanges x join sales_exchange_credit_sources c on c.exchange_id=x.id join cashbook_cash_entries e on e.id=c.receipt_id
      where e.amount_vnd>0 and not exists(select 1 from cashbook_cash_entries rev where rev.reverses_id=e.id);
    -- Each source document owns only the amount allocated to it. Outgoing credit
    -- consumes that allocation rather than inventing a receipt. Actual refunds consume it too.
    create view sales_exchange_sources_used as
      select 'POS'::text kind,r.invoice_id source_id,c.receipt_id,c.amount_vnd
        from sales_exchange_credit_sources c join sales_exchanges x on x.id=c.exchange_id join sales_pos_returns r on r.id=x.pos_return_id
      union all select 'DELIVERY',r.shipment_id,c.receipt_id,c.amount_vnd
        from sales_exchange_credit_sources c join sales_exchanges x on x.id=c.exchange_id join delivery_sales_returns r on r.id=x.delivery_return_id
      union all select 'POS',r.invoice_id,c.receipt_id,c.amount_vnd
        from sales_exchange_refund_sources c join sales_exchange_refunds p on p.voucher_id=c.voucher_id join sales_exchanges x on x.id=p.exchange_id join sales_pos_returns r on r.id=x.pos_return_id
      union all select 'DELIVERY',r.shipment_id,c.receipt_id,c.amount_vnd
        from sales_exchange_refund_sources c join sales_exchange_refunds p on p.voucher_id=c.voucher_id join sales_exchanges x on x.id=p.exchange_id join delivery_sales_returns r on r.id=x.delivery_return_id;
    create view sales_exchange_refunds_verified as
      select f.voucher_id,x.pos_return_id,x.delivery_return_id,e.amount_vnd
      from sales_exchange_refunds f join sales_exchanges x on x.id=f.exchange_id join cashbook_cash_entries e on e.id=f.voucher_id
      left join sales_pos_returns p on p.id=x.pos_return_id left join delivery_sales_returns d on d.id=x.delivery_return_id
      where e.amount_vnd<0 and (e.return_id is not distinct from x.pos_return_id) and (e.delivery_sales_return_id is not distinct from x.delivery_return_id)
        and not exists(select 1 from cashbook_cash_entries rev where rev.reverses_id=e.id)
        and -e.amount_vnd=coalesce((select refund_due_vnd from sales_pos_return_postings where return_id=p.id),d.refund_due_vnd)
        and -e.amount_vnd=(select sum(a.amount_vnd) from sales_exchange_refund_sources a where a.voucher_id=f.voucher_id)
        and not exists(select 1 from sales_exchange_refund_sources a where a.voucher_id=f.voucher_id and not (
          (p.id is not null and exists(select 1 from sales_pos_refund_sources s where s.invoice_id=p.invoice_id and s.receipt_id=a.receipt_id and s.amount_vnd>=a.amount_vnd))
          or (d.id is not null and exists(select 1 from delivery_refund_sources s where s.shipment_id=d.shipment_id and s.receipt_id=a.receipt_id and s.amount_vnd>=a.amount_vnd))));
    create function guard_exchange_immutable() returns trigger language plpgsql as $$ begin
      raise exception 'Exchange history is immutable' using errcode='23514'; end $$;
    create trigger exchange_immutable before update or delete on sales_exchanges for each row execute function guard_exchange_immutable();
    create trigger exchange_credit_immutable before update or delete on sales_exchange_credit_sources for each row execute function guard_exchange_immutable();
    create trigger exchange_refund_immutable before update or delete on sales_exchange_refunds for each row execute function guard_exchange_immutable();
    create trigger exchange_refund_sources_immutable before update or delete on sales_exchange_refund_sources for each row execute function guard_exchange_immutable();
    create function assert_exchange_credit() returns trigger language plpgsql as $$ begin
      if new.credit_vnd<>coalesce((select sum(amount_vnd) from sales_exchange_credit_sources where exchange_id=new.id),0)
        or not exists(select 1 from sales_pos_invoices i where i.id=new.new_invoice_id
          and i.total_vnd=new.credit_vnd+coalesce((select sum(e.amount_vnd) from cashbook_cash_entries e where e.invoice_id=i.id and e.amount_vnd>0),0)
          and not exists(select 1 from sales_pos_receivables d where d.invoice_id=i.id)
          and not exists(select 1 from bookings b where b.completed_invoice_id=i.id))
        or (new.pos_return_id is not null and not exists(select 1 from sales_pos_returns r join sales_pos_invoices o on o.id=r.invoice_id
          join sales_pos_invoices n on n.id=new.new_invoice_id and n.customer_id is not distinct from o.customer_id and n.warehouse_id=o.warehouse_id where r.id=new.pos_return_id))
        or (new.delivery_return_id is not null and not exists(select 1 from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices o on o.id=s.invoice_id
          join sales_pos_invoices n on n.id=new.new_invoice_id and n.customer_id is not distinct from o.customer_id and n.warehouse_id=o.warehouse_id where r.id=new.delivery_return_id))
        or (new.pos_return_id is not null and not exists(select 1 from sales_pos_return_postings p join sales_pos_returns r on r.id=p.return_id where p.return_id=new.pos_return_id and p.exchange_credit_vnd=new.credit_vnd and r.refund_vnd=p.debt_offset_vnd+p.refund_due_vnd+p.exchange_credit_vnd))
        or (new.delivery_return_id is not null and not exists(select 1 from delivery_sales_returns r where r.id=new.delivery_return_id and r.exchange_credit_vnd=new.credit_vnd))
      then raise exception 'Exchange credit must match the return and verified source allocations' using errcode='23514'; end if;
      return null; end $$;
    create constraint trigger exchange_credit_pair after insert on sales_exchanges deferrable initially deferred for each row execute function assert_exchange_credit();
    create function assert_exchange_refund() returns trigger language plpgsql as $$ begin
      if not exists(select 1 from sales_exchange_refunds_verified where voucher_id=new.voucher_id)
        then raise exception 'Exchange refund must match verified source allocations' using errcode='23514'; end if;
      return null; end $$;
    create constraint trigger exchange_refund_pair after insert on sales_exchange_refunds deferrable initially deferred for each row execute function assert_exchange_refund();
    create function assert_exchange_source_cap() returns trigger language plpgsql as $$
      declare parent sales_exchanges%rowtype; src_id uuid; src_kind text; allowed numeric; used numeric; paid numeric;
      begin
        if tg_table_name='sales_exchange_credit_sources' then
          select * into strict parent from sales_exchanges where id=new.exchange_id;
        else
          select x.* into strict parent from sales_exchanges x join sales_exchange_refunds r on r.exchange_id=x.id where r.voucher_id=new.voucher_id;
        end if;
        if parent.pos_return_id is not null then
          src_kind:='POS';
          select invoice_id into strict src_id from sales_pos_returns where id=parent.pos_return_id;
          perform 1 from sales_pos_invoices where id=src_id for update;
          select amount_vnd into allowed from sales_pos_refund_sources where invoice_id=src_id and receipt_id=new.receipt_id;
          select coalesce(-sum(v.amount_vnd),0) into paid from sales_pos_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id join sales_pos_returns r on r.id=d.return_id where r.invoice_id=src_id and d.receipt_id=new.receipt_id;
        else
          src_kind:='DELIVERY';
          select shipment_id into strict src_id from delivery_sales_returns where id=parent.delivery_return_id;
          perform 1 from shipments where id=src_id for update;
          select amount_vnd into allowed from delivery_refund_sources where shipment_id=src_id and receipt_id=new.receipt_id;
          select coalesce(-sum(v.amount_vnd),0) into paid from delivery_sales_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id join delivery_sales_returns r on r.id=d.return_id where r.shipment_id=src_id and d.receipt_id=new.receipt_id;
        end if;
        select coalesce(sum(u.amount_vnd),0) into used from sales_exchange_sources_used u where u.kind=src_kind and u.source_id=src_id and u.receipt_id=new.receipt_id;
        if allowed is null or used+paid>allowed
          then raise exception 'Exchange payment allocation exceeds verified receipt' using errcode='23514'; end if;
        if tg_table_name='sales_exchange_credit_sources' then
          if parent.credit_vnd<>(select sum(amount_vnd) from sales_exchange_credit_sources where exchange_id=parent.id)
          then raise exception 'Exchange credit allocations must match recorded credit' using errcode='23514'; end if;
        else
          if not exists(select 1 from sales_exchange_refunds_verified where voucher_id=new.voucher_id)
          then raise exception 'Exchange refund allocations must match verified voucher' using errcode='23514'; end if;
        end if;
        return null;
      end $$;
    create constraint trigger exchange_credit_sources_cap after insert on sales_exchange_credit_sources deferrable initially deferred for each row execute function assert_exchange_source_cap();
    create constraint trigger exchange_refund_sources_cap after insert on sales_exchange_refund_sources deferrable initially deferred for each row execute function assert_exchange_source_cap();
    create function guard_exchange_followup_disbursement() returns trigger language plpgsql as $$
      declare src_id uuid; src_kind text; allowed numeric; used numeric; paid numeric; leg numeric;
      begin
        if new.receipt_id is null then return new; end if;
        if tg_table_name='sales_pos_return_disbursements' then
          src_kind:='POS';
          select invoice_id into strict src_id from sales_pos_returns where id=new.return_id;
          if not exists(select 1 from sales_exchanges where new_invoice_id=src_id)
            and not exists(select 1 from sales_exchange_sources_used u where u.kind=src_kind and u.source_id=src_id and u.receipt_id=new.receipt_id)
          then return new; end if;
          perform 1 from sales_pos_invoices where id=src_id for update;
          select amount_vnd into allowed from sales_pos_refund_sources where invoice_id=src_id and receipt_id=new.receipt_id;
          select coalesce(-sum(v.amount_vnd),0) into paid from sales_pos_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id join sales_pos_returns r on r.id=d.return_id where r.invoice_id=src_id and d.receipt_id=new.receipt_id;
        else
          src_kind:='DELIVERY';
          select shipment_id into strict src_id from delivery_sales_returns where id=new.return_id;
          if not exists(select 1 from sales_exchange_sources_used u where u.kind=src_kind and u.source_id=src_id and u.receipt_id=new.receipt_id)
          then return new; end if;
          perform 1 from shipments where id=src_id for update;
          select amount_vnd into allowed from delivery_refund_sources where shipment_id=src_id and receipt_id=new.receipt_id;
          select coalesce(-sum(v.amount_vnd),0) into paid from delivery_sales_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id join delivery_sales_returns r on r.id=d.return_id where r.shipment_id=src_id and d.receipt_id=new.receipt_id;
        end if;
        select -amount_vnd into strict leg from cashbook_cash_entries where id=new.voucher_id;
        select coalesce(sum(u.amount_vnd),0) into used from sales_exchange_sources_used u where u.kind=src_kind and u.source_id=src_id and u.receipt_id=new.receipt_id;
        if allowed is null or leg<=0 or used+paid+leg>allowed then
          raise exception 'Refund exceeds exchange payment lineage' using errcode='23514'; end if;
        return new;
      end $$;
    create trigger exchange_pos_followup_cap before insert on sales_pos_return_disbursements for each row execute function guard_exchange_followup_disbursement();
    create trigger exchange_delivery_followup_cap before insert on delivery_sales_return_disbursements for each row execute function guard_exchange_followup_disbursement();
    create function guard_exchange_money_immutable() returns trigger language plpgsql as $$ begin
      if exists(select 1 from sales_exchange_credit_sources where receipt_id=old.id)
        or exists(select 1 from sales_exchange_refund_sources where receipt_id=old.id)
        or exists(select 1 from sales_exchange_refunds where voucher_id=old.id)
      then raise exception 'Exchange receipt/refund history is immutable' using errcode='23514'; end if;
      if tg_op='DELETE' then return old; end if; return new; end $$;
    create trigger exchange_money_immutable before update or delete on cashbook_cash_entries for each row execute function guard_exchange_money_immutable();
    create function guard_exchange_receipt_reversal() returns trigger language plpgsql as $$ begin
      if new.reverses_id is not null and (exists(select 1 from sales_exchange_credit_sources where receipt_id=new.reverses_id)
        or exists(select 1 from sales_exchange_refund_sources where receipt_id=new.reverses_id)
        or exists(select 1 from sales_exchange_refunds where voucher_id=new.reverses_id))
      then raise exception 'Receipt allocated to exchange or exchange refund cannot be reversed' using errcode='23514'; end if;
      return new; end $$;
    create trigger exchange_receipt_reversal_guard before insert or update on cashbook_cash_entries for each row execute function guard_exchange_receipt_reversal();
    -- Preserve the original single-source proof. Exchange refunds have explicit
    -- multi-receipt allocations and are still one cash voucher.
    do $$ declare previous text;begin
      select pg_get_functiondef('assert_delivery_refund_pair()'::regprocedure) into strict previous;
      execute format('comment on view sales_exchange_refunds_verified is %L',previous);
    end $$;
    create or replace function assert_delivery_refund_pair() returns trigger language plpgsql as $$ begin
      if new.delivery_sales_return_id is not null and not exists(select 1 from delivery_sales_return_disbursements d where d.voucher_id=new.id and d.return_id=new.delivery_sales_return_id)
        and not exists(select 1 from sales_exchange_refunds_verified x where x.voucher_id=new.id and x.delivery_return_id=new.delivery_sales_return_id)
      then raise exception 'Delivery refund requires verified disbursement' using errcode='23514'; end if; return new; end $$;
  `.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`
    lock table sales_exchanges,sales_pos_return_lines,delivery_sales_return_lines in access exclusive mode;
    do $$ begin
      if exists(select 1 from sales_exchanges) or exists(select 1 from sales_pos_return_lines where not sellable) or exists(select 1 from delivery_sales_return_lines where not sellable)
      then raise exception 'Stage 174 history exists; preserve it'; end if;
    end $$;
    do $$ begin execute obj_description('sales_exchange_refunds_verified'::regclass,'pg_class');end $$;
    drop trigger exchange_receipt_reversal_guard on cashbook_cash_entries;drop trigger exchange_money_immutable on cashbook_cash_entries;
    drop trigger exchange_pos_followup_cap on sales_pos_return_disbursements;drop trigger exchange_delivery_followup_cap on delivery_sales_return_disbursements;
    drop view sales_exchange_refunds_verified,sales_exchange_sources_used,sales_pos_refund_sources;
    alter view sales_pos_refund_sources_base rename to sales_pos_refund_sources;
    drop table sales_exchange_refund_sources,sales_exchange_refunds,sales_exchange_credit_sources,sales_exchanges;
    drop function guard_exchange_immutable(),assert_exchange_credit(),assert_exchange_refund(),assert_exchange_source_cap(),guard_exchange_followup_disbursement(),guard_exchange_money_immutable(),guard_exchange_receipt_reversal();
    alter table delivery_sales_returns drop constraint delivery_sales_return_balance;
    do $$ declare chk text;begin
      select col_description('delivery_sales_returns'::regclass,attnum) into strict chk from pg_attribute where attrelid='delivery_sales_returns'::regclass and attname='exchange_credit_vnd';
      execute format('alter table delivery_sales_returns add constraint %I check(return_value_vnd=debt_offset_vnd+refund_due_vnd)',chk);
    end $$;
    alter table delivery_sales_returns drop column exchange_credit_vnd;
    alter table sales_pos_return_postings drop column exchange_credit_vnd;
    alter table sales_pos_return_lines drop column sellable;
    alter table delivery_sales_return_lines drop column sellable;
  `.execute(db);
}
