import {sql,type Kysely,type RawBuilder} from 'kysely';
import type {Schema} from '../../platform/db.js';

// Monetary history derives from the recorded invoice, not the mutable COD balance.
// Recorded original COD is invoice total less the historical booking deposit and actual invoice prepayments.
export const customerFilter=(column:RawBuilder<unknown>,customer?:string|RawBuilder<unknown>)=>
  customer===undefined?sql`${column} is not null`:sql`${column}=${customer}`;
export const deliveryDebtEvents=(customer?:string|RawBuilder<unknown>)=>sql`
  select i.id,i.code,'DELIVERY_SALE' as kind,i.created_at as at,i.total_vnd as amount,0 as seq,i.customer_id
    from delivery_invoices i where ${customerFilter(sql`i.customer_id`,customer)}
  union all select a.receipt_id,e.code||' / '||i.code,'DELIVERY_DEPOSIT_APPLIED',a.posted_at,-a.amount_vnd,1,i.customer_id
    from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id
      join cashbook_cash_entries e on e.id=a.receipt_id
    where ${customerFilter(sql`i.customer_id`,customer)} and e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd
  union all select e.id,e.code,'DELIVERY_PREPAYMENT',e.posted_at,-e.amount_vnd,1,i.customer_id
    from delivery_invoice_payments p join delivery_invoices i on i.id=p.invoice_id
      join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT'
        and e.account_id=p.account_id and e.amount_vnd=p.amount_vnd and e.created_by=p.actor_id and e.posted_at=p.posted_at
    where ${customerFilter(sql`i.customer_id`,customer)}
  union all select e.id,e.code,'DELIVERY_PREPAYMENT_REFUND',e.posted_at,-e.amount_vnd,0,i.customer_id
    from delivery_invoice_payments p join delivery_invoices i on i.id=p.invoice_id
      join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_REFUND'
        and e.account_id=p.account_id and e.amount_vnd=-p.amount_vnd
    where ${customerFilter(sql`i.customer_id`,customer)} and i.status='CANCELLED'
      and exists(select 1 from shipments s join shipment_events v on v.shipment_id=s.id
        where s.invoice_id=i.id and v.to_state='CANCELLED' and v.actor_id=e.created_by and v.at=e.posted_at)
  union all select a.receipt_id,e.code||' / '||i.code,'DELIVERY_DEPOSIT_RELEASED',a.released_at,a.amount_vnd,0,i.customer_id
    from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id
      join cashbook_cash_entries e on e.id=a.receipt_id
    where ${customerFilter(sql`i.customer_id`,customer)} and a.released_at is not null and e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd
  union all select v.id,i.code,'DELIVERY_CANCEL',v.at,-i.total_vnd,1,i.customer_id
    from shipment_events v join shipments s on s.id=v.shipment_id join delivery_invoices i on i.id=s.invoice_id
    where ${customerFilter(sql`i.customer_id`,customer)} and v.to_state='CANCELLED'
  union all select r.shipment_id,s.code,'DELIVERY_RETURN',r.received_at,-r.cod_reduction_vnd,0,i.customer_id
    from shipment_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
    where ${customerFilter(sql`i.customer_id`,customer)} and not exists(select 1 from delivery_sales_returns x where x.shipment_id=s.id and x.kind='CARRIER_RETURN')
  union all select r.id,r.code,'DELIVERY_RETURN',r.posted_at,-r.return_value_vnd,0,i.customer_id
    from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
    where ${customerFilter(sql`i.customer_id`,customer)}
  union all select e.id,e.code,'DELIVERY_REFUND',e.posted_at,-e.amount_vnd,1,i.customer_id
    from cashbook_cash_entries e join delivery_sales_returns r on r.id=e.delivery_sales_return_id
      join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
      left join delivery_sales_return_disbursements d on d.voucher_id=e.id and d.return_id=r.id left join sales_exchange_refunds_verified xr on xr.voucher_id=e.id and xr.delivery_return_id=r.id
    where ${customerFilter(sql`i.customer_id`,customer)} and e.entry_kind='DELIVERY_SALES_REFUND' and e.amount_vnd<0 and (d.voucher_id is not null or xr.voucher_id is not null)
  union all select e.id,e.code,'DELIVERY_COD',e.posted_at,-e.amount_vnd,1,i.customer_id
    from delivery_cod_allocations a join shipments s on s.id=a.shipment_id join delivery_invoices i on i.id=s.invoice_id
      join cashbook_cash_entries e on e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD' and e.amount_vnd=a.gross_vnd and e.account_id=a.account_id
    where ${customerFilter(sql`i.customer_id`,customer)} and not exists(select 1 from delivery_carrier_shortfalls x where x.shipment_id=s.id and not(a.id=any(x.prior_cod_ids)))
  union all select d.id,s.code,'DELIVERY_CARRIER_SHORTFALL',d.posted_at,-d.amount_vnd,1,i.customer_id
    from delivery_carrier_shortfalls d join shipments s on s.id=d.shipment_id join delivery_invoices i on i.id=s.invoice_id
    where ${customerFilter(sql`i.customer_id`,customer)}
`;

type CarrierDebt={invoiceId:string;code:string;shipmentId:string;shipmentCode:string;state:string;
  expectedCodVnd:string;confirmedGrossVnd:string;outstandingVnd:string;carrierDebtVnd:string;verified:boolean};
export const deliveryDebtSourceQuery=(customer:string|RawBuilder<unknown>|undefined,includeCustomer=false,customerSet?:RawBuilder<unknown>)=>sql<CarrierDebt>`
    select i.id as "invoiceId",i.code,s.id as "shipmentId",s.code as "shipmentCode",s.state,
      (i.total_vnd-i.deposit_vnd-i.prepaid_vnd)::text as "expectedCodVnd",coalesce(cod.received,0)::text as "confirmedGrossVnd",
      (i.cod_vnd-coalesce(cod.received,0))::text as "outstandingVnd",
      case when exists(select 1 from delivery_carrier_shortfalls x where x.shipment_id=s.id) then (i.cod_vnd-coalesce(cod.received,0))::text else '0' end as "carrierDebtVnd",
      (i.cod_vnd>=coalesce(cod.received,0)
        and i.deposit_vnd=coalesce(d.applied,0)
        and coalesce(d.valid,true)
        and i.prepaid_vnd=coalesce(p.prepaid,0) and coalesce(p.valid,true)
        and coalesce(fin.valid,true)
        and ((i.status='CANCELLED' and s.state='CANCELLED' and i.cod_vnd=0 and coalesce(d.released,0)=i.deposit_vnd
          and coalesce(p.refunded,0)=i.prepaid_vnd
          and (select count(*) from shipment_events v where v.shipment_id=s.id and v.to_state='CANCELLED')=1)
          or (i.status<>'CANCELLED' and s.state<>'CANCELLED' and coalesce(d.released,0)=0
          and coalesce(p.refunded,0)=0
          and i.cod_vnd=i.total_vnd-i.deposit_vnd-i.prepaid_vnd-coalesce(fin.offset,0)
            -case when coalesce(fin.carrier,0)>0 then 0 else coalesce(r.cod_reduction_vnd,0) end))
        and (coalesce(fin.carrier,0)=0 or r.cod_reduction_vnd is not distinct from fin.carrier_offset)
        and coalesce(cod.valid,true)
        and (coalesce(cod.received,0)=0 or s.state='DELIVERED' and i.status='COMPLETED')
      ) as verified${includeCustomer?sql`,i.customer_id`:sql``}
    from delivery_invoices i join shipments s on s.invoice_id=i.id
    left join shipment_returns r on r.shipment_id=s.id
    left join lateral (
      select sum(a.amount_vnd) as applied,sum(a.amount_vnd) filter(where a.released_at is not null) as released,
        bool_and((e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd and a.booking_id=i.booking_id) is true) as valid
      from cashbook_delivery_deposit_allocations a join cashbook_cash_entries e on e.id=a.receipt_id where a.invoice_id=i.id
    ) d on true
    left join lateral (
      select sum(p.amount_vnd) as prepaid,
        sum(coalesce((select -sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_invoice_payment_id=p.id
          and e.entry_kind='DELIVERY_INVOICE_REFUND' and e.account_id=p.account_id),0)) as refunded,
        bool_and(p.actor_id=i.created_by and p.posted_at=i.created_at
          and exists(select 1 from cashbook_cash_entries e where e.delivery_invoice_payment_id=p.id
            and e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.account_id=p.account_id and e.amount_vnd=p.amount_vnd
            and e.created_by=p.actor_id and e.posted_at=p.posted_at)
          and (i.status='CANCELLED') is not distinct from exists(select 1 from cashbook_cash_entries e
            where e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_REFUND'
              and e.account_id=p.account_id and e.amount_vnd=-p.amount_vnd
              and exists(select 1 from shipment_events v where v.shipment_id=s.id and v.to_state='CANCELLED'
                and v.actor_id=e.created_by and v.at=e.posted_at))) as valid
      from delivery_invoice_payments p where p.invoice_id=i.id
    ) p on true
    left join lateral (
      select sum(x.debt_offset_vnd) as offset,count(*) filter(where x.kind='CARRIER_RETURN') as carrier,
        sum(x.debt_offset_vnd) filter(where x.kind='CARRIER_RETURN') as carrier_offset,
        bool_and((x.kind='CARRIER_RETURN' and s.state='RETURNED' or x.kind='CUSTOMER_RETURN' and s.state='DELIVERED')
          and coalesce((select -sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_sales_return_id=x.id),0)<=x.refund_due_vnd
          and not exists(select 1 from cashbook_cash_entries e where e.delivery_sales_return_id=x.id and
            not exists(select 1 from delivery_sales_return_disbursements d join delivery_refund_origins src
              on src.source_id=coalesce(d.receipt_id,d.carrier_shortfall_id) and src.shipment_id=s.id where d.voucher_id=e.id and d.return_id=x.id) and not exists(select 1 from sales_exchange_refunds_verified xr where xr.voucher_id=e.id and xr.delivery_return_id=x.id))) as valid
      from delivery_sales_returns x where x.shipment_id=s.id
    ) fin on true
    left join lateral (
      select sum(a.gross_vnd) as received,bool_and(
        coalesce((select sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD' and e.account_id=a.account_id),0)=a.gross_vnd
        and coalesce((select -sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD_FEE' and e.account_id=a.account_id),0)=a.fee_vnd
      ) as valid from delivery_cod_allocations a where a.shipment_id=s.id
    ) cod on true
    where ${customerFilter(sql`i.customer_id`,customer)}
    ${customerSet?sql`and i.customer_id in (${customerSet})`:sql``}
    ${customer===undefined?sql``:sql`order by i.created_at,i.id`}
  `;
export async function deliveryDebtSources(db:Kysely<Schema>,customer:string){
  const {rows}=await deliveryDebtSourceQuery(customer).execute(db);
  const verified=rows.filter(row=>row.verified);
  const pending=verified.filter(row=>!['DELIVERED','RETURNED','CANCELLED'].includes(row.state));
  const outstanding=(items:CarrierDebt[])=>String(items.reduce((sum,row)=>sum+BigInt(row.outstandingVnd),0n));
  const {rows:[missing]}=await sql<{missing:boolean}>`select exists(select 1 from delivery_invoices i
    where i.customer_id=${customer} and not exists(select 1 from shipments s where s.invoice_id=i.id)) as missing`.execute(db);
  return {deliveryInvoices:rows,carrierOutstandingVnd:outstanding(verified),carrierPendingVnd:outstanding(pending),carrierDebtVnd:String(verified.reduce((n,row)=>n+BigInt(row.carrierDebtVnd),0n)),
    deliveryUnverified:missing!.missing||rows.some(row=>!row.verified)};
}
