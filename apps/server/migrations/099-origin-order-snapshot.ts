import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){await sql`
 alter table origin_order_mappings add column input_hash text not null check(input_hash ~ '^[a-f0-9]{64}$'),
 add column receiver_snapshot jsonb not null, add column warehouse_id uuid not null references warehouses(id),
 add column subtotal_vnd numeric(18,0) not null check(subtotal_vnd>=0), add column discount_vnd numeric(18,0) not null check(discount_vnd between 0 and subtotal_vnd),
 add column shipping_fee_vnd numeric(18,0) not null check(shipping_fee_vnd>=0), add column prepaid_vnd numeric(18,0) not null check(prepaid_vnd=0),
 add column total_vnd numeric(18,0) not null check(total_vnd=subtotal_vnd-discount_vnd+shipping_fee_vnd),
 add column coupon_code text, add column warnings jsonb not null, add column accepted_response jsonb;
 alter table bookings drop constraint bookings_origin_order_code_key;
 alter table delivery_invoices alter column customer_id drop not null;
 create function origin_walkin_delivery_guard() returns trigger language plpgsql as $$begin
 if new.customer_id is null and not exists(select 1 from origin_order_mappings m join bookings b on b.id=m.booking_id where b.id=new.booking_id and b.customer_id is null) then raise exception 'Walk-in delivery requires verified Origin booking'; end if;
 return new; end$$;
 create trigger origin_walkin_delivery before insert or update on delivery_invoices for each row execute function origin_walkin_delivery_guard();
 create function origin_order_mapping_guard() returns trigger language plpgsql as $$begin
 if tg_op='DELETE' then raise exception 'Origin mapping immutable'; end if;
 if (to_jsonb(new)-'accepted_response') is distinct from (to_jsonb(old)-'accepted_response') or old.accepted_response is not null then raise exception 'Origin mapping immutable'; end if;
 return new; end$$;
 create trigger origin_order_mapping_immutable before update or delete on origin_order_mappings for each row execute function origin_order_mapping_guard();
 create function origin_order_projection(p_booking_id uuid) returns jsonb language sql stable as $$
 select jsonb_build_object('storeBookingId',b.id,'bookingCode',b.code,'originOrderId',m.origin_order_id,
 'webStatus',case when b.status='CANCELLED' then 'CANCELLED' when b.status='OPEN' then 'PENDING_CONFIRMATION'
 when exists(select 1 from delivery_sales_returns r where r.shipment_id=s.id) or s.state in ('RETURN_PENDING','RETURNING','RETURN_RETRY','RETURNED') then 'RETURNED'
 when s.state='DELIVERED' then 'DELIVERED' when s.picked_up_at is not null then 'SHIPPING' else 'PREPARING' end,
 'subtotalVnd',m.subtotal_vnd::text,'discountVnd',m.discount_vnd::text,'shippingFeeVnd',m.shipping_fee_vnd::text,'prepaidVnd',m.prepaid_vnd::text,'totalVnd',m.total_vnd::text,
 'invoiceId',i.id,'shipmentId',s.id,'canCancel',b.status='OPEN' and m.prepaid_vnd=0 and not exists(select 1 from delivery_invoices h where h.booking_id=b.id),
 'couponRestorable',b.status='CANCELLED' and not exists(select 1 from delivery_invoices h where h.booking_id=b.id))
 from origin_order_mappings m join bookings b on b.id=m.booking_id left join delivery_invoices i on i.id=b.completed_delivery_invoice_id left join shipments s on s.invoice_id=i.id where b.id=p_booking_id
 $$;
 `.execute(db);}
export async function down(db:Kysely<unknown>){await sql`
 do $$begin if exists(select 1 from origin_order_mappings) then raise exception 'Cannot discard Origin order history'; end if; end$$;
 drop function origin_order_projection(uuid);drop trigger origin_walkin_delivery on delivery_invoices;drop function origin_walkin_delivery_guard();
 drop trigger origin_order_mapping_immutable on origin_order_mappings;drop function origin_order_mapping_guard();
 alter table delivery_invoices alter column customer_id set not null;alter table bookings add constraint bookings_origin_order_code_key unique(origin_order_code);
 alter table origin_order_mappings drop column input_hash,drop column receiver_snapshot,drop column warehouse_id,drop column subtotal_vnd,drop column discount_vnd,drop column shipping_fee_vnd,drop column prepaid_vnd,drop column total_vnd,drop column coupon_code,drop column warnings,drop column accepted_response;
 `.execute(db);}
