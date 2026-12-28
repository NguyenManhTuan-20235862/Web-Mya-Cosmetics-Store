import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { exportLimit, renderExportName, renderTableExport, type ExportFormat } from '../common-export/table-export.js';
import { hasPermission, type Access } from '../identity/permissions.js';
import type { Schema, StockMovementKind } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

import { readPosLedgerSources } from './pos-ledger-source.js';
import { readShipmentLedgerSources } from './shipment-ledger-source.js';

const stockLedgerLimit = 100;
const movementLabels = {
  RECEIPT: 'Nhập hàng', STOCKTAKE: 'Kiểm kho', POS_SALE: 'Bán tại quầy',
  PICKUP: 'Lấy hàng giao', SALES_RETURN: 'Trả hàng bán', PURCHASE_RETURN: 'Trả hàng nhập',
  DELIVERY_RETURN: 'Chuyển hoàn', OPENING: 'Tồn đầu kỳ', QUICK_RETURN:'Trả nhanh',
} satisfies Record<StockMovementKind, string>;
export const stockLedgerExportInput = z.strictObject({ format: z.enum(['xlsx', 'csv']) });

export async function readStockLedger(db: Kysely<Schema>, actor: Access & { id: string }, id: string, stocktakeSources = true, posSources = false, scope: 'screen' | 'export' = 'screen') {
  const product = await db.selectFrom('products').select('id').where('id', '=', id)
    .$if(!hasPermission(actor, 'product.inactive.view'), query => query.where('active', '=', true)).executeTakeFirst();
  if (!product) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
  const canReadReceipts = hasPermission(actor, 'purchase.view');
  const canReadOtherReceipts = hasPermission(actor, 'purchase.view.others');
  const canReadStocktakes = stocktakeSources && hasPermission(actor, 'stocktake.view');
  const canReadOtherStocktakes = hasPermission(actor, 'stocktake.view.others');
  const recentMovements = db.selectFrom('stock_movements')
    .select(['id', 'kind', 'delta', 'quantity_before', 'quantity_after', 'occurred_at', 'receipt_line_id', 'balance_version'])
    .$if(actor.role === 'ADMIN', query => query.select(['unit_cost', 'avg_cost_after']))
    .$if(canReadStocktakes, query => query.select(['document_id', 'document_type', 'line_id', 'product_id', 'warehouse_id']))
    .where('product_id', '=', id)
    .orderBy('balance_version', 'desc').orderBy('id', 'desc').limit(scope === 'export' ? exportLimit + 1 : stockLedgerLimit);
  const movements = await db.selectFrom(recentMovements.as('movement'))
    .leftJoin('purchase_receipt_lines as line', 'line.id', 'movement.receipt_line_id')
    .leftJoin('purchase_receipts as receipt', 'receipt.id', 'line.receipt_id')
    .select(['movement.id', 'movement.kind', 'movement.delta', 'movement.quantity_before as before',
      'movement.quantity_after as after', 'movement.occurred_at as occurredAt'])
    .$if(actor.role === 'ADMIN', query => query.select(['movement.unit_cost as unitCost', 'movement.avg_cost_after as avgCostAfter']))
    .select(sql<{ id: string; code: string; supplier: string } | null>`case
      when ${canReadReceipts} and receipt.status = 'COMPLETED'
        and (${canReadOtherReceipts} or receipt.created_by = ${actor.id} or receipt.assigned_to = ${actor.id})
      then jsonb_build_object('id', receipt.id, 'code', receipt.code, 'supplier', receipt.supplier_name)
    end`.as('receipt'))
    .$if(canReadStocktakes, query => query
      .leftJoin('stocktake_lines as stocktake_line', join => join.onRef('stocktake_line.id', '=', 'movement.line_id')
        .onRef('stocktake_line.stocktake_id', '=', 'movement.document_id')
        .onRef('stocktake_line.product_id', '=', 'movement.product_id'))
      .leftJoin('stocktakes as stocktake', join => join.onRef('stocktake.id', '=', 'stocktake_line.stocktake_id')
        .onRef('stocktake.warehouse_id', '=', 'movement.warehouse_id'))
      .select(sql<{ id: string; code: string } | null>`case
        when movement.kind = 'STOCKTAKE' and movement.document_type = 'STOCKTAKE' and stocktake.status = 'BALANCED'
          and (${canReadOtherStocktakes} or stocktake.created_by = ${actor.id} or stocktake.assigned_to = ${actor.id})
        then jsonb_build_object('id', stocktake.id, 'code', stocktake.code)
      end`.as('stocktake')))
    .orderBy('movement.balance_version', 'desc').orderBy('movement.id', 'desc').execute();
  if (scope === 'export' && movements.length > exportLimit)
    throw new Problem(422, 'EXPORT_ROW_LIMIT', 'Thẻ kho vượt quá 50.000 dòng. Không thể xuất toàn bộ lịch sử.');
  const pos = posSources && actor.role === 'ADMIN'
    ? await readPosLedgerSources(db, movements.filter(m => m.kind === 'POS_SALE' || m.kind === 'SALES_RETURN' || m.kind === 'QUICK_RETURN').map(m => m.id))
    : new Map<string, never>();
  const shipments = posSources
    ? await readShipmentLedgerSources(db, actor, movements.filter(m => m.kind === 'PICKUP' || m.kind === 'DELIVERY_RETURN').map(m => m.id))
    : new Map<string, never>();
  const returnMovementIds = canReadReceipts && hasPermission(actor, 'purchase.return.view')
    ? movements.filter(movement => movement.kind === 'PURCHASE_RETURN').map(movement => movement.id) : [];
  // Query only when such movements exist; older database fixtures/clients can still read plain receipts.
  const purchases = returnMovementIds.length ? await db.selectFrom('stock_movements as m')
    .innerJoin('purchase_return_lines as l', join => join.onRef('l.id', '=', 'm.line_id').onRef('l.return_id', '=', 'm.document_id')
      .onRef('l.product_id', '=', 'm.product_id').onRef('l.source_movement_id', '=', 'm.source_movement_id'))
    .innerJoin('purchase_returns as r', join => join.onRef('r.id', '=', 'l.return_id').onRef('r.warehouse_id', '=', 'm.warehouse_id'))
    .innerJoin('purchase_receipts as original', 'original.id', 'r.receipt_id')
    .select(['m.id as movementId', 'r.id', 'r.code', 'r.supplier_name as supplier'])
    .where('m.id', 'in', returnMovementIds).where('m.kind', '=', 'PURCHASE_RETURN').where('r.status', '=', 'RETURNED')
    .$if(!canReadOtherReceipts, query => query.where(eb => eb.or([
      eb('original.created_by', '=', actor.id), eb('original.assigned_to', '=', actor.id),
    ]))).execute() : [];
  const purchasesByMovement = new Map(purchases.map(({ movementId, ...entry }) => [movementId, entry]));
  return movements.map(({ receipt, stocktake, ...movement }) => {
    const source = pos.get(movement.id);
    const purchaseReturn = purchasesByMovement.get(movement.id);
    return { ...movement, ...(receipt ? { receipt } : {}), ...(stocktake ? { stocktake } : {}),
      ...(source ? { pos: source } : {}), ...(purchaseReturn ? { purchaseReturn } : {}),
      ...(shipments.has(movement.id) ? { shipment: shipments.get(movement.id)! } : {}) };
  });
}

// Excel stores at most 15 significant digits in a numeric cell. Keep larger
// exact decimals as literal text instead of silently rounding the posted cost.
function costCell(value: string | null | undefined, format: ExportFormat) {
  if (value == null) return null;
  const significantDigits = value.replace('.', '').replace(/^0+|0+$/g, '').length;
  return format === 'xlsx' && significantDigits <= 15 ? Number(value) : value;
}

export async function exportStockLedger(db: Kysely<Schema>, actor: Access & { id: string }, id: string, format: ExportFormat, posSources = false) {
  const rows = await db.transaction().setIsolationLevel('repeatable read')
    .execute(trx => readStockLedger(trx, actor, id, true, posSources, 'export'));
  if (rows.length === 0) throw new Problem(422, 'EXPORT_EMPTY', 'Thẻ kho chưa có biến động để xuất.');
  const canSeeCost = actor.role === 'ADMIN';
  const costHeaders = ['Đơn giá vốn', 'Giá vốn sau'];
  const headers = ['Thời gian', 'Chứng từ', 'Loại giao dịch', 'Đối tác', 'Thay đổi', 'Trước', 'Sau',
    ...(canSeeCost ? costHeaders : [])];
  const file = await renderTableExport(format, headers, rows.map(row => [
    row.occurredAt, row.receipt?.code ?? row.stocktake?.code ?? row.pos?.code ?? row.purchaseReturn?.code ?? row.shipment?.code ?? null, movementLabels[row.kind], row.receipt?.supplier ?? row.purchaseReturn?.supplier ?? null,
    row.delta, row.before, row.after,
    ...(canSeeCost ? [costCell(row.unitCost, format), costCell(row.avgCostAfter, format)] : []),
  ]), 'Thẻ kho');
  await db.insertInto('audit_logs').values({
    actor_id: actor.id, action: 'product.stock_ledger_export', entity_id: id,
    details: JSON.stringify({ scope: 'stock-ledger', format, filters: { productId: id, limit: exportLimit }, rowCount: rows.length }),
  }).execute();
  return { ...file, name: renderExportName('TheKho_ChiTiet', format) };
}
