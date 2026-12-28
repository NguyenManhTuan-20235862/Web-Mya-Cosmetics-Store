
import {sql,type Kysely} from 'kysely';
import {Problem} from '../../platform/problem.js';
import type {Schema} from '../../platform/db.js';
import {deliveryRevenueEvents} from '../cashbook/delivery-revenue.js';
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
      select 'pos'::text as source,e.invoice_id as invoice_id,e.posted_at,e.amount_vnd as amount,null::uuid as return_id
      from cashbook_cash_entries e join pos on pos.id=e.invoice_id
      where e.posted_at>=${lower} and e.posted_at<${upper} and e.amount_vnd>0
        and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
      union all
      select 'pos',a.invoice_id,a.posted_at,a.amount_vnd,null::uuid
      from cashbook_deposit_allocations a join pos on pos.id=a.invoice_id
      join cashbook_cash_entries v on v.id=a.receipt_id and v.booking_id=a.booking_id
        and v.account_id=a.account_id and v.entry_kind='DEPOSIT'
      join bookings b on b.id=a.booking_id and b.completed_invoice_id=a.invoice_id
      where a.posted_at>=${lower} and a.posted_at<${upper}
        and a.amount_vnd<=v.amount_vnd+coalesce((select sum(x.amount_vnd) from cashbook_cash_entries x where x.refunds_id=v.id),0)
      union all
      select 'pos',a.invoice_id,a.posted_at,a.amount_vnd,null::uuid
      from debt_receipts a join pos on pos.id=a.invoice_id where a.posted_at>=${lower}
      union all
      select 'pos',a.invoice_id,a.posted_at,a.amount,null::uuid
      from debt_reversals a join pos on pos.id=a.invoice_id
      union all
      select 'pos',r.invoice_id,v.posted_at,v.amount_vnd,r.id
      from sales_pos_return_disbursements d
      join sales_pos_returns r on r.id=d.return_id join pos on pos.id=r.invoice_id
      join cashbook_cash_entries v on v.id=d.voucher_id and v.return_id=r.id and v.amount_vnd<0
      join sales_pos_refund_sources p on p.receipt_id=d.receipt_id and p.invoice_id=r.invoice_id
      where v.posted_at>=${lower} and v.posted_at<${upper}
        and not exists(select 1 from cashbook_cash_entries x where x.reverses_id in (v.id,p.receipt_id) and x.posted_at<${upper})
      union all
      select 'pos',r.invoice_id,v.posted_at,v.amount_vnd,r.id
      from sales_exchange_refunds_verified x join sales_pos_returns r on r.id=x.pos_return_id join cashbook_cash_entries v on v.id=x.voucher_id
      where v.posted_at>=${lower} and v.posted_at<${upper}
      union all
      select 'quick_return',q.id,v.posted_at,v.amount_vnd,q.id from quick_sales_returns q join cashbook_cash_entries v on v.quick_return_id=q.id
      where v.posted_at>=${lower} and v.posted_at<${upper} and v.amount_vnd=-q.return_value_vnd
      union all
      select * from (${deliveryRevenueEvents(lower,upper)}) delivery
    )
  `;
}

/** Compare month-to-date at the same Vietnam local time; clamp a short prior month to its end. */
export function previousMonthCutoff(at:Date) {
  const today=vnDay(at),month=today.slice(0,7)+'-01';
  const lastPriorDay=shiftDay(month,-1);
  const day=Number(today.slice(-2)),last=Number(lastPriorDay.slice(-2));
  if(day>last)return dayStart(month);
  const priorDay=lastPriorDay.slice(0,8)+today.slice(-2);
  return new Date(dayStart(priorDay).getTime()+at.getTime()-dayStart(today).getTime());
}

export async function salesSummary(db:Kysely<Schema>,at=new Date()) {
  const today=vnDay(at);
  const yesterday=shiftDay(today,-1);
  const month=today.slice(0,7)+'-01';
  const priorMonth=shiftDay(month,-1).slice(0,7)+'-01';
  const priorCutoff=previousMonthCutoff(at);
  type Row={day:string;received:string;refunded:string;count:number;priorNet:string;unverified:boolean};
  const {rows}=await sql<Row>`
    ${salesEvents(dayStart(priorMonth),at)}
    select (posted_at at time zone 'Asia/Ho_Chi_Minh')::date::text as day,
      coalesce(sum(amount) filter(where amount>0),0)::text as received,
      coalesce(-sum(amount) filter(where amount<0),0)::text as refunded,
      count(distinct (source,invoice_id)) filter(where amount>0)::int as count,
      coalesce(sum(amount) filter(where posted_at<${priorCutoff}::timestamptz),0)::text as "priorNet",bool_or(source='delivery_unverified') unverified
    from events group by 1
  `.execute(db);
  if(rows.some(r=>r.unverified))throw new Problem(409,'DASHBOARD_UNVERIFIED','N/A: Nguồn thu giao hàng trong kỳ chưa đối soát đầy đủ.');
  const byDay=rows.find(r=>r.day===today);
  const prev=rows.find(r=>r.day===yesterday);
  const net=(row:Pick<Row,'received'|'refunded'>|undefined)=>BigInt(row?.received??'0')-BigInt(row?.refunded??'0');
  return {scope:'VERIFIED_FIXTURE_SOURCES' as const,asOf:at.toISOString(),day:today,
    receivedVnd:byDay?.received??'0',refundedVnd:byDay?.refunded??'0',netVnd:net(byDay).toString(),invoiceCount:byDay?.count??0,
    versusYesterday:percent(net(byDay),net(prev)),
    versusPreviousMonth:percent(sum(rows.filter(r=>r.day>=month).map(r=>net(r).toString())),
      sum(rows.filter(r=>r.day<month).map(r=>r.priorNet)))};
}
