import { randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { exportLimit, renderExportName, renderTableExport } from '../common-export/table-export.js';
import { requireAdmin, type Access } from '../identity/permissions.js';
import { readStocktakeDirectoryDetail, stocktakeDirectoryFilters, stocktakeDirectoryRows } from './directory.js';

type Actor = Access & { id: string };
const labels = {
  code: 'Mã phiếu kiểm', createdAt: 'Thời gian tạo', status: 'Trạng thái', creator: 'Người tạo', lineCount: 'Số dòng hàng',
  note: 'Ghi chú', countedCount: 'Đã đếm', differenceCount: 'Có chênh lệch',
  finalizedByName: 'Người chốt/hủy', finalizedAt: 'Thời gian chốt/hủy', totalActual: 'Tổng số lượng thực tế',
  netDelta: 'Tổng chênh lệch', totalIncrease: 'Tổng lượng lệch tăng', totalDecrease: 'Tổng lượng lệch giảm',
  valueVnd: 'Giá trị chênh lệch', increaseValueVnd: 'Giá trị lệch tăng', decreaseValueVnd: 'Giá trị lệch giảm',
  // Không có nguồn tiền tương ứng với cột mơ hồ "Tổng thực tế" trong đặc tả cũ.
} as const;
type Column = keyof typeof labels;
const columns = Object.keys(labels) as Column[];
const valueColumns: ReadonlySet<Column> = new Set(['valueVnd', 'increaseValueVnd', 'decreaseValueVnd']);
const allowedColumn = (actor: Actor, key: Column) => actor.role === 'ADMIN' || !valueColumns.has(key);
const defaults: readonly Column[] = ['code', 'createdAt', 'status', 'creator', 'lineCount'];
const statuses = { DRAFT: 'Phiếu tạm', BALANCED: 'Đã cân bằng', CANCELLED: 'Đã hủy' } as const;

export const stocktakeColumnsInput = z.strictObject({
  columns: z.array(z.enum(columns)).max(columns.length)
    .refine(keys => new Set(keys).size === keys.length, 'Mỗi cột chỉ được chọn một lần.'),
});
const format = z.enum(['xlsx', 'csv']);
export const stocktakeDetailExportInput = z.strictObject({ format });
export const stocktakeExportInput = stocktakeDetailExportInput.extend({
  scope: z.enum(['selected', 'filtered']),
  ids: z.array(z.uuid().toLowerCase()).max(5000)
    .refine(ids => new Set(ids).size === ids.length, 'Mỗi phiếu chỉ được chọn một lần.').optional(),
  filters: stocktakeDirectoryFilters.optional(),
}).refine(input => input.scope === 'selected' ? Boolean(input.ids?.length) : !input.ids?.length,
  'Phạm vi xuất không khớp với danh sách đã chọn.');

export const stocktakeImportInput = z.strictObject({
  lines: z.array(z.strictObject({
    sku: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u).toUpperCase(),
    actual: z.int32().nonnegative().nullable(),
  })).min(1).max(100),
});

export async function getStocktakeColumns(db: Kysely<Schema>, actor: Actor) {
  const row = await db.selectFrom('stocktake_list_column_preferences').select('visible_columns')
    .where('user_id', '=', actor.id).executeTakeFirst();
  const saved = row?.visible_columns.filter((key): key is Column => Object.hasOwn(labels, key))
    .filter(key => allowedColumn(actor, key));
  return { columns: saved?.length ? saved : [...defaults] };
}

export async function saveStocktakeColumns(db: Kysely<Schema>, actor: Actor, { columns }: z.infer<typeof stocktakeColumnsInput>) {
  if (columns.some(key => !allowedColumn(actor, key))) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền dùng cột giá trị.');
  }
  if (!columns.length) {
    await db.deleteFrom('stocktake_list_column_preferences').where('user_id', '=', actor.id).execute();
    return { columns: [...defaults] };
  }
  await db.insertInto('stocktake_list_column_preferences').values({ user_id: actor.id, visible_columns: columns })
    .onConflict(conflict => conflict.column('user_id').doUpdateSet({ visible_columns: columns })).execute();
  return { columns };
}

export function stocktakeImportTemplate() {
  return renderTableExport('xlsx', ['SKU', 'Số thực tế'], [], 'Kiểm kho', { textColumns: [0] });
}

export async function previewStocktakeImport(db: Kysely<Schema>, { lines }: z.infer<typeof stocktakeImportInput>) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const warehouses = await trx.selectFrom('warehouses').select('id').where('active', '=', true).limit(2).execute();
    if (warehouses.length !== 1) throw new Problem(409, 'STOCKTAKE_WAREHOUSE', 'Cần đúng một kho đang hoạt động để xem trước tệp.');
    const skus = [...new Set(lines.map(line => line.sku))];
    const rows = await trx.selectFrom('products as p').innerJoin('units as u', 'p.base_unit_id', 'u.id')
      .leftJoin('stock_balances as b', join => join.onRef('b.product_id', '=', 'p.id').on('b.warehouse_id', '=', warehouses[0]!.id))
      .select(['p.id', 'p.sku', 'p.name', 'p.active', 'u.id as unitId', 'u.name as unit'])
      .select([sql<number>`coalesce(b.on_hand, 0)`.as('onHand'), sql<number>`coalesce(b.version, 0)`.as('version')])
      .where('p.sku', 'in', skus).execute();
    const found = new Map(rows.map(row => [row.sku, row]));
    const seen = new Set<string>();
    const errors: string[] = [];
    const items = lines.flatMap(({ sku, actual }, i) => {
      const row = found.get(sku);
      if (seen.has(sku)) { errors.push('Dòng nhập ' + (i + 1) + ': SKU ' + sku + ' bị trùng.'); return []; }
      seen.add(sku);
      if (!row) { errors.push('Dòng nhập ' + (i + 1) + ': Không tìm thấy đúng SKU ' + sku + ' có đơn vị cơ bản.'); return []; }
      return [{ ...row, actual }];
    });
    return { items: errors.length ? [] : items, errors };
  });
}

async function log(db: Kysely<Schema>, actor: Actor, scope: string, formatName: string, rowCount: number, fields?: Column[]) {
  await db.insertInto('audit_logs').values({ actor_id: actor.id, action: 'stocktake.export', entity_id: randomUUID(),
    details: JSON.stringify({ scope, format: formatName, rowCount, ...(fields ? { columns: fields } : {}) }) }).execute();
}

let active = 0;
export async function exportStocktakes(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof stocktakeExportInput>) {
  requireAdmin(actor);
  if (active >= 2) throw new Problem(429, 'EXPORT_BUSY', 'Đang có lượt xuất khác. Vui lòng thử lại.');
  active++;
  try {
    const selected = input.scope === 'selected' ? input.ids : undefined;
    const filters = selected ? {} : input.filters ?? {};
    const { keys, rows } = await db.transaction().setIsolationLevel('repeatable read').execute(async trx => ({
      keys: (await getStocktakeColumns(trx, actor)).columns,
      rows: await stocktakeDirectoryRows(trx, actor, filters, selected)
        .orderBy('s.created_at', 'desc').orderBy('s.id', 'desc').limit(exportLimit + 1).execute(),
    }));
    if (selected && rows.length !== selected.length) {
      throw new Problem(409, 'STOCKTAKE_SELECTION_CHANGED', 'Có phiếu kiểm không còn truy cập được. Hãy tải lại danh sách.');
    }
    if (rows.length > exportLimit) throw new Problem(422, 'EXPORT_ROW_LIMIT', 'Kết quả vượt quá 50.000 dòng. Hãy thu hẹp bộ lọc.');
    if (!rows.length) throw new Problem(422, 'EXPORT_EMPTY', 'Không có phiếu kiểm phù hợp để xuất.');
    const file = await renderTableExport(input.format, keys.map(key => labels[key]),
      rows.map(row => keys.map(key => key === 'status' ? statuses[row.status] : row[key] ?? null)), 'Kiểm kho', {
        decimalAmountColumns: keys.flatMap((key, index) => key === 'valueVnd' || key === 'increaseValueVnd' || key === 'decreaseValueVnd' ? [index] : []),
      });
    await log(db, actor, input.scope, input.format, rows.length, keys);
    return { ...file, name: renderExportName('KiemKho_DanhSach', input.format) };
  } finally { active--; }
}

export async function exportStocktakeDetail(db: Kysely<Schema>, actor: Actor, id: string, output: z.infer<typeof format>) {
  requireAdmin(actor);
  const receipt = await readStocktakeDirectoryDetail(db, actor, id);
  const headers = ['Mã phiếu kiểm', 'Trạng thái', 'SKU', 'Tên hàng lúc lập phiếu', 'Đơn vị', 'Tồn lúc kiểm', 'Số thực tế', 'Chênh lệch'];
  const items = receipt.lines.map(line => [receipt.code, statuses[receipt.status], line.sku, line.name, line.unit,
    line.onHand, line.actual, line.difference]);
  const file = await renderTableExport(output, headers, items, 'Chi tiết phiếu kiểm');
  await log(db, actor, 'detail', output, items.length);
  return { ...file, name: renderExportName('KiemKho_ChiTiet', output) };
}
