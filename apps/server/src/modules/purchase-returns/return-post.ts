import { createHash } from 'node:crypto';
import { sql, type Kysely, type Selectable } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { hasPermission, type Access } from '../identity/permissions.js';
import { postStock, withStockTransaction } from '../inventory/post.js';
import { costScale, parseCost } from '../inventory/stock-cost.js';
import { receiptSnapshotSchema } from '../receiving/receipt-snapshot.js';
import { readPurchaseReturnSource } from '../receiving/purchase-return-directory.js';
import { captureStoreBrand } from '../store-profile/store-brand.js';
import { returnLineValue } from './return-value.js';

export const purchaseReturnPreviewInput = z.strictObject({ expectedVersion: z.number().int().positive().max(2147483646) });
export const purchaseReturnPostInput = purchaseReturnPreviewInput.extend({ operationId: z.uuid().toLowerCase() });
export const purchaseReturnUnsavedPreviewInput = z.strictObject({ lines: z.array(z.strictObject({
  receiptLineId: z.uuid().toLowerCase(), quantity: z.number().int().min(1).max(1_000_000),
})).min(1).max(100).refine(lines => new Set(lines.map(line => line.receiptLineId)).size === lines.length) });
type Actor = Access & { id: string };
type Input = z.infer<typeof purchaseReturnPostInput>;

const checkPermission = (actor: Actor) => {
  if (!['purchase.view', 'purchase.return.view', 'purchase.return.complete'].every(permission => hasPermission(actor, permission))) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền hoàn thành phiếu trả hàng nhập.');
  }
};

async function header(db: Kysely<Schema>, actor: Actor, id: string, lock: boolean) {
  checkPermission(actor);
  const row = await db.selectFrom('purchase_returns')
    .selectAll().where('id', '=', id)
    .$if(actor.role !== 'ADMIN', query => query.where('created_by', '=', actor.id))
    .$if(lock, query => query.forUpdate()).executeTakeFirst();
  if (!row) throw new Problem(404, 'PURCHASE_RETURN_NOT_FOUND', 'Không tìm thấy phiếu trả hàng nhập.');
  return row;
}
type Header = Awaited<ReturnType<typeof header>>;

async function exactSource(db: Kysely<Schema>, actor: Actor, receiptId: string, lock: boolean,
  binding?: Pick<Header, 'warehouse_id' | 'supplier_id'>) {
  const original = await db.selectFrom('purchase_receipts').select(['id', 'completed_at', 'workspace'])
    .where('status', '=', 'COMPLETED').where('id', '=', receiptId)
    .$if(actor.role !== 'ADMIN' && !hasPermission(actor, 'purchase.view.others'), query => query.where(eb =>
      eb.or([eb('created_by', '=', actor.id), eb('assigned_to', '=', actor.id)])))
    .$if(lock, query => query.forUpdate()).executeTakeFirst();
  if (!original?.completed_at) throw new Problem(404, 'PURCHASE_RETURN_SOURCE_NOT_FOUND', 'Không tìm thấy phiếu nhập gốc đã hoàn thành.');
  if (!original.workspace) throw new Problem(409, 'PURCHASE_RETURN_RECONCILE', 'Phiếu nhập cũ cần đối soát trước khi trả.');
  const source = await readPurchaseReturnSource(db, actor, receiptId);
  if (binding && (source.warehouseId !== binding.warehouse_id || source.supplierId !== binding.supplier_id)) {
    throw new Problem(409, 'PURCHASE_RETURN_SOURCE_CHANGED', 'Kho hoặc nhà cung cấp của phiếu gốc không khớp.');
  }
  const doc = await db.selectFrom('documents').select('snapshot').where('receipt_id', '=', receiptId).executeTakeFirst();
  const parsed = receiptSnapshotSchema.safeParse(doc?.snapshot);
  if (!parsed.success || parsed.data.paidMinor === undefined ||
    parsed.data.lines.reduce((total, line) => total + BigInt(line.lineTotalMinor), 0n) !== BigInt(parsed.data.totalMinor)) {
    throw new Problem(409, 'PURCHASE_RETURN_RECONCILE', 'Giá trị ròng và thanh toán trên phiếu nhập gốc cần đối soát.');
  }
  const debt = await db.selectFrom('supplier_receipt_debt_entries')
    .select(['kind', 'amount_vnd', 'supplier_id', 'cash_entry_id']).where('receipt_id', '=', receiptId).execute();
  const payable = BigInt(parsed.data.totalMinor);
  const paid = BigInt(parsed.data.paidMinor);
  const due = debt.find(entry => entry.kind === 'PAYABLE');
  const payment = debt.find(entry => entry.kind === 'PAYMENT');
  if (paid > payable || debt.some(entry => entry.supplier_id !== source.supplierId) ||
    (due ? BigInt(due.amount_vnd) !== payable : payable !== 0n) ||
    (payment ? !payment.cash_entry_id || BigInt(payment.amount_vnd) !== -paid : paid !== 0n)) {
    throw new Problem(409, 'PURCHASE_RETURN_RECONCILE', 'Công nợ của phiếu nhập gốc chưa khớp sổ ghi nhận.');
  }
  if (payment?.cash_entry_id) {
    const matchingReceipt = await sql<{ present: boolean }>`
      select exists(select 1 from cashbook_cash_entries
        where id = ${payment.cash_entry_id} and purchase_receipt_id = ${receiptId}
          and amount_vnd = ${(-paid).toString()}) as present
    `.execute(db);
    if (!matchingReceipt.rows[0]?.present) throw new Problem(409, 'PURCHASE_RETURN_RECONCILE', 'Phiếu chi của lần nhập gốc chưa khớp.');
  }
  return source;
}

async function calculate(db: Kysely<Schema>, actor: Actor, row: Header, expectedVersion: number, lock: boolean) {
  if (row.status !== 'DRAFT' || expectedVersion !== row.version) {
    throw new Problem(409, 'PURCHASE_RETURN_STALE', 'Phiếu đã đổi hoặc không còn là phiếu tạm. Hãy tải lại.');
  }
  const source = await exactSource(db, actor, row.receipt_id, lock, row);
  const lines = await db.selectFrom('purchase_return_lines').selectAll().where('return_id', '=', row.id).orderBy('position').execute();
  if (!lines.length) throw new Problem(422, 'PURCHASE_RETURN_EMPTY', 'Cần chọn ít nhất một dòng trả.');
  return calculateLines(db, source, lines, true);
}

type CalculationSource = Awaited<ReturnType<typeof exactSource>>;
type CalculationLine = Pick<Selectable<Schema['purchase_return_lines']>, 'id' | 'receipt_line_id' | 'source_movement_id' |
  'product_id' | 'unit_id' | 'unit_factor' | 'quantity_base' | 'quantity' | 'sku_snapshot' | 'name_snapshot' | 'unit_name'>;

// The same cumulative allocation and reconciliation for unsaved and saved returns.
async function calculateLines(db: Kysely<Schema>, source: CalculationSource, lines: CalculationLine[], checkStock: boolean) {
  const prior = await db.selectFrom('purchase_return_lines as line')
    .innerJoin('purchase_returns as receipt', 'receipt.id', 'line.return_id')
    .select('line.receipt_line_id')
    .select(eb => [eb.fn.sum<string>('line.quantity').as('quantity'), eb.fn.sum<string>('line.net_minor').as('value'),
      eb.fn.countAll<string>().as('lineCount'), eb.fn.count<string>('line.net_minor').as('valuedCount')])
    .where('receipt.receipt_id', '=', source.id).where('receipt.status', '=', 'RETURNED')
    .groupBy('line.receipt_line_id').execute();
  const priorByLine = new Map(prior.map(item => [item.receipt_line_id, item]));
  const originalMovementIds = [...new Set(lines.map(line => line.source_movement_id))];
  const moved = await db.selectFrom('stock_movements')
    .select('source_movement_id').select(eb => eb.fn.sum<string>('delta').as('quantity'))
    .where('source_movement_id', 'in', originalMovementIds).where('kind', '=', 'PURCHASE_RETURN')
    .groupBy('source_movement_id').execute();
  const movedByLine = new Map(moved.map(item => [item.source_movement_id, -Number(item.quantity)]));
  const sourceLines = new Map(source.lines.map(line => [line.id, line]));
  const requestedBySku = new Map<string, number>();
  const items = lines.map(line => {
    const original = sourceLines.get(line.receipt_line_id);
    if (!original || original.sourceMovementId !== line.source_movement_id || original.unitId !== line.unit_id ||
      original.productId !== line.product_id || original.unitFactor !== line.unit_factor ||
      line.quantity_base !== line.quantity * line.unit_factor) {
      throw new Problem(409, 'PURCHASE_RETURN_SOURCE_CHANGED', 'Dòng trả không khớp dòng nhập và đơn vị gốc.');
    }
    const previous = priorByLine.get(line.receipt_line_id);
    const previousQuantity = Number(previous?.quantity ?? '0');
    if (previous?.lineCount !== previous?.valuedCount || previousQuantity * original.unitFactor !== original.returnedQuantityBase ||
      (movedByLine.get(line.source_movement_id) ?? 0) !== original.returnedQuantityBase) {
      throw new Problem(409, 'PURCHASE_RETURN_RECONCILE', 'Lượng hoặc giá trị đã trả cần đối soát với thẻ kho.');
    }
    const requested = (requestedBySku.get(line.product_id) ?? 0) + line.quantity_base;
    if (checkStock && requested > original.onHand) {
      throw new Problem(409, 'STOCK_INSUFFICIENT', 'Không đủ tồn hiện tại để trả tất cả các dòng cùng SKU.');
    }
    requestedBySku.set(line.product_id, requested);
    const net = returnLineValue(BigInt(original.netMinor), original.quantity, line.quantity, previousQuantity, BigInt(previous?.value ?? '0'));
    return { id: line.id, receiptLineId: line.receipt_line_id, sourceMovementId: original.sourceMovementId,
      productId: line.product_id, quantityBase: line.quantity_base, netMinor: net.toString(),
      sku: line.sku_snapshot, name: line.name_snapshot, quantity: line.quantity, unitName: line.unit_name };
  });
  const total = items.reduce((sum, line) => sum + BigInt(line.netMinor), 0n);
  if (total > 999_999_999_999_999_999n) throw new Problem(422, 'PURCHASE_RETURN_VALUE_RANGE', 'Giá trị trả vượt giới hạn.');
  return { items, total };
}

/** Quote draft amounts without allocating a document code, creating a draft or reserving stock.
 * A draft may be saved with inadequate on-hand; the completion preview and posting still check stock.
 */
export async function previewUnsavedPurchaseReturn(db: Kysely<Schema>, actor: Actor, receiptId: string,
  input: z.infer<typeof purchaseReturnUnsavedPreviewInput>) {
  if (!['purchase.view', 'purchase.return.view', 'purchase.return.create'].every(permission => hasPermission(actor, permission))) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền lập phiếu trả hàng nhập.');
  }
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx => {
    const source = await exactSource(trx, actor, receiptId, false);
    const byId = new Map(source.lines.map(line => [line.id, line]));
    const requested = input.lines.map(line => {
      const original = byId.get(line.receiptLineId);
      if (!original) throw new Problem(422, 'PURCHASE_RETURN_LINE_INVALID', 'Có dòng không thuộc phiếu nhập đã chọn.');
      if (line.quantity > original.remainingQuantity) {
        throw new Problem(409, 'PURCHASE_RETURN_EXCEEDS_SOURCE', 'Số lượng vượt phần còn được trả của dòng nhập.');
      }
      return { id: original.id, receipt_line_id: original.id, source_movement_id: original.sourceMovementId,
        product_id: original.productId, unit_id: original.unitId, unit_factor: original.unitFactor,
        quantity_base: line.quantity * original.unitFactor, quantity: line.quantity, sku_snapshot: original.sku,
        name_snapshot: original.name, unit_name: original.unitName };
    });
    const calc = await calculateLines(trx, source, requested, false);
    return { totalMinor: calc.total.toString(), lines: calc.items.map(({ receiptLineId, netMinor }) => ({ receiptLineId, netMinor })) };
  });
}

const decimal = (scaled: bigint) => {
  const absolute = scaled < 0n ? -scaled : scaled;
  return (scaled < 0n ? '-' : '') + (absolute / costScale).toString() +
    '.' + (absolute % costScale).toString().padStart(6, '0');
};

export async function previewPurchaseReturn(db: Kysely<Schema>, actor: Actor, id: string, expectedVersion: number) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const row = await header(trx, actor, id, false);
    const calc = await calculate(trx, actor, row, expectedVersion, false);
    return {
      id, version: row.version, totalMinor: calc.total.toString(), debtDeltaMinor: (-calc.total).toString(),
      lines: calc.items.map(({ id, receiptLineId, quantityBase, netMinor }) => ({ id, receiptLineId, quantityBase, netMinor })),
    };
  });
}

export async function postPurchaseReturn(db: Kysely<Schema>, actor: Actor, id: string, input: Input) {
  const hash = createHash('sha256').update(JSON.stringify([id, input.expectedVersion])).digest('hex');
  return withStockTransaction(db, async trx => {
    const row = await header(trx, actor, id, true);
    if (row.status === 'RETURNED') {
      // Re-check access to the original receipt even on replay without re-pricing a posted return.
      const original = await trx.selectFrom('purchase_receipts').select('id').where('id', '=', row.receipt_id)
        .$if(actor.role !== 'ADMIN' && !hasPermission(actor, 'purchase.view.others'), query => query.where(eb =>
          eb.or([eb('created_by', '=', actor.id), eb('assigned_to', '=', actor.id)]))).executeTakeFirst();
      if (!original) throw new Problem(404, 'PURCHASE_RETURN_SOURCE_NOT_FOUND', 'Không tìm thấy phiếu nhập gốc.');
      if (row.posted_by !== actor.id || row.posting_operation_id !== input.operationId || row.posting_hash !== hash || row.total_minor === null) {
        throw new Problem(409, 'PURCHASE_RETURN_ALREADY_POSTED', 'Phiếu trả đã hoàn thành. Hãy mở lại chi tiết.');
      }
      return { id, code: row.code, status: 'RETURNED' as const, version: input.expectedVersion + 1, totalMinor: row.total_minor };
    }
    await trx.selectFrom('suppliers').select('id').where('id', '=', row.supplier_id).forShare().executeTakeFirstOrThrow();
    const { items, total } = await calculate(trx, actor, row, input.expectedVersion, true);
    const when = new Date();
    const posted = await postStock(trx, { kind: 'PURCHASE_RETURN', warehouseId: row.warehouse_id,
      documentId: id, postedAt: when, request: { actorId: actor.id, key: input.operationId } },
    items.map(line => ({ lineId: line.id, productId: line.productId, quantityBase: line.quantityBase, sourceMovementId: line.sourceMovementId })));
    const byId = new Map(posted.map(line => [line.lineId, line]));
    let cost = 0n;
    for (const line of items) {
      const unitCost = byId.get(line.id)?.unitCost;
      if (!unitCost) throw new Error('Purchase return issue did not persist unit cost');
      cost += parseCost(unitCost) * BigInt(line.quantityBase);
      await trx.updateTable('purchase_return_lines').set({ net_minor: line.netMinor, stock_unit_cost: unitCost })
        .where('id', '=', line.id).where('return_id', '=', id).executeTakeFirstOrThrow();
    }
    const next = await trx.updateTable('purchase_returns').set({
      status: 'RETURNED', completed_at: when, updated_at: when, version: row.version + 1,
      posting_operation_id: input.operationId, posting_hash: hash, posted_by: actor.id,
      total_minor: total.toString(), stock_cost_vnd: decimal(cost), purchase_difference_vnd: decimal(total * costScale - cost),
    }).where('id', '=', id).returning('version').executeTakeFirstOrThrow();
    if (total > 0n) await trx.insertInto('supplier_purchase_return_debt_entries').values({
      return_id: id, supplier_id: row.supplier_id, receipt_id: row.receipt_id, amount_vnd: (-total).toString(),
      actor_id: actor.id, posted_at: when,
    }).execute();
    const storeBrand = await captureStoreBrand(trx);
    const document = await trx.insertInto('documents').values({
      purchase_return_id: id, brand_logo_asset_id: storeBrand.logoAssetId, status: 'PENDING', object_key: null, sha256: null,
      snapshot: JSON.stringify({
        templateVersion: 'purchase-return-v1', storeBrand, code: row.code, receiptCode: row.receipt_code,
        supplier: row.supplier_name, note: row.note, completedAt: when.toISOString(), totalMinor: total.toString(),
        lines: items.map(({ sku, name, quantity, unitName, netMinor }) => ({ sku, name, quantity, unitName, netMinor })),
      }),
    }).returning('id').executeTakeFirstOrThrow();
    await trx.insertInto('jobs').values({ document_id: document.id, status: 'PENDING', lease_until: null, claim_token: null, last_error: null }).execute();
    await trx.insertInto('audit_logs').values({
      actor_id: actor.id, action: 'purchase_return.post', entity_id: id, details: JSON.stringify({ receiptId: row.receipt_id, lineCount: items.length }),
    }).execute();
    return { id, code: row.code, status: 'RETURNED' as const, version: next.version, totalMinor: total.toString() };
  });
}
