import { sql, type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';
import type { ForecastWindow } from './product-forecast.js';

export type PostedPosCashFact = {
  productId: string;
  soldBaseUnits: string;
  returnedBaseUnits: string;
};

// This source covers local settled CASH POS only. Neither empty rows nor these
// quantities attest to full Sales/Return coverage for HH36. Do not wire this
// report to estimates until an authoritative sales source contract exists.
export async function readPostedPosCashWindow(
  db: Kysely<Schema>, warehouseId: string, productIds: readonly string[], window: ForecastWindow,
): Promise<PostedPosCashFact[]> {
  if (!productIds.length) return [];
  const { startsAt, endsBefore } = window;
  const result = await sql<PostedPosCashFact>`
    with settled_lines as (
      select l.id, l.product_id, l.quantity_base, i.id as invoice_id, i.warehouse_id, i.cash_account_id,
        i.completed_at, m.id as movement_id
      from sales_pos_invoice_lines l
      join sales_pos_invoices i on i.id = l.invoice_id
      join stock_movements m on m.kind = 'POS_SALE' and m.document_type = 'POS_INVOICE' and m.document_id = i.id
        and m.line_id = l.id and m.product_id = l.product_id and m.warehouse_id = i.warehouse_id
        and m.delta = -l.quantity_base
      where i.warehouse_id = ${warehouseId}::uuid and l.product_id = any(${productIds}::uuid[])
        and i.completed_at < ${endsBefore}
        and (i.total_vnd = 0 or exists (
          select 1 from cashbook_cash_entries c
          where c.invoice_id = i.id and c.account_id = i.cash_account_id and c.amount_vnd = i.total_vnd
        ))
    ), known_events as (
      select product_id, quantity_base::bigint as sold, 0::bigint as returned
      from settled_lines where completed_at >= ${startsAt}
      union all
      select l.product_id, 0::bigint as sold, rl.quantity_base::bigint as returned
      from sales_pos_returns r
      join sales_pos_return_lines rl on rl.return_id = r.id
      join settled_lines l on l.invoice_id = r.invoice_id and l.id = rl.invoice_line_id
        and l.movement_id = rl.source_movement_id
      join stock_movements m on m.kind = 'SALES_RETURN' and m.document_type = 'SALES_RETURN' and m.document_id = r.id
        and m.line_id = rl.id and m.product_id = l.product_id and m.warehouse_id = l.warehouse_id
        and m.delta = rl.quantity_base and m.source_movement_id = l.movement_id
      where r.completed_at >= ${startsAt} and r.completed_at < ${endsBefore}
        and (r.refund_vnd = 0 or exists (
          select 1 from cashbook_cash_entries c
          where c.return_id = r.id and c.account_id = l.cash_account_id and c.amount_vnd = -r.refund_vnd
        ))
    )
    select product_id as "productId", sum(sold)::text as "soldBaseUnits", sum(returned)::text as "returnedBaseUnits"
    from known_events group by product_id order by product_id
  `.execute(db);
  return result.rows;
}
