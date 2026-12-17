import { randomUUID } from 'node:crypto';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { exportLimit, renderExportName, renderTableExport, type ExportCell } from '../common-export/table-export.js';
import { requireAdmin, type Access } from '../identity/permissions.js';
import { purchaseReturnDirectoryFilters, purchaseReturnDirectoryRows, readPurchaseReturnSource } from './purchase-return-directory.js';

type Actor = Access & { id: string };
const labels = {
  code: 'Mã trả hàng nhập', receiptCode: 'Mã nhập hàng', completedAt: 'Thời gian trả', createdAt: 'Thời gian tạo',
  supplier: 'Nhà cung cấp', returnedByName: 'Người trả', createdByName: 'Người tạo', note: 'Ghi chú',
  quantityTotal: 'Tổng số lượng', itemCount: 'Số lượng mặt hàng', status: 'Trạng thái',
  supplierCode: 'Mã NCC', totalMinor: 'Giá trị trả hàng',
} as const;
type Column = keyof typeof labels;
const allColumns = Object.keys(labels) as Column[];
const defaults: readonly Column[] = ['code', 'completedAt', 'supplier', 'status'];
const canUseColumn = (actor: Actor, column: Column) => column !== 'totalMinor' || actor.role === 'ADMIN';
const statuses = { DRAFT: 'Phiếu tạm', RETURNED: 'Đã trả hàng', CANCELLED: 'Đã hủy' } as const;

export const purchaseReturnColumnsInput = z.strictObject({
  columns: z.array(z.enum(allColumns)).max(allColumns.length)
    .refine(columns => new Set(columns).size === columns.length, 'Mỗi cột chỉ được chọn một lần.'),
});
export const purchaseReturnFavoriteInput = z.strictObject({ starred: z.boolean() });
export const purchaseReturnExportInput = z.strictObject({
  format: z.enum(['csv', 'xlsx']),
  scope: z.enum(['selected', 'filtered']),
  ids: z.array(z.uuid().toLowerCase()).max(5000)
    .refine(ids => new Set(ids).size === ids.length, 'Mỗi phiếu chỉ được chọn một lần.').optional(),
  filters: purchaseReturnDirectoryFilters.optional(),
}).refine(input => input.scope === 'selected' ? Boolean(input.ids?.length) : !input.ids?.length,
  'Phạm vi xuất không khớp với danh sách đã chọn.');

export async function getPurchaseReturnListColumns(db: Kysely<Schema>, actor: Actor) {
  const row = await db.selectFrom('purchase_return_list_column_preferences').select('visible_columns')
    .where('user_id', '=', actor.id).executeTakeFirst();
  const saved = row?.visible_columns.filter((column): column is Column => Object.hasOwn(labels, column))
    .filter(column => canUseColumn(actor, column));
  return { columns: saved?.length ? saved : [...defaults] };
}

export async function savePurchaseReturnListColumns(db: Kysely<Schema>, actor: Actor, { columns }: z.infer<typeof purchaseReturnColumnsInput>) {
  if (columns.some(column => !canUseColumn(actor, column))) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền hiển thị cột tiền.');
  }
  if (!columns.length) {
    await db.deleteFrom('purchase_return_list_column_preferences').where('user_id', '=', actor.id).execute();
    return { columns: [...defaults] };
  }
  await db.insertInto('purchase_return_list_column_preferences').values({ user_id: actor.id, visible_columns: columns })
    .onConflict(conflict => conflict.column('user_id').doUpdateSet({ visible_columns: columns })).execute();
  return { columns };
}

export async function setPurchaseReturnFavorite(db: Kysely<Schema>, actor: Actor, returnId: string, starred: boolean) {
  return db.transaction().execute(async trx => {
    const row = await purchaseReturnDirectoryRows(trx, actor, {}, [returnId]).clearSelect()
      .select('r.id').forShare('r').executeTakeFirst();
    if (!row) throw new Problem(404, 'PURCHASE_RETURN_NOT_FOUND', 'Không tìm thấy phiếu trả hàng nhập');
    if (starred) {
      await trx.insertInto('purchase_return_favorites').values({ user_id: actor.id, return_id: returnId })
        .onConflict(conflict => conflict.columns(['user_id', 'return_id']).doNothing()).execute();
    } else {
      await trx.deleteFrom('purchase_return_favorites').where('user_id', '=', actor.id).where('return_id', '=', returnId).execute();
    }
    return { starred };
  });
}

type Row = Awaited<ReturnType<ReturnType<typeof purchaseReturnDirectoryRows>['execute']>>[number];
function exportCell(key: Column, row: Row): ExportCell {
  if (key === 'status') return statuses[row.status];
  if (key === 'totalMinor') {
    const amount = row.totalMinor;
    return amount === null ? null : amount.length <= 15 ? Number(amount) : amount;
  }
  return row[key] ?? null;
}

let active = 0;
export async function exportPurchaseReturnDirectory(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof purchaseReturnExportInput>) {
  requireAdmin(actor);
  if (active >= 2) throw new Problem(429, 'EXPORT_BUSY', 'Đang có lượt xuất khác. Vui lòng thử lại.');
  active++;
  try {
    const selected = input.scope === 'selected' ? input.ids : undefined;
    const filters = selected ? {} : input.filters ?? {};
    const { columns, rows } = await db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
      const { columns } = await getPurchaseReturnListColumns(trx, actor);
      const rows = await purchaseReturnDirectoryRows(trx, actor, filters, selected)
        .orderBy('r.created_at', 'desc').orderBy('r.id', 'desc').limit(exportLimit + 1).execute();
      return { columns, rows };
    });
    if (selected && rows.length !== selected.length) {
      throw new Problem(409, 'PURCHASE_RETURN_SELECTION_CHANGED', 'Có phiếu đã chọn không còn truy cập được. Hãy tải lại danh sách.');
    }
    if (rows.length > exportLimit) throw new Problem(422, 'EXPORT_ROW_LIMIT', 'Kết quả vượt quá 50.000 dòng. Hãy thu hẹp bộ lọc.');
    if (!rows.length) throw new Problem(422, 'EXPORT_EMPTY', 'Không có phiếu trả hàng nhập phù hợp để xuất.');
    const file = await renderTableExport(input.format, columns.map(key => labels[key]),
      rows.map(row => columns.map(key => exportCell(key, row))), 'Trả hàng nhập');
    await db.insertInto('audit_logs').values({ actor_id: actor.id, action: 'purchase_return.directory_export', entity_id: randomUUID(),
      details: JSON.stringify({ scope: input.scope, format: input.format, columns, rowCount: rows.length }) }).execute();
    return { ...file, name: renderExportName('TraHangNhap_DanhSach', input.format) };
  } finally { active--; }
}

export async function purchaseReturnTemplate(db: Kysely<Schema>, actor: Actor, sourceId: string) {
  const source = await db.transaction().setIsolationLevel('repeatable read')
    .execute(trx => readPurchaseReturnSource(trx, actor, sourceId));
  const eligible = source.lines.filter(line => line.remainingQuantity > 0);
  if (!eligible.length) throw new Problem(409, 'PURCHASE_RETURN_NOT_RETURNABLE', 'Phiếu nhập này không còn dòng nào được trả.');
  return renderTableExport('xlsx', ['ID dòng nhập gốc', 'Số lượng trả', 'Ghi chú'],
    eligible.map(line => [line.id, null, null]), 'Trả hàng nhập');
}
