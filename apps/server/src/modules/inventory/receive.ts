import type { Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';

export interface ReceiptStockLine {
  id: string;
  product_id: string;
  quantity: number;
}

export async function receiveStock(trx: Transaction<Schema>, warehouseId: string, lines: ReceiptStockLine[]) {
  const orderedLines = [...lines].sort((a, b) => a.product_id.localeCompare(b.product_id));
  for (const line of orderedLines) {
    await trx.insertInto('stock_balances').values({ warehouse_id: warehouseId, product_id: line.product_id })
      .onConflict(c => c.columns(['warehouse_id', 'product_id']).doNothing()).execute();
    const row = await trx.selectFrom('stock_balances').select(['on_hand', 'version'])
      .where('warehouse_id', '=', warehouseId).where('product_id', '=', line.product_id).forUpdate().executeTakeFirstOrThrow();
    const next = row.on_hand + line.quantity;
    await trx.updateTable('stock_balances').set({ on_hand: next, version: row.version + 1 })
      .where('warehouse_id', '=', warehouseId).where('product_id', '=', line.product_id).executeTakeFirstOrThrow();
    await trx.insertInto('stock_movements').values({
      warehouse_id: warehouseId, product_id: line.product_id, receipt_line_id: line.id, kind: 'RECEIPT',
      delta: line.quantity, quantity_before: row.on_hand, quantity_after: next,
    }).execute();
  }
}
