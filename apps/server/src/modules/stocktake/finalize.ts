import { createHash } from 'node:crypto';
import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import { requireAdmin, type Access } from '../identity/permissions.js';
import { postStock, withStockTransaction } from '../inventory/post.js';
import { costScale, formatCost, parseCost } from '../inventory/stock-cost.js';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { readStocktakeDraft } from './drafts.js';

type Actor = Access & { id: string };
const version = z.number().int().min(1).max(2_147_483_646);
const operation = z.uuid().toLowerCase();
const initialCosts = z.array(z.strictObject({
  productId: z.uuid().toLowerCase(),
  unitCost: z.string().regex(/^\d{1,12}(?:\.\d{1,6})?$/u),
})).max(100).refine(rows => new Set(rows.map(row => row.productId)).size === rows.length,
  'Không được nhập trùng giá vốn cho một SKU.').optional();

export const stocktakePreviewInput = z.strictObject({ expectedVersion: version, initialCosts });
export const stocktakeBalanceInput = stocktakePreviewInput.extend({
  operationId: operation,
  previewToken: z.string().regex(/^[a-f0-9]{64}$/u),
});
export const stocktakeCancelInput = z.strictObject({
  reason: z.string().trim().min(1).max(1000), expectedVersion: version.optional(), operationId: operation.optional(),
}).refine(input => (input.expectedVersion !== undefined) === Boolean(input.operationId), 'Cần phiên bản và mã thao tác.');

type Balance = z.infer<typeof stocktakeBalanceInput>;
type Cancel = z.infer<typeof stocktakeCancelInput>;
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function readDocument(db: Kysely<Schema>, id: string, actor: Actor, lock: boolean, ownerOrAdmin = false) {
  const draft = await db.selectFrom('stocktakes').select([
    'id', 'code', 'status', 'warehouse_id', 'version', 'final_operation_id', 'final_input_hash', 'finalized_by', 'cancel_reason',
  ]).where('id', '=', id).$if(ownerOrAdmin && actor.role !== 'ADMIN', q => q.where('created_by', '=', actor.id))
    .$if(lock, q => q.forUpdate()).executeTakeFirst();
  if (!draft) throw new Problem(404, 'STOCKTAKE_NOT_FOUND', 'Không tìm thấy phiếu kiểm kho.');
  return draft;
}
type Doc = Awaited<ReturnType<typeof readDocument>>;
const conflicts = (draft: Doc, expectedVersion?: number) => {
  if ((expectedVersion === undefined && draft.version !== 1) ||
      (expectedVersion !== undefined && draft.version !== expectedVersion)) {
    throw new Problem(409, 'STOCKTAKE_DRAFT_STALE', 'Phiếu đã được sửa. Hãy tải lại trước khi tiếp tục.');
  }
  if (draft.version >= 2_147_483_647) throw new Problem(409, 'STOCKTAKE_DRAFT_STALE', 'Phiên bản phiếu vượt giới hạn.');
};

function replay(draft: Doc, actor: Actor, id: string | undefined, hash: string | undefined) {
  if ((draft.final_operation_id || id) &&
    !(draft.final_operation_id === id && draft.finalized_by === actor.id && draft.final_input_hash === hash)) {
    throw new Problem(409, 'STOCKTAKE_OPERATION_CONFLICT', 'Phiếu đã được xử lý bằng một thao tác khác. Hãy tải lại.');
  }
}

async function lockOperation(trx: Transaction<Schema>, actorId: string, targetId: string, operationId?: string) {
  if (!operationId) return;
  await sql`select pg_advisory_xact_lock(hashtextextended(${'stocktake-final:' + actorId + ':' + operationId},0))`.execute(trx);
  const found = await trx.selectFrom('stocktakes').select('id').where('final_operation_id', '=', operationId)
    .where('finalized_by', '=', actorId).executeTakeFirst();
  if (found && found.id !== targetId) throw new Problem(409, 'STOCKTAKE_OPERATION_CONFLICT', 'Mã thao tác đã dùng cho phiếu khác.');
}

type Issue = 'UNCOUNTED' | 'RECOUNT' | 'UNIT_CHANGED' | 'COST_REQUIRED' | 'COST_INVALID' | null;

async function inspect(db: Kysely<Schema>, draft: Doc, costs: Balance['initialCosts'], trx?: Transaction<Schema>) {
  const activeWarehouse = await db.selectFrom('warehouses').select('id').where('id', '=', draft.warehouse_id)
    .where('active', '=', true).$if(Boolean(trx), q => q.forShare()).executeTakeFirst();
  if (!activeWarehouse) throw new Problem(409, 'STOCKTAKE_WAREHOUSE', 'Kho của phiếu đã ngừng hoạt động.');

  const rows = await db.selectFrom('stocktake_lines').select([
    'id', 'product_id', 'actual_quantity', 'quantity_before', 'balance_version', 'unit_id', 'sku_snapshot', 'unit_snapshot',
  ]).where('stocktake_id', '=', draft.id).orderBy('position').execute();
  const ids = rows.map(row => row.product_id).sort();
  const products = ids.length ? await db.selectFrom('products').select(['id','base_unit_id']).where('id','in',ids)
    .orderBy('id').$if(Boolean(trx),q => q.forShare()).execute() : [];
  const units = new Map(products.map(row => [row.id,row.base_unit_id]));
  if (trx && ids.length) {
    // Same order and insert-if-missing strategy as inventory/post.ts. This locks even zero-delta lines.
    await trx.insertInto('stock_balances').values(ids.map(product_id => ({ warehouse_id: draft.warehouse_id, product_id })))
      .onConflict(q => q.columns(['warehouse_id', 'product_id']).doNothing()).execute();
  }
  const balances = ids.length ? await db.selectFrom('stock_balances').select(['product_id','on_hand','version','avg_cost'])
    .where('warehouse_id','=',draft.warehouse_id).where('product_id','in',ids).orderBy('product_id')
    .$if(Boolean(trx),q => q.forUpdate()).execute() : [];
  const current = new Map(balances.map(row => [row.product_id,row]));
  const override = new Map(costs?.map(row => [row.productId, formatCost(parseCost(row.unitCost))]));

  for (const productId of override.keys()) {
    if (!rows.some(row => row.product_id === productId && row.actual_quantity !== null && row.actual_quantity > row.quantity_before)) {
      throw new Problem(422, 'STOCKTAKE_COST_NOT_APPLICABLE', 'Chỉ nhập giá vốn ban đầu cho SKU có số thực tế tăng.');
    }
  }
  const lines = rows.map(row => {
    const balance = current.get(row.product_id);
    const actual = row.actual_quantity;
    const onHand = row.quantity_before;
    const delta = actual === null ? null : actual - onHand;
    const knownCost = balance?.avg_cost ?? null;
    const suppliedCost = override.get(row.product_id);
    const requiresInitialCost = knownCost === null && delta !== null && delta > 0;
    let issue: Issue = null;
    if (units.get(row.product_id) !== row.unit_id) issue = 'UNIT_CHANGED';
    else if ((balance?.version ?? 0) !== row.balance_version || (balance?.on_hand ?? 0) !== onHand) issue = 'RECOUNT';
    else if (actual === null) issue = 'UNCOUNTED';
    else if (requiresInitialCost && suppliedCost === undefined) issue = 'COST_REQUIRED';
    else if (knownCost === null && delta !== null && delta < 0) issue = 'COST_INVALID';
    else if (knownCost !== null && suppliedCost !== undefined && parseCost(suppliedCost) !== parseCost(knownCost)) issue = 'COST_INVALID';
    else if (delta !== null && (delta > 2_147_483_647 || delta < -2_147_483_648)) issue = 'RECOUNT';
    return { id: row.id, productId: row.product_id, sku: row.sku_snapshot, unit: row.unit_snapshot, unitId: row.unit_id, onHand, actual, delta,
      currentOnHand: balance?.on_hand ?? 0, currentVersion: balance?.version ?? 0, expectedBalanceVersion: row.balance_version,
      requiresInitialCost, issue, knownCost, suppliedCost };
  });
  const totalIncrease = lines.reduce((sum, line) => sum + Math.max(0, line.delta ?? 0), 0);
  const totalDecrease = lines.reduce((sum, line) => sum + Math.max(0, -(line.delta ?? 0)), 0);
  const problem = !lines.length ? { status: 422, code: 'STOCKTAKE_UNCOUNTED', reason: 'Cần ít nhất một SKU đã đếm.' } : invalid(lines);
  const previewToken = problem ? null : digest([draft.id, draft.version, draft.warehouse_id, lines]);
  return { lines, totalIncrease, totalDecrease, netDelta: totalIncrease - totalDecrease, previewToken, problem };
}

function invalid(lines: { issue: Issue; sku: string }[]) {
  const first = lines.find(line => line.issue);
  if (!first) return null;
  const issue = first.issue;
  if (issue === 'RECOUNT') return { status: 409, code: 'STOCK_VERSION_CHANGED', reason: 'Tồn của ' + first.sku + ' đã đổi hoặc chênh lệch vượt giới hạn. Cần kiểm đếm lại.' };
  if (issue === 'UNIT_CHANGED') return { status: 409, code: 'STOCKTAKE_UNIT_CHANGED', reason: 'Đơn vị của ' + first.sku + ' đã đổi. Cần kiểm đếm lại.' };
  if (issue === 'UNCOUNTED') return { status: 422, code: 'STOCKTAKE_UNCOUNTED', reason: 'Cần nhập số thực tế cho ' + first.sku + '; 0 là đã đếm và không còn hàng.' };
  return { status: 409, code: 'STOCK_COST_UNKNOWN', reason: 'Cần xác nhận hoặc đối soát giá vốn của ' + first.sku + '.' };
}

export async function previewStocktake(db: Kysely<Schema>, actor: Actor, id: string, input: z.infer<typeof stocktakePreviewInput>) {
  requireAdmin(actor);
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const draft = await readDocument(trx, id, actor, false);
    if (draft.status !== 'DRAFT') throw new Problem(409, 'STOCKTAKE_NOT_DRAFT', 'Chỉ xem trước phiếu kiểm kho tạm.');
    conflicts(draft, input.expectedVersion);
    const { lines, totalIncrease, totalDecrease, netDelta, previewToken, problem } = await inspect(trx, draft, input.initialCosts);
    const amounts = lines.map(line => {
      const cost = line.knownCost ?? line.suppliedCost;
      if (line.issue || line.delta === null || (line.delta !== 0 && cost === undefined)) return null;
      return cost === undefined ? 0n : parseCost(cost) * BigInt(line.delta);
    });
    return {
      valueVnd: amounts.some(value => value === null) ? null : exactVnd(amounts.reduce<bigint>((sum, value) => sum + (value ?? 0n), 0n)),
      id, version: draft.version, canBalance: !problem, previewToken, totalIncrease, totalDecrease, netDelta, reason: problem?.reason ?? null,
      lines: lines.map(({ productId, sku, unit, onHand, actual, delta, currentOnHand, currentVersion, requiresInitialCost, issue }, index) =>
        ({ productId, sku, unit, onHand, actual, delta, currentOnHand, currentVersion, requiresInitialCost, issue,
          valueVnd: amounts[index] === null ? null : exactVnd(amounts[index]!) })),
    };
  });
}

const exactVnd = (scaled: bigint) => {
  const magnitude = scaled >= 0n ? scaled : -scaled;
  return (scaled < 0n ? '-' : '') + (magnitude / costScale).toString() + '.' + (magnitude % costScale).toString().padStart(6,'0');
};

export async function balanceStocktake(db: Kysely<Schema>, actor: Actor, id: string, input: Balance) {
  requireAdmin(actor);
  const costToken = input.initialCosts?.map(row => [row.productId, parseCost(row.unitCost).toString()]).sort((a,b) => a[0]!.localeCompare(b[0]!)) ?? [];
  const hash = digest(['balance', input.expectedVersion, input.previewToken, costToken]);
  await withStockTransaction(db, async trx => {
    await lockOperation(trx, actor.id, id, input.operationId);
    const draft = await readDocument(trx, id, actor, true);
    if (draft.status === 'BALANCED') { replay(draft, actor, input.operationId, hash); return; }
    if (draft.status !== 'DRAFT') throw new Problem(409, 'STOCKTAKE_NOT_DRAFT', 'Chỉ cân bằng được phiếu kiểm kho tạm.');
    conflicts(draft, input.expectedVersion);
    const summary = await inspect(trx, draft, input.initialCosts, trx);
    if (summary.problem) throw new Problem(summary.problem.status, summary.problem.code, summary.problem.reason);
    if (input.previewToken !== summary.previewToken) {
      throw new Problem(409, 'STOCKTAKE_PREVIEW_CHANGED', 'Dữ liệu khác với lúc xem trước. Hãy xem trước lại.');
    }

    const postedAt = new Date();
    const posted = await postStock(trx, {
      kind: 'STOCKTAKE', documentId: draft.id, warehouseId: draft.warehouse_id, postedAt,
      request: { actorId: actor.id, key: input.operationId },
    }, summary.lines.map(line => ({
      productId: line.productId, lineId: line.id, quantityBase: line.actual!, expectedVersion: line.expectedBalanceVersion,
      ...(line.suppliedCost !== undefined ? { unitCost: line.suppliedCost } : {}),
    })));
    const postedById = new Map(posted.map(line => [line.lineId, line]));
    let totalValue = 0n;
    const lines = summary.lines.map(line => {
      const result = postedById.get(line.id)!;
      const value = result.unitCost === null ? 0n : parseCost(result.unitCost) * BigInt(line.delta!);
      totalValue += value;
      return {
        id: line.id, productId: line.productId, sku: line.sku, unitId: line.unitId, unit: line.unit,
        quantityBefore: line.onHand, actual: line.actual, delta: line.delta, quantityAfter: result.onHand,
        versionBefore: line.expectedBalanceVersion, versionAfter: result.balanceVersion, unitCost: result.unitCost,
        valueVnd: result.unitCost === null && line.delta !== 0 ? null : exactVnd(value), movementId: result.movementId,
      };
    });
    const snapshot = { version: 1, id, code: draft.code, warehouseId: draft.warehouse_id, postedAt: postedAt.toISOString(),
      totalIncrease: summary.totalIncrease, totalDecrease: summary.totalDecrease, netDelta: summary.netDelta,
      valueVnd: exactVnd(totalValue), lines };
    await trx.updateTable('stocktakes').set({
      status: 'BALANCED', version: draft.version + 1, updated_at: postedAt, finalized_at: postedAt, finalized_by: actor.id,
      final_operation_id: input.operationId, final_input_hash: hash, final_snapshot: JSON.stringify(snapshot),
    }).where('id', '=', id).executeTakeFirstOrThrow();
    await trx.insertInto('audit_logs').values({ actor_id: actor.id, action: 'stocktake.balance', entity_id: draft.id,
      details: JSON.stringify({ code: draft.code, version: draft.version + 1, lineCount: lines.length,
        movementCount: posted.filter(line => line.movementId).length }) }).execute();
  });
  return readStocktakeDraft(db, actor, id);
}

export async function cancelStocktake(db: Kysely<Schema>, actor: Actor, id: string, input: Cancel) {
  const hash = input.operationId ? digest(['cancel', input.expectedVersion, input.reason]) : undefined;
  await withStockTransaction(db, async trx => {
    await lockOperation(trx, actor.id, id, input.operationId);
    const draft = await readDocument(trx, id, actor, true, true);
    if (draft.status === 'CANCELLED') {
      replay(draft, actor, input.operationId, hash);
      if (!input.operationId && draft.cancel_reason !== null && draft.cancel_reason !== input.reason) {
        throw new Problem(409, 'STOCKTAKE_OPERATION_CONFLICT', 'Phiếu đã hủy với lý do khác.');
      }
      return;
    }
    if (draft.status !== 'DRAFT') throw new Problem(409, 'STOCKTAKE_NOT_DRAFT', 'Phiếu đã cân bằng không được hủy.');
    conflicts(draft, input.expectedVersion);
    const timestamp = new Date();
    await trx.updateTable('stocktakes').set({
      status: 'CANCELLED', version: draft.version + 1, updated_at: timestamp, finalized_at: timestamp, finalized_by: actor.id,
      final_operation_id: input.operationId ?? null, final_input_hash: hash ?? null, cancel_reason: input.reason,
    }).where('id', '=', id).executeTakeFirstOrThrow();
    await trx.insertInto('audit_logs').values({ actor_id: actor.id, action: 'stocktake.cancel', entity_id: draft.id,
      details: JSON.stringify({ code: draft.code, reason: input.reason, version: draft.version + 1 }) }).execute();
  });
  return readStocktakeDraft(db, actor, id);
}
