import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){await sql`
 create view origin_catalog_facts as
 with demand as (select l.product_id,sum(l.quantity_base::numeric) quantity from booking_lines l join bookings b on b.id=l.booking_id and b.status='OPEN' group by l.product_id),
 facts as (select p.id,p.sku,p.name,p.sale_price_vnd,u.name base_unit_name,p.category_id,c.name category_name,p.brand_id,br.name brand_name,
   p.active and coalesce(pu.active and pu.direct_sale and pu.factor=1,false) and p.sale_price_vnd is not null and u.id is not null eligible,
   case when w.id is not null and b.product_id is not null then greatest(0,b.on_hand::numeric-coalesce(d.quantity,0)) end available_base,
   s.low_stock_threshold
 from products p cross join origin_integration_settings s left join warehouses w on w.id=s.warehouse_id and w.active
 left join stock_balances b on b.warehouse_id=w.id and b.product_id=p.id left join demand d on d.product_id=p.id
 left join product_units pu on pu.product_id=p.id and pu.unit_id=p.base_unit_id left join units u on u.id=p.base_unit_id
 left join categories c on c.id=p.category_id left join brands br on br.id=p.brand_id)
 select id,sku,eligible,available_base,sale_price_vnd,case when available_base is null then 'unknown' when available_base=0 then 'out' when available_base<=low_stock_threshold then 'low' else 'in' end stock_status,
 case when eligible then jsonb_build_object('storeProductId',id,'sku',sku,'name',name,'baseUnitName',base_unit_name,'categoryId',category_id,'categoryName',category_name,'brandId',brand_id,'brandName',brand_name,'salePriceVnd',sale_price_vnd::text,'stockStatus',case when available_base is null then 'unknown' when available_base=0 then 'out' when available_base<=low_stock_threshold then 'low' else 'in' end,'active',true,'images','[]'::jsonb)
 else jsonb_build_object('storeProductId',id,'sku',sku,'active',false,'deletedAt',to_char(statement_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) end projection from facts;
 create function origin_catalog_projection(p_product_id uuid) returns jsonb language sql volatile as $$ select projection from origin_catalog_facts where id=p_product_id $$;
 create table origin_catalog_snapshots(id uuid primary key default gen_random_uuid(),client_id uuid not null references origin_integration_clients(id),settings_version bigint not null,watermark bigint not null,expires_at timestamptz not null,created_at timestamptz not null default clock_timestamp());
 create index origin_catalog_snapshot_expiry on origin_catalog_snapshots(expires_at);
 create table origin_catalog_snapshot_items(snapshot_id uuid not null references origin_catalog_snapshots(id) on delete cascade,product_id uuid not null,projection jsonb not null,primary key(snapshot_id,product_id));
 create table origin_read_cursors(token uuid primary key default gen_random_uuid(),client_id uuid not null references origin_integration_clients(id),kind text not null check(kind in ('snapshot','catalog','events')),settings_version bigint not null,position bigint not null check(position>=0),upper_bound bigint check(upper_bound>=position),snapshot_id uuid references origin_catalog_snapshots(id) on delete cascade,last_id uuid,page_limit integer not null check(page_limit between 1 and 500),expires_at timestamptz not null,
 check((kind='snapshot')=(snapshot_id is not null)),unique nulls not distinct(client_id,kind,settings_version,position,upper_bound,snapshot_id,last_id,page_limit));
 create index origin_read_cursor_expiry on origin_read_cursors(expires_at);
 `.execute(db);}
export async function down(db:Kysely<unknown>){await sql`drop table origin_read_cursors,origin_catalog_snapshot_items,origin_catalog_snapshots;drop function origin_catalog_projection(uuid);drop view origin_catalog_facts`.execute(db);}
