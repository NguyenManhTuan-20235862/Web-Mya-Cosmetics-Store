import { randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { hasMoneyRange } from './supplier-directory-filter.js';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { exportLimit, renderExportName, renderTableExport } from '../common-export/table-export.js';
import { listSuppliersForExport, supplierFilters, supplierMoneyColumns, type SupplierColumn } from './suppliers.js';

const labels = {
  code: 'Mã nhà cung cấp', name: 'Tên nhà cung cấp', groupName: 'Nhóm nhà cung cấp', createdAt: 'Ngày tạo',
  phone: 'Điện thoại', email: 'Email', address: 'Địa chỉ', notes: 'Ghi chú', companyName: 'Tên công ty',
  taxCode: 'Mã số thuế', identityNumber: 'Số CCCD/CMND',
  province: 'Khu vực', ward: 'Phường/Xã', createdByName: 'Người tạo',
  grossVnd: 'Tổng mua', netVnd: 'Mua trừ trả hàng', debtVnd: 'Nợ ghi nhận',
} satisfies Record<SupplierColumn, string>;
const columnKeys = Object.keys(labels) as SupplierColumn[];
const columnSchema = z.enum(columnKeys);
const basic: readonly SupplierColumn[] = ['code', 'name', 'groupName', 'createdAt'];
const adminDefaults: readonly SupplierColumn[] = ['code', 'name', 'groupName', 'phone', 'createdAt'];

export const supplierColumnsInput = z.strictObject({
  columns: z.array(columnSchema).max(columnKeys.length)
    .refine(columns => new Set(columns).size === columns.length, 'Mỗi cột chỉ được chọn một lần.'),
});

export const supplierExportInput = z.strictObject({
  format: z.enum(['csv', 'xlsx']),
  scope: z.enum(['selected', 'filtered']),
  ids: z.array(z.uuid().toLowerCase()).max(5000)
    .refine(ids => new Set(ids).size === ids.length, 'Mỗi mã chỉ được chọn một lần.').optional(),
  filters: supplierFilters.optional(),
}).refine(input => input.scope === 'selected' ? Boolean(input.ids?.length) : !input.ids?.length,
  'Phạm vi xuất không khớp với danh sách đã chọn.');

const moneyColumn = (key: SupplierColumn) => (supplierMoneyColumns as readonly string[]).includes(key);
const allowed = (key: SupplierColumn, admin: boolean, finance: boolean) => (admin || basic.includes(key)) && (!moneyColumn(key) || finance);
const defaults = (admin: boolean, finance: boolean) => admin ? [...adminDefaults, ...(finance ? supplierMoneyColumns : [])] : [...basic];

export async function getSupplierListColumns(db: Kysely<Schema>, userId: string, admin: boolean, finance = false) {
  const row = await db.selectFrom('supplier_list_column_preferences').select(['visible_columns', 'finance_columns_configured'])
    .where('user_id', '=', userId).executeTakeFirst();
  const saved = row?.visible_columns.filter((key): key is SupplierColumn => Object.hasOwn(labels, key))
    .filter(key => allowed(key, admin, finance));
  return { columns: saved?.length ? [...saved, ...(admin && finance && !row?.finance_columns_configured
    ? supplierMoneyColumns.filter(column => !saved.includes(column)) : [])] : defaults(admin, finance) };
}

export async function saveSupplierListColumns(db: Kysely<Schema>, userId: string, admin: boolean,
  { columns }: z.infer<typeof supplierColumnsInput>, finance = false) {
  if (columns.some(key => !allowed(key, admin, finance))) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền hiển thị cột này.');
  }
  if (!columns.length) {
    await db.deleteFrom('supplier_list_column_preferences').where('user_id', '=', userId).execute();
    return { columns: defaults(admin, finance) };
  }
  await db.insertInto('supplier_list_column_preferences').values({ user_id: userId, visible_columns: columns, finance_columns_configured: finance })
    .onConflict(conflict => conflict.column('user_id').doUpdateSet({ visible_columns: columns, finance_columns_configured: finance })).execute();
  return { columns };
}

let active = 0;
export async function exportSuppliers(db: Kysely<Schema>, userId: string, input: z.infer<typeof supplierExportInput>, finance = false) {
  if (active >= 2) throw new Problem(429, 'EXPORT_BUSY', 'Đang có lượt xuất khác. Vui lòng thử lại.');
  active++;
  try {
    const selected = input.scope === 'selected' ? input.ids : undefined;
    const filters = input.filters ?? {};
    const { columns, rows } = await db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
      const { columns } = await getSupplierListColumns(trx, userId, true, finance);
      if (hasMoneyRange(filters) || columns.some(moneyColumn)) await sql`set local jit=off`.execute(trx);
      return { columns, rows: await listSuppliersForExport(trx, filters, selected, columns, exportLimit + 1) };
    });
    if (selected && selected.length !== rows.length) {
      throw new Problem(409, 'SUPPLIER_SELECTION_CHANGED', 'Có nhà cung cấp đã chọn không còn tồn tại. Hãy tải lại danh sách.');
    }
    if (rows.length > exportLimit) throw new Problem(422, 'EXPORT_ROW_LIMIT', 'Kết quả vượt quá 50.000 dòng. Hãy thu hẹp bộ lọc.');
    if (!rows.length) throw new Problem(422, 'EXPORT_EMPTY', 'Không có nhà cung cấp phù hợp để xuất.');
    const generated = await renderTableExport(input.format, columns.map(key => labels[key]),
      rows.map(row => columns.map(key => row[key] ?? null)), 'Nhà cung cấp', {
        decimalAmountColumns: columns.flatMap((key, index) => moneyColumn(key) ? [index] : []), numericCsv: true,
        textColumns: columns.flatMap((key, index) => ['code', 'phone', 'taxCode', 'identityNumber'].includes(key) ? [index] : []),
      });
    await db.insertInto('audit_logs').values({ actor_id: userId, action: 'supplier.directory_export', entity_id: randomUUID(),
      details: JSON.stringify({ scope: input.scope, format: input.format, columns, rowCount: rows.length }) }).execute();
    return { ...generated, name: renderExportName('NhaCungCap', input.format) };
  } finally { active--; }
}
