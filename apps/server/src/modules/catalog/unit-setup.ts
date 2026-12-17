import type { Kysely, Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const conversion = z.strictObject({
  unitId: z.uuid().toLowerCase(),
  factor: z.int32().min(2).optional(),
  salePriceVnd: z.number().int().min(0).max(999_999_999_999).nullable().optional(),
  directSale: z.boolean().optional(),
  active: z.boolean().optional(),
}).refine(row => row.factor !== undefined || row.salePriceVnd !== undefined || row.directSale !== undefined || row.active !== undefined,
  'Cần cung cấp thay đổi của đơn vị quy đổi');

export const unitSetupSchema = z.strictObject({
  baseDirectSale: z.boolean().optional(),
  conversions: z.array(conversion).max(50)
    .refine(rows => new Set(rows.map(row => row.unitId)).size === rows.length, 'Đơn vị bị trùng').optional(),
}).refine(input => input.baseDirectSale !== undefined || Boolean(input.conversions?.length), 'Chưa có thay đổi đơn vị');

type Setup = z.infer<typeof unitSetupSchema>;
const missing = () => new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
const noBase = () => new Problem(422, 'BASE_UNIT_REQUIRED', 'Cần gán đơn vị cơ bản trước khi thiết lập quy đổi');

async function readProduct(db: Kysely<Schema>, id: string, allowInactive: boolean) {
  const product = await db.selectFrom('products').select(['id', 'base_unit_id', 'active'])
    .where('id', '=', id).$if(!allowInactive, query => query.where('active', '=', true)).executeTakeFirst();
  if (!product) throw missing();
  return product;
}

function unitRows(db: Kysely<Schema>, id: string) {
  return db.selectFrom('product_units as pu').innerJoin('units as u', 'u.id', 'pu.unit_id')
    .where('pu.product_id', '=', id).orderBy('pu.factor').orderBy('u.name').orderBy('u.id');
}

export async function listProductUnitSetup(db: Kysely<Schema>, id: string, allowInactive: boolean, canSeePrice: boolean) {
  await readProduct(db, id, allowInactive);
  const rows = unitRows(db, id).select(['pu.unit_id as unitId', 'u.name', 'pu.factor', 'pu.active', 'pu.direct_sale as directSale', 'pu.used']);
  if (!canSeePrice) return rows.execute();
  return (await rows.select('pu.sale_price_vnd').execute()).map(({ sale_price_vnd, ...row }) => ({
    ...row, salePriceVnd: sale_price_vnd === null ? null : Number(sale_price_vnd),
  }));
}

export async function listReceivingUnits(db: Kysely<Schema>, id: string) {
  await readProduct(db, id, true);
  return unitRows(db, id).select(['pu.unit_id as unitId', 'u.name', 'pu.factor']).where('pu.active', '=', true).execute();
}

// Caller keeps this inside the same SKU transaction as ordinary product edits.
export async function applyUnitSetup(trx: Transaction<Schema>, actor: string, productId: string, input: Setup) {
  const product = await trx.selectFrom('products').select(['id', 'base_unit_id'])
    .where('id', '=', productId).where('active', '=', true).forNoKeyUpdate().executeTakeFirst();
  if (!product) throw missing();
  if (!product.base_unit_id) throw noBase();
  const ids = [...(input.conversions ?? []).map(row => row.unitId)];
  if (ids.includes(product.base_unit_id)) throw new Problem(422, 'BASE_UNIT_IMMUTABLE', 'Không thể đổi đơn vị hoặc hệ số cơ bản');
  const current = await trx.selectFrom('product_units')
    .select(['unit_id','factor','active','direct_sale','used','sale_price_vnd']).where('product_id', '=', productId)
    .where('unit_id','in',[product.base_unit_id, ...ids]).orderBy('unit_id').forUpdate().execute();
  const before = new Map(current.map(row => [row.unit_id, row]));
  const audit: { unitId: string; before: unknown; after: unknown }[] = [];
  if (input.baseDirectSale !== undefined) {
    const base = before.get(product.base_unit_id);
    if (!base) throw new Problem(409, 'BASE_UNIT_MISSING', 'Chưa có dữ liệu đơn vị cơ bản');
    if (base.direct_sale !== input.baseDirectSale) {
      await trx.updateTable('product_units').set({ direct_sale: input.baseDirectSale })
        .where('product_id', '=', productId).where('unit_id', '=', product.base_unit_id).execute();
      audit.push({ unitId: product.base_unit_id, before: { directSale: base.direct_sale }, after: { directSale: input.baseDirectSale } });
    }
  }
  for (const row of [...(input.conversions ?? [])].sort((a, b) => a.unitId.localeCompare(b.unitId))) {
    const old = before.get(row.unitId);
    if (!old && row.factor === undefined) throw new Problem(422, 'UNIT_FACTOR_REQUIRED', 'Cần nhập hệ số cho đơn vị mới');
    const factor = row.factor ?? old!.factor;
    if (old?.used && factor !== old.factor) {
      throw new Problem(409, 'UNIT_FACTOR_LOCKED', 'Đơn vị đã giao dịch. Hãy ngừng dùng và thêm đơn vị mới.');
    }
    const next = {
      factor, active: row.active ?? old?.active ?? true, direct_sale: row.directSale ?? old?.direct_sale ?? true,
      sale_price_vnd: row.salePriceVnd === undefined ? (old?.sale_price_vnd ?? null)
        : row.salePriceVnd === null ? null : String(row.salePriceVnd),
    };
    if (!old) {
      const exists = await trx.selectFrom('units').select('id').where('id', '=', row.unitId).forKeyShare().executeTakeFirst();
      if (!exists) throw new Problem(422, 'UNIT_NOT_FOUND', 'Đơn vị không còn tồn tại');
      await trx.insertInto('product_units').values({ product_id: productId, unit_id: row.unitId, ...next }).execute();
    } else {
      if (old.factor === next.factor && old.active === next.active && old.direct_sale === next.direct_sale
        && old.sale_price_vnd === next.sale_price_vnd) continue;
      await trx.updateTable('product_units').set(next).where('product_id', '=', productId).where('unit_id', '=', row.unitId).execute();
    }
    audit.push({ unitId: row.unitId, before: old ?? null, after: next });
  }
  if (audit.length) {
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.units', entity_id: productId,
      details: JSON.stringify(audit) }).execute();
  }
}
