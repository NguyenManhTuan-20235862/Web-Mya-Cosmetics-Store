import {sql,type Kysely,type RawBuilder} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {hasPermission,type Access} from '../identity/permissions.js';
import {estimateStockout,completedForecastWindow} from './product-forecast.js';
import type {ForecastWindow,ForecastDayRange} from './product-forecast.js';

// The coverage is a checked, externally attested interval, never inferred from oldest/newest rows.
// Recognition uses document events and exact physical base-unit movements. Unverified rows taint the SKU,
// rather than silently counting them as zero. A carrier return represented by 086 is read only once.
export function forecastSources(window:ForecastWindow) {
  const {startsAt,endsBefore}=window;
  const within=(at:RawBuilder<unknown>)=>sql`${at}>=${startsAt} and ${at}<${endsBefore}`;
  return sql`
    forecast_warehouse as (select id from warehouses where active),
    forecast_coverage as (
      select c.warehouse_id from forecast_source_coverage c join forecast_warehouse w on w.id=c.warehouse_id
      where c.sales_from<=${startsAt} and c.sales_until>=${endsBefore} and c.returns_from<=${startsAt} and c.returns_until>=${endsBefore}
    ),
    forecast_events as (
      select l.product_id,l.quantity_base::bigint as units,exists(select 1 from stock_movements m
        where m.document_type='POS_INVOICE' and m.kind='POS_SALE' and m.document_id=i.id and m.line_id=l.id and m.product_id=l.product_id
          and m.warehouse_id=i.warehouse_id and m.delta=-l.quantity_base) as verified
      from forecast_coverage c join sales_pos_invoices i on i.warehouse_id=c.warehouse_id join sales_pos_invoice_lines l on l.invoice_id=i.id
      where ${within(sql`i.completed_at`)}
      union all select l.product_id,-rline.quantity_base::bigint,exists(select 1 from stock_movements m
        where m.document_type='SALES_RETURN' and m.kind='SALES_RETURN' and m.document_id=r.id and m.line_id=rline.id and m.product_id=l.product_id
          and m.warehouse_id=i.warehouse_id and m.delta=rline.quantity_base and m.source_movement_id=rline.source_movement_id
          and exists(select 1 from stock_movements original where original.id=rline.source_movement_id and original.document_type='POS_INVOICE' and original.kind='POS_SALE'
            and original.document_id=i.id and original.line_id=l.id and original.warehouse_id=i.warehouse_id and original.product_id=l.product_id and original.delta=-l.quantity_base))
        and l.invoice_id=i.id and rline.quantity_base=rline.quantity::bigint*l.unit_factor
      from forecast_coverage c join sales_pos_invoices i on i.warehouse_id=c.warehouse_id join sales_pos_returns r on r.invoice_id=i.id
      join sales_pos_return_lines rline on rline.return_id=r.id join sales_pos_invoice_lines l on l.id=rline.invoice_line_id
      where ${within(sql`r.completed_at`)}
      -- A cross-invoice line corrupts both the referenced SKU and the possible original invoice SKUs.
      union all select bad.product_id,0::bigint,false
      from forecast_coverage c join sales_pos_invoices i on i.warehouse_id=c.warehouse_id join sales_pos_returns r on r.invoice_id=i.id
      join sales_pos_return_lines x on x.return_id=r.id join sales_pos_invoice_lines wrong on wrong.id=x.invoice_line_id and wrong.invoice_id<>i.id
      join sales_pos_invoice_lines original_line on original_line.invoice_id=i.id
      cross join lateral (values(original_line.product_id),(wrong.product_id)) bad(product_id) where ${within(sql`r.completed_at`)}
      union all select l.product_id,l.quantity_base::bigint,coalesce(e.event_count=1,false) and exists(select 1 from stock_movements m
        where m.document_type='SHIPMENT' and m.kind='PICKUP' and m.document_id=s.id and m.line_id=l.id and m.product_id=l.product_id
          and m.warehouse_id=i.warehouse_id and m.delta=-l.quantity_base)
      from forecast_coverage c join delivery_invoices i on i.warehouse_id=c.warehouse_id left join shipments s on s.invoice_id=i.id
      left join lateral (select count(*) as event_count,min(at) as at from shipment_events where shipment_id=s.id and to_state='DELIVERED') e on true
      join delivery_invoice_lines l on l.invoice_id=i.id
      where i.status='COMPLETED' and (e.event_count<>1 or e.at is null or ${within(sql`e.at`)})
      union all select l.product_id,-(x.good_quantity::bigint*l.factor),exists(select 1 from stock_movements m
        where m.document_type='SHIPMENT' and m.kind='DELIVERY_RETURN' and m.document_id=s.id and m.line_id=l.id and m.product_id=l.product_id
          and m.warehouse_id=i.warehouse_id and m.delta=x.good_quantity::bigint*l.factor and m.source_movement_id=x.source_movement_id
          and exists(select 1 from stock_movements original where original.id=x.source_movement_id and original.document_type='SHIPMENT' and original.kind='PICKUP'
            and original.document_id=s.id and original.line_id=l.id and original.warehouse_id=i.warehouse_id and original.product_id=l.product_id and original.delta=-l.quantity_base)) and l.invoice_id=i.id
      from forecast_coverage c join delivery_invoices i on i.warehouse_id=c.warehouse_id join shipments s on s.invoice_id=i.id
      join shipment_returns r on r.shipment_id=s.id join shipment_return_items x on x.shipment_id=s.id
      join delivery_invoice_lines l on l.id=x.invoice_line_id
      where ${within(sql`r.received_at`)} and x.good_quantity>0 and not exists(select 1 from delivery_sales_returns dr where dr.shipment_id=s.id and dr.kind='CARRIER_RETURN')
      union all select bad.product_id,0::bigint,false
      from forecast_coverage c join delivery_invoices i on i.warehouse_id=c.warehouse_id join shipments s on s.invoice_id=i.id
      join shipment_returns r on r.shipment_id=s.id join shipment_return_items x on x.shipment_id=s.id
      join delivery_invoice_lines wrong on wrong.id=x.invoice_line_id and wrong.invoice_id<>i.id join delivery_invoice_lines original_line on original_line.invoice_id=i.id
      cross join lateral (values(original_line.product_id),(wrong.product_id)) bad(product_id)
      where ${within(sql`r.received_at`)} and x.good_quantity>0
      union all select l.product_id,-x.quantity_base::bigint,exists(select 1 from stock_movements m
        where m.document_type='SHIPMENT' and m.kind='DELIVERY_RETURN' and m.document_id=case when r.kind='CARRIER_RETURN' then s.id else r.id end
          and m.line_id=case when r.kind='CARRIER_RETURN' then l.id else x.id end and m.product_id=l.product_id and m.warehouse_id=i.warehouse_id
          and m.delta=x.quantity_base and m.source_movement_id=x.source_movement_id
          and exists(select 1 from stock_movements original where original.id=x.source_movement_id and original.document_type='SHIPMENT' and original.kind='PICKUP'
            and original.document_id=s.id and original.line_id=l.id and original.warehouse_id=i.warehouse_id and original.product_id=l.product_id and original.delta=-l.quantity_base))
        and l.invoice_id=i.id and x.quantity_base=x.quantity::bigint*l.factor
      from forecast_coverage c join delivery_invoices i on i.warehouse_id=c.warehouse_id join shipments s on s.invoice_id=i.id
      join delivery_sales_returns r on r.shipment_id=s.id join delivery_sales_return_lines x on x.return_id=r.id
      join delivery_invoice_lines l on l.id=x.invoice_line_id where ${within(sql`r.posted_at`)}
      union all select bad.product_id,0::bigint,false
      from forecast_coverage c join delivery_invoices i on i.warehouse_id=c.warehouse_id join shipments s on s.invoice_id=i.id
      join delivery_sales_returns r on r.shipment_id=s.id join delivery_sales_return_lines x on x.return_id=r.id
      join delivery_invoice_lines wrong on wrong.id=x.invoice_line_id and wrong.invoice_id<>i.id join delivery_invoice_lines original_line on original_line.invoice_id=i.id
      cross join lateral (values(original_line.product_id),(wrong.product_id)) bad(product_id)
      where ${within(sql`r.posted_at`)}
    ), forecast_net as (select product_id,sum(units) as net,bool_and(verified) as verified from forecast_events group by product_id)`;
}

// SQL equivalent of estimateStockout, used before grouping and paginating. Integer arithmetic stays numeric.
export function forecastProjection(window:ForecastWindow) {
  return sql`, forecast_facts as (
    select m.*,case when m.raw_stock is null then 'stock-unavailable'
      when m.raw_stock<=0 then null when not exists(select 1 from forecast_coverage) or m.created_at>${window.startsAt} or not coalesce(n.verified,true) then 'history-incomplete'
      when coalesce(n.net,0)<=0 then 'no-net-sales' else null end as forecast_reason,
      case when m.raw_stock<=0 then 0::numeric
        when m.raw_stock>0 and exists(select 1 from forecast_coverage) and m.created_at<=${window.startsAt} and n.verified and n.net>0
        then ceil(m.raw_stock::numeric*30/n.net) end as forecast_days
    from matching m left join forecast_net n on n.product_id=m.id
  ), forecasted as (
    select f.*,case when forecast_days<=('9999-12-31'::date-${window.today}::date) then (${window.today}::date+forecast_days::int)::text end as forecast_date
    from forecast_facts f
  )`;
}
/** The estimate is only offered once the whole current window is attested; otherwise every stocked SKU is N/A. */
export async function forecastAvailable(db:Kysely<Schema>,asOf=new Date()) {
  const source=await sql<{ready:boolean}>`select to_regclass('forecast_source_coverage') is not null as ready`.execute(db);
  if(!source.rows[0]?.ready)return false;
  const {startsAt,endsBefore}=completedForecastWindow(asOf);
  const {rows:[row]}=await sql<{available:boolean}>`select exists(select 1 from forecast_source_coverage c join warehouses w on w.id=c.warehouse_id and w.active
    where c.sales_from<=${startsAt} and c.sales_until>=${endsBefore} and c.returns_from<=${startsAt} and c.returns_until>=${endsBefore}) as available`.execute(db);
  return row!.available;
}
export function forecastPredicate(range:ForecastDayRange|null) {
  return range?sql`forecast_date between ${range.from} and ${range.to}`:sql`true`;
}

export async function readProductForecast(db:Kysely<Schema>,id:string,actor:Access,asOf=new Date()) {
  const window=completedForecastWindow(asOf);
  const {rows:[row]}=await sql<{createdAt:Date;stock:string|null;net:string|null;covered:boolean;verified:boolean}>`
    with ${forecastSources(window)}
    select p.created_at as "createdAt",case when p.base_unit_id is not null then b.on_hand::text end as stock,coalesce(n.net,0)::text as net,
      exists(select 1 from forecast_coverage) as covered,coalesce(n.verified,true) as verified
    from products p left join stock_balances b on b.product_id=p.id and b.warehouse_id=(select id from forecast_warehouse)
    left join forecast_net n on n.product_id=p.id where p.id=${id} and (p.active or ${hasPermission(actor,'product.inactive.view')})`.execute(db);
  if(!row)throw new Problem(404,'PRODUCT_NOT_FOUND','Khong tim thay hang hoa.');
  const covered=row.covered&&row.verified?{startsAt:window.startsAt,endsBefore:window.endsBefore}:null;
  return estimateStockout({onHand:row.stock===null?null:BigInt(row.stock),netSales:row.net===null?null:BigInt(row.net),window,
    coverage:{skuCreatedAt:row.createdAt,sales:covered,returns:covered}});
}
