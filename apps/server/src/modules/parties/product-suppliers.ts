import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const supplierIdsSchema = z.array(z.uuid().toLowerCase()).max(100)
  .refine(ids => new Set(ids).size === ids.length, 'Nhà cung cấp bị trùng');
export const supplierLookup = z.strictObject({ q: z.string().trim().max(100).optional() });

export async function listProductSuppliers(db: Kysely<Schema>, q = '') {
  return db.selectFrom('suppliers').select(['id', 'name'])
    .$if(Boolean(q), query => query.where(sql<boolean>`strpos(lower(name), lower(${q.normalize('NFC')})) > 0`))
    .orderBy('name').orderBy('id').limit(100).execute();
}
export async function validateProductSuppliers(trx: Transaction<Schema>, ids?: string[]) {
  if (!ids?.length) return;
  const rows = await trx.selectFrom('suppliers').select('id').where('id', 'in', ids).orderBy('id').forKeyShare().execute();
  if (rows.length !== ids.length) throw new Problem(422, 'INVALID_SUPPLIER', 'Nhà cung cấp không còn tồn tại');
}
export async function addProductSuppliers(trx: Transaction<Schema>, productIds: string[], ids?: string[]) {
  if (!ids?.length) return;
  await sql`insert into product_suppliers (product_id, supplier_id)
    select p.id,s.id from unnest(${productIds}::uuid[]) p(id) cross join unnest(${ids}::uuid[]) s(id)
    order by p.id,s.id on conflict do nothing`.execute(trx);
}
export async function changeProductSuppliers(trx: Transaction<Schema>, id: string, before: string[], after: string[]) {
  const removed = before.filter(supplier => !after.includes(supplier));
  if (removed.length) await trx.deleteFrom('product_suppliers').where('product_id', '=', id)
    .where('supplier_id', 'in', removed).execute();
  await addProductSuppliers(trx, [id], after.filter(supplier => !before.includes(supplier)));
}
