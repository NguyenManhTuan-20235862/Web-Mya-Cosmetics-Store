import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const productSchema = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{0,63}$/),
  name: z.string().trim().min(1).max(200),
});

export async function listProducts(db: Kysely<Schema>, q: string) {
  const escaped = q.replace(/[\\%_]/g, char => '\\' + char);
  const products = db.selectFrom('products')
    .leftJoin('stock_balances', join => join.onRef('stock_balances.product_id', '=', 'products.id')
      .on('stock_balances.warehouse_id', '=', eb => eb.selectFrom('warehouses').select('id').where('active', '=', true)))
    .select(['products.id', 'products.sku', 'products.name', sql<number>`coalesce(on_hand, 0)`.as('onHand')])
    .where('products.active', '=', true);
  return products.where(eb => eb.or([eb('sku', 'ilike', '%' + escaped + '%'), eb('name', 'ilike', '%' + escaped + '%')]))
    .orderBy('products.created_at', 'desc').orderBy('products.id', 'desc').limit(100).execute();
}

export async function createProduct(db: Kysely<Schema>, actor: string, input: z.infer<typeof productSchema>) {
  return db.transaction().execute(async trx => {
    const product = await trx.insertInto('products').values(input).onConflict(c => c.column('sku').doNothing())
      .returning(['id', 'sku', 'name']).executeTakeFirst();
    if (!product) throw new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.create', entity_id: product.id, details: '{}' }).execute();
    return { ...product, onHand: 0 };
  });
}
