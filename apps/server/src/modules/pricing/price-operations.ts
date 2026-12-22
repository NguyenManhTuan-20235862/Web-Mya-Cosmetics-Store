import { createHash } from 'node:crypto';
import { z } from 'zod';
import { type Kysely, type Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { calculatePrice, initialFormulaSchema, manualFormulaSchema, type PriceFormula } from './price-formula.js';
import { priceItemSelection } from './product-prices.js';

const uuid = z.uuid().toLowerCase();
const target = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('one'), productId: uuid, unitId: uuid }),
  z.strictObject({ kind: z.literal('all'), q: z.string().trim().max(100), membership: z.enum(['all', 'member', 'candidate']) }),
]);
export const priceOperationInput = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('add'), target }),
  z.strictObject({ action: z.literal('formula'), target, formula: manualFormulaSchema }),
]);
export const priceOperationApplyInput = z.strictObject({ operation: priceOperationInput, token: z.string().regex(/^[a-f0-9]{64}$/u).length(64) });
type Operation = z.infer<typeof priceOperationInput>;
const maxRows = 50_000;
const stale = () => new Problem(409, 'PRICE_PREVIEW_STALE', 'Giá hoặc tập hàng hóa đã thay đổi. Hãy xem trước lại.');

function chunks<T>(rows: readonly T[], size = 1_000) {
  const parts: T[][] = [];
  for (let start = 0; start < rows.length; start += size) parts.push(rows.slice(start, start + size));
  return parts;
}

type SourceRow = { productId: string; unitId: string; sku: string; unitName: string; factor: number; commonPrice: string | null; specialPrice: string | null };
async function selectedRows(trx: Transaction<Schema>, listId: string, input: Operation) {
  const t = input.target;
  const rows = await priceItemSelection(trx, listId, t.kind === 'all' ? t.q : '', t.kind === 'all' ? t.membership : 'all')
    .select(['p.id as productId', 'p.sku', 'u.id as unitId', 'u.name as unitName', 'pu.factor',
      'pu.sale_price_vnd as commonPrice', 'o.price_vnd as specialPrice'])
    .where('p.active', '=', true)
    .where('o.price_vnd', input.action === 'add' ? 'is' : 'is not', null)
    .$if(t.kind === 'one', q => t.kind === 'one' ? q.where('p.id', '=', t.productId).where('u.id', '=', t.unitId) : q)
    .orderBy('p.id').orderBy('u.id').limit(maxRows + 1).execute();
  if (rows.length > maxRows) throw new Problem(422, 'PRICE_TARGET_LIMIT', 'Chọn tối đa 50.000 dòng mỗi lần. Hãy thu hẹp bộ lọc.');
  if (!rows.length) throw new Problem(422, 'PRICE_TARGET_EMPTY', 'Không có dòng phù hợp để cập nhật.');
  return rows;
}

async function sources(trx: Transaction<Schema>, formula: PriceFormula, rows: SourceRow[]) {
  const productIds = [...new Set(rows.map(row => row.productId))];
  if (formula.source === 'COST' || formula.source === 'LAST_RECEIPT') {
    const warehouse = await trx.selectFrom('warehouses').select('id').where('active', '=', true).orderBy('id').executeTakeFirst();
    const costs = new Map<string, string | null>();
    if (warehouse && formula.source === 'COST') {
      for (const ids of chunks(productIds)) {
        const values = await trx.selectFrom('stock_balances').select(['product_id', 'avg_cost']).where('warehouse_id', '=', warehouse.id)
          .where('product_id', 'in', ids).execute();
        for (const v of values) costs.set(v.product_id, v.avg_cost);
      }
    }
    if (warehouse && formula.source === 'LAST_RECEIPT') {
      for (const ids of chunks(productIds)) {
        const stored = await trx.selectFrom('receipt_last_purchase_costs').select(['product_id','receipt_id','cost'])
          .where('warehouse_id', '=', warehouse.id).where('product_id', 'in', ids).execute();
        const byProduct = new Map(stored.map(v => [v.product_id, v]));
        // Legacy receipts also write exact base-unit cost to the RECEIPT movement.
        // If the most recent receipt is not the current workspace snapshot, read that movement.
        const latest = await trx.selectFrom('stock_movements').distinctOn('product_id')
          .select(['product_id','document_id','unit_cost']).where('warehouse_id', '=', warehouse.id)
          .where('product_id', 'in', ids).where('kind', '=', 'RECEIPT')
          .orderBy('product_id').orderBy('balance_version', 'desc').orderBy('id', 'desc').execute();
        for (const v of stored) costs.set(v.product_id, v.cost);
        for (const v of latest) {
          const current = byProduct.get(v.product_id);
          if (!current || current.receipt_id !== v.document_id) costs.set(v.product_id, v.unit_cost);
        }
      }
    }
    return (row: SourceRow) => ({ source: costs.get(row.productId) ?? null, factor: row.factor });
  }
  if (formula.source === 'OTHER_LIST') {
    const prices = new Map<string, string>();
    for (const ids of chunks(productIds)) {
      const values = await trx.selectFrom('sale_price_overrides').select(['product_id','unit_id','price_vnd'])
        .where('price_list_id', '=', formula.listId).where('product_id', 'in', ids).execute();
      for (const v of values) prices.set(v.product_id + '/' + v.unit_id, v.price_vnd);
    }
    return (row: SourceRow) => ({ source: prices.get(row.productId + '/' + row.unitId) ?? null, factor: 1 });
  }
  return (row: SourceRow) => ({ source: formula.source === 'CURRENT' ? row.specialPrice : row.commonPrice, factor: 1 });
}

async function collect(trx: Transaction<Schema>, actor: string, listId: string, input: Operation, lock: boolean) {
  const list = await trx.selectFrom('sale_price_lists').select(['active', 'starts_at', 'ends_at', 'formula'])
    .where('id', '=', listId).executeTakeFirst();
  if (!list) throw new Problem(404, 'PRICE_LIST_NOT_FOUND', 'Không tìm thấy bảng giá.');
  const now = new Date();
  if (!list.active || now < list.starts_at || now >= list.ends_at)
    throw new Problem(409, 'PRICE_LIST_UNAVAILABLE', 'Bảng giá chưa có hiệu lực.');
  const formula: PriceFormula = input.action === 'formula' ? input.formula :
    list.formula ? initialFormulaSchema.parse(list.formula) : { source: 'COMMON', direction: 'INCREASE', mode: 'VND', value: '0' };
  const rows = await selectedRows(trx, listId, input);
  if (lock) {
    // Lock the same product rows as the Product edit and single-row writer, always in ID order.
    const ids = [...new Set(rows.map(row => row.productId))].sort();
    for (const batch of chunks(ids)) {
      await trx.selectFrom('products').select('id').where('id', 'in', batch).orderBy('id').forNoKeyUpdate().execute();
    }
    const current = await trx.selectFrom('sale_price_lists').select('id').where('id', '=', listId)
      .where('active', '=', true).where('starts_at', '<=', new Date()).where('ends_at', '>', new Date()).forShare().executeTakeFirst();
    if (!current) throw stale();
  }
  const sourceFor = await sources(trx, formula, rows);
  const calculated = rows.map(row => {
    const { source, factor } = sourceFor(row);
    let afterPriceVnd: number;
    try { afterPriceVnd = calculatePrice(source, factor, formula); }
    catch (error) {
      if (error instanceof Problem) throw new Problem(error.status, error.code, row.sku + ' · ' + row.unitName + ': ' + error.message);
      throw error;
    }
    return { productId: row.productId, unitId: row.unitId, sku: row.sku, unitName: row.unitName,
      beforePriceVnd: row.specialPrice === null ? null : Number(row.specialPrice), afterPriceVnd, source, factor };
  });
  const token = createHash('sha256').update(JSON.stringify([actor, listId, input, formula, calculated])).digest('hex');
  return { calculated, token, formula };
}

export async function previewPriceOperation(db: Kysely<Schema>, actor: string, listId: string, operation: Operation) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const { calculated, token } = await collect(trx, actor, listId, operation, false);
    return { count: calculated.length, token, rows: calculated.slice(0, 25).map(({ source, factor, ...row }) => {
      return { ...row, sourcePrice: source, factor };
    }) };
  });
}

export async function applyPriceOperation(db: Kysely<Schema>, actor: string, listId: string, operation: Operation, token: string) {
  try {
    return await db.transaction().setIsolationLevel('serializable').execute(async trx => {
      const { calculated, token: current, formula } = await collect(trx, actor, listId, operation, true);
      if (token !== current) throw stale();
      const changed = calculated.filter(row => row.beforePriceVnd !== row.afterPriceVnd);
      for (const batch of chunks(changed)) {
        await trx.insertInto('sale_price_overrides').values(batch.map(row => ({
          price_list_id: listId, product_id: row.productId, unit_id: row.unitId, price_vnd: String(row.afterPriceVnd),
        }))).onConflict(c => c.columns(['price_list_id', 'product_id', 'unit_id'])
          .doUpdateSet(eb => ({ price_vnd: eb.ref('excluded.price_vnd') }))).execute();
      }
      const audits = new Map<string, { priceListId: string; unitId: string; before: number | null; after: number; formula: PriceFormula; source: string | null; factor: number; token: string }[]>();
      for (const row of changed) {
        const list = audits.get(row.productId) ?? [];
        list.push({ priceListId: listId, unitId: row.unitId, before: row.beforePriceVnd, after: row.afterPriceVnd,
          formula, source: row.source, factor: row.factor, token });
        audits.set(row.productId, list);
      }
      for (const batch of chunks([...audits])) {
        await trx.insertInto('audit_logs').values(batch.map(([entity_id, details]) => ({
          actor_id: actor, entity_id, action: 'product.special_prices', details: JSON.stringify(details),
        }))).execute();
      }
      return { count: calculated.length, changed: changed.length };
    });
  } catch (error) {
    if (error instanceof Problem && error.code === 'PRICE_TARGET_EMPTY') throw stale();
    if (error instanceof Error && 'code' in error && ['40001', '40P01'].includes(String(error.code))) throw stale();
    throw error;
  }
}
