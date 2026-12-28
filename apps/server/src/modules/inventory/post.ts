import { createHash, randomUUID } from 'node:crypto';
import { sql, type Insertable, type Kysely, type Transaction } from 'kysely';
import type { Schema, StockMovementKind } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { costScale, divideCost, formatCost, incomingAverage, parseCost } from './stock-cost.js';

type Document<K extends StockMovementKind> = {
  warehouseId: string;
  documentId: string;
  kind: K;
  request?: { actorId: string; key: string };
  postedAt?: Date;
};
type ReturnKind = 'SALES_RETURN' | 'PURCHASE_RETURN' | 'DELIVERY_RETURN';
type Line = { lineId: string; productId: string; quantityBase: number };
type Options = { netAmountVnd?: string; expectedVersion?: number; unitCost?: string | undefined; sourceMovementId?: string };
export type StockLine<K extends StockMovementKind> = Line & (
  K extends 'RECEIPT' ? { netAmountVnd: string } :
  K extends 'STOCKTAKE' ? { expectedVersion: number; unitCost?: string } :
  K extends 'OPENING' ? { unitCost?: string } :
  K extends ReturnKind ? { sourceMovementId: string } : Record<never, never>
);
type NormalizedLine = Line & Options;
type Balance = { onHand: number; version: number; avgCost: bigint | null };
type PostedLine = { lineId: string; productId: string; movementId: string | null; balanceVersion: number;
  onHand: number; unitCost: string | null; avgCost: string | null };

const documentTypes = {
  RECEIPT: 'PURCHASE_RECEIPT', STOCKTAKE: 'STOCKTAKE', POS_SALE: 'POS_INVOICE', PICKUP: 'SHIPMENT',
  SALES_RETURN: 'SALES_RETURN', PURCHASE_RETURN: 'PURCHASE_RETURN', DELIVERY_RETURN: 'SHIPMENT', OPENING: 'OPENING', QUICK_RETURN:'QUICK_RETURN',
} satisfies Record<StockMovementKind, string>;
const maxInteger = 2_147_483_647;
const minInteger = -2_147_483_648;
const movementBatchSize = 1_000;
const inIntegerRange = (value: number) => Number.isInteger(value) && value >= minInteger && value <= maxInteger;
const isIssue = (kind: StockMovementKind) => kind === 'POS_SALE' || kind === 'PICKUP' || kind === 'PURCHASE_RETURN';
const costString = (value: bigint | null) => value === null ? null : formatCost(value);

function normalizeLines(kind: StockMovementKind, input: readonly NormalizedLine[]) {
  if (!input.length) throw new Problem(422, 'STOCK_LINES_EMPTY', 'Cần ít nhất một dòng ghi sổ');
  const lines = input.map((line): NormalizedLine => {
    const { quantityBase, expectedVersion, netAmountVnd, sourceMovementId, unitCost } = line;
    if (!inIntegerRange(quantityBase) || (kind === 'STOCKTAKE' ? quantityBase < 0
      : kind === 'OPENING' ? quantityBase === 0 : quantityBase <= 0)) {
      throw new Problem(422, 'STOCK_QUANTITY_INVALID', 'Số lượng theo đơn vị cơ bản không hợp lệ');
    }
    const basic = { lineId: line.lineId.toLowerCase(), productId: line.productId.toLowerCase(), quantityBase };
    switch (kind) {
      case 'RECEIPT':
        if (!netAmountVnd || !/^\d{1,18}$/.test(netAmountVnd)) {
          throw new Problem(422, 'STOCK_RECEIPT_VALUE_INVALID', 'Tiền hàng ròng của dòng nhập không hợp lệ');
        }
        return { ...basic, netAmountVnd: BigInt(netAmountVnd).toString() };
      case 'STOCKTAKE':
        if (expectedVersion === undefined || !inIntegerRange(expectedVersion) || expectedVersion < 0) {
          throw new Problem(422, 'STOCK_VERSION_INVALID', 'Phiên bản kiểm kho không hợp lệ');
        }
        return { ...basic, expectedVersion, unitCost: unitCost === undefined ? undefined : formatCost(parseCost(unitCost)) };
      case 'OPENING':
        return { ...basic, unitCost: unitCost === undefined ? undefined : formatCost(parseCost(unitCost)) };
      case 'SALES_RETURN':
      case 'DELIVERY_RETURN':
      case 'PURCHASE_RETURN':
        if (!sourceMovementId) throw new Problem(422, 'STOCK_SOURCE_REQUIRED', 'Cần xác định dòng kho gốc để trả hàng');
        return { ...basic, sourceMovementId: sourceMovementId.toLowerCase() };
      default:
        return basic;
    }
  });
  if (new Set(lines.map(line => line.lineId)).size !== lines.length ||
      ((kind === 'STOCKTAKE' || kind === 'OPENING') && new Set(lines.map(line => line.productId)).size !== lines.length)) {
    throw new Problem(422, 'STOCK_LINES_DUPLICATE', 'Trùng dòng chứng từ hoặc mã hàng khi ghi sổ');
  }
  return lines.sort((a, b) => a.productId.localeCompare(b.productId) || a.lineId.localeCompare(b.lineId));
}

async function claimPost(trx: Transaction<Schema>, doc: Document<StockMovementKind>, lines: readonly NormalizedLine[]) {
  const inputHash = createHash('sha256').update(JSON.stringify([doc.warehouseId, lines])).digest('hex');
  const post = await trx.insertInto('inventory_posts').values({
    kind: doc.kind, document_id: doc.documentId, warehouse_id: doc.warehouseId, input_hash: inputHash,
  }).onConflict(c => c.columns(['kind', 'document_id']).doNothing()).returning('document_id').executeTakeFirst();
  if (doc.request) {
    const { actorId, key } = doc.request;
    if (!key.trim() || key.length > 200) throw new Problem(422, 'STOCK_REQUEST_KEY_INVALID', 'Khóa yêu cầu không hợp lệ');
    const claimed = await trx.insertInto('inventory_post_requests')
      .values({ actor_id: actorId, kind: doc.kind, request_key: key, document_id: doc.documentId })
      .onConflict(c => c.columns(['actor_id', 'kind', 'request_key']).doNothing()).returning('request_key').executeTakeFirst();
    if (!claimed) {
      const request = await trx.selectFrom('inventory_post_requests').select('document_id')
        .where('actor_id', '=', actorId).where('kind', '=', doc.kind).where('request_key', '=', key).executeTakeFirstOrThrow();
      if (request.document_id !== doc.documentId) {
        throw new Problem(409, 'STOCK_REQUEST_CONFLICT', 'Khóa yêu cầu đã được dùng cho chứng từ khác');
      }
    }
  }
  if (post) return undefined;
  const previous = await trx.selectFrom('inventory_posts').select(['input_hash', 'result'])
    .where('kind', '=', doc.kind).where('document_id', '=', doc.documentId).executeTakeFirstOrThrow();
  if (previous.input_hash !== inputHash) {
    throw new Problem(409, 'STOCK_POST_CONFLICT', 'Chứng từ đã ghi sổ với nội dung khác');
  }
  if (!Array.isArray(previous.result)) throw new Error('Inventory event has no persisted result');
  return previous.result as PostedLine[];
}

async function lockReturnSources(trx: Transaction<Schema>, doc: Document<StockMovementKind>, lines: readonly NormalizedLine[]) {
  const sources = new Map<string, { productId: string; unitCost: bigint | null }>();
  const requested = new Map<string, number>();
  for (const line of lines) {
    if (line.sourceMovementId) requested.set(line.sourceMovementId, (requested.get(line.sourceMovementId) ?? 0) + line.quantityBase);
  }
  if (!requested.size) return sources;
  const ids = [...requested.keys()];
  const originals = await trx.selectFrom('stock_movements').select(['id', 'kind', 'product_id', 'warehouse_id', 'delta', 'unit_cost'])
    .where('id', 'in', ids).orderBy('id').forUpdate().execute();
  // Read the totals after acquiring the locks so concurrent returns are visible.
  const totals = await trx.selectFrom('stock_movements').select('source_movement_id')
    .select(eb => eb.fn.sum<string>('delta').as('quantity')).where('source_movement_id', 'in', ids)
    .groupBy('source_movement_id').execute();
  const returned = new Map(totals.map(row => [row.source_movement_id, Math.abs(Number(row.quantity))]));
  for (const movement of originals) {
    const sourceId = movement.id;
    const allowedKinds: StockMovementKind[] = doc.kind === 'PURCHASE_RETURN' ? ['RECEIPT']
      : doc.kind === 'DELIVERY_RETURN' ? ['PICKUP'] : ['PICKUP', 'POS_SALE'];
    if (movement.warehouse_id !== doc.warehouseId || !allowedKinds.includes(movement.kind)) {
      throw new Problem(409, 'STOCK_SOURCE_INVALID', 'Dòng kho gốc không phù hợp để trả hàng');
    }
    if ((returned.get(sourceId) ?? 0) + requested.get(sourceId)! > Math.abs(movement.delta)) {
      throw new Problem(409, 'STOCK_RETURN_EXCEEDED', 'Số lượng trả vượt lượng còn lại của dòng kho gốc');
    }
    sources.set(sourceId, { productId: movement.product_id,
      unitCost: movement.unit_cost === null ? null : parseCost(movement.unit_cost) });
  }
  for (const line of lines) {
    if (line.sourceMovementId && sources.get(line.sourceMovementId)?.productId !== line.productId) {
      throw new Problem(409, 'STOCK_SOURCE_INVALID', 'Mã hàng trả không khớp dòng kho gốc');
    }
  }
  return sources;
}

async function lockBalances(trx: Transaction<Schema>, warehouseId: string, lines: readonly NormalizedLine[]) {
  const balances = new Map<string, Balance>();
  const ids = [...new Set(lines.map(line => line.productId))];
  await trx.insertInto('stock_balances').values(ids.map(product_id => ({ warehouse_id: warehouseId, product_id })))
    .onConflict(c => c.columns(['warehouse_id', 'product_id']).doNothing()).execute();
  const rows = await trx.selectFrom('stock_balances').select(['product_id', 'on_hand', 'version', 'avg_cost'])
    .where('warehouse_id', '=', warehouseId).where('product_id', 'in', ids).orderBy('product_id').forUpdate().execute();
  for (const row of rows) {
    balances.set(row.product_id, { onHand: row.on_hand, version: row.version,
      avgCost: row.avg_cost === null ? null : parseCost(row.avg_cost) });
  }
  return balances;
}

function checkBeforePosting(kind: StockMovementKind, lines: readonly NormalizedLine[], balances: ReadonlyMap<string, Balance>) {
  const demand = new Map<string, number>();
  for (const line of lines) {
    const balance = balances.get(line.productId)!;
    if (kind === 'STOCKTAKE' && line.expectedVersion !== balance.version) {
      throw new Problem(409, 'STOCK_VERSION_CHANGED', 'Tồn kho đã thay đổi, cần kiểm đếm lại');
    }
    if (kind === 'OPENING' && (balance.version !== 0 || balance.onHand !== 0)) {
      throw new Problem(409, 'STOCK_OPENING_EXISTS', 'Mã hàng đã có số dư hoặc phát sinh kho');
    }
    if (isIssue(kind)) demand.set(line.productId, (demand.get(line.productId) ?? 0) + line.quantityBase);
  }
  for (const [id, quantity] of demand) {
    if (quantity > balances.get(id)!.onHand) {
      throw new Problem(409, 'STOCK_INSUFFICIENT', 'Không đủ tồn kho để xuất mã hàng ' + id);
    }
  }
}

function costForMovement(kind: StockMovementKind, line: NormalizedLine, balance: Balance, sourceCost?: bigint | null) {
  if (kind === 'OPENING') {
    const cost = line.unitCost === undefined ? null : parseCost(line.unitCost);
    return { unitCost: cost, avgCost: cost };
  }
  if (kind === 'RECEIPT' || kind === 'SALES_RETURN' || kind === 'DELIVERY_RETURN') {
    if (kind !== 'RECEIPT' && (sourceCost === null || sourceCost === undefined)) {
      throw new Problem(409, 'STOCK_COST_UNKNOWN', 'Dòng kho gốc chưa có giá vốn');
    }
    const value = kind === 'RECEIPT' ? BigInt(line.netAmountVnd!) * costScale : sourceCost! * BigInt(line.quantityBase);
    return { unitCost: divideCost(value, line.quantityBase),
      avgCost: incomingAverage(balance.onHand, balance.avgCost, line.quantityBase, value) };
  }
  const countedHigher = kind === 'STOCKTAKE' && line.quantityBase > balance.onHand;
  const firstCost = countedHigher && line.unitCost !== undefined ? parseCost(line.unitCost) : null;
  const cost = balance.avgCost ?? firstCost;
  if (cost === null) throw new Problem(409, 'STOCK_COST_UNKNOWN', 'Cần xác nhận giá vốn trước khi ghi sổ');
  if (firstCost !== null && firstCost !== cost) {
    throw new Problem(409, 'STOCK_COST_CHANGED', 'Giá vốn kiểm kho phải khớp giá vốn hiện tại');
  }
  return { unitCost: cost, avgCost: cost };
}

// The caller owns, validates, and locks the underlying document before posting.
export async function postStock<K extends StockMovementKind>(
  trx: Transaction<Schema>, document: Document<K>, input: readonly StockLine<NoInfer<K>>[],
): Promise<PostedLine[]> {
  const doc = { ...document, documentId: document.documentId.toLowerCase(), warehouseId: document.warehouseId.toLowerCase() };
  const lines = normalizeLines(doc.kind, input);
  const previous = await claimPost(trx, doc, lines);
  if (previous) return previous;
  const sources = await lockReturnSources(trx, doc, lines);
  const balances = await lockBalances(trx, doc.warehouseId, lines);
  checkBeforePosting(doc.kind, lines, balances);

  const receiptGroups = new Map<string, { quantity: number; value: bigint; lastId: string; average?: bigint }>();
  if (doc.kind === 'RECEIPT') {
    for (const line of lines) {
      const group = receiptGroups.get(line.productId) ?? { quantity: 0, value: 0n, lastId: line.lineId };
      group.quantity += line.quantityBase;
      group.value += BigInt(line.netAmountVnd!) * costScale;
      group.lastId = line.lineId;
      receiptGroups.set(line.productId, group);
    }
    for (const [id, group] of receiptGroups) {
      const start = balances.get(id)!;
      if (!inIntegerRange(group.quantity) || !inIntegerRange(start.onHand + group.quantity)) {
        throw new Problem(409, 'STOCK_RANGE_EXCEEDED', 'Tồn kho vượt giới hạn cho phép');
      }
      group.average = incomingAverage(start.onHand, start.avgCost, group.quantity, group.value);
    }
  }

  const movements: Insertable<Schema['stock_movements']>[] = [];
  const results: PostedLine[] = [];
  const occurredAt = doc.postedAt ?? new Date();
  for (const line of lines) {
    const balance = balances.get(line.productId)!;
    const delta = doc.kind === 'STOCKTAKE' ? line.quantityBase - balance.onHand
      : isIssue(doc.kind) ? -line.quantityBase : line.quantityBase;
    if (delta === 0) {
      results.push({ lineId: line.lineId, productId: line.productId, movementId: null, balanceVersion: balance.version,
        onHand: balance.onHand, unitCost: costString(balance.avgCost), avgCost: costString(balance.avgCost) });
      continue;
    }
    const next = balance.onHand + delta;
    const version = balance.version + 1;
    if (!inIntegerRange(delta) || !inIntegerRange(next) || version > maxInteger) {
      throw new Problem(409, 'STOCK_RANGE_EXCEEDED', 'Tồn kho vượt giới hạn cho phép');
    }
    const cost = costForMovement(doc.kind, line, balance, sources.get(line.sourceMovementId ?? '')?.unitCost);
    const receiptGroup = receiptGroups.get(line.productId);
    if (receiptGroup?.lastId === line.lineId) cost.avgCost = receiptGroup.average!;
    const unitCost = costString(cost.unitCost);
    const avgCost = costString(cost.avgCost);
    const movementId = randomUUID();
    movements.push({
      id: movementId, warehouse_id: doc.warehouseId, product_id: line.productId, kind: doc.kind,
      receipt_line_id: doc.kind === 'RECEIPT' ? line.lineId : null,
      document_type: documentTypes[doc.kind], document_id: doc.documentId, line_id: line.lineId,
      balance_version: version, source_movement_id: line.sourceMovementId ?? null, delta, quantity_before: balance.onHand,
      quantity_after: next, unit_cost: unitCost, avg_cost_after: avgCost, occurred_at: occurredAt,
    });
    balances.set(line.productId, { onHand: next, version, avgCost: cost.avgCost });
    results.push({ lineId: line.lineId, productId: line.productId, movementId, balanceVersion: version, onHand: next, unitCost, avgCost });
  }
  if (movements.length) {
    const updates = [...new Set(movements.map(m => m.product_id))].map(product_id => {
      const balance = balances.get(product_id)!;
      return { product_id, on_hand: balance.onHand, version: balance.version, avg_cost: costString(balance.avgCost) };
    });
    await sql`update stock_balances b set on_hand = v.on_hand, version = v.version, avg_cost = v.avg_cost
      from jsonb_to_recordset(${JSON.stringify(updates)}::jsonb)
        as v(product_id uuid, on_hand integer, version integer, avg_cost numeric)
      where b.warehouse_id = ${doc.warehouseId} and b.product_id = v.product_id`.execute(trx);
  }
  for (let index = 0; index < movements.length; index += movementBatchSize) {
    await trx.insertInto('stock_movements').values(movements.slice(index, index + movementBatchSize)).execute();
  }
  await trx.updateTable('inventory_posts').set({ result: JSON.stringify(results) })
    .where('kind', '=', doc.kind).where('document_id', '=', doc.documentId).executeTakeFirstOrThrow();
  return results;
}

export async function withStockTransaction<T>(
  db: Kysely<Schema>, execute: (trx: Transaction<Schema>) => Promise<T>, onRetry?: (code: string, attempt: number) => void,
) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction().execute(execute);
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : undefined;
      if (attempt === 3 || (code !== '40P01' && code !== '40001')) throw error;
      onRetry?.(code, attempt);
    }
  }
}
