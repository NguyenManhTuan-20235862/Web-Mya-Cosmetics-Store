import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const originSettingsPatch = z.strictObject({
  expectedVersion: z.string().regex(/^[1-9][0-9]{0,18}$/u),
  warehouseId: z.uuid().toLowerCase().nullable(),
  lowStockThreshold: z.int().min(0).max(2_147_483_647),
});

export async function readOriginAdminSettings(db: Kysely<Schema>) {
  const row = await db.selectFrom('origin_integration_settings').select([
    'warehouse_id as warehouseId', 'low_stock_threshold as lowStockThreshold', 'enabled', 'version',
  ]).where('singleton', '=', true).executeTakeFirstOrThrow();
  const warehouses = await db.selectFrom('warehouses').select(['id', 'name', 'code'])
    .where('active', '=', true).orderBy('code').orderBy('id').execute();
  return { ...row, warehouseAvailable: warehouses.some(w => w.id === row.warehouseId), warehouses };
}

export async function changeOriginAdminSettings(db: Kysely<Schema>, actorId: string, input: z.infer<typeof originSettingsPatch>) {
  return db.transaction().execute(async trx => {
    if (input.warehouseId) {
      const warehouse = await trx.selectFrom('warehouses').select('id').where('id', '=', input.warehouseId)
        .where('active', '=', true).forShare().executeTakeFirst();
      if (!warehouse) throw new Problem(422, 'ORIGIN_WAREHOUSE_UNAVAILABLE', 'Kho đang hoạt động không tồn tại.');
    }
    const before = await trx.selectFrom('origin_integration_settings').selectAll()
      .where('singleton', '=', true).forUpdate().executeTakeFirstOrThrow();
    if (before.version !== input.expectedVersion) throw new Problem(409, 'ORIGIN_SETTINGS_CHANGED', 'Thiết lập đã đổi; tải lại trước khi lưu.');
    if (before.warehouse_id !== input.warehouseId || before.low_stock_threshold !== input.lowStockThreshold) {
      const after = await trx.updateTable('origin_integration_settings')
        .set({ warehouse_id: input.warehouseId, low_stock_threshold: input.lowStockThreshold })
        .where('singleton', '=', true).returningAll().executeTakeFirstOrThrow();
      await trx.insertInto('audit_logs').values({
        actor_id: actorId, action: 'origin.settings_updated', entity_id: '00000000-0000-4000-8000-000000000098',
        details: JSON.stringify({
          before: { warehouseId: before.warehouse_id, lowStockThreshold: before.low_stock_threshold, version: before.version },
          after: { warehouseId: after.warehouse_id, lowStockThreshold: after.low_stock_threshold, version: after.version },
        }),
      }).execute();
    }
    return readOriginAdminSettings(trx);
  });
}
