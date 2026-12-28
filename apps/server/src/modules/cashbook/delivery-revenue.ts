import {sql} from 'kysely';
import {dashboardShippingAllocation,type ShippingAllocation} from './shipping-allocation.js';
/** Customer shipping is allocated by cumulative convention, never carrier fees. Recognition uses signed
 * chronological tender events (including canceled tender release) and immutable goods cap. */
export function deliveryTenderEvents(lower:Date,upper:Date,policy:ShippingAllocation=dashboardShippingAllocation,created?:{lower:Date;upper:Date}) {
 return sql`
 with recursive candidates as (
 select invoice_id,max(e.at) affected_at from (
 select i.id invoice_id,i.created_at at from delivery_invoices i where i.deposit_vnd+i.prepaid_vnd>0
 union all select h.invoice_id,b.posted_at from delivery_cod_allocations a join delivery_cod_batches b on b.id=a.batch_id join shipments h on h.id=a.shipment_id
 union all select h.invoice_id,e.at from shipment_events e join shipments h on h.id=e.shipment_id where e.to_state='CANCELLED'
 union all select h.invoice_id,v.posted_at from delivery_sales_return_disbursements d join delivery_sales_returns r on r.id=d.return_id join shipments h on h.id=r.shipment_id join cashbook_cash_entries v on v.id=d.voucher_id
 ) e join delivery_invoices i on i.id=e.invoice_id where e.at>=${lower} and e.at<${upper}
 and (${created?sql`i.created_at>=${created.lower} and i.created_at<${created.upper}`:sql`true`}) group by invoice_id
 ), tender as (
 select i.id invoice_id,b.posted_at,a.id,a.gross_vnd amount,'COD'::text kind
 from delivery_cod_batches b join delivery_cod_allocations a on a.batch_id=b.id
 join shipments s on s.id=a.shipment_id and s.state='DELIVERED' join delivery_invoices i on i.id=s.invoice_id and i.status='COMPLETED' join candidates c on c.invoice_id=i.id
 join lateral (
 select count(*) filter(where e.entry_kind='DELIVERY_COD' and e.amount_vnd=a.gross_vnd) receipts,
 count(*) filter(where e.entry_kind='DELIVERY_COD_FEE' and e.amount_vnd=-a.fee_vnd) fees,count(*) legs
 from cashbook_cash_entries e where e.delivery_cod_id=a.id and e.account_id=b.account_id and e.posted_at=b.posted_at and e.created_by=b.actor_id
 and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
 ) v on v.receipts=1 and v.fees=case when a.fee_vnd>0 then 1 else 0 end and v.legs=v.receipts+v.fees
 where b.posted_at<${upper}
 union all
 select i.id,event.at,a.receipt_id,event.amount,'DEPOSIT'
 from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id and i.booking_id=a.booking_id
 join candidates c on c.invoice_id=i.id join bookings b on b.id=a.booking_id and b.customer_id=i.customer_id
 join cashbook_cash_entries e on e.id=a.receipt_id and e.booking_id in (select id from booking_source_ids(a.booking_id)) and e.account_id=a.account_id and e.entry_kind='DEPOSIT'
 cross join lateral (values(a.posted_at,a.amount_vnd),(a.released_at,-a.amount_vnd)) event(at,amount)
 where event.at<${upper} and e.posted_at<=a.posted_at
 and ((a.released_at is not null and i.status='CANCELLED') or (a.released_at is null and b.completed_delivery_invoice_id=i.id and b.status='COMPLETED'))
 and a.amount_vnd<=e.amount_vnd+coalesce((select sum(x.amount_vnd) from cashbook_cash_entries x where x.refunds_id=e.id and x.posted_at<=a.posted_at),0)
 and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id and x.posted_at<=a.posted_at)
 union all
 select i.id,e.posted_at,e.id,e.amount_vnd,'PREPAYMENT' from delivery_invoice_payments p join delivery_invoices i on i.id=p.invoice_id join candidates c on c.invoice_id=i.id
 join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.account_id=p.account_id and
 ((e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.amount_vnd=p.amount_vnd and e.posted_at=p.posted_at)
 or (e.entry_kind='DELIVERY_INVOICE_REFUND' and e.amount_vnd=-p.amount_vnd and i.status='CANCELLED'))
 where e.posted_at<${upper} and i.prepaid_vnd=(select coalesce(sum(x.amount_vnd),0) from delivery_invoice_payments x where x.invoice_id=i.id)
 ), verified as (
 select c.invoice_id from candidates c join delivery_invoices i on i.id=c.invoice_id left join tender t on t.invoice_id=i.id group by c.invoice_id,i.id
 having coalesce(sum(t.amount) filter(where t.kind='COD' and t.amount>0),0)=coalesce((select sum(a.gross_vnd) from delivery_cod_allocations a join delivery_cod_batches b on b.id=a.batch_id join shipments h on h.id=a.shipment_id where h.invoice_id=i.id and b.posted_at<${upper}),0)
 and coalesce(sum(t.amount) filter(where t.kind='DEPOSIT' and t.amount>0),0)=i.deposit_vnd
 and coalesce(sum(t.amount) filter(where t.kind='PREPAYMENT' and t.amount>0),0)=i.prepaid_vnd
 and (not exists(select 1 from shipment_events e join shipments h on h.id=e.shipment_id where h.invoice_id=i.id and e.to_state='CANCELLED' and e.at<${upper})
 or (coalesce(sum(t.amount) filter(where t.kind='DEPOSIT' and t.amount<0),0)=-i.deposit_vnd and coalesce(sum(t.amount) filter(where t.kind='PREPAYMENT' and t.amount<0),0)=-i.prepaid_vnd))
 ), ordered as (
 select t.*,i.goods_vnd,i.shipping_vnd,row_number() over(partition by t.invoice_id order by t.posted_at,t.amount<0,t.id) seq,
 coalesce((select sum(r.debt_offset_vnd) from delivery_sales_returns r join shipments h on h.id=r.shipment_id where h.invoice_id=i.id and r.posted_at<=t.posted_at),0)+
 coalesce((select sum(r.cod_reduction_vnd) from shipment_returns r join shipments h on h.id=r.shipment_id where h.invoice_id=i.id and r.received_at<=t.posted_at and not exists(select 1 from delivery_sales_returns x where x.shipment_id=h.id and x.kind='CARRIER_RETURN')),0) debt_offset
 from tender t join delivery_invoices i on i.id=t.invoice_id join verified v on v.invoice_id=t.invoice_id

 ), allocated(invoice_id,seq,posted_at,cash_paid,goods_paid,amount,last_offset,segment_cash,segment_goods,segment_total,cash_amount) as (
 select i.id,0::bigint,null::timestamptz,0::numeric,0::numeric,0::numeric,-1::numeric,0::numeric,0::numeric,0::numeric,0::numeric from (select distinct invoice_id id from ordered) i
 union all
 select t.invoice_id,t.seq,t.posted_at,a.cash_paid+t.amount,a.goods_paid+x.goods,x.goods,t.debt_offset,segment.cash+t.amount,segment.goods,segment.total,t.amount
 from allocated a join ordered t on t.invoice_id=a.invoice_id and t.seq=a.seq+1
 cross join lateral (select greatest(0,t.goods_vnd-t.debt_offset-a.goods_paid) g,
 greatest(0,t.shipping_vnd-(a.cash_paid-a.goods_paid)) s) remain
 cross join lateral (select case when a.last_offset=t.debt_offset then a.segment_cash else 0 end cash,
 case when a.last_offset=t.debt_offset then a.segment_goods else remain.g end goods,
 case when a.last_offset=t.debt_offset then a.segment_total else remain.g+remain.s end total) segment
 cross join lateral (select case when t.amount<0 then
 -least(a.goods_paid,coalesce(round(-t.amount*a.goods_paid/nullif(a.cash_paid,0)),0))
 when ${policy}='shipping-first' then least(remain.g,greatest(0,t.amount-remain.s))
 else least(remain.g,greatest(0,coalesce(round((segment.cash+t.amount)*segment.goods/nullif(segment.total,0))-round(segment.cash*segment.goods/nullif(segment.total,0)),0))) end goods) x
 )
 select invoice_id,posted_at,amount,cash_amount,true valid from allocated where posted_at>=${lower}
 union all select c.invoice_id,c.affected_at,null::numeric,null::numeric,false from candidates c where not exists(select 1 from verified v where v.invoice_id=c.invoice_id)
 `;
}
export function deliveryRevenueEvents(lower:Date,upper:Date){return sql`
 select case when valid then 'delivery' else 'delivery_unverified' end source,invoice_id,posted_at,amount,null::uuid return_id from (${deliveryTenderEvents(lower,upper)}) paid where amount<>0 or not valid
 union all
 select 'delivery',i.id,v.posted_at,v.amount_vnd,r.id
 from delivery_sales_return_disbursements d join delivery_sales_returns r on r.id=d.return_id
 join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id
 join cashbook_cash_entries v on v.id=d.voucher_id and v.delivery_sales_return_id=r.id and v.amount_vnd<0
 join delivery_refund_origins src on src.shipment_id=h.id and src.source_id=coalesce(d.receipt_id,d.carrier_shortfall_id)
 where v.posted_at>=${lower} and v.posted_at<${upper} and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=v.id)
 union all select 'delivery',h.invoice_id,v.posted_at,v.amount_vnd,r.id
 from sales_exchange_refunds_verified x join delivery_sales_returns r on r.id=x.delivery_return_id join shipments h on h.id=r.shipment_id
 join cashbook_cash_entries v on v.id=x.voucher_id where v.posted_at>=${lower} and v.posted_at<${upper}
 `;
}
