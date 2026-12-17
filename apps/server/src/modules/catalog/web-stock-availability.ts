import { sql, type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

type WebAvailability = { sku: string; availableBase: string; salePriceVnd: string };

/** ADR 0016 for the single fulfillment warehouse. Not an Origin endpoint or a reservation. */
export async function readWebStockAvailability(db: Kysely<Schema>, warehouseId: string, skus: readonly string[]) {
  const wanted = [...new Set(skus)];
  if (!wanted.length) return new Map<string, WebAvailability>();
  if (wanted.length > 100) throw new RangeError('Too many web availability SKUs');
  const { rows } = await sql<WebAvailability>`
    with sellable as (
      select p.id,p.sku,p.sale_price_vnd,w.id as warehouse_id
      from products p
      join product_units pu on pu.product_id=p.id and pu.unit_id=p.base_unit_id
        and pu.active and pu.direct_sale and pu.factor=1
      join warehouses w on w.id=${warehouseId} and w.active
      where p.sku=any(${wanted}::text[]) and p.active and p.sale_price_vnd is not null
    ), demand as (
      select l.product_id,sum(l.quantity_base) as quantity
      from booking_lines l join sellable s on s.id=l.product_id
      join bookings b on b.id=l.booking_id and b.status='OPEN'
      group by l.product_id
    )
    select s.sku, greatest(0,coalesce(sb.on_hand,0)::bigint-coalesce(d.quantity,0))::text as "availableBase",
      s.sale_price_vnd::text as "salePriceVnd"
    from sellable s
    left join stock_balances sb on sb.product_id=s.id and sb.warehouse_id=s.warehouse_id
    left join demand d on d.product_id=s.id
  `.execute(db);
  return new Map(rows.map(row => [row.sku,row] as const));
}
