import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';

/** Posted sale-date events shared by document and historical product profitability. */
export function salesEvents(lower:Date,upper:Date,returnsOnly:boolean=false){return sql`
  select i.id,i.code,i.completed_at at,'POS'::text kind,i.id invoice_id,null::uuid shipment_id,i.warehouse_id,i.customer_id,i.seller_id,i.seller_name,i.created_by actor_id,i.total_vnd amount,'invoice'::text source_kind,i.id source_id
  from sales_pos_invoices i where i.completed_at>=${lower} and i.completed_at<${upper} and not ${returnsOnly}
  union all select i.id,i.code,i.created_at,'DELIVERY',i.id,h.id,i.warehouse_id,i.customer_id,i.seller_id,i.seller_name,i.created_by,i.goods_vnd,'shipment',h.id
  from delivery_invoices i join shipments h on h.invoice_id=i.id where i.created_at>=${lower} and i.created_at<${upper} and i.status<>'CANCELLED' and not ${returnsOnly}
  union all select r.id,r.code,r.completed_at,'POS_RETURN',i.id,null::uuid,i.warehouse_id,i.customer_id,i.seller_id,i.seller_name,r.created_by,-r.refund_vnd,'sales-return',r.id
  from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where r.completed_at>=${lower} and r.completed_at<${upper}
  union all select r.id,r.code,r.posted_at,'DELIVERY_RETURN',i.id,h.id,i.warehouse_id,i.customer_id,i.seller_id,i.seller_name,r.actor_id,-r.return_value_vnd,'shipment',h.id
  from delivery_sales_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id where r.posted_at>=${lower} and r.posted_at<${upper} and i.status<>'CANCELLED'
  union all select q.id,q.code,q.posted_at,'QUICK_RETURN',q.id,null::uuid,q.warehouse_id,null::uuid,null::uuid,null::text,q.actor_id,-q.return_value_vnd,'sales-return',q.id
  from quick_sales_returns q where q.posted_at>=${lower} and q.posted_at<${upper}
  union all select h.id,h.code,r.received_at,'LEGACY_CARRIER',i.id,h.id,i.warehouse_id,i.customer_id,i.seller_id,i.seller_name,r.actor_id,-r.cod_reduction_vnd,'shipment',h.id
  from shipment_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id where r.received_at>=${lower} and r.received_at<${upper} and i.status<>'CANCELLED'
  and not exists(select 1 from delivery_sales_returns dr where dr.shipment_id=h.id and dr.kind='CARRIER_RETURN')`;}

/** One signed historical line; cost matches the exact posted stock movement (and
 * its original movement for returns). Damaged receipts deliberately have zero
 * reversal by DEC-174-003, independently of the current average cost. The
 * complete document is verified before any product/category filtering. */
export function salesCostCtes(at:Date,enabled:boolean){return sql`
  cost_lines as materialized (
    select e.id event_id,l.product_id,e.warehouse_id,e.id doc_id,l.id line_id,l.quantity_base::bigint units,'POS_SALE' movement_kind,'POS_INVOICE' doc_type,null::uuid source_id,
      case when i.pricing_snapshot is not null then l.net_vnd else coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd) end line_value,
      l.sku,l.name,l.unit_id,l.unit_name,l.quantity::bigint quantity,l.quantity_base::bigint quantity_base,false returned
    from selected e join sales_pos_invoices i on i.id=e.id join sales_pos_invoice_lines l on l.invoice_id=e.id where ${enabled} and e.kind='POS'
    union all select e.id,l.product_id,e.warehouse_id,e.shipment_id,l.id,l.quantity_base,'PICKUP','SHIPMENT',null::uuid,
      case when i.pricing_snapshot is not null then l.net_vnd else coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd) end,
      l.sku,l.name,l.unit_id,l.unit_name,l.quantity,l.quantity_base,false
    from selected e join delivery_invoices i on i.id=e.id join delivery_invoice_lines l on l.invoice_id=e.id where ${enabled} and e.kind='DELIVERY'
    union all select e.id,l.product_id,e.warehouse_id,e.id,x.id,case when x.sellable then -x.quantity_base else 0 end,'SALES_RETURN','SALES_RETURN',x.source_movement_id,
      -case when l.invoice_id<>e.invoice_id then null when i.pricing_snapshot is not null then x.net_vnd else coalesce(x.net_vnd,x.quantity::numeric*l.unit_price_vnd) end,
      l.sku,l.name,l.unit_id,l.unit_name,x.quantity,x.quantity_base,true
    from selected e join sales_pos_invoices i on i.id=e.invoice_id join sales_pos_return_lines x on x.return_id=e.id join sales_pos_invoice_lines l on l.id=x.invoice_line_id where ${enabled} and e.kind='POS_RETURN'
    union all select e.id,l.product_id,e.warehouse_id,case when r.kind='CARRIER_RETURN' then e.shipment_id else e.id end,case when r.kind='CARRIER_RETURN' then l.id else x.id end,case when x.sellable then -x.quantity_base else 0 end,'DELIVERY_RETURN','SHIPMENT',x.source_movement_id,case when l.invoice_id=e.invoice_id then -x.net_vnd end,
      l.sku,l.name,l.unit_id,l.unit_name,x.quantity,x.quantity_base,true
    from selected e join delivery_sales_returns r on r.id=e.id join delivery_sales_return_lines x on x.return_id=r.id join delivery_invoice_lines l on l.id=x.invoice_line_id where ${enabled} and e.kind='DELIVERY_RETURN'
    union all select e.id,l.product_id,e.warehouse_id,e.id,l.id,case when l.sellable then -l.quantity_base else 0 end,'QUICK_RETURN','QUICK_RETURN',null::uuid,-l.net_vnd,
      l.sku,l.name,l.unit_id,l.unit_name,l.quantity,l.quantity_base,true
    from selected e join quick_sales_return_lines l on l.return_id=e.id where ${enabled} and e.kind='QUICK_RETURN'
    union all select e.id,l.product_id,e.warehouse_id,e.shipment_id,l.id,-x.good_quantity::bigint*l.factor,'DELIVERY_RETURN','SHIPMENT',x.source_movement_id,
      -round(case when l.invoice_id<>e.invoice_id then null when i.pricing_snapshot is not null then l.net_vnd else coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd) end*x.good_quantity/l.quantity),
      l.sku,l.name,l.unit_id,l.unit_name,x.good_quantity,x.good_quantity::bigint*l.factor,true
    from selected e join delivery_invoices i on i.id=e.invoice_id join shipment_return_items x on x.shipment_id=e.shipment_id join delivery_invoice_lines l on l.id=x.invoice_line_id where ${enabled} and e.kind='LEGACY_CARRIER' and x.good_quantity>0
  ), line_costs as materialized (
    select l.*,m.cost from cost_lines l left join lateral (
      select case when l.units=0 and count(*)=0 then 0 when l.units<>0 and count(*)=1 then min(s.unit_cost)*l.units end cost from stock_movements s
      where s.document_id=l.doc_id and s.line_id=l.line_id and s.product_id=l.product_id and s.warehouse_id=l.warehouse_id and s.kind=l.movement_kind and s.document_type=l.doc_type and s.delta=-l.units and s.source_movement_id is not distinct from l.source_id and s.occurred_at<${at}
      and (l.source_id is null or exists(select 1 from stock_movements original where original.id=l.source_id and original.unit_cost=s.unit_cost and original.product_id=l.product_id and original.warehouse_id=l.warehouse_id and original.delta<0))
    ) m on true
  ), cost_totals as materialized (
    select e.id event_id,(count(*)=count(l.line_value) and sum(l.line_value)=e.amount) value_verified,
      case when count(*)=count(l.cost) and count(*)=count(l.line_value) and sum(l.line_value)=e.amount then sum(l.cost) end cost
    from selected e join line_costs l on l.event_id=e.id group by e.id,e.amount
  )`;}

export const decimal=(n:bigint,scale=6)=>{const sign=n<0n?'-':'',digits=(n<0n?-n:n).toString().padStart(scale+1,'0');return sign+digits.slice(0,-scale)+'.'+digits.slice(-scale);};
/** Explain the common N/A: an order that has not been picked up has no stock movement, hence no historical cost. */
export async function pendingPickupNotes(db:Kysely<Schema>,shipmentIds:readonly (string|null|undefined)[],at:Date){
  const ids=[...new Set(shipmentIds.filter(id=>id!=null))];
  if(!ids.length)return [];
  const {rows:[r]}=await sql<{count:number}>`select count(*)::int count from unnest(${ids}::uuid[]) s(id)
    where not exists(select 1 from stock_movements m where m.document_id=s.id and m.kind='PICKUP' and m.occurred_at<${at})`.execute(db);
  return r!.count?[r!.count+' đơn giao chưa lấy hàng nên chưa có giá vốn; lợi nhuận liên quan hiện N/A đến khi lấy hàng.']:[];
}
export function micros(value:string){const negative=value.startsWith('-');const [whole,fraction='']=value.replace(/^-/u,'').split('.');return BigInt(whole!+fraction.padEnd(6,'0'))*(negative?-1n:1n);}
export function margin(revenue:bigint,profit:bigint|null){if(revenue<=0n||profit===null)return null;const base=revenue*1_000_000n,absolute=profit<0n?-profit:profit;return decimal(((absolute*10_000n*2n+base)/(2n*base))*(profit<0n?-1n:1n),2);}
