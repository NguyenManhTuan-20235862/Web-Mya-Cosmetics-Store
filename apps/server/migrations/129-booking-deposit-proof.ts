import {sql,type Kysely} from 'kysely';
/** Extend current immutable receipt proof views, preserving their other sources
 * and dependencies. Allocation is bounded by the remaining real receipt, not
 * necessarily the entire receipt (approved partial fulfillment). */
export async function up(db:Kysely<unknown>){
 await sql`
  create table booking_view_revisions(name text primary key,definition text not null);
  do $$declare n text;prior text;revised text;begin
   foreach n in array array['sales_pos_refund_sources_base','delivery_refund_sources'] loop
    select pg_get_viewdef(n::regclass,true) into strict prior;
    insert into booking_view_revisions values(n,prior);
    revised:=replace(prior,'e.booking_id = b.id','e.booking_id in (select id from booking_source_ids(b.id))');
    if revised=prior then raise exception 'Booking receipt linkage view mismatch: %',n;end if;
    prior:=revised;
    revised:=replace(prior,'a.amount_vnd = (e.amount_vnd +','a.amount_vnd <= (e.amount_vnd +');
    if revised=prior then raise exception 'Booking receipt amount view mismatch: %',n;end if;
    execute format('create or replace view %I as %s',n,revised);
   end loop;
   select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) into strict prior;
   insert into booking_view_revisions values('capture_print_snapshot',prior);
   revised:=replace(prior,$old$select coalesce(sum(amount_vnd),0) into paid from cashbook_cash_entries where booking_id=source;$old$,$new$select coalesce(sum(amount_vnd),0) into paid from cashbook_cash_entries where booking_id in (select id from booking_source_ids(source)) and booking_effective_id(booking_id)=source;$new$);
   if revised=prior then raise exception 'Booking print receipt lineage mismatch';end if;
   prior:=revised;
   revised:=replace(prior,$old$select b.code,b.created_by,b.created_at,b.customer_snapshot,$old$,$new$select b.code,b.created_by,b.booked_at as created_at,b.customer_snapshot,$new$);
   if revised=prior then raise exception 'Booking print date mismatch';end if;
   revised:=replace(revised,$old$when 'COMPLETED' then 'Đã lập hóa đơn' else 'Đã hủy'$old$,$new$when 'COMPLETED' then 'Đã lập hóa đơn' when 'MERGED' then 'Đã gộp' when 'FINISHED' then 'Đã kết thúc' else 'Đã hủy'$new$);
   execute revised;
  end$$;
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`
  lock table bookings,booking_merge_sources in access exclusive mode;
  do $$declare r record;begin
   if exists(select 1 from booking_merge_sources) or exists(select 1 from bookings where finished_at is not null) then raise exception 'Booking allocation history exists; preserve it';end if;
   for r in select * from booking_view_revisions loop if r.name='capture_print_snapshot' then execute r.definition;else execute format('create or replace view %I as %s',r.name,r.definition);end if;end loop;
  end$$;
  drop table booking_view_revisions;
 `.execute(db);
}
