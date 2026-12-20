import { sql } from 'kysely';

// Both the ledger and reconciliation use the same proof of payment. Older invoices
// have no tender row and accept only cash receipts from their original account.
export const invoiceSettlement = sql`
  select i.id, e.receipts, e.voucher,
    (coalesce(e.amount,0) + coalesce(a.amount,0) + coalesce(d.amount_vnd,0) = i.total_vnd
      and coalesce(e.cash,0) = coalesce(t.cash_vnd,e.amount,0)
      and coalesce(e.bank,0) = coalesce(t.bank_vnd,0)
      and (d.invoice_id is null or d.customer_id is not distinct from i.customer_id)
      and (a.amount is null or a.same_account)) as balanced
  from sales_pos_invoices i
  left join sales_pos_tenders t on t.invoice_id=i.id
  left join sales_pos_receivables d on d.invoice_id=i.id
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
