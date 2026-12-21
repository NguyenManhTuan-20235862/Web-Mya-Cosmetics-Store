
import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';

type Row={id:string;kind:'INVOICE'|'RETURN'|'RECEIPT'|'REFUND';code:string;actor:string;at:Date};
export async function salesActivity(db:Kysely<Schema>,at=new Date()) {
  const {rows}=await sql<Row>`
    with events as (
      (select i.id,'INVOICE' as kind,i.code,i.created_by as actor_id,i.completed_at as at
      from sales_pos_invoices i join sales_pos_tenders t on t.invoice_id=i.id
      where i.completed_at<=${at} order by i.completed_at desc,i.id desc limit 18)
      union all
      (select r.id,'RETURN',r.code,r.created_by,r.completed_at
      from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id
      where r.completed_at<=${at} order by r.completed_at desc,r.id desc limit 18)
      union all
      (select e.id,'RECEIPT',i.code,e.created_by,e.posted_at
      from cashbook_cash_entries e join sales_pos_invoices i on i.id=e.invoice_id
      join sales_pos_tenders t on t.invoice_id=i.id
      where e.amount_vnd>0 and e.posted_at<=${at} order by e.posted_at desc,e.id desc limit 18)
      union all
      (select e.id,'REFUND',r.code,e.created_by,e.posted_at
      from cashbook_cash_entries e join sales_pos_return_disbursements d on d.voucher_id=e.id
      join sales_pos_returns r on r.id=d.return_id and r.id=e.return_id
      where e.amount_vnd<0 and e.posted_at<=${at} order by e.posted_at desc,e.id desc limit 18)
    )
    select e.id,e.kind,e.code,u.display_name as actor,e.at
    from events e join users u on u.id=e.actor_id
    order by e.at desc,e.kind,e.id desc limit 18
  `.execute(db);
  return {items:rows.map(row=>({...row,at:row.at.toISOString()}))};
}
