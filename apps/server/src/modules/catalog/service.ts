import { sql, type Kysely } from 'kysely';
import { jsonArrayFrom, jsonBuildObject } from 'kysely/helpers/postgres';
import { z } from 'zod';
import type { Role, Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { requireUnit } from './units.js';

export const baseUnitSchema = z.object({ baseUnitId: z.uuid() });

const stockThreshold = z.int32().nonnegative();
const defaultMinStock = 5;
const defaultMaxStock = 999_999_999;

function validateStockThresholds(minStock: number, maxStock: number) {
  if (minStock > maxStock) throw new Problem(422, 'INVALID_INPUT', 'Tồn tối đa phải lớn hơn hoặc bằng tồn tối thiểu');
}

export const productSchema = baseUnitSchema.extend({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{0,63}$/),
  name: z.string().trim().min(1).max(200),
  minStock: stockThreshold.optional(),
  maxStock: stockThreshold.optional(),
});

const cleanText = z.string().refine(value => !/[\p{Cc}\p{Cs}]/u.test(value), 'Giá trị chứa ký tự không hợp lệ');

export const updateProductSchema = z.strictObject({
  sku: productSchema.shape.sku,
  name: cleanText.pipe(productSchema.shape.name),
  barcode: cleanText.pipe(z.string().trim().max(64)).nullable().transform(value => value || null),
  salePriceVnd: z.number().int().min(0).max(999_999_999_999),
  minStock: stockThreshold,
  maxStock: stockThreshold,
}).partial().refine(input => Object.values(input).some(value => value !== undefined), 'Cần cung cấp ít nhất một trường');

type ProductUpdate = z.infer<typeof updateProductSchema>;

function productRows(db: Kysely<Schema>) {
  return db.selectFrom('products')
    .leftJoin('units', 'units.id', 'products.base_unit_id')
    .leftJoin('stock_balances', join => join.onRef('stock_balances.product_id', '=', 'products.id')
      .on('stock_balances.warehouse_id', '=', eb => eb.selectFrom('warehouses').select('id').where('active', '=', true)))
    .select(['products.id', 'products.sku', 'products.name', 'products.min_stock as minStock',
      'products.max_stock as maxStock', sql<number>`coalesce(on_hand, 0)`.as('onHand')])
    .select(eb => eb.case().when('units.id', 'is not', null)
      .then(jsonBuildObject({ id: eb.ref('units.id').$notNull(), name: eb.ref('units.name').$notNull() }))
      .else(null).end().as('baseUnit'));
}

export async function listProducts(db: Kysely<Schema>, q: string, unitStatus?: 'unassigned', includeInactiveUnassigned = false) {
  const escaped = q.replace(/[\\%_]/g, char => '\\' + char);
  return productRows(db)
    .$if(unitStatus !== 'unassigned' || !includeInactiveUnassigned, query => query.where('products.active', '=', true))
    .$if(unitStatus === 'unassigned', query => query.where('products.base_unit_id', 'is', null))
    .where(eb => eb.or([eb('products.sku', 'ilike', '%' + escaped + '%'), eb('products.name', 'ilike', '%' + escaped + '%')]))
    .orderBy('products.created_at', 'desc').orderBy('products.id', 'desc').limit(100).execute();
}

export async function listRelatedSkus(db: Kysely<Schema>, id: string, role: Role) {
  const anchor = await db.selectFrom('products as anchor')
    .where('anchor.id', '=', id)
    .where(eb => role === 'ADMIN'
      ? eb.or([eb('anchor.active', '=', true), eb('anchor.base_unit_id', 'is', null)])
      : eb('anchor.active', '=', true))
    .select(anchor => jsonArrayFrom(productRows(db)
      .select('products.sale_price_vnd')
      .where('products.product_group_id', '=', anchor.ref('anchor.product_group_id'))
      .where(eb => eb.or([eb('products.active', '=', true), eb('products.id', '=', id)]))
      .orderBy('products.sku', 'asc')).as('skus'))
    .executeTakeFirst();

  if (!anchor) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
  return anchor.skus.map(({ sale_price_vnd, ...sku }) => sale_price_vnd === null
    ? sku
    : { ...sku, salePrice: Number(sale_price_vnd) });
}

export async function createProduct(db: Kysely<Schema>, actor: string, input: z.infer<typeof productSchema>) {
  const { baseUnitId, minStock = defaultMinStock, maxStock = defaultMaxStock, ...fields } = input;
  validateStockThresholds(minStock, maxStock);
  return db.transaction().execute(async trx => {
    const baseUnit = await requireUnit(trx, baseUnitId);
    const product = await trx.insertInto('products').values({ ...fields, base_unit_id: baseUnit.id, min_stock: minStock, max_stock: maxStock })
      .onConflict(c => c.column('sku').doNothing()).returning(['id', 'sku', 'name', 'min_stock as minStock', 'max_stock as maxStock'])
      .executeTakeFirst();
    if (!product) throw new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.create', entity_id: product.id,
      details: JSON.stringify({ baseUnitId: baseUnit.id, minStock, maxStock }) }).execute();
    return { ...product, onHand: 0, baseUnit };
  });
}

export async function updateProduct(db: Kysely<Schema>, actor: string, id: string, input: ProductUpdate) {
  try {
    return await db.transaction().execute(async trx => {
      const product = await trx.selectFrom('products').select(['sku', 'name', 'barcode', 'sale_price_vnd',
        'min_stock as minStock', 'max_stock as maxStock'])
        .where('id', '=', id).where('active', '=', true).forUpdate().executeTakeFirst();
      if (!product) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');

      const { sale_price_vnd, ...fields } = product;
      const current = { ...fields, salePriceVnd: sale_price_vnd === null ? null : Number(sale_price_vnd) };
      validateStockThresholds(input.minStock ?? current.minStock, input.maxStock ?? current.maxStock);
      const changes = Object.entries(input).filter(([field, value]) => value !== undefined && value !== current[field as keyof ProductUpdate]);
      if (changes.length > 0) {
        const after = Object.fromEntries(changes) as ProductUpdate;
        await trx.updateTable('products').set({
          sku: after.sku, name: after.name, barcode: after.barcode,
          sale_price_vnd: after.salePriceVnd === undefined ? undefined : String(after.salePriceVnd),
          min_stock: after.minStock, max_stock: after.maxStock,
        }).where('id', '=', id).execute();
        const before = Object.fromEntries(changes.map(([field]) => [field, current[field as keyof ProductUpdate]]));
        await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.update', entity_id: id,
          details: JSON.stringify({ before, after }) }).execute();
      }

      const updated = await productRows(trx).select('products.barcode')
        .where('products.id', '=', id).executeTakeFirstOrThrow();
      const salePrice = input.salePriceVnd ?? current.salePriceVnd;
      return salePrice === null ? updated : { ...updated, salePrice };
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === '23505' && 'constraint' in error) {
      if (error.constraint === 'products_sku_key') throw new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
      if (error.constraint === 'products_barcode_unique') throw new Problem(409, 'BARCODE_DUPLICATE', 'Mã vạch đã tồn tại');
    }
    throw error;
  }
}

export async function assignBaseUnit(db: Kysely<Schema>, actor: string, id: string, baseUnitId: string) {
  return db.transaction().execute(async trx => {
    const product = await trx.selectFrom('products').select('base_unit_id').where('id', '=', id).forUpdate().executeTakeFirst();
    if (!product) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
    if (product.base_unit_id !== null && product.base_unit_id !== baseUnitId) {
      throw new Problem(409, 'BASE_UNIT_ALREADY_SET', 'SKU đã có đơn vị cơ bản');
    }
    if (product.base_unit_id === null) {
      const unit = await requireUnit(trx, baseUnitId);
      await trx.updateTable('products').set({ base_unit_id: unit.id }).where('id', '=', id).execute();
      await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.base_unit_assigned', entity_id: id,
        details: JSON.stringify({ before: null, after: unit.id }) }).execute();
    }
    return productRows(trx).where('products.id', '=', id).executeTakeFirstOrThrow();
  });
}
