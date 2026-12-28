import {sql,type RawBuilder} from 'kysely';
import {invoiceSettlement,invoiceSettlementBulk} from '../cashbook/invoice-settlement.js';
import {customerFilter,deliveryDebtEvents,deliveryDebtSourceQuery} from './customer-delivery-debt.js';

// Shared event source for the signed ledger and directory debt filtering. Keep the
// exact historical payment/return rules in one place and do not round monetary values.
export const customerLedgerEvents=(customer:string|RawBuilder<unknown>|undefined,includeDelivery:boolean)=>sql`
    select i.id,i.code,'SALE' as kind,i.completed_at as at,i.total_vnd as amount,0 as seq,i.customer_id from sales_pos_invoices i where ${customerFilter(sql`i.customer_id`,customer)}
    union all select e.id,e.code,'SALE_PAYMENT',e.posted_at,-e.amount_vnd,1,i.customer_id from cashbook_cash_entries e join sales_pos_invoices i on i.id=e.invoice_id where ${customerFilter(sql`i.customer_id`,customer)}
    union all select a.receipt_id,e.code,'DEPOSIT_APPLIED',a.posted_at,-a.amount_vnd,1,i.customer_id from cashbook_deposit_allocations a
      join cashbook_cash_entries e on e.id=a.receipt_id join sales_pos_invoices i on i.id=a.invoice_id where ${customerFilter(sql`i.customer_id`,customer)}
    union all select r.id,r.code,'RETURN',r.completed_at,-r.refund_vnd,0,i.customer_id from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where ${customerFilter(sql`i.customer_id`,customer)}
    union all select e.id,e.code,'REFUND',e.posted_at,-e.amount_vnd,1,i.customer_id from cashbook_cash_entries e join sales_pos_returns r on r.id=e.return_id
      join sales_pos_invoices i on i.id=r.invoice_id where ${customerFilter(sql`i.customer_id`,customer)}
    union all select r.id,e.code,'DEBT_RECEIPT',r.posted_at,-r.amount_vnd,1,r.customer_id from customer_debt_receipts r join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id where ${customerFilter(sql`r.customer_id`,customer)}
    union all select v.id,e.code,'DEBT_RECEIPT_REVERSAL',v.posted_at,r.amount_vnd,1,r.customer_id
      from customer_debt_receipt_reversals v join customer_debt_receipts r on r.id=v.receipt_id
      join cashbook_cash_entries e on e.customer_debt_reversal_id=v.id where ${customerFilter(sql`r.customer_id`,customer)}
    union all select customer_id,source_reference,'OPENING',as_of,amount_vnd,-1,customer_id from customer_debt_opening_balances where ${customerFilter(sql`customer_id`,customer)}
    union all select id,id::text,'ADJUSTMENT',posted_at,amount_vnd,0,customer_id from customer_debt_adjustments where ${customerFilter(sql`customer_id`,customer)}
    ${includeDelivery?sql`union all ${deliveryDebtEvents(customer)}`:sql``}
`;

// Same balance as the customer's debt ledger. A missing opening balance is reported beside it
// (debtOpeningVerified), not hidden: customers created in Store have none. An inconsistent POS or
// delivery source still invalidates the total; missing proof is not equivalent to zero.
export const customerOpeningVerified=(customer:RawBuilder<unknown>)=>sql<boolean>`exists(select 1 from customer_debt_opening_balances b where b.customer_id=${customer})`;
export function knownCustomerDebt(customer:RawBuilder<unknown>){
  return sql<string|null>`case when not exists(select 1 from sales_pos_invoices i left join (${invoiceSettlement}) settlement on settlement.id=i.id
      where i.customer_id=${customer} and settlement.balanced is not true)
    and not exists(select 1 from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id
      where i.customer_id=${customer} and not exists(select 1 from sales_pos_return_postings p where p.return_id=r.id))
    and not exists(select 1 from delivery_invoices i where i.customer_id=${customer}
      and not exists(select 1 from shipments s where s.invoice_id=i.id))
    and not exists(select 1 from (${deliveryDebtSourceQuery(customer)}) proof where proof.verified is not true)
    then (select coalesce(sum(events.amount),0) from (${customerLedgerEvents(customer,true)}) events)
    else null end`;
}

// Shared full-history source proof for broad directory balances and historical
// report totals. Only party IDs are restricted, never invoice/event dates.
export const invalidCustomerDebtSources=(candidateIds:RawBuilder<unknown>)=>sql`
    select i.customer_id from sales_pos_invoices i left join (${invoiceSettlementBulk}) settlement on settlement.id=i.id
      where i.customer_id in (${candidateIds}) and settlement.balanced is not true
    union
    select i.customer_id from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id
      where i.customer_id in (${candidateIds}) and not exists(select 1 from sales_pos_return_postings p where p.return_id=r.id)
    union
    select i.customer_id from delivery_invoices i where i.customer_id in (${candidateIds})
      and not exists(select 1 from shipments s where s.invoice_id=i.id)
    union
    select proof.customer_id from (${deliveryDebtSourceQuery(undefined,true,sql`${candidateIds}`)}) proof where proof.verified is not true
`;

// Broad directory filters: group the canonical signed ledger, and reject exactly the
// same four inconsistent-source cases as knownCustomerDebt. Missing opening is
// reported independently, as in the scalar proof.
// A balance outside the requested range cannot match; only verify candidate
// sources. In-range inconsistent sources still return null, not raw balance.
export const customerDebtSummarySet=(low?:string,high?:string)=>sql<{id:string;debt:string|null}>`
  with balances as materialized (
    select customer_id,sum(amount) amount from (${customerLedgerEvents(undefined,true)}) events group by customer_id
  ), candidates as materialized (
    select c.id,coalesce(balances.amount,0) amount from customers c left join balances on balances.customer_id=c.id
    where ${low===undefined?sql`true`:sql`coalesce(balances.amount,0)>=${low}::numeric`}
      and ${high===undefined?sql`true`:sql`coalesce(balances.amount,0)<=${high}::numeric`}
  ), invalid as materialized (
    ${invalidCustomerDebtSources(sql`select id from candidates`)}
  )
  select c.id,case when invalid.customer_id is null then c.amount::text else null end debt
  from candidates c left join invalid on invalid.customer_id=c.id
`;
