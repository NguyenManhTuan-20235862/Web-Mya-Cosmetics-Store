import {sql,type Kysely} from 'kysely';

// A cash receipt can fund an invoice only up to the amount actually applied to it.
// This view never invents a second receipt when deposits or debt payments are allocated.
export async function up(db:Kysely<unknown>) {
  await sql`create view sales_pos_refund_sources as
    select i.id as invoice_id,e.id as receipt_id,e.account_id,e.amount_vnd as amount_vnd,'DIRECT'::text as source_kind
    from sales_pos_invoices i join cashbook_cash_entries e on e.invoice_id=i.id
    join cashbook_cash_accounts f on f.id=e.account_id
    where e.amount_vnd>0 and (f.kind<>'CASH' or f.warehouse_id=i.warehouse_id)
      and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
    union all
    select i.id,e.id,e.account_id,a.amount_vnd,'DEPOSIT'
    from cashbook_deposit_allocations a join sales_pos_invoices i on i.id=a.invoice_id
    join bookings b on b.id=a.booking_id and b.completed_invoice_id=i.id and b.status='COMPLETED'
    join cashbook_cash_entries e on e.id=a.receipt_id and e.booking_id=b.id and e.account_id=a.account_id
    join cashbook_cash_accounts f on f.id=e.account_id and f.kind='CASH' and f.warehouse_id=i.warehouse_id
    where e.entry_kind='DEPOSIT' and e.account_id=i.cash_account_id and b.customer_id=i.customer_id
      and a.amount_vnd=e.amount_vnd+coalesce((select sum(x.amount_vnd) from cashbook_cash_entries x where x.refunds_id=e.id),0)
      and a.amount_vnd>0 and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
    union all
    select i.id,e.id,e.account_id,sum(a.amount_vnd),'DEBT_RECEIPT'
    from customer_debt_allocations a join customer_debt_receipts r on r.id=a.receipt_id
    join sales_pos_invoices i on i.id=a.invoice_id and i.customer_id=r.customer_id
    join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id and e.account_id=r.account_id
    where e.entry_kind='CUSTOMER_DEBT_RECEIPT' and e.amount_vnd=r.amount_vnd
      and r.amount_vnd>0 and not exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id)
      and r.amount_vnd >= (select sum(x.amount_vnd) from customer_debt_allocations x where x.receipt_id=r.id)
    group by i.id,e.id,e.account_id`.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`drop view sales_pos_refund_sources`.execute(db);
}
