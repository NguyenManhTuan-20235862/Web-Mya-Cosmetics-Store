import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    create table customer_debt_receipts (
      id uuid primary key default gen_random_uuid(), customer_id uuid not null references customers(id),
      account_id uuid not null references cashbook_cash_accounts(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),
      actor_id uuid not null references users(id), posted_at timestamptz not null,
      reason text not null check(btrim(reason)<>''), unique(id,account_id,amount_vnd)
    );
    create table customer_debt_allocations (
      id uuid primary key default gen_random_uuid(), receipt_id uuid not null references customer_debt_receipts(id),
      invoice_id uuid not null references sales_pos_receivables(invoice_id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),
      actor_id uuid not null references users(id), posted_at timestamptz not null
    );
    create index customer_debt_receipts_customer on customer_debt_receipts(customer_id,posted_at,id);
    create index customer_debt_allocations_receipt on customer_debt_allocations(receipt_id);
    create index customer_debt_allocations_invoice on customer_debt_allocations(invoice_id);
    create table customer_debt_opening_balances (
      customer_id uuid primary key references customers(id), amount_vnd numeric(18,0) not null check(amount_vnd>=0),
      source_reference text not null check(btrim(source_reference)<>''), as_of timestamptz not null,
      imported_by uuid not null references users(id), imported_at timestamptz not null default now()
    );
    create table customer_debt_adjustments (
      id uuid primary key default gen_random_uuid(), customer_id uuid not null references customers(id),
      amount_vnd numeric(18,0) not null check(amount_vnd<>0), reason text not null check(btrim(reason)<>''),
      actor_id uuid not null references users(id), posted_at timestamptz not null
    );
    alter table cashbook_cash_entries add column customer_debt_receipt_id uuid unique,
      add constraint cashbook_customer_debt_receipt_fk foreign key(customer_debt_receipt_id,account_id,amount_vnd)
        references customer_debt_receipts(id,account_id,amount_vnd);
    do $$ declare previous text; begin
      select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint
        where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
        ((customer_debt_receipt_id is null and (%s)) or
        (customer_debt_receipt_id is not null and entry_kind is not null and entry_kind=''CUSTOMER_DEBT_RECEIPT'' and amount_vnd>0
          and num_nonnulls(invoice_id,return_id,purchase_receipt_id,transfer_id,reverses_id,booking_id,refunds_id,delivery_cod_id,supplier_debt_operation_id)=0
          and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))',previous);
      execute format('comment on column cashbook_cash_entries.customer_debt_receipt_id is %L',previous);
    end $$;
    create view customer_pos_debt_remaining as
      select d.invoice_id,d.customer_id,d.posted_at,d.amount_vnd
        - coalesce((select sum(p.debt_offset_vnd) from sales_pos_returns r
          join sales_pos_return_postings p on p.return_id=r.id where r.invoice_id=d.invoice_id),0)
        - coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.invoice_id=d.invoice_id),0) as remaining_vnd
      from sales_pos_receivables d;
    -- A real row-version write prevents stale aggregate snapshots at repeatable-read isolation.
    create table customer_debt_write_locks (
      source_type text not null check(source_type in ('RECEIPT','INVOICE')), source_id uuid not null,
      epoch boolean not null default false, primary key(source_type,source_id)
    );
    create function customer_debt_lock(source text,target uuid) returns void language sql as $$
      insert into customer_debt_write_locks(source_type,source_id) values(source,target)
      on conflict(source_type,source_id) do update set epoch=not customer_debt_write_locks.epoch
    $$;
    create function customer_debt_guard_allocation() returns trigger language plpgsql as $$
      declare receipt customer_debt_receipts%rowtype; debt sales_pos_receivables%rowtype; available numeric;
      begin
        select * into strict receipt from customer_debt_receipts where id=new.receipt_id for update;
        perform 1 from sales_pos_invoices where id=new.invoice_id for update;
        perform customer_debt_lock('RECEIPT',new.receipt_id);
        perform customer_debt_lock('INVOICE',new.invoice_id);
        select * into strict debt from sales_pos_receivables where invoice_id=new.invoice_id;
        if receipt.customer_id<>debt.customer_id then raise exception 'Customer debt allocation customer mismatch' using errcode='23514'; end if;
        select receipt.amount_vnd-coalesce(sum(amount_vnd),0) into available from customer_debt_allocations where receipt_id=receipt.id;
        if new.amount_vnd>available then raise exception 'Customer debt allocation exceeds receipt' using errcode='23514'; end if;
        select remaining_vnd into strict available from customer_pos_debt_remaining where invoice_id=new.invoice_id;
        if new.amount_vnd>available or exists(select 1 from sales_pos_returns r where r.invoice_id=new.invoice_id and
          not exists(select 1 from sales_pos_return_postings p where p.return_id=r.id)) then
          raise exception 'Customer debt allocation exceeds verified invoice debt' using errcode='23514';
        end if;
        return new;
      end $$;
    create trigger customer_debt_allocation_cap before insert on customer_debt_allocations
      for each row execute function customer_debt_guard_allocation();
    create function customer_debt_guard_return() returns trigger language plpgsql as $$
      declare target uuid; available numeric;
      begin
        select invoice_id into strict target from sales_pos_returns where id=new.return_id;
        perform 1 from sales_pos_invoices where id=target for update;
        perform customer_debt_lock('INVOICE',target);
        select remaining_vnd into available from customer_pos_debt_remaining where invoice_id=target;
        if new.debt_offset_vnd>coalesce(available,0) then
          raise exception 'Return exceeds remaining customer debt' using errcode='23514'; end if;
        return new;
      end $$;
    create trigger customer_debt_return_cap before insert on sales_pos_return_postings
      for each row execute function customer_debt_guard_return();
    create function customer_debt_immutable() returns trigger language plpgsql as $$
      begin raise exception 'Posted customer debt history is immutable' using errcode='23514'; end $$;
    create trigger customer_debt_original_immutable before update or delete on sales_pos_receivables
      for each row execute function customer_debt_immutable();
    create trigger customer_debt_return_immutable before update or delete on sales_pos_return_postings
      for each row execute function customer_debt_immutable();
    create trigger customer_debt_receipts_immutable before update or delete on customer_debt_receipts
      for each row execute function customer_debt_immutable();
    create trigger customer_debt_allocations_immutable before update or delete on customer_debt_allocations
      for each row execute function customer_debt_immutable();
    create trigger customer_debt_openings_immutable before update or delete on customer_debt_opening_balances
      for each row execute function customer_debt_immutable();
    create trigger customer_debt_adjustments_immutable before update or delete on customer_debt_adjustments
      for each row execute function customer_debt_immutable();
    create function customer_debt_receipt_link() returns trigger language plpgsql as $$
      begin
        if not exists(select 1 from cashbook_cash_entries where customer_debt_receipt_id=new.id) then
          raise exception 'Customer debt receipt requires matching cashbook entry' using errcode='23514';
        end if;
        return null;
      end $$;
    create constraint trigger customer_debt_receipt_required after insert on customer_debt_receipts
      deferrable initially deferred for each row execute function customer_debt_receipt_link();
    create trigger customer_debt_cash_entry_immutable before update or delete on cashbook_cash_entries
      for each row when(old.customer_debt_receipt_id is not null) execute function customer_debt_immutable();
  `.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`
    lock table customer_debt_receipts,customer_debt_allocations,customer_debt_opening_balances,customer_debt_adjustments,cashbook_cash_entries in access exclusive mode;
    do $$ declare previous text; begin
      if exists(select 1 from customer_debt_receipts) or exists(select 1 from customer_debt_opening_balances)
        or exists(select 1 from customer_debt_adjustments) then raise exception 'Customer debt history exists; use forward repair'; end if;
      select col_description('cashbook_cash_entries'::regclass,attnum) into strict previous from pg_attribute
        where attrelid='cashbook_cash_entries'::regclass and attname='customer_debt_receipt_id';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
    end $$;
    drop trigger customer_debt_original_immutable on sales_pos_receivables;
    drop trigger customer_debt_return_immutable on sales_pos_return_postings;
    drop trigger customer_debt_return_cap on sales_pos_return_postings;
    drop trigger customer_debt_cash_entry_immutable on cashbook_cash_entries;
    drop view customer_pos_debt_remaining;
    alter table cashbook_cash_entries drop column customer_debt_receipt_id;
    drop table customer_debt_allocations,customer_debt_receipts,customer_debt_opening_balances,customer_debt_adjustments;
    drop function customer_debt_guard_allocation(),customer_debt_guard_return(),customer_debt_immutable(),customer_debt_receipt_link(),customer_debt_lock(text,uuid);
    drop table customer_debt_write_locks;
  `.execute(db);
}
