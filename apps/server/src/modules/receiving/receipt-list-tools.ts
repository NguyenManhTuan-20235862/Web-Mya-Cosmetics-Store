import { randomUUID } from 'node:crypto';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { exportLimit, renderExportName, renderTableExport, type ExportCell } from '../common-export/table-export.js';
import { hasPermission, requireAdmin, type Access } from '../identity/permissions.js';
import { receiptDirectoryFilters, receiptDirectoryRows } from './receipt-directory.js';

type Actor = Access & { id: string };
const labels = {
  code: 'Mã nhập hàng', completedAt: 'Thời gian nhập', createdAt: 'Thời gian tạo', supplierCode: 'Mã NCC',
  supplier: 'Nhà cung cấp', receiverName: 'Người nhập', createdByName: 'Người tạo', itemCount: 'Số lượng mặt hàng',
  totalMinor: 'Cần trả NCC', note: 'Ghi chú', status: 'Trạng thái',
  returnCodes: 'Mã trả hàng nhập', updatedAt: 'Ngày cập nhật', quantityTotal: 'Tổng số lượng',
  merchandiseMinor: 'Tổng tiền hàng', discountMinor: 'Giảm giá', paidMinor: 'Tiền đã trả NCC',
} as const;
type Column = keyof typeof labels;
const allColumns = Object.keys(labels) as Column[];
const defaults: readonly Column[] = ['code', 'completedAt', 'supplierCode', 'supplier', 'totalMinor', 'status'];
const moneyColumns: readonly Column[] = ['totalMinor','merchandiseMinor','discountMinor','paidMinor'];
const canUseColumn = (actor: Actor, column: Column) => !moneyColumns.includes(column) || actor.role === 'ADMIN';
const defaultColumns = (actor: Actor) => defaults.filter(column => canUseColumn(actor, column));
const statuses = { DRAFT: 'Phiếu tạm', COMPLETED: 'Đã nhập hàng', CANCELLED: 'Đã hủy' } as const;

export const receiptColumnsInput = z.strictObject({
  columns: z.array(z.enum(allColumns)).max(allColumns.length)
    .refine(columns => new Set(columns).size === columns.length, 'Mỗi cột chỉ được chọn một lần.'),
});
export const receiptFavoriteInput = z.strictObject({ starred: z.boolean() });
export const receiptExportInput = z.strictObject({
  format: z.enum(['csv', 'xlsx']),
  scope: z.enum(['selected', 'filtered']),
  ids: z.array(z.uuid().toLowerCase()).max(5000)
    .refine(ids => new Set(ids).size === ids.length, 'Mỗi phiếu chỉ được chọn một lần.').optional(),
  filters: receiptDirectoryFilters.optional(),
}).refine(input => input.scope === 'selected' ? Boolean(input.ids?.length) : !input.ids?.length,
  'Phạm vi xuất không khớp với danh sách đã chọn.');

export async function getReceiptListColumns(db: Kysely<Schema>, actor: Actor) {
  const row = await db.selectFrom('receipt_list_column_preferences').select('visible_columns')
    .where('user_id', '=', actor.id).executeTakeFirst();
  const saved = row?.visible_columns.filter((column): column is Column => Object.hasOwn(labels, column))
    .filter(column => canUseColumn(actor, column));
  return { columns: saved?.length ? saved : defaultColumns(actor) };
}

export async function saveReceiptListColumns(db: Kysely<Schema>, actor: Actor, { columns }: z.infer<typeof receiptColumnsInput>) {
  if (columns.some(column => !canUseColumn(actor, column))) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền hiển thị cột tiền.');
  }
  if (!columns.length) {
    await db.deleteFrom('receipt_list_column_preferences').where('user_id', '=', actor.id).execute();
    return { columns: defaultColumns(actor) };
  }
  await db.insertInto('receipt_list_column_preferences').values({ user_id: actor.id, visible_columns: columns })
    .onConflict(conflict => conflict.column('user_id').doUpdateSet({ visible_columns: columns })).execute();
  return { columns };
}

export async function setReceiptFavorite(db: Kysely<Schema>, actor: Actor, receiptId: string, starred: boolean) {
  return db.transaction().execute(async trx => {
    const receipt = await trx.selectFrom('purchase_receipts').select('id').where('id', '=', receiptId)
      .$if(!hasPermission(actor, 'purchase.view.others'), query => query.where(eb => eb.or([
        eb('created_by', '=', actor.id), eb('assigned_to', '=', actor.id),
      ]))).forShare().executeTakeFirst();
    if (!receipt) throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập');
    if (starred) {
      await trx.insertInto('receipt_favorites').values({ user_id: actor.id, receipt_id: receiptId })
        .onConflict(conflict => conflict.columns(['user_id', 'receipt_id']).doNothing()).execute();
    } else {
      await trx.deleteFrom('receipt_favorites').where('user_id', '=', actor.id).where('receipt_id', '=', receiptId).execute();
    }
    return { starred };
  });
}

type Row = Awaited<ReturnType<ReturnType<typeof receiptDirectoryRows>['execute']>>[number];
function exportCell(key: Column, row: Row): ExportCell {
  if (key === 'status') return statuses[row.status];
  if (key === 'totalMinor' || key === 'merchandiseMinor' || key === 'discountMinor' || key === 'paidMinor') {
    const amount = row[key];
    return amount === null ? null : amount.length <= 15 ? Number(amount) : amount;
  }
  return row[key] ?? null;
}

let active = 0;
export async function exportReceiptDirectory(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof receiptExportInput>) {
  requireAdmin(actor);
  if (active >= 2) throw new Problem(429, 'EXPORT_BUSY', 'Đang có lượt xuất khác. Vui lòng thử lại.');
  active++;
  try {
    const selected = input.scope === 'selected' ? input.ids : undefined;
    const filters = selected ? {} : input.filters ?? {};
    const { columns, rows } = await db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
      const { columns } = await getReceiptListColumns(trx, actor);
      const rows = await receiptDirectoryRows(trx, actor, filters, selected)
        .orderBy('r.created_at', 'desc').orderBy('r.id', 'desc').limit(exportLimit + 1).execute();
      return { columns, rows };
    });
    if (selected && rows.length !== selected.length) {
      throw new Problem(409, 'RECEIPT_SELECTION_CHANGED', 'Có phiếu đã chọn không còn truy cập được. Hãy tải lại danh sách.');
    }
    if (rows.length > exportLimit) throw new Problem(422, 'EXPORT_ROW_LIMIT', 'Kết quả vượt quá 50.000 dòng. Hãy thu hẹp bộ lọc.');
    if (!rows.length) throw new Problem(422, 'EXPORT_EMPTY', 'Không có phiếu nhập phù hợp để xuất.');
    const file = await renderTableExport(input.format, columns.map(key => labels[key]),
      rows.map(row => columns.map(key => exportCell(key, row))), 'Phiếu nhập');
    await db.insertInto('audit_logs').values({ actor_id: actor.id, action: 'receipt.directory_export', entity_id: randomUUID(),
      details: JSON.stringify({ scope: input.scope, format: input.format, columns, rowCount: rows.length }) }).execute();
    return { ...file, name: renderExportName('PhieuNhap_DanhSach', input.format) };
  } finally { active--; }
}
