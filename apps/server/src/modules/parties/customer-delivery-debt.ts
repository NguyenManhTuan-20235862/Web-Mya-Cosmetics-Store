import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';

// Monetary history derives from the recorded invoice, not the mutable COD balance.
// The 080 snapshot is the original invoice total minus the historically applied deposit.
export const deliveryDebtEvents=(customer:string)=>sql`
  select i.id,i.code,'DELIVERY_SALE' as kind,i.created_at as at,i.total_vnd as amount,0 as seq
    from delivery_invoices i where i.customer_id=${customer}
  union all select a.receipt_id,e.code||' / '||i.code,'DELIVERY_DEPOSIT_APPLIED',a.posted_at,-a.amount_vnd,1
    from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id
      join cashbook_cash_entries e on e.id=a.receipt_id
    where i.customer_id=${customer} and e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd
  union all select a.receipt_id,e.code||' / '||i.code,'DELIVERY_DEPOSIT_RELEASED',a.released_at,a.amount_vnd,0
    from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id
      join cashbook_cash_entries e on e.id=a.receipt_id
    where i.customer_id=${customer} and a.released_at is not null and e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd
  union all select v.id,i.code,'DELIVERY_CANCEL',v.at,-i.total_vnd,1
    from shipment_events v join shipments s on s.id=v.shipment_id join delivery_invoices i on i.id=s.invoice_id
    where i.customer_id=${customer} and v.to_state='CANCELLED'
  union all select r.shipment_id,s.code,'DELIVERY_RETURN',r.received_at,-r.cod_reduction_vnd,0
    from shipment_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id
    where i.customer_id=${customer}
  union all select e.id,e.code,'DELIVERY_COD',e.posted_at,-e.amount_vnd,1
    from delivery_cod_allocations a join shipments s on s.id=a.shipment_id join delivery_invoices i on i.id=s.invoice_id
      join cashbook_cash_entries e on e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD' and e.amount_vnd=a.gross_vnd and e.account_id=a.account_id
    where i.customer_id=${customer}
`;

type CarrierDebt={invoiceId:string;code:string;shipmentId:string;shipmentCode:string;state:string;
  expectedCodVnd:string;confirmedGrossVnd:string;outstandingVnd:string;verified:boolean};
export async function deliveryDebtSources(db:Kysely<Schema>,customer:string){
  const {rows}=await sql<CarrierDebt>`
    select i.id as "invoiceId",i.code,s.id as "shipmentId",s.code as "shipmentCode",s.state,
      (i.total_vnd-i.deposit_vnd)::text as "expectedCodVnd",coalesce(cod.received,0)::text as "confirmedGrossVnd",
      (i.cod_vnd-coalesce(cod.received,0))::text as "outstandingVnd",
      (i.cod_vnd>=coalesce(cod.received,0)
        and i.deposit_vnd=coalesce(d.applied,0)
        and coalesce(d.valid,true)
        and ((i.status='CANCELLED' and s.state='CANCELLED' and i.cod_vnd=0 and coalesce(d.released,0)=i.deposit_vnd
          and (select count(*) from shipment_events v where v.shipment_id=s.id and v.to_state='CANCELLED')=1)
          or (i.status<>'CANCELLED' and s.state<>'CANCELLED' and coalesce(d.released,0)=0
          and i.cod_vnd=i.total_vnd-i.deposit_vnd-coalesce(r.cod_reduction_vnd,0)))
        and coalesce(cod.valid,true)
        and (coalesce(cod.received,0)=0 or s.state='DELIVERED' and i.status='COMPLETED')
      ) as verified
    from delivery_invoices i join shipments s on s.invoice_id=i.id
    left join shipment_returns r on r.shipment_id=s.id
    left join lateral (
      select sum(a.amount_vnd) as applied,sum(a.amount_vnd) filter(where a.released_at is not null) as released,
        bool_and((e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd and a.booking_id=i.booking_id) is true) as valid
      from cashbook_delivery_deposit_allocations a join cashbook_cash_entries e on e.id=a.receipt_id where a.invoice_id=i.id
    ) d on true
    left join lateral (
      select sum(a.gross_vnd) as received,bool_and(
        coalesce((select sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD' and e.account_id=a.account_id),0)=a.gross_vnd
        and coalesce((select -sum(e.amount_vnd) from cashbook_cash_entries e where e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD_FEE' and e.account_id=a.account_id),0)=a.fee_vnd
      ) as valid from delivery_cod_allocations a where a.shipment_id=s.id
    ) cod on true
    where i.customer_id=${customer} order by i.created_at,i.id
  `.execute(db);
  const verified=rows.filter(row=>row.verified);
  const pending=verified.filter(row=>!['DELIVERED','RETURNED','CANCELLED'].includes(row.state));
  const outstanding=(items:CarrierDebt[])=>String(items.reduce((sum,row)=>sum+BigInt(row.outstandingVnd),0n));
  const {rows:[missing]}=await sql<{missing:boolean}>`select exists(select 1 from delivery_invoices i
    where i.customer_id=${customer} and not exists(select 1 from shipments s where s.invoice_id=i.id)) as missing`.execute(db);
  return {deliveryInvoices:rows,carrierOutstandingVnd:outstanding(verified),carrierPendingVnd:outstanding(pending),
    deliveryUnverified:missing!.missing||rows.some(row=>!row.verified)};
}
