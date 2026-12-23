import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
 create table origin_dirty_aggregates (
   transaction_id bigint not null, aggregate_kind text not null check(aggregate_kind in ('catalog','order')),
   aggregate_id uuid not null, reason text not null, old_sku text,
   primary key(transaction_id,aggregate_kind,aggregate_id)
 );
 create function origin_mark_dirty(k text,i uuid,r text,sku text default null) returns void language plpgsql as $$
 begin
   if i is null then return; end if;
   if k='catalog' and not exists(select 1 from origin_integration_settings where singleton and (warehouse_id is not null or enabled)) then return; end if;
   if k='order' and not exists(select 1 from origin_order_mappings where booking_id=i) then return; end if;
   insert into origin_dirty_aggregates values(txid_current(),k,i,r,sku)
   on conflict(transaction_id,aggregate_kind,aggregate_id) do update set
    reason=case when origin_dirty_aggregates.reason='PRICE_CHANGED' and excluded.reason='SELLABILITY_CHANGED' then 'PRICE_CHANGED' else excluded.reason end,old_sku=coalesce(excluded.old_sku,origin_dirty_aggregates.old_sku);
 end $$;
 create function origin_dirty_booking(i uuid,r text,dirty_demand boolean) returns void language plpgsql as $$
 declare p uuid;
 begin
   if dirty_demand then
     for p in select distinct product_id from booking_lines where booking_id=i order by product_id loop
       perform origin_mark_dirty('catalog',p,'BOOKING_DEMAND_CHANGED');
     end loop;
   end if;
   perform origin_mark_dirty('order',i,r);
 end $$;
 create function origin_flush_dirty() returns void language plpgsql as $$
 declare d record; p jsonb; v bigint; client uuid; event_type text; event_reason text; at_time timestamptz;
 begin
   -- The dirty set is transaction-private; ordered version-row writes serialize
   -- competing projections of the same aggregate, not unrelated business writes.
   for d in select * from origin_dirty_aggregates where transaction_id=txid_current() order by aggregate_kind,aggregate_id loop
     client=null;event_reason=d.reason;at_time=clock_timestamp();
     if d.aggregate_kind='order' then
       select client_id into client from origin_order_mappings where booking_id=d.aggregate_id;
       if client is null then continue; end if;
     end if;
     insert into origin_aggregate_versions(aggregate_kind,aggregate_id,version)
       values(d.aggregate_kind,d.aggregate_id,1)
       on conflict(aggregate_kind,aggregate_id) do update set version=origin_aggregate_versions.version+1
       returning version into v;
     -- Read AFTER version row lock, including all final writes of this transaction.
     if d.aggregate_kind='catalog' then
       p=origin_catalog_projection(d.aggregate_id);
       if p is null then
         if d.old_sku is null then raise exception 'Origin tombstone source missing' using errcode='23514'; end if;
         p=jsonb_build_object('storeProductId',d.aggregate_id,'sku',d.old_sku,'active',false,'deletedAt',to_char(at_time at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
       end if;
       if p->>'storeProductId' is distinct from d.aggregate_id::text then raise exception 'Origin catalog identity mismatch' using errcode='23514'; end if;
       if p->'active'='true'::jsonb then
         event_type='catalog.changed';
         if p - array['storeProductId','sku','name','baseUnitName','categoryId','categoryName','brandId','brandName','salePriceVnd','stockStatus','active','images'] <> '{}'::jsonb then raise exception 'Origin catalog projection not safe' using errcode='23514'; end if;
       else
         event_type='catalog.tombstone';event_reason='SELLABILITY_CHANGED';
         if p - array['storeProductId','sku','active','deletedAt'] <> '{}'::jsonb then raise exception 'Origin tombstone projection not safe' using errcode='23514'; end if;
       end if;
     else
       p=origin_order_projection(d.aggregate_id);
       event_type='order.changed';
       if p is null or p->>'storeBookingId' is distinct from d.aggregate_id::text or
          jsonb_typeof(p->'couponRestorable') is distinct from 'boolean' or p - array['storeBookingId','bookingCode','originOrderId','webStatus','subtotalVnd','discountVnd','shippingFeeVnd','prepaidVnd','totalVnd','canCancel','invoiceId','shipmentId','couponRestorable'] <> '{}'::jsonb then
         raise exception 'Origin order projection not safe' using errcode='23514';
       end if;
     end if;
     insert into origin_outbox(aggregate_kind,aggregate_id,version,event_type,client_id,reason,projection,occurred_at)
       values(d.aggregate_kind,d.aggregate_id,v,event_type,client,event_reason,p||jsonb_build_object('version',v::text),at_time);
   end loop;
   delete from origin_dirty_aggregates where transaction_id=txid_current();
 end $$;
 create function origin_deferred_flush() returns trigger language plpgsql as $$ begin perform origin_flush_dirty();return null; end $$;
 create constraint trigger origin_flush_at_commit after insert on origin_dirty_aggregates deferrable initially deferred for each row execute function origin_deferred_flush();
 create function origin_product_dirty() returns trigger language plpgsql as $$
 begin
   if tg_op='DELETE' then perform origin_mark_dirty('catalog',old.id,'SELLABILITY_CHANGED',old.sku); return old; end if;
   if tg_op='INSERT' then perform origin_mark_dirty('catalog',new.id,'SELLABILITY_CHANGED',new.sku); return new; end if;
   if (new.sku,new.name,new.active,new.sale_price_vnd,new.base_unit_id,new.min_stock,new.category_id,new.brand_id) is distinct from
      (old.sku,old.name,old.active,old.sale_price_vnd,old.base_unit_id,old.min_stock,old.category_id,old.brand_id) then
      perform origin_mark_dirty('catalog',new.id,case when new.sale_price_vnd is distinct from old.sale_price_vnd then 'PRICE_CHANGED' else 'SELLABILITY_CHANGED' end,new.sku);
   end if;
   return new;
 end $$;
 create trigger origin_product_changes after insert or update or delete on products for each row execute function origin_product_dirty();
 create function origin_unit_dirty() returns trigger language plpgsql as $$
 declare i uuid; u uuid;
 begin
   if tg_op='DELETE' then i=old.product_id;u=old.unit_id; else i=new.product_id;u=new.unit_id; end if;
   if tg_op='UPDATE' and (new.active,new.direct_sale,new.factor,new.sale_price_vnd) is not distinct from (old.active,old.direct_sale,old.factor,old.sale_price_vnd) then return new; end if;
   if exists(select 1 from products where id=i and base_unit_id=u) then perform origin_mark_dirty('catalog',i,'SELLABILITY_CHANGED'); end if;
   return null;
 end $$;
 create trigger origin_unit_changes after insert or update or delete on product_units for each row execute function origin_unit_dirty();
 create function origin_balance_dirty() returns trigger language plpgsql as $$
 declare i uuid; w uuid;
 begin
   if tg_op='DELETE' then i=old.product_id;w=old.warehouse_id;
   elsif tg_op='INSERT' then i=new.product_id;w=new.warehouse_id;
   else
     if new.on_hand is not distinct from old.on_hand then return new; end if;
     i=new.product_id;w=new.warehouse_id;
   end if;
   if exists(select 1 from origin_integration_settings where singleton and warehouse_id=w) then perform origin_mark_dirty('catalog',i,'STOCK_POSTED'); end if;
   return null;
 end $$;
 create trigger origin_balance_changes after insert or update or delete on stock_balances for each row execute function origin_balance_dirty();
 create function origin_master_dirty() returns trigger language plpgsql as $$
 declare i uuid;
 begin
   if new.name is not distinct from old.name then return new; end if;
   for i in select id from products where case tg_table_name when 'categories' then category_id=new.id when 'brands' then brand_id=new.id else base_unit_id=new.id end order by id loop
      perform origin_mark_dirty('catalog',i,'SELLABILITY_CHANGED');
   end loop;
   return new;
 end $$;
 create trigger origin_category_changes after update of name on categories for each row execute function origin_master_dirty();
 create trigger origin_brand_changes after update of name on brands for each row execute function origin_master_dirty();
 create trigger origin_master_unit_changes after update of name on units for each row execute function origin_master_dirty();
 -- Configuration changes invalidate cursor revision and require a full snapshot,
 -- not an unbounded synchronous event fanout.
 create or replace function origin_settings_version() returns trigger language plpgsql as $$
 begin
   if (new.warehouse_id,new.low_stock_threshold,new.enabled) is distinct from (old.warehouse_id,old.low_stock_threshold,old.enabled)
      or new.version=old.version+1 then new.version=old.version+1;
   else new.version=old.version;end if;
   return new;
 end $$;
 create function origin_warehouse_dirty() returns trigger language plpgsql as $$
 begin
   if new.active is distinct from old.active then
     update origin_integration_settings set version=version+1 where singleton and warehouse_id=new.id;
   end if;
   return new;
 end $$;
 create trigger origin_warehouse_changes after update of active on warehouses for each row execute function origin_warehouse_dirty();
 create function origin_booking_dirty() returns trigger language plpgsql as $$
 begin
   if tg_op='INSERT' then perform origin_dirty_booking(new.id,'BOOKING_CREATED',new.status='OPEN');return new;end if;
   if new.version is distinct from old.version or new.status is distinct from old.status then
     perform origin_dirty_booking(new.id,case new.status when 'CANCELLED' then 'BOOKING_CANCELLED' when 'COMPLETED' then 'INVOICE_CREATED' else case when old.status='COMPLETED' then 'BOOKING_REOPENED' else 'BOOKING_CREATED' end end,
       (new.status='OPEN') is distinct from (old.status='OPEN'));
   end if;
   return new;
 end $$;
 create trigger origin_booking_changes after insert or update on bookings for each row execute function origin_booking_dirty();
 create function origin_booking_line_dirty() returns trigger language plpgsql as $$
 begin
   if tg_op<>'INSERT' and exists(select 1 from bookings where id=old.booking_id and status='OPEN') then perform origin_mark_dirty('catalog',old.product_id,'BOOKING_DEMAND_CHANGED');end if;
   if tg_op<>'DELETE' and exists(select 1 from bookings where id=new.booking_id and status='OPEN') then perform origin_mark_dirty('catalog',new.product_id,'BOOKING_DEMAND_CHANGED');end if;
   return null;
 end $$;
 create trigger origin_booking_line_changes after insert or update or delete on booking_lines for each row execute function origin_booking_line_dirty();
 create function origin_mapping_dirty() returns trigger language plpgsql as $$ begin perform origin_dirty_booking(new.booking_id,'BOOKING_CREATED',true);return new;end $$;
 create trigger origin_mapping_changes after insert on origin_order_mappings for each row execute function origin_mapping_dirty();
 create function origin_delivery_dirty() returns trigger language plpgsql as $$
 declare b uuid;
 begin
  if tg_table_name='delivery_invoices' then
    if tg_op='UPDATE' and new.status is not distinct from old.status then return new; end if;
    b=new.booking_id;
    perform origin_mark_dirty('order',b,case when new.status='CANCELLED' then 'INVOICE_CANCELLED' else 'INVOICE_CREATED' end);
  elsif tg_table_name='shipments' then
    if tg_op='UPDATE' and new.state is not distinct from old.state then return new; end if;
    select booking_id into b from delivery_invoices where id=new.invoice_id;
    perform origin_mark_dirty('order',b,case when new.state='CANCELLED' then 'INVOICE_CANCELLED' else 'SHIPMENT_CHANGED' end);
  else
    select i.booking_id into b from shipments h join delivery_invoices i on i.id=h.invoice_id where h.id=new.shipment_id;
    perform origin_mark_dirty('order',b,'SALES_RETURN_POSTED');
  end if;
  return new;
 end $$;
 create trigger origin_delivery_changes after insert or update on delivery_invoices for each row execute function origin_delivery_dirty();
 create trigger origin_shipment_changes after insert or update on shipments for each row execute function origin_delivery_dirty();
 create trigger origin_shipment_return_changes after insert on shipment_returns for each row execute function origin_delivery_dirty();
 create trigger origin_sales_return_changes after insert on delivery_sales_returns for each row execute function origin_delivery_dirty();
 create function origin_pos_return_dirty() returns trigger language plpgsql as $$
 declare b uuid;begin select id into b from bookings where completed_invoice_id=new.invoice_id;perform origin_mark_dirty('order',b,'SALES_RETURN_POSTED');return new;end $$;
 create trigger origin_pos_return_changes after insert on sales_pos_returns for each row execute function origin_pos_return_dirty();
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`
 do $$ begin if exists(select 1 from origin_outbox) or exists(select 1 from origin_aggregate_versions) then raise exception 'Origin event history exists; preserve transactional events'; end if; end $$;
 drop trigger origin_pos_return_changes on sales_pos_returns;
 drop trigger origin_sales_return_changes on delivery_sales_returns;
 drop trigger origin_shipment_return_changes on shipment_returns;
 drop trigger origin_shipment_changes on shipments;
 drop trigger origin_delivery_changes on delivery_invoices;
 drop trigger origin_mapping_changes on origin_order_mappings;
 drop trigger origin_booking_line_changes on booking_lines;
 drop trigger origin_booking_changes on bookings;
 drop trigger origin_warehouse_changes on warehouses;
 create or replace function origin_settings_version() returns trigger language plpgsql as $$
 begin
   if (new.warehouse_id,new.low_stock_threshold,new.enabled) is distinct from (old.warehouse_id,old.low_stock_threshold,old.enabled) then new.version=old.version+1;
   else new.version=old.version;end if;
   return new;
 end $$;
 drop trigger origin_master_unit_changes on units;
 drop trigger origin_brand_changes on brands;
 drop trigger origin_category_changes on categories;
 drop trigger origin_balance_changes on stock_balances;
 drop trigger origin_unit_changes on product_units;
 drop trigger origin_product_changes on products;
 drop table origin_dirty_aggregates;
 drop function origin_pos_return_dirty(),origin_delivery_dirty(),origin_mapping_dirty(),origin_booking_line_dirty(),origin_booking_dirty(),origin_warehouse_dirty(),origin_master_dirty(),origin_balance_dirty(),origin_unit_dirty(),origin_product_dirty(),origin_deferred_flush(),origin_flush_dirty(),origin_dirty_booking(uuid,text,boolean),origin_mark_dirty(text,uuid,text,text);
 `.execute(db);
}
