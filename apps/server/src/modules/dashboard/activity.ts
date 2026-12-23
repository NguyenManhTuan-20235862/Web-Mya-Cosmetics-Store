
import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';

type Row={id:string;kind:'INVOICE'|'RETURN'|'RECEIPT'|'REFUND'|'DELIVERY'|'DELIVERY_RECEIPT'|'DELIVERY_RETURN'|'DELIVERY_REFUND';code:string;actor:string;employeeId:string|null;shipmentId:string|null;at:Date};
export async function salesActivity(db:Kysely<Schema>,at=new Date()) {
  const {rows}=await sql<Row>`
    with events as (
      (select i.id,'INVOICE' as kind,i.code,i.created_by as actor_id,i.completed_at as at,null::uuid shipment_id
      from sales_pos_invoices i join sales_pos_tenders t on t.invoice_id=i.id
      where i.completed_at<=${at} order by i.completed_at desc,i.id desc limit 18)
      union all
      (select r.id,'RETURN',r.code,r.created_by,r.completed_at,null::uuid
      from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id
      where r.completed_at<=${at} order by r.completed_at desc,r.id desc limit 18)
      union all
      (select e.id,'RECEIPT',i.code,e.created_by,e.posted_at,null::uuid
      from cashbook_cash_entries e join sales_pos_invoices i on i.id=e.invoice_id
      join sales_pos_tenders t on t.invoice_id=i.id
      where e.amount_vnd>0 and e.posted_at<=${at} order by e.posted_at desc,e.id desc limit 18)
      union all
      (select e.id,'REFUND',r.code,e.created_by,e.posted_at,null::uuid
      from cashbook_cash_entries e join sales_pos_return_disbursements d on d.voucher_id=e.id
      join sales_pos_returns r on r.id=d.return_id and r.id=e.return_id
      where e.amount_vnd<0 and e.posted_at<=${at} order by e.posted_at desc,e.id desc limit 18)
      union all
      (select h.id,'DELIVERY',h.code,i.created_by,i.created_at,h.id from delivery_invoices i join shipments h on h.invoice_id=i.id where i.created_at<=${at} order by i.created_at desc,h.id desc limit 18)
      union all
      (select e.id,'DELIVERY_RECEIPT',h.code,e.created_by,e.posted_at,h.id from cashbook_cash_entries e join delivery_cod_allocations a on a.id=e.delivery_cod_id join shipments h on h.id=a.shipment_id where e.entry_kind='DELIVERY_COD' and e.posted_at<=${at} order by e.posted_at desc,e.id desc limit 18)
      union all
      (select r.id,'DELIVERY_RETURN',h.code,r.actor_id,r.posted_at,h.id from delivery_sales_returns r join shipments h on h.id=r.shipment_id where r.posted_at<=${at} order by r.posted_at desc,r.id desc limit 18)
      union all
      (select e.id,'DELIVERY_REFUND',h.code,e.created_by,e.posted_at,h.id from cashbook_cash_entries e join delivery_sales_returns r on r.id=e.delivery_sales_return_id join shipments h on h.id=r.shipment_id where e.posted_at<=${at} order by e.posted_at desc,e.id desc limit 18)
    )
    select e.id,e.kind,e.code,u.display_name as actor,p.id as "employeeId",e.shipment_id as "shipmentId",e.at
    from events e join users u on u.id=e.actor_id left join employees p on p.user_id=u.id
    order by e.at desc,e.kind,e.id desc limit 18
  `.execute(db);
  return {items:rows.map(row=>({...row,at:row.at.toISOString()}))};
}
