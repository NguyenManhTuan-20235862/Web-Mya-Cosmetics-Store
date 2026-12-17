import { sql, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const id = z.uuid().toLowerCase();
export const infoShape = {
  categoryId: id.optional(),
  brandId: id.nullable().optional(),
  weightGrams: z.int32().nonnegative().nullable().optional(),
  locationIds: z.array(id).max(100).refine(ids => new Set(ids).size === ids.length, 'Vị trí bị trùng').optional(),
};
type Info = { [K in keyof typeof infoShape]?: z.infer<(typeof infoShape)[K]> };

export async function validateProductInfo(trx: Transaction<Schema>, input: Info) {
  if (input.categoryId && !await trx.selectFrom('categories').select('id')
    .where('id', '=', input.categoryId).forKeyShare().executeTakeFirst()) {
    throw new Problem(422, 'INVALID_CATEGORY', 'Nhóm hàng không còn tồn tại');
  }
  if (input.brandId && !await trx.selectFrom('brands').select('id')
    .where('id', '=', input.brandId).forKeyShare().executeTakeFirst()) {
    throw new Problem(422, 'INVALID_BRAND', 'Thương hiệu không còn tồn tại');
  }
  if (input.locationIds?.length) {
    const locations = await trx.selectFrom('locations').innerJoin('warehouses', 'warehouses.id', 'locations.warehouse_id')
      .select(['locations.id','locations.warehouse_id']).where('locations.id', 'in', input.locationIds)
      .where('warehouses.active', '=', true).orderBy('locations.id').forKeyShare('locations').forShare('warehouses').execute();
    if (locations.length !== input.locationIds.length || new Set(locations.map(row => row.warehouse_id)).size !== 1) {
      throw new Problem(422, 'INVALID_LOCATIONS', 'Vị trí phải thuộc cùng một kho đang hoạt động');
    }
  }
  return {
    ...(input.categoryId !== undefined ? { category_id: input.categoryId } : {}),
    ...(input.brandId !== undefined ? { brand_id: input.brandId } : {}),
    ...(input.weightGrams !== undefined ? { weight_grams: input.weightGrams } : {}),
  };
}

export async function addProductLocations(trx: Transaction<Schema>, productIds: string[], locationIds?: string[]) {
  if (!locationIds?.length) return;
  await sql`insert into product_locations (product_id, location_id)
    select p.id, l.id from unnest(${productIds}::uuid[]) p(id) cross join unnest(${locationIds}::uuid[]) l(id)
    order by p.id, l.id`.execute(trx);
}
