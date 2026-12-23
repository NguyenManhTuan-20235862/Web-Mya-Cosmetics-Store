import {sql} from 'kysely';

// A later receipt is a cash event, but only its verified allocation is earned
// goods collection. Allocation time can be later than cash receipt time.
export function verifiedPosDebtAllocations(upper:Date,includeReversed=false) {
  return sql`
    select a.id,a.invoice_id,a.amount_vnd,a.posted_at,e.id as voucher_id,e.account_id,r.id as receipt_id
    from customer_debt_allocations a join customer_debt_receipts r on r.id=a.receipt_id
    join sales_pos_receivables d on d.invoice_id=a.invoice_id and d.customer_id=r.customer_id
    join sales_pos_invoices i on i.id=a.invoice_id and i.customer_id=r.customer_id
    join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id and e.account_id=r.account_id
      and e.entry_kind='CUSTOMER_DEBT_RECEIPT' and e.amount_vnd=r.amount_vnd and e.posted_at=r.posted_at
    where a.posted_at>=r.posted_at and a.posted_at<${upper}
      and (${includeReversed} or not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id and x.posted_at<${upper}))
      and r.amount_vnd >= (select coalesce(sum(x.amount_vnd),0) from customer_debt_allocations x
        where x.receipt_id=r.id and x.posted_at<${upper})
  `;
}
