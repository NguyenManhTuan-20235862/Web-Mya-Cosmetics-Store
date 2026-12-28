import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {periodBounds,periods} from './chart.js';
import {dayStart,salesEvents} from './revenue.js';

export const rankingQuery=z.object({period:z.enum(periods).default('THIS_MONTH'),
 kind:z.enum(['sku-quantity','sku-revenue','customers'])}).strict();
type Item={key:string;name:string;value:string};
export async function dashboardRanking(db:Kysely<Schema>,{period,kind}:z.infer<typeof rankingQuery>,at=new Date()){
 const {from,upper}=periodBounds(period,at),lower=dayStart(from);
 const scope='POS_AND_DELIVERY_FIXTURE' as const;
 if(kind==='sku-revenue'){
 const {rows:[data]}=await sql<{available:boolean;items:Item[]}>`
 ${salesEvents(new Date(0),upper)}, paid as (
 select source,invoice_id,return_id,posted_at,sum(amount) amount from events group by source,invoice_id,return_id,posted_at
 ), running as (
 select *,sum(amount) over(partition by source,invoice_id,return_id order by posted_at rows unbounded preceding) paid
 from paid p where exists(select 1 from paid x where x.source=p.source and x.invoice_id=p.invoice_id and x.return_id is not distinct from p.return_id and x.posted_at>=${lower})
 ), weights as (
 select source,invoice_id,null::uuid return_id,id,product_id,sku,name,weight from (
 select 'pos' source,invoice_id,id,product_id,sku,name,coalesce(net_vnd,quantity::numeric*unit_price_vnd) weight from sales_pos_invoice_lines
 union all select 'delivery',invoice_id,id,product_id,sku,name,coalesce(net_vnd,quantity::numeric*unit_price_vnd) from delivery_invoice_lines
 ) original
 union all
 select 'pos',r.invoice_id,r.id,rl.id,l.product_id,l.sku,l.name,coalesce(rl.net_vnd,rl.quantity::numeric*l.unit_price_vnd)
 from sales_pos_returns r join sales_pos_return_lines rl on rl.return_id=r.id join sales_pos_invoice_lines l on l.id=rl.invoice_line_id
 union all
 select 'delivery',h.invoice_id,r.id,rl.id,l.product_id,l.sku,l.name,rl.net_vnd
 from delivery_sales_returns r join shipments h on h.id=r.shipment_id join delivery_sales_return_lines rl on rl.return_id=r.id join delivery_invoice_lines l on l.id=rl.invoice_line_id
 union all select 'quick_return',q.id,q.id,l.id,l.product_id,l.sku,l.name,l.net_vnd from quick_sales_returns q join quick_sales_return_lines l on l.return_id=q.id
 ), ordered as (
 select *,sum(weight) over(partition by source,invoice_id,return_id) total,
 sum(weight) over(partition by source,invoice_id,return_id order by sku,id rows unbounded preceding) cumulative from weights w where exists(select 1 from running e where e.source=w.source and e.invoice_id=w.invoice_id and e.return_id is not distinct from w.return_id)
 ), attributed as (
 select w.product_id,w.name,w.sku,w.id,e.posted_at,
 (round(e.paid*w.cumulative/w.total)-round(e.paid*(w.cumulative-w.weight)/w.total))-
 (round((e.paid-e.amount)*w.cumulative/w.total)-round((e.paid-e.amount)*(w.cumulative-w.weight)/w.total)) amount
 from running e join ordered w on w.source=e.source and w.invoice_id=e.invoice_id and w.return_id is not distinct from e.return_id and w.total>0 where e.posted_at>=${lower}
 ), unallocated_offsets as (
 -- Original tenders and debt offsets are invoice-level, not per SKU. Do not fabricate a net SKU split for affected multi-SKU invoice receipts.
 select r.invoice_id,'pos' source from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id
 where p.debt_offset_vnd>0 and r.completed_at<${upper} and (select count(distinct l.product_id) from sales_pos_invoice_lines l where l.invoice_id=r.invoice_id)>1
 union select h.invoice_id,'delivery' from delivery_sales_returns r join shipments h on h.id=r.shipment_id
 where r.debt_offset_vnd>0 and r.posted_at<${upper} and (select count(distinct l.product_id) from delivery_invoice_lines l where l.invoice_id=h.invoice_id)>1
 union select h.invoice_id,'delivery' from shipment_returns r join shipments h on h.id=r.shipment_id
 where r.cod_reduction_vnd>0 and r.received_at<${upper} and (select count(distinct l.product_id) from delivery_invoice_lines l where l.invoice_id=h.invoice_id)>1
 ), top_items as (
 select product_id::text key,(array_agg(name order by posted_at desc,id desc))[1] name,sum(amount)::text value,sum(amount) sort_value,min(sku) tie
 from attributed group by product_id having sum(amount)>0 order by sort_value desc,tie,key limit 10
 ) select not exists(select 1 from events e where e.source='delivery_unverified' and e.posted_at>=${lower}) and not exists(select 1 from events e join unallocated_offsets u on u.invoice_id=e.invoice_id and u.source=e.source where e.posted_at>=${lower} and e.amount<>0) and not exists(select 1 from running e where e.posted_at>=${lower} and e.amount<>0 and not exists(select 1 from ordered w
 where w.source=e.source and w.invoice_id=e.invoice_id and w.return_id is not distinct from e.return_id and w.total>0)) available,
 coalesce((select jsonb_agg(jsonb_build_object('key',key,'name',name,'value',value) order by sort_value desc,tie,key) from top_items),'[]'::jsonb) items
 `.execute(db);
 return {scope,available:data!.available,items:data!.available?data!.items:[]};
 }
 if(kind==='sku-quantity'){
 const {rows}=await sql<Item>`
 with moves as (
 select l.product_id,l.sku,l.name,l.quantity_base::bigint units,i.completed_at at,l.id
 from sales_pos_invoices i join sales_pos_invoice_lines l on l.invoice_id=i.id where i.completed_at>=${lower} and i.completed_at<${upper}
 union all
 select l.product_id,l.sku,l.name,-rline.quantity_base::bigint,r.completed_at,rline.id
 from sales_pos_returns r join sales_pos_return_lines rline on rline.return_id=r.id join sales_pos_invoice_lines l on l.id=rline.invoice_line_id
 where r.completed_at>=${lower} and r.completed_at<${upper}
 union all
 select l.product_id,l.sku,l.name,l.quantity_base::bigint,h.picked_up_at,l.id
 from delivery_invoice_lines l join delivery_invoices i on i.id=l.invoice_id join shipments h on h.invoice_id=i.id
 where h.picked_up_at>=${lower} and h.picked_up_at<${upper}
 union all
 select l.product_id,l.sku,l.name,-x.quantity_base::bigint,r.posted_at,x.id
 from delivery_sales_returns r join delivery_sales_return_lines x on x.return_id=r.id join delivery_invoice_lines l on l.id=x.invoice_line_id
 where r.posted_at>=${lower} and r.posted_at<${upper}
 union all
 select l.product_id,l.sku,l.name,-x.good_quantity::bigint*l.factor,r.received_at,x.source_movement_id
 from shipment_returns r join shipment_return_items x on x.shipment_id=r.shipment_id join delivery_invoice_lines l on l.id=x.invoice_line_id
 where r.received_at>=${lower} and r.received_at<${upper} and x.good_quantity>0
 and not exists(select 1 from delivery_sales_returns dr where dr.shipment_id=r.shipment_id and dr.kind='CARRIER_RETURN')
 union all select l.product_id,l.sku,l.name,-l.quantity_base::bigint,q.posted_at,l.id from quick_sales_returns q join quick_sales_return_lines l on l.return_id=q.id where q.posted_at>=${lower} and q.posted_at<${upper}
 )
 select product_id::text key,(array_agg(name order by at desc,id desc))[1] name,sum(units)::text value
 from moves group by product_id having sum(units)>0 order by sum(units) desc,min(sku),product_id limit 10
 `.execute(db);return {scope,available:true,items:rows};
 }
 const {rows}=await sql<Item>`
 with purchases as (
 select i.customer_id,coalesce(i.customer_snapshot->>'name','Khách lẻ') name,i.total_vnd amount,i.completed_at at,i.id
 from sales_pos_invoices i where i.completed_at>=${lower} and i.completed_at<${upper}
 union all select i.customer_id,coalesce(i.customer_snapshot->>'name','Khách lẻ'),-r.refund_vnd,r.completed_at,r.id
 from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where r.completed_at>=${lower} and r.completed_at<${upper}
 union all select i.customer_id,i.customer_name,i.goods_vnd,h.picked_up_at,i.id from delivery_invoices i join shipments h on h.invoice_id=i.id where h.picked_up_at>=${lower} and h.picked_up_at<${upper}
 union all select i.customer_id,i.customer_name,-r.return_value_vnd,r.posted_at,r.id from delivery_sales_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id where r.posted_at>=${lower} and r.posted_at<${upper}
 union all select i.customer_id,i.customer_name,-r.cod_reduction_vnd,r.received_at,h.id from shipment_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id
 where r.received_at>=${lower} and r.received_at<${upper} and not exists(select 1 from delivery_sales_returns dr where dr.shipment_id=r.shipment_id and dr.kind='CARRIER_RETURN')
 union all select null::uuid,'Khách lẻ',-q.return_value_vnd,q.posted_at,q.id from quick_sales_returns q where q.posted_at>=${lower} and q.posted_at<${upper}
 )
 select coalesce(customer_id::text,'walk-in') key,(array_agg(name order by at desc,id desc))[1] name,sum(amount)::text value
 from purchases group by customer_id having sum(amount)>0 order by sum(amount) desc,key limit 10
 `.execute(db);return {scope,available:true,items:rows};
}
