import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
  await sql`
    alter table bookings drop constraint bookings_status_check,
      add constraint bookings_status_check check(status in ('DRAFT','OPEN','CANCELLED','COMPLETED','MERGED','FINISHED')),
      add column finished_at timestamptz,add column finished_by uuid references users(id),add column finish_reason text,
      add constraint booking_finished_proof check((finished_at is null and finished_by is null and finish_reason is null and status<>'FINISHED') or
       (finished_at is not null and finished_by is not null and finish_reason is not null and length(btrim(finish_reason))>0 and status in ('FINISHED','COMPLETED')));
    create table booking_merge_sources(source_id uuid primary key references bookings(id),target_id uuid not null references bookings(id),actor_id uuid not null references users(id),merged_at timestamptz not null,check(source_id<>target_id));
    create index booking_merge_target on booking_merge_sources(target_id);
    create table booking_merge_line_sources(new_line_id uuid primary key references booking_lines(id),original_line_id uuid not null unique references booking_lines(id));
    create table booking_finish_requests(booking_id uuid not null references bookings(id),actor_id uuid not null references users(id),request_id uuid not null,input_hash text not null,result jsonb not null,primary key(actor_id,request_id));
    create function booking_effective_id(source uuid) returns uuid language sql stable as $$
      with recursive ancestry(id,visited) as (select source,array[source] union all select m.target_id,a.visited||m.target_id from ancestry a join booking_merge_sources m on m.source_id=a.id where not m.target_id=any(a.visited))
      select id from ancestry order by cardinality(visited) desc limit 1
    $$;
    create function booking_source_ids(target uuid) returns table(id uuid) language sql stable as $$
      with recursive ancestors(id) as (select target union select m.source_id from ancestors a join booking_merge_sources m on m.target_id=a.id) select id from ancestors
    $$;
    create function guard_booking_merge_history() returns trigger language plpgsql as $$begin raise exception 'Booking merge history is immutable' using errcode='23514';end$$;
    create trigger booking_merge_immutable before update or delete on booking_merge_sources for each row execute function guard_booking_merge_history();
    create trigger booking_merge_line_immutable before update or delete on booking_merge_line_sources for each row execute function guard_booking_merge_history();
    create function guard_booking_merge_source() returns trigger language plpgsql as $$declare src bookings%rowtype;target bookings%rowtype;begin
      select * into strict src from bookings where id=new.source_id for update;select * into strict target from bookings where id=new.target_id for update;
      if src.status<>'MERGED' or target.status<>'OPEN' or src.customer_id is null or src.customer_id is distinct from target.customer_id or src.origin_order_code is not null or target.origin_order_code is not null or booking_effective_id(new.target_id)=new.source_id then raise exception 'Invalid booking merge lineage' using errcode='23514';end if;return new;end$$;
    create trigger booking_merge_scope before insert on booking_merge_sources for each row execute function guard_booking_merge_source();
    alter table cashbook_cash_entries add constraint cashbook_receipt_account_identity unique(id,account_id);
    do $$declare n text;begin select conname into strict n from pg_constraint where conrelid='cashbook_deposit_allocations'::regclass and confrelid='cashbook_cash_entries'::regclass and contype='f';execute format('alter table cashbook_deposit_allocations drop constraint %I',n);end$$;
    alter table cashbook_deposit_allocations
      add constraint booking_deposit_receipt_account foreign key(receipt_id,account_id) references cashbook_cash_entries(id,account_id);
    do $$declare n text;begin select conname into strict n from pg_constraint where conrelid='cashbook_delivery_deposit_allocations'::regclass and confrelid='cashbook_cash_entries'::regclass and contype='f';execute format('alter table cashbook_delivery_deposit_allocations drop constraint %I',n);end$$;
    alter table cashbook_delivery_deposit_allocations
      add constraint delivery_deposit_receipt_account foreign key(receipt_id,account_id) references cashbook_cash_entries(id,account_id);
    create function guard_flexible_booking_customer() returns trigger language plpgsql as $$begin
      if new.customer_id is distinct from old.customer_id or new.customer_snapshot is distinct from old.customer_snapshot then
        if exists(select 1 from booking_merge_sources where target_id=old.id or source_id=old.id) then raise exception 'Merged booking customer is immutable' using errcode='23514';end if;
      end if;return new;end$$;
    create trigger booking_merge_customer_guard before update on bookings for each row execute function guard_flexible_booking_customer();
    create function guard_merged_booking_pricing() returns trigger language plpgsql as $body$begin
      if old.status='MERGED' and new.status<>'MERGED' then raise exception 'Merged source cannot be re-opened' using errcode='23514';end if;
      if exists(select 1 from booking_merge_sources where source_id=old.id or target_id=old.id) and
        (new.pricing_snapshot is distinct from old.pricing_snapshot or new.price_list_id is distinct from old.price_list_id or new.price_list_name is distinct from old.price_list_name) then
        raise exception 'Merged booking pricing is immutable' using errcode='23514';end if;return new;end$body$;
    create trigger booking_merge_pricing_guard before update on bookings for each row execute function guard_merged_booking_pricing();
    create function guard_merged_booking_line() returns trigger language plpgsql as $body$begin
      if exists(select 1 from booking_merge_line_sources where new_line_id=old.id or original_line_id=old.id) and
        (new.id,new.booking_id,new.product_id,new.unit_id,new.position,new.quantity,new.unit_factor,new.unit_price_vnd,new.net_vnd) is distinct from
        (old.id,old.booking_id,old.product_id,old.unit_id,old.position,old.quantity,old.unit_factor,old.unit_price_vnd,old.net_vnd) then raise exception 'Merged line pricing is immutable' using errcode='23514';end if;
      return new;end$body$;
    create trigger booking_merge_line_pricing_guard before update on booking_lines for each row execute function guard_merged_booking_line();
    create function guard_flexible_deposit_refund() returns trigger language plpgsql as $$declare receipt cashbook_cash_entries%rowtype;remaining numeric;begin
      if new.entry_kind is distinct from 'DEPOSIT_REFUND' then return new;end if;
      select * into strict receipt from cashbook_cash_entries where id=new.refunds_id for update;
      select receipt.amount_vnd+coalesce((select sum(amount_vnd) from cashbook_cash_entries where refunds_id=receipt.id),0)
        -coalesce((select sum(amount_vnd) from cashbook_deposit_allocations where receipt_id=receipt.id),0)
        -coalesce((select sum(amount_vnd) from cashbook_delivery_deposit_allocations where receipt_id=receipt.id and released_at is null),0) into remaining;
      if receipt.entry_kind<>'DEPOSIT' or receipt.booking_id<>new.booking_id or receipt.account_id<>new.account_id or -new.amount_vnd>remaining then raise exception 'Deposit refund exceeds remaining genuine receipt' using errcode='23514';end if;return new;end$$;
    create trigger booking_deposit_refund_cap before insert on cashbook_cash_entries for each row execute function guard_flexible_deposit_refund();
    create function guard_flexible_booking_allocation() returns trigger language plpgsql as $$declare receipt cashbook_cash_entries%rowtype;allocated numeric;begin
      if tg_op='UPDATE' then return new;end if;
      select * into strict receipt from cashbook_cash_entries where id=new.receipt_id for update;
      select coalesce((select sum(amount_vnd) from cashbook_deposit_allocations where receipt_id=receipt.id),0)+coalesce((select sum(amount_vnd) from cashbook_delivery_deposit_allocations where receipt_id=receipt.id and released_at is null),0) into allocated;
      if receipt.entry_kind<>'DEPOSIT' or receipt.account_id<>new.account_id or booking_effective_id(receipt.booking_id)<>new.booking_id or
        allocated+new.amount_vnd>receipt.amount_vnd+coalesce((select sum(amount_vnd) from cashbook_cash_entries where refunds_id=receipt.id),0) then raise exception 'Invalid booking deposit allocation' using errcode='23514';end if;return new;end$$;
    create trigger flexible_pos_deposit before insert on cashbook_deposit_allocations for each row execute function guard_flexible_booking_allocation();
    create trigger flexible_delivery_deposit before insert on cashbook_delivery_deposit_allocations for each row execute function guard_flexible_booking_allocation();
  `.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`
    lock table bookings,booking_merge_sources,booking_merge_line_sources,booking_finish_requests,cashbook_deposit_allocations,cashbook_delivery_deposit_allocations in access exclusive mode;
    do $$begin if exists(select 1 from booking_merge_sources) or exists(select 1 from booking_finish_requests) or exists(select 1 from bookings where finished_at is not null)
      then raise exception 'Booking merge/finish history exists; preserve it';end if;end$$;
    drop trigger booking_merge_line_pricing_guard on booking_lines;drop function guard_merged_booking_line();drop trigger booking_merge_pricing_guard on bookings;drop function guard_merged_booking_pricing();
    drop trigger booking_deposit_refund_cap on cashbook_cash_entries;drop function guard_flexible_deposit_refund();drop trigger booking_merge_customer_guard on bookings;drop function guard_flexible_booking_customer();
    drop trigger flexible_pos_deposit on cashbook_deposit_allocations;drop trigger flexible_delivery_deposit on cashbook_delivery_deposit_allocations;drop function guard_flexible_booking_allocation();
    alter table cashbook_deposit_allocations drop constraint booking_deposit_receipt_account,add constraint cashbook_deposit_allocations_receipt_id_booking_id_account_id_fkey foreign key(receipt_id,booking_id,account_id) references cashbook_cash_entries(id,booking_id,account_id);
    alter table cashbook_delivery_deposit_allocations drop constraint delivery_deposit_receipt_account,add constraint cashbook_delivery_deposit_allocations_receipt_id_booking_id_ac_fkey foreign key(receipt_id,booking_id,account_id) references cashbook_cash_entries(id,booking_id,account_id);
    alter table cashbook_cash_entries drop constraint cashbook_receipt_account_identity;
    drop table booking_finish_requests,booking_merge_line_sources,booking_merge_sources;
    drop function guard_booking_merge_source();drop function guard_booking_merge_history();drop function booking_source_ids(uuid);drop function booking_effective_id(uuid);
    alter table bookings drop constraint booking_finished_proof,drop column finished_at,drop column finished_by,drop column finish_reason,drop constraint bookings_status_check,add constraint bookings_status_check check(status in ('DRAFT','OPEN','CANCELLED','COMPLETED'));
  `.execute(db);
}
