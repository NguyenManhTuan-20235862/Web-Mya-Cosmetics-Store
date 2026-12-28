import { sql } from 'kysely';

// Both the ledger and reconciliation use the same proof of payment. Older invoices
// have no tender row and accept only cash receipts from their original account.
const settlementBalanced=sql`(coalesce(e.amount,0) + coalesce(a.amount,0) + coalesce(d.amount_vnd,0) + coalesce(x.credit_vnd,0) = i.total_vnd
      and coalesce(e.cash,0) = coalesce(t.cash_vnd,e.amount,0)
      and coalesce(e.bank,0) = coalesce(t.bank_vnd,0)
      and (d.invoice_id is null or d.customer_id is not distinct from i.customer_id)
      and (a.amount is null or a.same_account))`;

export const invoiceSettlement = sql`
  select i.id, e.receipts, e.voucher,
    ${settlementBalanced} as balanced
  from sales_pos_invoices i
  left join sales_pos_tenders t on t.invoice_id=i.id
  left join sales_pos_receivables d on d.invoice_id=i.id
  left join sales_exchanges x on x.new_invoice_id=i.id
  left join lateral (
    select sum(amount_vnd) as amount, bool_and(account_id is not distinct from i.cash_account_id) as same_account
    from cashbook_deposit_allocations where invoice_id=i.id
  ) a on true
  left join lateral (
    select count(*) as receipts, min(v.code) as voucher, sum(v.amount_vnd) as amount,
      sum(v.amount_vnd) filter(where v.account_id=i.cash_account_id and f.kind='CASH' and f.warehouse_id=i.warehouse_id) as cash,
      sum(v.amount_vnd) filter(where v.account_id=t.bank_account_id and f.kind='BANK') as bank
    from cashbook_cash_entries v join cashbook_cash_accounts f on f.id=v.account_id
    where v.invoice_id=i.id
  ) e on true
`;

// All customers: aggregate each receipt/deposit source once instead of doing
// two indexed probes per invoice. The scalar proof remains for selective reads.
// Keep the exact settlement predicate and account comparisons (including nulls).
export const invoiceSettlementBulk=sql`
  select i.id,${settlementBalanced} as balanced
    from sales_pos_invoices i
    left join sales_pos_tenders t on t.invoice_id=i.id
    left join sales_pos_receivables d on d.invoice_id=i.id
  left join sales_exchanges x on x.new_invoice_id=i.id
    left join (
      select a.invoice_id,sum(a.amount_vnd) as amount,
        bool_and(a.account_id is not distinct from p.cash_account_id) as same_account
      from cashbook_deposit_allocations a join sales_pos_invoices p on p.id=a.invoice_id
      group by a.invoice_id
    ) a on a.invoice_id=i.id
    left join (
      select v.invoice_id,sum(v.amount_vnd) as amount,
        sum(v.amount_vnd) filter(where v.account_id=p.cash_account_id and f.kind='CASH' and f.warehouse_id=p.warehouse_id) as cash,
        sum(v.amount_vnd) filter(where v.account_id=pt.bank_account_id and f.kind='BANK') as bank
      from cashbook_cash_entries v join cashbook_cash_accounts f on f.id=v.account_id
      join sales_pos_invoices p on p.id=v.invoice_id
      left join sales_pos_tenders pt on pt.invoice_id=p.id
      group by v.invoice_id
    ) e on e.invoice_id=i.id
`;
