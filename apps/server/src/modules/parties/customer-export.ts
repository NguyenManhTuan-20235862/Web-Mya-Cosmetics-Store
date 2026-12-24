import { randomUUID } from 'node:crypto';
import {sql,type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { exportLimit, renderExportName, renderTableExport } from '../common-export/table-export.js';
import { customerFilters, filteredCustomers, matchingDebtCustomers, type CustomerDirectoryAccess } from './customers.js';

export const customerExportInput = z.discriminatedUnion('scope', [
  z.strictObject({ format: z.enum(['csv','xlsx']), scope: z.literal('selected'),
    ids: z.array(z.uuid().toLowerCase()).min(1).max(5000).refine(ids => new Set(ids).size === ids.length), filters:customerFilters.optional() }),
  z.strictObject({ format: z.enum(['csv','xlsx']), scope: z.literal('filtered'), filters: customerFilters }),
]);

let inFlight = 0;
export async function exportCustomers(db: Kysely<Schema>, access: CustomerDirectoryAccess, input: z.infer<typeof customerExportInput>) {
  if (inFlight >= 2) throw new Problem(429, 'EXPORT_BUSY', 'Đang xuất file khác. Vui lòng thử lại.');
  inFlight++;
  try {
    const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
      if(input.filters?.debtMinVnd!==undefined||input.filters?.debtMaxVnd!==undefined)await sql`set local jit=off`.execute(trx);
      const filters=input.filters??{ status: 'all' as const };
      const debtIds=input.scope==='filtered'?await matchingDebtCustomers(trx,filters,access):undefined;
      let query = filteredCustomers(trx, filters, access, false,debtIds);
      if (input.scope === 'selected') query = query.where('c.id', 'in', input.ids);
      return query.orderBy('c.created_at', 'desc').orderBy('c.id', 'desc').limit(exportLimit + 1).execute();
    });
    if (input.scope === 'selected' && input.ids.length !== rows.length) throw new Problem(409, 'CUSTOMER_SELECTION_CHANGED', 'Có hồ sơ không còn trong danh sách.');
    if (!rows.length) throw new Problem(422, 'EXPORT_EMPTY', 'Không có khách hàng phù hợp để xuất.');
    if (rows.length > exportLimit) throw new Problem(422, 'EXPORT_ROW_LIMIT', 'Tối đa 50.000 dòng. Hãy thu hẹp bộ lọc.');
    const file = await renderTableExport(input.format, ['Mã khách hàng', 'Tên khách hàng', 'Trạng thái', 'Ngày tạo'],
      rows.map(row => [row.code, row.name, row.active ? 'Đang hoạt động' : 'Ngừng hoạt động', row.createdAt]),
      'Khách hàng', { textColumns: [0, 1] });
    await db.insertInto('audit_logs').values({ actor_id: access.actorId, action: 'customer.directory_export',
      entity_id: randomUUID(), details: JSON.stringify({ format: input.format, scope: input.scope, rowCount: rows.length }) }).execute();
    return { ...file, name: renderExportName('KhachHang', input.format) };
  } finally { inFlight--; }
}
