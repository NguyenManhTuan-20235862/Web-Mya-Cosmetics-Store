import {sql,type Kysely} from 'kysely';

// Reversing a receipt restores every allocation through one immutable source event.
// The original PT, receipt and allocation rows are never edited or removed.
export async function up(db:Kysely<unknown>){
  await sql`
    create table customer_debt_receipt_reversals (
      id uuid primary key default gen_random_uuid(), receipt_id uuid not null unique references customer_debt_receipts(id),
      actor_id uuid not null references users(id), posted_at timestamptz not null, reason text not null check(btrim(reason)<>'')
    );
    alter table cashbook_cash_entries add column customer_debt_reversal_id uuid unique references customer_debt_receipt_reversals(id);
    do $$ declare previous text; begin
      select pg_get_expr(conbin,conrelid) into strict previous from pg_constraint
      where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check
        ((customer_debt_reversal_id is null and (%s)) or
        (customer_debt_reversal_id is not null and entry_kind=''REVERSAL'' and amount_vnd<0 and reverses_id is not null
        and reverses_id<>id and btrim(coalesce(account_name_snapshot,''''))<>'''' and btrim(coalesce(note,''''))<>''''))',previous);
      execute format('comment on column cashbook_cash_entries.customer_debt_reversal_id is %L',previous);
      execute format('comment on column customer_debt_receipt_reversals.receipt_id is %L',pg_get_viewdef('customer_pos_debt_remaining'::regclass,true));
    end $$;
    create or replace view customer_pos_debt_remaining as
      select d.invoice_id,d.customer_id,d.posted_at,d.amount_vnd
        - coalesce((select sum(p.debt_offset_vnd) from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id where r.invoice_id=d.invoice_id),0)
        - coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.invoice_id=d.invoice_id
          and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0) as remaining_vnd
      from sales_pos_receivables d;
    create function guard_customer_debt_reversal() returns trigger language plpgsql as $$
      declare target record;
      begin
        perform 1 from customer_debt_receipts where id=new.receipt_id for update;
        perform customer_debt_lock('RECEIPT',new.receipt_id);
        for target in select distinct invoice_id from customer_debt_allocations where receipt_id=new.receipt_id order by invoice_id loop
          perform 1 from sales_pos_invoices where id=target.invoice_id for update;
          perform customer_debt_lock('INVOICE',target.invoice_id);
          if exists(select 1 from sales_pos_returns where invoice_id=target.invoice_id) then
            raise exception 'Customer debt reversal cannot invalidate a posted sales return' using errcode='23514';
          end if;
        end loop;
        return new;
      end $$;
    create trigger guard_customer_debt_reversal before insert on customer_debt_receipt_reversals
      for each row execute function guard_customer_debt_reversal();
    create trigger customer_debt_reversal_immutable before update or delete on customer_debt_receipt_reversals
      for each row execute function customer_debt_immutable();
    create function guard_reversed_customer_allocation() returns trigger language plpgsql as $$
      begin
        if exists(select 1 from customer_debt_receipt_reversals where receipt_id=new.receipt_id) then
          raise exception 'Customer receipt has been reversed' using errcode='23514';
        end if;
        return new;
      end $$;
    create trigger customer_debt_reversed_allocation before insert on customer_debt_allocations
      for each row execute function guard_reversed_customer_allocation();
    create function guard_customer_debt_reversal_cash() returns trigger language plpgsql as $$
      declare original cashbook_cash_entries%rowtype; reversal customer_debt_receipt_reversals%rowtype; receipt customer_debt_receipts%rowtype;
      begin
        if tg_op<>'INSERT' then
          if old.customer_debt_reversal_id is not null then raise exception 'Customer reversal cash voucher is immutable' using errcode='23514'; end if;
          if tg_op='DELETE' then return old; end if;
          if new.customer_debt_reversal_id is not null then raise exception 'Cannot attach customer reversal to existing voucher' using errcode='23514'; end if;
          if new.reverses_id is not null and exists(select 1 from cashbook_cash_entries e where e.id=new.reverses_id and e.customer_debt_receipt_id is not null)
            then raise exception 'Customer receipt requires linked reversal' using errcode='23514'; end if;
          return new;
        end if;
        if new.customer_debt_reversal_id is null then
          if new.reverses_id is not null and exists(select 1 from cashbook_cash_entries e where e.id=new.reverses_id and e.customer_debt_receipt_id is not null)
            then raise exception 'Customer receipt requires linked reversal' using errcode='23514'; end if;
          return new;
        end if;
        -- Refuse any other document source, including future source columns installed before migration 090.
        if exists(select 1 from jsonb_each(to_jsonb(new)) as x(key,value)
          where key like '%_id' and key not in ('account_id','reverses_id','customer_debt_reversal_id') and value<>'null'::jsonb)
          then raise exception 'Customer reversal has mixed source' using errcode='23514'; end if;
        select * into strict reversal from customer_debt_receipt_reversals where id=new.customer_debt_reversal_id;
        select * into strict receipt from customer_debt_receipts where id=reversal.receipt_id;
        select * into strict original from cashbook_cash_entries where customer_debt_receipt_id=receipt.id;
        if new.reverses_id is distinct from original.id or new.entry_kind is distinct from 'REVERSAL'
           or new.account_id<>receipt.account_id or new.amount_vnd<>-receipt.amount_vnd
           or new.created_by<>reversal.actor_id or new.posted_at<>reversal.posted_at
          then raise exception 'Customer debt and cash reversal source must match' using errcode='23514'; end if;
        return new;
      end $$;
    create trigger guard_customer_debt_reversal_cash before insert or update or delete on cashbook_cash_entries
      for each row execute function guard_customer_debt_reversal_cash();
    create function assert_customer_debt_reversal_cash() returns trigger language plpgsql as $$
      begin
        if not exists(select 1 from cashbook_cash_entries where customer_debt_reversal_id=new.id)
          then raise exception 'Customer reversal cash counterpart required' using errcode='23514'; end if;
        return null;
      end $$;
    create constraint trigger assert_customer_debt_reversal_cash after insert on customer_debt_receipt_reversals
      deferrable initially deferred for each row execute function assert_customer_debt_reversal_cash();
  `.execute(db);
}

export async function down(db:Kysely<unknown>){
  await sql`
    lock table customer_debt_receipt_reversals,cashbook_cash_entries in access exclusive mode;
    do $$ declare previous text; old_view text; begin
      if exists(select 1 from customer_debt_receipt_reversals) then raise exception 'Customer reversal history exists; use forward repair'; end if;
      select col_description('cashbook_cash_entries'::regclass,attnum) into strict previous from pg_attribute
      where attrelid='cashbook_cash_entries'::regclass and attname='customer_debt_reversal_id';
      select col_description('customer_debt_receipt_reversals'::regclass,attnum) into strict old_view from pg_attribute
      where attrelid='customer_debt_receipt_reversals'::regclass and attname='receipt_id';
      execute 'alter table cashbook_cash_entries drop constraint cashbook_cash_entries_source';
      execute format('alter table cashbook_cash_entries add constraint cashbook_cash_entries_source check (%s)',previous);
      execute 'create or replace view customer_pos_debt_remaining as '||old_view;
    end $$;
    drop trigger customer_debt_reversed_allocation on customer_debt_allocations;
    drop trigger guard_customer_debt_reversal_cash on cashbook_cash_entries;
    alter table cashbook_cash_entries drop column customer_debt_reversal_id;
    drop table customer_debt_receipt_reversals;
    drop function guard_customer_debt_reversal(),guard_reversed_customer_allocation(),guard_customer_debt_reversal_cash(),assert_customer_debt_reversal_cash();
  `.execute(db);
}
