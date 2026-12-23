
import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {verifiedPosDebtAllocations} from '../cashbook/pos-debt-receipts.js';
import {invoiceSettlement} from '../cashbook/invoice-settlement.js';

const dayMs=86_400_000;
const vnOffset=7*3_600_000;
export const vnDay=(at:Date)=>new Date(at.getTime()+vnOffset).toISOString().slice(0,10);
export const dayStart=(day:string)=>new Date(day+'T00:00:00+07:00');
export const shiftDay=(day:string,days:number)=>vnDay(new Date(dayStart(day).getTime()+days*dayMs));
const sum=(parts:string[])=>parts.reduce((a,b)=>a+BigInt(b),0n);
const percent=(current:bigint,base:bigint)=>{
  if(base<=0n)return null;
  const delta=current-base;
  const magnitude=( (delta<0n?-delta:delta)*10000n+base/2n )/base;
  const text=magnitude.toString().padStart(3,'0');
  return (delta<0n&&magnitude!==0n?'-':'')+text.slice(0,-2)+'.'+text.slice(-2);
};

// Reads only reconciled fixture flows. Keep this a projection of existing records, not a new ledger.
export function salesEvents(lower:Date,upper:Date) {
  return sql`
    with debt_receipts as materialized (
      ${verifiedPosDebtAllocations(upper,true)}
    ), debt_reversals as materialized (
      select a.invoice_id,v.posted_at,-a.amount_vnd as amount
      from debt_receipts a join customer_debt_receipt_reversals r on r.receipt_id=a.receipt_id
      join customer_debt_receipts original on original.id=r.receipt_id
      join cashbook_cash_entries v on v.customer_debt_reversal_id=r.id and v.reverses_id=a.voucher_id
        and v.account_id=a.account_id and v.amount_vnd=-original.amount_vnd and v.posted_at=r.posted_at and v.entry_kind='REVERSAL'
      where v.posted_at>=a.posted_at and v.posted_at>=${lower} and v.posted_at<${upper}
    ), pos_candidates as (
      select invoice_id as id from cashbook_cash_entries
        where posted_at>=${lower} and posted_at<${upper} and invoice_id is not null and amount_vnd>0
      union
      select invoice_id from cashbook_deposit_allocations where posted_at>=${lower} and posted_at<${upper}
      union
      select invoice_id from debt_receipts where posted_at>=${lower}
      union
      select invoice_id from debt_reversals
      union
      select r.invoice_id from sales_pos_return_disbursements d
        join cashbook_cash_entries v on v.id=d.voucher_id
        join sales_pos_returns r on r.id=d.return_id
        where v.posted_at>=${lower} and v.posted_at<${upper}
    ), pos as (
      select p.id from (${invoiceSettlement}) p join pos_candidates c on c.id=p.id where p.balanced
    ), events as (
      select 'pos'::text as source,e.invoice_id as invoice_id,e.posted_at,e.amount_vnd as amount
      from cashbook_cash_entries e join pos on pos.id=e.invoice_id
      where e.posted_at>=${lower} and e.posted_at<${upper} and e.amount_vnd>0
        and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
      union all
      select 'pos',a.invoice_id,a.posted_at,a.amount_vnd
      from cashbook_deposit_allocations a join pos on pos.id=a.invoice_id
      join cashbook_cash_entries v on v.id=a.receipt_id and v.booking_id=a.booking_id
        and v.account_id=a.account_id and v.entry_kind='DEPOSIT'
      join bookings b on b.id=a.booking_id and b.completed_invoice_id=a.invoice_id
      where a.posted_at>=${lower} and a.posted_at<${upper}
        and a.amount_vnd<=v.amount_vnd+coalesce((select sum(x.amount_vnd) from cashbook_cash_entries x where x.refunds_id=v.id),0)
      union all
      select 'pos',a.invoice_id,a.posted_at,a.amount_vnd
      from debt_receipts a join pos on pos.id=a.invoice_id where a.posted_at>=${lower}
      union all
      select 'pos',a.invoice_id,a.posted_at,a.amount
      from debt_reversals a join pos on pos.id=a.invoice_id
      union all
      select 'pos',r.invoice_id,v.posted_at,v.amount_vnd
      from sales_pos_return_disbursements d
      join sales_pos_returns r on r.id=d.return_id join pos on pos.id=r.invoice_id
      join cashbook_cash_entries v on v.id=d.voucher_id and v.return_id=r.id and v.amount_vnd<0
      join sales_pos_refund_sources p on p.receipt_id=d.receipt_id and p.invoice_id=r.invoice_id
      where v.posted_at>=${lower} and v.posted_at<${upper}
        and not exists(select 1 from cashbook_cash_entries x where x.reverses_id in (v.id,p.receipt_id) and x.posted_at<${upper})
      union all
      select 'delivery',i.id,b.posted_at,a.gross_vnd
      from delivery_cod_batches b join delivery_cod_allocations a on a.batch_id=b.id
      join shipments s on s.id=a.shipment_id and s.state='DELIVERED'
      join delivery_invoices i on i.id=s.invoice_id and i.shipping_vnd=0 and i.status='COMPLETED'
      join lateral (
        select count(*) filter(where v.entry_kind='DELIVERY_COD' and v.amount_vnd=a.gross_vnd) as receipts,
          count(*) filter(where v.entry_kind='DELIVERY_COD_FEE' and v.amount_vnd=-a.fee_vnd) as fees,count(*) as legs
        from cashbook_cash_entries v where v.delivery_cod_id=a.id and v.account_id=b.account_id
          and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=v.id)
      ) v on v.receipts=1 and v.fees=case when a.fee_vnd>0 then 1 else 0 end and v.legs=v.receipts+v.fees
      where b.posted_at>=${lower} and b.posted_at<${upper}
      union all
      select 'delivery',i.id,event.at,event.amount
      from cashbook_delivery_deposit_allocations a join delivery_invoices i on i.id=a.invoice_id and i.shipping_vnd=0 and i.booking_id=a.booking_id
      join bookings b on b.id=a.booking_id and b.customer_id=i.customer_id
      join cashbook_cash_entries e on e.id=a.receipt_id and e.booking_id=a.booking_id and e.account_id=a.account_id and e.entry_kind='DEPOSIT'
      cross join lateral (values (a.posted_at,a.amount_vnd),(a.released_at,-a.amount_vnd)) event(at,amount)
      where event.at>=${lower} and event.at<${upper} and e.posted_at<=a.posted_at
        and ((a.released_at is not null and i.status='CANCELLED') or (a.released_at is null and b.completed_delivery_invoice_id=i.id and b.status='COMPLETED'))
        and a.amount_vnd=e.amount_vnd+coalesce((select sum(x.amount_vnd) from cashbook_cash_entries x where x.refunds_id=e.id and x.posted_at<=a.posted_at),0)
        and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id and x.posted_at<=a.posted_at)
      union all
      select 'delivery',i.id,e.posted_at,e.amount_vnd
      from delivery_invoice_payments p join delivery_invoices i on i.id=p.invoice_id and i.shipping_vnd=0
      join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id and e.account_id=p.account_id and (
        (e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.amount_vnd=p.amount_vnd and e.posted_at=p.posted_at)
        or (e.entry_kind='DELIVERY_INVOICE_REFUND' and e.amount_vnd=-p.amount_vnd and i.status='CANCELLED'))
      where e.posted_at>=${lower} and e.posted_at<${upper} and i.prepaid_vnd=(select coalesce(sum(x.amount_vnd),0) from delivery_invoice_payments x where x.invoice_id=i.id)
      union all
      select 'delivery',i.id,v.posted_at,v.amount_vnd
      from delivery_sales_return_disbursements d join delivery_sales_returns r on r.id=d.return_id
      join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id and i.shipping_vnd=0
      join cashbook_cash_entries v on v.id=d.voucher_id and v.delivery_sales_return_id=r.id and v.amount_vnd<0
      join delivery_refund_origins src on src.shipment_id=h.id and src.source_id=coalesce(d.receipt_id,d.carrier_shortfall_id)
      where v.posted_at>=${lower} and v.posted_at<${upper} and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=v.id)
    )
  `;
}

export async function salesSummary(db:Kysely<Schema>,at=new Date()) {
  const today=vnDay(at);
  const yesterday=shiftDay(today,-1);
  const month=today.slice(0,7)+'-01';
  const priorMonth=shiftDay(month,-1).slice(0,7)+'-01';
  const monthLength=Number(shiftDay(month,-1).slice(-2));
  const currentLength=Number(shiftDay(shiftDay(month,32).slice(0,7)+'-01',-1).slice(-2));
  const priorDay=priorMonth.slice(0,8)+today.slice(-2);
  const priorCutoff=monthLength===currentLength
    ?new Date(dayStart(priorDay).getTime()+at.getTime()-dayStart(today).getTime()):null;
  type Row={day:string;received:string;refunded:string;count:number;priorNet:string};
  const {rows}=await sql<Row>`
    ${salesEvents(dayStart(priorMonth),at)}
    select (posted_at at time zone 'Asia/Ho_Chi_Minh')::date::text as day,
      coalesce(sum(amount) filter(where amount>0),0)::text as received,
      coalesce(-sum(amount) filter(where amount<0),0)::text as refunded,
      count(distinct (source,invoice_id)) filter(where amount>0)::int as count,
      coalesce(sum(amount) filter(where posted_at<${priorCutoff}::timestamptz),0)::text as "priorNet"
    from events group by 1
  `.execute(db);
  const byDay=rows.find(r=>r.day===today);
  const prev=rows.find(r=>r.day===yesterday);
  const net=(row:Pick<Row,'received'|'refunded'>|undefined)=>BigInt(row?.received??'0')-BigInt(row?.refunded??'0');
  return {scope:'VERIFIED_FIXTURE_SOURCES' as const,asOf:at.toISOString(),day:today,
    receivedVnd:byDay?.received??'0',refundedVnd:byDay?.refunded??'0',netVnd:net(byDay).toString(),invoiceCount:byDay?.count??0,
    versusYesterday:percent(net(byDay),net(prev)),
    versusPreviousMonth:priorCutoff===null?null:percent(sum(rows.filter(r=>r.day>=month).map(r=>net(r).toString())),
      sum(rows.filter(r=>r.day<month).map(r=>r.priorNet)))};
}
