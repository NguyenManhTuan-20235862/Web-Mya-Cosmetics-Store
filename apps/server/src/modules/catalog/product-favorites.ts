import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Role, Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const productFavoriteSchema = z.strictObject({ starred: z.boolean() });

export async function setProductFavorite(db: Kysely<Schema>, actor: { id: string; role: Role }, id: string, starred: boolean) {
  return db.transaction().execute(async trx => {
    const query = trx.selectFrom('products').select('id').where('id', '=', id);
    const sku = await (actor.role === 'ADMIN'
      ? query.where(eb => eb.or([eb('active', '=', true), eb('base_unit_id', 'is', null)]))
      : query.where('active', '=', true)).forShare().executeTakeFirst();
    if (!sku) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');

    if (starred) {
      await trx.insertInto('product_favorites').values({ user_id: actor.id, product_id: id })
        .onConflict(conflict => conflict.columns(['user_id', 'product_id']).doNothing()).execute();
    } else {
      await trx.deleteFrom('product_favorites').where('user_id', '=', actor.id).where('product_id', '=', id).execute();
    }
    return { starred };
  });
}
