import { sql, type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

type PosLedgerSource = {
  movementId: string; kind: 'INVOICE' | 'RETURN'; code: string; originalCode: string | null;
  sku: string; unit: string; quantity: number; unitPriceVnd: string; voucherCode: string | null;
};

/** Called by the fixture-only Admin ledger. Only return persisted lines with matching stock and cash postings. */
export async function readPosLedgerSources(db: Kysely<Schema>, movementIds: readonly string[]) {
  if (!movementIds.length) return new Map<string, Omit<PosLedgerSource, 'movementId'>>();
  const result = await sql<PosLedgerSource>`
    with wanted as (
      select id,kind,document_type,document_id,line_id,product_id,warehouse_id,delta,source_movement_id
      from stock_movements where id=any(${movementIds}::uuid[])
    ), settlement as (
      select i.id,i.total_vnd,count(v.id) as receipts,min(v.code) as voucher,
        coalesce(sum(v.amount_vnd),0)+coalesce(d.amount_vnd,0)+coalesce(a.amount,0) as explained
      from sales_pos_invoices i join (select distinct document_id from wanted where kind='POS_SALE' and document_type='POS_INVOICE') wi
        on wi.document_id=i.id
      left join cashbook_cash_entries v on v.invoice_id=i.id
      left join sales_pos_receivables d on d.invoice_id=i.id and d.customer_id=i.customer_id
      left join lateral (select sum(amount_vnd) amount from cashbook_deposit_allocations where invoice_id=i.id) a on true
      group by i.id,d.amount_vnd,a.amount
    ), matching as (
      select w.id,'INVOICE'::text as kind,i.code,null::text as original_code,
        l.sku,l.unit_name,l.quantity,l.unit_price_vnd,case when s.receipts=1 then s.voucher end as voucher_code
      from wanted w
      join sales_pos_invoice_lines l on l.id=w.line_id and l.invoice_id=w.document_id
        and l.product_id=w.product_id and -l.quantity_base=w.delta
      join sales_pos_invoices i on i.id=l.invoice_id and i.warehouse_id=w.warehouse_id
      join settlement s on s.id=i.id and s.explained=s.total_vnd
      where w.kind='POS_SALE' and w.document_type='POS_INVOICE'
      union all
      select w.id,'RETURN',r.code,i.code,l.sku,l.unit_name,rl.quantity,l.unit_price_vnd,c.code
      from wanted w
      join sales_pos_return_lines rl on rl.id=w.line_id and rl.return_id=w.document_id
        and rl.source_movement_id=w.source_movement_id and rl.quantity_base=w.delta
      join sales_pos_returns r on r.id=rl.return_id
      join sales_pos_invoice_lines l on l.id=rl.invoice_line_id and l.invoice_id=r.invoice_id and l.product_id=w.product_id
        and rl.quantity::bigint*l.unit_factor=rl.quantity_base
      join sales_pos_invoices i on i.id=l.invoice_id and i.warehouse_id=w.warehouse_id
      join stock_movements original on original.id=rl.source_movement_id and original.kind='POS_SALE'
        and original.document_type='POS_INVOICE' and original.document_id=i.id and original.line_id=l.id
        and original.product_id=w.product_id and original.warehouse_id=w.warehouse_id and original.delta=-l.quantity_base
      left join cashbook_cash_entries c on c.return_id=r.id and c.account_id=i.cash_account_id and c.amount_vnd=-r.refund_vnd
      where w.kind='SALES_RETURN' and w.document_type='SALES_RETURN' and (r.refund_vnd=0 or c.id is not null)
        and (i.total_vnd=0 or exists (
          select 1 from cashbook_cash_entries receipt
          where receipt.invoice_id=i.id and receipt.account_id=i.cash_account_id and receipt.amount_vnd=i.total_vnd
        ))
    )
    select id as "movementId",kind,code,original_code as "originalCode",sku,unit_name as unit,quantity,
      unit_price_vnd::text as "unitPriceVnd",voucher_code as "voucherCode"
    from matching
  `.execute(db);
  return new Map(result.rows.map(({ movementId, ...source }) => [movementId, source] as const));
}
