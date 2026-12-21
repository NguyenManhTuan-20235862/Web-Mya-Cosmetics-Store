
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {periodBounds,periods} from './chart.js';
import {dayStart,salesEvents} from './revenue.js';

export const rankingQuery=z.object({period:z.enum(periods).default('THIS_MONTH'),
  kind:z.enum(['sku-quantity','sku-revenue','customers'])}).strict();
type Item={key:string;name:string;value:string};

export async function dashboardRanking(db:Kysely<Schema>,{period,kind}:z.infer<typeof rankingQuery>,at=new Date()) {
  const {from,upper}=periodBounds(period,at);
  const lower=dayStart(from);
  const scope='DIRECT_POS_FIXTURE' as const;
  if(kind==='sku-revenue'){
    // Without an approved rounding/allocation policy, only attribute payments when there is exactly one SKU.
    const {rows:[data]}=await sql<{available:boolean;items:Item[]}>`
      ${salesEvents(lower,upper)}, attributed as (
        select source.amount,i.id,(select count(*) from sales_pos_invoice_lines l where l.invoice_id=i.id) as line_count,
          l.product_id,l.name,l.sku,source.posted_at
        from events source join sales_pos_invoices i on source.source='pos' and i.id=source.invoice_id
        join sales_pos_tenders t on t.invoice_id=i.id
        left join lateral (select product_id,name,sku from sales_pos_invoice_lines where invoice_id=i.id order by id limit 1) l on true
      ), top_items as (
        select product_id::text as key,(array_agg(name order by posted_at desc,id desc))[1] as name,
          sum(amount)::text as value,sum(amount) as sort_value,min(sku) as tie
        from attributed where line_count=1 group by product_id
        having sum(amount)>0 order by sort_value desc,tie,key limit 10
      ) select not exists(select 1 from attributed where line_count<>1) as available,
        coalesce((select jsonb_agg(jsonb_build_object('key',key,'name',name,'value',value) order by sort_value desc,tie,key) from top_items),'[]'::jsonb)
        as items
    `.execute(db);
    return {scope,available:data!.available,items:data!.available?data!.items:[]};
  }
  if(kind==='sku-quantity'){
    const {rows}=await sql<Item>`
      with moves as (
        select l.product_id,l.sku,l.name,l.quantity_base::bigint as units,i.completed_at,l.id
        from sales_pos_invoices i join sales_pos_tenders t on t.invoice_id=i.id
        join sales_pos_invoice_lines l on l.invoice_id=i.id where i.completed_at>=${lower} and i.completed_at<${upper}
        union all
        select l.product_id,l.sku,l.name,-rline.quantity_base::bigint,r.completed_at,rline.id
        from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id
        join sales_pos_tenders t on t.invoice_id=r.invoice_id
        join sales_pos_return_lines rline on rline.return_id=r.id
        join sales_pos_invoice_lines l on l.id=rline.invoice_line_id and l.invoice_id=r.invoice_id
        where r.completed_at>=${lower} and r.completed_at<${upper}
      )
      select product_id::text as key,(array_agg(name order by completed_at desc,id desc))[1] as name,sum(units)::text as value
      from moves group by product_id having sum(units)>0 order by sum(units) desc,min(sku),product_id limit 10
    `.execute(db);
    return {scope,available:true,items:rows};
  }
  const {rows}=await sql<Item>`
    with purchases as (
      select i.customer_id,coalesce(i.customer_snapshot->>'name','Khách lẻ') as name,i.total_vnd as amount,i.completed_at,i.id
      from sales_pos_invoices i join sales_pos_tenders t on t.invoice_id=i.id
      where i.completed_at>=${lower} and i.completed_at<${upper}
      union all
      select i.customer_id,coalesce(i.customer_snapshot->>'name','Khách lẻ'),-r.refund_vnd,r.completed_at,r.id
      from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id
      join sales_pos_invoices i on i.id=r.invoice_id join sales_pos_tenders t on t.invoice_id=i.id
      where r.completed_at>=${lower} and r.completed_at<${upper}
    )
    select coalesce(customer_id::text,'walk-in') as key,(array_agg(name order by completed_at desc,id desc))[1] as name,
      sum(amount)::text as value
    from purchases group by customer_id having sum(amount)>0 order by sum(amount) desc,key limit 10
  `.execute(db);
  return {scope,available:true,items:rows};
}
