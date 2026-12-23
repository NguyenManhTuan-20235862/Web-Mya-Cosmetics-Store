import {sql,type Kysely} from 'kysely';

// Hóa đơn đã hủy không còn chặn khách tự hủy (ADR 0016 mục 2). Lượt coupon vẫn chỉ trả khi đơn chưa từng có hóa đơn (DEC-INT-014).
const projection=(cancelBlockers:string)=>sql`
 create or replace function origin_order_projection(p_booking_id uuid) returns jsonb language sql stable as $$
 select jsonb_build_object('storeBookingId',b.id,'bookingCode',b.code,'originOrderId',m.origin_order_id,
 'webStatus',case when b.status='CANCELLED' then 'CANCELLED' when b.status='OPEN' then 'PENDING_CONFIRMATION'
 when exists(select 1 from delivery_sales_returns r where r.shipment_id=s.id) or s.state='RETURNED' then 'RETURNED'
 when s.state='DELIVERED' then 'DELIVERED' when s.picked_up_at is not null then 'SHIPPING' else 'PREPARING' end,
 'subtotalVnd',m.subtotal_vnd::text,'discountVnd',m.discount_vnd::text,'shippingFeeVnd',m.shipping_fee_vnd::text,'prepaidVnd',m.prepaid_vnd::text,'totalVnd',m.total_vnd::text,
 'invoiceId',i.id,'shipmentId',s.id,'canCancel',b.status='OPEN' and m.prepaid_vnd=0 and not exists(select 1 from delivery_invoices h where h.booking_id=b.id${sql.raw(cancelBlockers)}),
 'couponRestorable',b.status='CANCELLED' and not exists(select 1 from delivery_invoices h where h.booking_id=b.id))
 from origin_order_mappings m join bookings b on b.id=m.booking_id left join delivery_invoices i on i.id=b.completed_delivery_invoice_id left join shipments s on s.invoice_id=i.id where b.id=p_booking_id
 $$`;
// Biểu thức phải trùng từng chữ với canonicalPhoneSql để PostgreSQL dùng được chỉ mục.
const phone=(column:string)=>sql.raw(`(case when regexp_replace("${column}", '[ .()-]', '', 'g') ~ '^0[35789][0-9]{8}$' then '+84'||substr(regexp_replace("${column}", '[ .()-]', '', 'g'),2) else regexp_replace("${column}", '[ .()-]', '', 'g') end)`);
const itemGuard=(retained:string)=>sql`
 create or replace function guard_origin_reconciliation_item() returns trigger language plpgsql as $$
 declare run_kind text; bound int; captured timestamptz;
 begin
  if tg_op='UPDATE' then raise exception 'Origin reconciliation items are immutable'; end if;
  if tg_op='INSERT' then
   select kind,item_count into run_kind,bound from origin_reconciliation_runs where id=new.run_id;
   if new.ordinal>bound then raise exception 'Origin reconciliation manifest exceeds captured count'; end if;
   return new;
  end if;
  select kind,captured_at into run_kind,captured from origin_reconciliation_runs where id=old.run_id;
  if run_kind is not null${sql.raw(retained)} then raise exception 'Delete only by expiring a reconciliation snapshot'; end if;
  return old;
 end $$`;

export async function up(db:Kysely<unknown>){
 await projection(" and h.status<>'CANCELLED'").execute(db);
 await sql`alter table origin_rate_limits drop constraint origin_rate_limits_bucket_check;
  alter table origin_rate_limits add constraint origin_rate_limits_bucket_check check(bucket in ('catalog','checkout','orders','reconcile'))`.execute(db);
 await sql`create index customers_primary_phone_canonical on customers(${phone('primary_phone')})`.execute(db);
 await sql`create index customers_secondary_phone_canonical on customers(${phone('secondary_phone')})`.execute(db);
 await itemGuard(" and not (run_kind='NIGHTLY' and captured<now()-interval '30 days')").execute(db);
}
export async function down(db:Kysely<unknown>){
 await itemGuard('').execute(db);
 await sql`drop index customers_secondary_phone_canonical; drop index customers_primary_phone_canonical`.execute(db);
 await sql`delete from origin_rate_limits where bucket='checkout';
  alter table origin_rate_limits drop constraint origin_rate_limits_bucket_check;
  alter table origin_rate_limits add constraint origin_rate_limits_bucket_check check(bucket in ('catalog','orders','reconcile'))`.execute(db);
 await projection('').execute(db);
}
