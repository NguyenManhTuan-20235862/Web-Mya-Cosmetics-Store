import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table delivery_invoices add column prepaid_vnd numeric(18,0) not null default 0,
      add constraint delivery_prepaid_amount_check check(prepaid_vnd>=0 and prepaid_vnd+deposit_vnd<=total_vnd and cod_vnd<=total_vnd-deposit_vnd-prepaid_vnd);
    create table delivery_invoice_payments (
      id uuid primary key,invoice_id uuid not null references delivery_invoices(id),account_id uuid not null references cashbook_cash_accounts(id),
      method text not null check(method in ('CASH','BANK')),amount_vnd numeric(18,0) not null check(amount_vnd>0),
      actor_id uuid not null references users(id),posted_at timestamptz not null,
      unique(invoice_id,account_id),unique(invoice_id,method),unique(id,account_id));
    alter table cashbook_cash_entries add column delivery_invoice_payment_id uuid,
      add constraint cashbook_delivery_invoice_payment_fk foreign key(delivery_invoice_payment_id,account_id)
        references delivery_invoice_payments(id,account_id);
    create unique index cashbook_delivery_invoice_payment_legs on cashbook_cash_entries(delivery_invoice_payment_id,entry_kind)
      where delivery_invoice_payment_id is not null;
    -- Preserve the exact fully stacked constraint, including all preceding source types.
    do $$ declare previous text; other_links text; begin
      select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint
        where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
      select string_agg(quote_ident(attname),',' order by attnum) into strict other_links from pg_attribute
        where attrelid='cashbook_cash_entries'::regclass and attnum>0 and not attisdropped
          and right(attname,3)='_id' and attname not in ('account_id','delivery_invoice_payment_id');
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
        ((delivery_invoice_payment_id is null and (%s)) or
          (delivery_invoice_payment_id is not null and entry_kind is not null and num_nonnulls(%s)=0 and counterparty is null
           and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''
           and ((entry_kind=''DELIVERY_INVOICE_PAYMENT'' and amount_vnd>0) or (entry_kind=''DELIVERY_INVOICE_REFUND'' and amount_vnd<0))))',previous,other_links);
      execute format('comment on column cashbook_cash_entries.delivery_invoice_payment_id is %L',previous);
    end $$;
    create function delivery_invoice_payment_immutable() returns trigger language plpgsql as $$
      begin raise exception 'Posted delivery invoice payment history is immutable' using errcode='23514'; end $$;
    create trigger delivery_invoice_payment_immutable before update or delete on delivery_invoice_payments
      for each row execute function delivery_invoice_payment_immutable();
    create function delivery_invoice_payment_cash_guard() returns trigger language plpgsql as $$ begin
      if tg_op<>'INSERT' then
        if old.delivery_invoice_payment_id is not null then raise exception 'Posted delivery payment voucher is immutable' using errcode='23514'; end if;
        if tg_op='DELETE' then return old; end if;
        if new.delivery_invoice_payment_id is not null then raise exception 'Delivery payment cannot be attached to existing cash' using errcode='23514'; end if;
      end if;
      if new.reverses_id is not null and exists(select 1 from cashbook_cash_entries e where e.id=new.reverses_id and e.delivery_invoice_payment_id is not null) then
        raise exception 'Delivery payment refund is source-only' using errcode='23514'; end if;
      return new;
    end $$;
    create trigger delivery_invoice_payment_cash_immutable before insert or update or delete on cashbook_cash_entries
      for each row execute function delivery_invoice_payment_cash_guard();
    create trigger delivery_invoice_prepaid_immutable before update of prepaid_vnd on delivery_invoices
      for each row when(old.prepaid_vnd is distinct from new.prepaid_vnd) execute function delivery_invoice_payment_immutable();
    create function delivery_invoice_payment_proof() returns trigger language plpgsql as $$
      declare target uuid; invoice delivery_invoices%rowtype;
      begin
        if tg_table_name='delivery_invoices' then target=new.id;
        elsif tg_table_name='delivery_invoice_payments' then target=new.invoice_id;
        else select invoice_id into strict target from delivery_invoice_payments where id=new.delivery_invoice_payment_id; end if;
        select * into strict invoice from delivery_invoices where id=target;
        if invoice.prepaid_vnd<>coalesce((select sum(amount_vnd) from delivery_invoice_payments where invoice_id=target),0)
          or exists(select 1 from delivery_invoice_payments p where p.invoice_id=target and (
            p.actor_id<>invoice.created_by or p.posted_at<>invoice.created_at
            or not exists(select 1 from cashbook_cash_accounts a where a.id=p.account_id and a.kind=p.method and (a.kind='BANK' or a.warehouse_id=invoice.warehouse_id))
            or not exists(select 1 from cashbook_cash_entries e where e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT'
              and e.account_id=p.account_id and e.amount_vnd=p.amount_vnd and e.created_by=p.actor_id and e.posted_at=p.posted_at)
            or (invoice.status='CANCELLED') is distinct from exists(select 1 from cashbook_cash_entries e
              where e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_REFUND' and e.account_id=p.account_id and e.amount_vnd=-p.amount_vnd
                and exists(select 1 from shipments s join shipment_events x on x.shipment_id=s.id and x.to_state='CANCELLED'
                  where s.invoice_id=target and x.actor_id=e.created_by and x.at=e.posted_at))
            or exists(select 1 from cashbook_cash_entries e where e.delivery_invoice_payment_id=p.id
              and ((e.entry_kind='DELIVERY_INVOICE_REFUND' and (invoice.status<>'CANCELLED' or e.amount_vnd<>-p.amount_vnd))
                or (e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.amount_vnd<>p.amount_vnd))))) then
          raise exception 'Delivery invoice payment sources do not reconcile' using errcode='23514';
        end if;
        return null;
      end $$;
    create constraint trigger delivery_invoice_payment_proof after insert on delivery_invoice_payments
      deferrable initially deferred for each row execute function delivery_invoice_payment_proof();
    create constraint trigger delivery_invoice_payment_cash_proof after insert on cashbook_cash_entries
      deferrable initially deferred for each row when(new.delivery_invoice_payment_id is not null) execute function delivery_invoice_payment_proof();
    create constraint trigger delivery_invoice_prepaid_proof after insert or update of status on delivery_invoices
      deferrable initially deferred for each row execute function delivery_invoice_payment_proof();
    -- 086 may be absent on isolated feature tests; on the full stack extend its source view.
    do $$ declare previous text; begin
      if to_regclass('delivery_refund_sources') is not null then
        select pg_get_viewdef('delivery_refund_sources'::regclass,true) into strict previous;
        execute format('comment on table delivery_invoice_payments is %L',previous);
        execute 'create or replace view delivery_refund_sources as select * from ('||regexp_replace(previous,';[[:space:]]*$','')||') old_sources
          union all select s.id,e.id,e.account_id,p.amount_vnd,''PREPAYMENT''::text
          from delivery_invoice_payments p join delivery_invoices i on i.id=p.invoice_id and i.status<>''CANCELLED''
          join shipments s on s.invoice_id=i.id join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id
            and e.entry_kind=''DELIVERY_INVOICE_PAYMENT'' and e.amount_vnd=p.amount_vnd and e.account_id=p.account_id
          where not exists(select 1 from cashbook_cash_entries r where r.delivery_invoice_payment_id=p.id and r.entry_kind=''DELIVERY_INVOICE_REFUND'')';
      end if;
    end $$;
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table delivery_invoice_payments,delivery_invoices,cashbook_cash_entries in access exclusive mode;
    do $$ declare previous text; begin
      if exists(select 1 from delivery_invoice_payments) or exists(select 1 from delivery_invoices where prepaid_vnd<>0) then raise exception 'Posted delivery invoice payments exist; retain schema'; end if;
      select col_description('cashbook_cash_entries'::regclass,attnum) into strict previous from pg_attribute
        where attrelid='cashbook_cash_entries'::regclass and attname='delivery_invoice_payment_id';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
    end $$;
    do $$ declare previous text; begin
      select obj_description('delivery_invoice_payments'::regclass,'pg_class') into previous;
      if previous is not null then execute 'create or replace view delivery_refund_sources as '||previous; end if;
    end $$;
    drop trigger delivery_invoice_prepaid_proof on delivery_invoices;
    drop trigger delivery_invoice_payment_cash_proof on cashbook_cash_entries;
    drop trigger delivery_invoice_payment_proof on delivery_invoice_payments;
    drop trigger delivery_invoice_prepaid_immutable on delivery_invoices;
    drop trigger delivery_invoice_payment_cash_immutable on cashbook_cash_entries;
    drop trigger delivery_invoice_payment_immutable on delivery_invoice_payments;
    drop function delivery_invoice_payment_proof(),delivery_invoice_payment_immutable(),delivery_invoice_payment_cash_guard();
    alter table cashbook_cash_entries drop column delivery_invoice_payment_id;
    drop table delivery_invoice_payments;
    alter table delivery_invoices drop column prepaid_vnd;
  `.execute(db);
}
