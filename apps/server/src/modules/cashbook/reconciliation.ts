import { sql,type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

type Check = {
  brokenTransfers:number; brokenReversals:number; brokenDeposits:number; brokenInvoices:number;
  inactiveNonzero:number; retainedDepositVnd:string;
};

export async function reconcileCashbook(db:Kysely<Schema>) {
  const {rows:[row]}=await sql<Check>`
    with transfer_legs as (
      select t.id,count(e.id) as count, coalesce(sum(e.amount_vnd),0) as net,
        count(e.id) filter(where e.account_id=t.from_account_id and e.amount_vnd=-t.amount_vnd) as debit,
        count(e.id) filter(where e.account_id=t.to_account_id and e.amount_vnd=t.amount_vnd) as credit,
        count(r.id) as reversals
      from cashbook_transfers t left join cashbook_cash_entries e on e.transfer_id=t.id
      left join cashbook_cash_entries r on r.reverses_id=e.id group by t.id
    ), deposit_balances as (
      select d.id,d.amount_vnd-coalesce(a.amount_vnd,0)+coalesce(x.refunded,0) as available,b.status,
        d.entry_kind,b.completed_invoice_id,a.invoice_id
      from cashbook_cash_entries d join bookings b on b.id=d.booking_id
      left join cashbook_deposit_allocations a on a.receipt_id=d.id
      left join lateral (select sum(amount_vnd) as refunded from cashbook_cash_entries where refunds_id=d.id) x on true
      where d.entry_kind='DEPOSIT' or a.receipt_id is not null
    ), invoice_cleared as (
      select i.id,i.total_vnd,coalesce(e.amount_vnd,0)+sum(a.amount_vnd) as received
      from sales_pos_invoices i join cashbook_deposit_allocations a on a.invoice_id=i.id
      left join cashbook_cash_entries e on e.invoice_id=i.id group by i.id,e.amount_vnd
    )
    select
      (select count(*)::int from transfer_legs where count<>2 or net<>0 or debit<>1 or credit<>1 or reversals not in (0,2)) as "brokenTransfers",
      (select count(*)::int from cashbook_cash_entries v join cashbook_cash_entries o on o.id=v.reverses_id
        where v.account_id<>o.account_id or v.amount_vnd<>-o.amount_vnd or o.entry_kind not in ('MANUAL','TRANSFER')) as "brokenReversals",
      (select count(*)::int from deposit_balances where available<0 or entry_kind<>'DEPOSIT' or
        (invoice_id is not null and invoice_id is distinct from completed_invoice_id)) as "brokenDeposits",
      (select count(*)::int from invoice_cleared where received<>total_vnd) as "brokenInvoices",
      (select count(*)::int from (select a.id from cashbook_cash_accounts a
        join cashbook_cash_entries v on v.account_id=a.id where not a.active group by a.id having sum(v.amount_vnd)<>0) q) as "inactiveNonzero",
      (select coalesce(sum(available),0)::text from deposit_balances where status='CANCELLED' and available>0) as "retainedDepositVnd"
  `.execute(db);
  const checks=row!;
  const {retainedDepositVnd,...errors}=checks;
  return {checks,ok:Object.values(errors).every(count=>count===0),retainedDepositVnd};
}
