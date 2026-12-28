import { invoiceSettlement } from './invoice-settlement.js';
import { sql,type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

type Check = {
  brokenTransfers:number; brokenReversals:number; brokenDeposits:number; brokenInvoices:number;
  brokenSalesReturns:number; inactiveNonzero:number; retainedDepositVnd:string;
};

export async function reconcileCashbook(db:Kysely<Schema>) {
  // The historical refund views include recursive booking lineage. JIT compilation
  // dominates this finite read-only reconciliation; disable it for this transaction
  // only, keeping all checks and the single consistent snapshot unchanged.
  if(db.isTransaction)return readChecks(db);
  return db.transaction().setAccessMode('read only').execute(async trx=>{
    await sql`set local jit=off`.execute(trx);
    return readChecks(trx);
  });
}
async function readChecks(db:Kysely<Schema>){
  const {rows:[row]}=await sql<Check>`
    with transfer_legs as (
      select t.id,count(e.id) as count, coalesce(sum(e.amount_vnd),0) as net,
        count(e.id) filter(where e.account_id=t.from_account_id and e.amount_vnd=-t.amount_vnd) as debit,
        count(e.id) filter(where e.account_id=t.to_account_id and e.amount_vnd=t.amount_vnd) as credit,
        count(r.id) as reversals
      from cashbook_transfers t left join cashbook_cash_entries e on e.transfer_id=t.id
      left join cashbook_cash_entries r on r.reverses_id=e.id group by t.id
    ), deposit_balances as (
      select d.id,d.amount_vnd-coalesce(a.amount_vnd,0)-coalesce(da.amount_vnd,0)+coalesce(x.refunded,0) as available,b.status,
        d.entry_kind,b.completed_invoice_id,a.invoice_id,b.completed_delivery_invoice_id,da.invoice_id as delivery_invoice_id
      from cashbook_cash_entries d join bookings b on b.id=booking_effective_id(d.booking_id)
      left join cashbook_deposit_allocations a on a.receipt_id=d.id
      left join cashbook_delivery_deposit_allocations da on da.receipt_id=d.id and da.released_at is null
      left join lateral (select sum(amount_vnd) as refunded from cashbook_cash_entries where refunds_id=d.id) x on true
      where d.entry_kind='DEPOSIT' or a.receipt_id is not null
    ), invoice_cleared as (${invoiceSettlement})
    select
      (select count(*)::int from transfer_legs where count<>2 or net<>0 or debit<>1 or credit<>1 or reversals not in (0,2)) as "brokenTransfers",
      (select count(*)::int from cashbook_cash_entries v join cashbook_cash_entries o on o.id=v.reverses_id
        where v.account_id<>o.account_id or v.amount_vnd<>-o.amount_vnd or (o.entry_kind not in ('MANUAL','TRANSFER') and not (
          o.entry_kind in ('SUPPLIER_PAYMENT','SUPPLIER_REFUND') and exists(
            select 1 from supplier_debt_operations rev where rev.id=v.supplier_debt_operation_id
              and rev.reverses_id=o.supplier_debt_operation_id and rev.kind='REVERSAL' and rev.amount_vnd=v.amount_vnd
          ) or (o.entry_kind='CUSTOMER_DEBT_RECEIPT' and exists(select 1 from customer_debt_receipt_reversals rev
              where rev.id=v.customer_debt_reversal_id and rev.receipt_id=o.customer_debt_receipt_id))))
      ) as "brokenReversals",
      (select count(*)::int from deposit_balances where available<0 or entry_kind<>'DEPOSIT' or
        (invoice_id is not null and invoice_id is distinct from completed_invoice_id) or
        (delivery_invoice_id is not null and delivery_invoice_id is distinct from completed_delivery_invoice_id)) as "brokenDeposits",
      ((select count(*)::int from invoice_cleared where not balanced)
        +(select count(*)::int from delivery_cod_allocations a
          left join lateral(select coalesce(sum(amount_vnd) filter(where entry_kind='DELIVERY_COD'),0) as receipt,
            coalesce(-sum(amount_vnd) filter(where entry_kind='DELIVERY_COD_FEE'),0) as fee
            from cashbook_cash_entries where delivery_cod_id=a.id) v on true
          where v.receipt<>a.gross_vnd or v.fee<>a.fee_vnd or v.receipt-v.fee<>a.net_vnd)
        +(select count(*)::int from delivery_invoices i where i.prepaid_vnd<>coalesce((select sum(p.amount_vnd) from delivery_invoice_payments p where p.invoice_id=i.id),0)
          or exists(select 1 from delivery_invoice_payments p where p.invoice_id=i.id and (
            not exists(select 1 from cashbook_cash_entries e where e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.amount_vnd=p.amount_vnd and e.account_id=p.account_id)
            or (i.status='CANCELLED') is distinct from exists(select 1 from cashbook_cash_entries e where e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_REFUND' and e.amount_vnd=-p.amount_vnd and e.account_id=p.account_id))))
        +(select count(*)::int from (select s.id from shipments s join delivery_invoices i on i.id=s.invoice_id
          join delivery_cod_allocations a on a.shipment_id=s.id group by s.id,s.state,i.cod_vnd
          having s.state<>'DELIVERED' or sum(a.gross_vnd)>i.cod_vnd) invalid_cod)) as "brokenInvoices",
      (select count(*)::int from sales_pos_return_postings p join sales_pos_returns r on r.id=p.return_id
        left join lateral (
          select coalesce(-sum(v.amount_vnd),0) as paid,
            coalesce(bool_or((xr.voucher_id is null and (d.voucher_id is null or d.return_id<>r.id or allowed.receipt_id is null or src.amount_vnd<=0)) or v.amount_vnd>=0 or exists(select 1 from cashbook_cash_entries x where x.reverses_id=v.id)),false) as invalid
          from cashbook_cash_entries v left join sales_pos_return_disbursements d on d.voucher_id=v.id
          left join cashbook_cash_entries src on src.id=d.receipt_id
          left join sales_pos_refund_sources allowed on allowed.receipt_id=d.receipt_id and allowed.invoice_id=r.invoice_id left join sales_exchange_refunds_verified xr on xr.voucher_id=v.id and xr.pos_return_id=r.id where v.return_id=r.id
        ) settlement on true
        where p.debt_offset_vnd+p.refund_due_vnd+p.exchange_credit_vnd<>r.refund_vnd or settlement.invalid or settlement.paid>p.refund_due_vnd)
      + (select count(*)::int from (
          select d.receipt_id from sales_pos_return_disbursements d join cashbook_cash_entries v on d.voucher_id=v.id
          join cashbook_cash_entries src on src.id=d.receipt_id group by d.receipt_id,src.amount_vnd
          having -sum(v.amount_vnd)>src.amount_vnd
        ) over_receipt)
      + (select count(*)::int from (
         select d.receipt_id,r.invoice_id from sales_pos_return_disbursements d join cashbook_cash_entries v on v.id=d.voucher_id
          join sales_pos_returns r on r.id=d.return_id left join sales_pos_refund_sources src on src.receipt_id=d.receipt_id and src.invoice_id=r.invoice_id
          group by d.receipt_id,r.invoice_id,src.amount_vnd having src.amount_vnd is null or -sum(v.amount_vnd)>src.amount_vnd
        ) over_allocated)
      + (select count(*)::int from (
          select r.invoice_id from sales_pos_return_postings p join sales_pos_returns r on r.id=p.return_id
          left join sales_pos_receivables d on d.invoice_id=r.invoice_id
          group by r.invoice_id,d.amount_vnd having sum(p.debt_offset_vnd)>coalesce(d.amount_vnd,0)
        ) over_debt)
      + (select count(*)::int from delivery_sales_returns r left join lateral (
          select coalesce(-sum(v.amount_vnd),0) as paid,coalesce(bool_or((xr.voucher_id is null and (d.voucher_id is null or d.return_id<>r.id or src.source_id is null)) or v.amount_vnd>=0 or exists(select 1 from cashbook_cash_entries x where x.reverses_id=v.id)),false) as invalid
          from cashbook_cash_entries v left join delivery_sales_return_disbursements d on d.voucher_id=v.id
          left join delivery_refund_origins src on src.shipment_id=r.shipment_id and src.source_id=coalesce(d.receipt_id,d.carrier_shortfall_id) left join sales_exchange_refunds_verified xr on xr.voucher_id=v.id and xr.delivery_return_id=r.id where v.delivery_sales_return_id=r.id
        ) settlement on true where settlement.invalid or settlement.paid>r.refund_due_vnd
          or coalesce((select sum(l.net_vnd) from delivery_sales_return_lines l where l.return_id=r.id),0)<>r.return_value_vnd)
      + (select count(*)::int from (select src.source_id,r.shipment_id from delivery_sales_return_disbursements d join delivery_sales_returns r on r.id=d.return_id
        join cashbook_cash_entries v on v.id=d.voucher_id left join delivery_refund_origins src on src.shipment_id=r.shipment_id and src.source_id=coalesce(d.receipt_id,d.carrier_shortfall_id)
        group by src.source_id,r.shipment_id,src.amount_vnd having src.amount_vnd is null or -sum(v.amount_vnd)>src.amount_vnd) over_delivery_receipt) + (select count(*)::int from sales_exchange_refunds f where not exists(select 1 from sales_exchange_refunds_verified x where x.voucher_id=f.voucher_id)) + (select count(*)::int from quick_sales_returns q where q.return_value_vnd<>coalesce((select -sum(v.amount_vnd) from cashbook_cash_entries v where v.quick_return_id=q.id),0) or q.return_value_vnd<>coalesce((select sum(l.net_vnd) from quick_sales_return_lines l where l.return_id=q.id),0)) as "brokenSalesReturns",
      (select count(*)::int from (select a.id from cashbook_cash_accounts a
        join cashbook_cash_entries v on v.account_id=a.id where not a.active group by a.id having sum(v.amount_vnd)<>0) q) as "inactiveNonzero",
      (select coalesce(sum(available),0)::text from deposit_balances where status='CANCELLED' and available>0) as "retainedDepositVnd"
  `.execute(db);
  const checks=row!;
  const {retainedDepositVnd,...errors}=checks;
  return {checks,ok:Object.values(errors).every(count=>count===0),retainedDepositVnd};
}
