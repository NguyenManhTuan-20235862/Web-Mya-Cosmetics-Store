import type { Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export async function readStockBalanceCost(db: Kysely<Schema>, id: string) {
  const rows = await db.selectFrom('products as product')
    .leftJoin('warehouses as warehouse', join => join.on('warehouse.active', '=', true))
    .leftJoin('stock_balances as balance', join => join
      .onRef('balance.product_id', '=', 'product.id')
      .onRef('balance.warehouse_id', '=', 'warehouse.id'))
    .select(['warehouse.id as warehouseId', 'balance.avg_cost as averageCost'])
    .where('product.id', '=', id).limit(2).execute();
  if (!rows.length) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
  // The current Store has one active warehouse. Do not invent a cross-warehouse cost.
  if (rows.length !== 1 || !rows[0]?.warehouseId) return { averageCost: null };
  return { averageCost: rows[0].averageCost };
}
