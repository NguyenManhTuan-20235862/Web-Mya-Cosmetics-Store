import { lookupBookingDemand } from './booking-demand.js';
import { sql, type Kysely } from 'kysely';
import { jsonArrayFrom, jsonBuildObject } from 'kysely/helpers/postgres';
import { z } from 'zod';
import type { Role, Schema } from '../../platform/db.js';
import { addProductSuppliers, changeProductSuppliers, supplierIdsSchema, validateProductSuppliers } from '../parties/product-suppliers.js';
import { allocateSkus } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { addProductLocations, infoShape, validateProductInfo } from './product-info.js';
import { imageIdsSchema, replaceProductImages } from './product-images.js';
import { applyUnitSetup, unitSetupSchema } from './unit-setup.js';
import { saveSpecialPrices, specialPricesSchema } from '../pricing/product-prices.js';
import { requireUnit } from './units.js';
import { updateVariantValues, variantValuesPatchSchema } from './variant-values.js';

export const baseUnitSchema = z.object({ baseUnitId: z.uuid() });

const stockThreshold = z.int32().nonnegative();
const defaultMinStock = 5;
const defaultMaxStock = 999_999_999;

function validateStockThresholds(minStock: number, maxStock: number) {
  if (minStock > maxStock) throw new Problem(422, 'INVALID_INPUT', 'Tồn tối đa phải lớn hơn hoặc bằng tồn tối thiểu');
}

const skuPattern = /^[A-Z0-9][A-Z0-9._-]{0,63}$/;
const normalizedSku = z.string().trim().toUpperCase();
export const createSkuSchema = normalizedSku.refine(value => value === '' || skuPattern.test(value), 'Mã SKU không hợp lệ').default('');

const cleanText = z.string().refine(value => !/[\p{Cc}\p{Cs}]/u.test(value), 'Giá trị chứa ký tự không hợp lệ');
const barcodeInput = cleanText.pipe(z.string().trim().max(64)).nullable().transform(value => value || null);

export const productSchema = baseUnitSchema.extend({
  ...infoShape,
  imageIds: imageIdsSchema.optional(),
  supplierIds: supplierIdsSchema.optional(),
  barcode: barcodeInput.optional(),
  salePriceVnd: z.number().int().min(0).max(999_999_999_999).optional(),
  unitSetup: unitSetupSchema.optional(),
  specialPrices: specialPricesSchema.optional(),
  sku: createSkuSchema,
  name: z.string().trim().min(1).max(200),
  minStock: stockThreshold.optional(),
  maxStock: stockThreshold.optional(),
});

export const updateProductSchema = z.strictObject({
  variantValues: variantValuesPatchSchema,
  sku: normalizedSku.regex(skuPattern),
  name: cleanText.pipe(productSchema.shape.name),
  ...infoShape,
  imageIds: imageIdsSchema.optional(),
  supplierIds: supplierIdsSchema.optional(),
  barcode: barcodeInput,
  unitSetup: unitSetupSchema.optional(),
  specialPrices: specialPricesSchema.optional(),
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

export async function listProducts(db: Kysely<Schema>, q: string, unitStatus?: 'unassigned', includeInactiveUnassigned = false, forReceiving = false) {
  const escaped = q.replace(/[\\%_]/g, char => '\\' + char);
  return productRows(db)
    .$if(forReceiving, query => query.select('products.active'))
    .$if(!forReceiving && (unitStatus !== 'unassigned' || !includeInactiveUnassigned), query => query.where('products.active', '=', true))
    .$if(unitStatus === 'unassigned', query => query.where('products.base_unit_id', 'is', null))
    .where(eb => eb.or([eb('products.sku', 'ilike', '%' + escaped + '%'), eb('products.name', 'ilike', '%' + escaped + '%')]))
    .orderBy('products.created_at', 'desc').orderBy('products.id', 'desc').limit(100).execute();
}

export async function listRelatedSkus(db: Kysely<Schema>, id: string, role: Role,
  includeInactive = role === 'ADMIN', includeSalePrice = true, includeDemand = false) {
  const anchor = await db.selectFrom('products as anchor')
    .where('anchor.id', '=', id)
    .$if(!includeInactive, query => query.where('anchor.active', '=', true))
    .select(anchor => jsonArrayFrom(productRows(db)
      .select('products.sale_price_vnd')
      .where('products.product_group_id', '=', anchor.ref('anchor.product_group_id'))
      .where(eb => eb.or([eb('products.active', '=', true), eb('products.id', '=', id)]))
      .orderBy('products.sku', 'asc')).as('skus'))
    .executeTakeFirst();

  if (!anchor) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
  const booked = includeDemand ? await lookupBookingDemand(db, anchor.skus.map(sku => sku.id)) : null;
  return anchor.skus.map(({ sale_price_vnd, ...sku }) => ({
    ...sku,
    ...(!includeSalePrice || sale_price_vnd === null ? {} : { salePrice: Number(sale_price_vnd) }),
    ...(booked && sku.baseUnit ? { bookedQuantity: booked.get(sku.id) ?? '0' } : {}),
  }));
}

export async function createProduct(db: Kysely<Schema>, actor: string, input: z.infer<typeof productSchema>) {
  const { baseUnitId, sku: rawSku, name, barcode, minStock = defaultMinStock, maxStock = defaultMaxStock } = input;
  validateStockThresholds(minStock, maxStock);
  try { return await db.transaction().execute(async trx => {
    const [sku] = await allocateSkus(trx, [rawSku]);
    const info = await validateProductInfo(trx, input);
    await validateProductSuppliers(trx, input.supplierIds);
    const baseUnit = await requireUnit(trx, baseUnitId);
    const product = await trx.insertInto('products').values({ ...info, sku: sku!, name, barcode,
      ...(input.salePriceVnd === undefined ? {} : { sale_price_vnd: String(input.salePriceVnd) }), base_unit_id: baseUnit.id, min_stock: minStock, max_stock: maxStock })
      .onConflict(c => c.column('sku').doNothing()).returning(['id', 'sku', 'name', 'min_stock as minStock', 'max_stock as maxStock'])
      .executeTakeFirst();
    if (!product) throw new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
    await addProductLocations(trx, [product.id], input.locationIds);
    await addProductSuppliers(trx, [product.id], input.supplierIds);
    if (input.unitSetup) await applyUnitSetup(trx, actor, product.id, input.unitSetup);
    if (input.specialPrices) await saveSpecialPrices(trx, actor, product.id, input.specialPrices);
    if (input.imageIds?.length) await replaceProductImages(trx, actor, product.id, input.imageIds);
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.create', entity_id: product.id,
      details: JSON.stringify({ baseUnitId, minStock, maxStock, categoryId: input.categoryId, brandId: input.brandId, locationIds: input.locationIds, weightGrams: input.weightGrams, supplierIds: input.supplierIds }) }).execute();
    return { ...product, onHand: 0, baseUnit };
  }); } catch (error) { throw writeProblem(error); }
}

export async function updateProduct(db: Kysely<Schema>, actor: string, id: string, input: ProductUpdate, includeSalePrice = true) {
  try {
    return await db.transaction().execute(async trx => {
      // Group-wide writers and new siblings take the group lock before a SKU lock.
      const initial = input.variantValues === undefined ? undefined : await trx.selectFrom('products')
        .select('product_group_id').where('id', '=', id).where('active', '=', true).executeTakeFirst();
      if (initial?.product_group_id) {
        await trx.selectFrom('product_groups').select('id').where('id', '=', initial.product_group_id)
          .forNoKeyUpdate().executeTakeFirst();
      }
      const product = await trx.selectFrom('products').select(['sku', 'name', 'barcode', 'sale_price_vnd', 'product_group_id',
        'min_stock as minStock', 'max_stock as maxStock'])
        .where('id', '=', id).where('active', '=', true).forNoKeyUpdate().executeTakeFirst();
      if (!product) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
      if (input.sku !== undefined) await allocateSkus(trx, [input.sku]);

      const { sale_price_vnd, product_group_id, ...fields } = product;
      if (input.variantValues !== undefined) {
        if (product_group_id !== initial?.product_group_id) {
          throw new Problem(409, 'VARIANT_CHANGED', 'Nhóm hàng đã thay đổi, vui lòng tải lại rồi thử lại');
        }
        await updateVariantValues(trx, actor, id, product_group_id, input.variantValues);
      }
      const current = { ...fields, salePriceVnd: sale_price_vnd === null ? null : Number(sale_price_vnd) };
      validateStockThresholds(input.minStock ?? current.minStock, input.maxStock ?? current.maxStock);
      const previousInfo = input.categoryId !== undefined || input.brandId !== undefined || input.weightGrams !== undefined
        ? await trx.selectFrom('products').select(['category_id as categoryId', 'brand_id as brandId', 'weight_grams as weightGrams'])
          .where('id', '=', id).executeTakeFirstOrThrow() : {};
      const locationIds = input.locationIds === undefined ? undefined
        : (await trx.selectFrom('product_locations').select('location_id').where('product_id', '=', id)
          .orderBy('location_id').execute()).map(row => row.location_id);
      const supplierIds = input.supplierIds === undefined ? undefined
        : (await trx.selectFrom('product_suppliers').select('supplier_id').where('product_id', '=', id)
          .orderBy('supplier_id').execute()).map(row => row.supplier_id);
      const beforeFields: Partial<Record<keyof ProductUpdate, unknown>> = { ...current, ...previousInfo, locationIds, supplierIds };
      if (input.imageIds !== undefined) await replaceProductImages(trx, actor, id, input.imageIds);
      const changes = Object.entries(input).filter(([field, value]) => {
        if (field === 'imageIds' || field === 'unitSetup' || field === 'specialPrices' || field === 'variantValues') return false;
        const old = beforeFields[field as keyof ProductUpdate];
        return value !== undefined && (Array.isArray(value) ? JSON.stringify([...value].sort()) !== JSON.stringify(old) : value !== old);
      });
      if (changes.length > 0) {
        const after = Object.fromEntries(changes) as ProductUpdate;
        const info = await validateProductInfo(trx, after);
        if (after.supplierIds !== undefined) {
          await validateProductSuppliers(trx, after.supplierIds);
          await changeProductSuppliers(trx, id, supplierIds ?? [], after.supplierIds);
        }
        if (after.locationIds !== undefined) {
          await trx.deleteFrom('product_locations').where('product_id', '=', id).execute();
          await addProductLocations(trx, [id], after.locationIds);
        }
        if (changes.some(([field]) => field !== 'locationIds' && field !== 'supplierIds')) await trx.updateTable('products').set({
          ...info, sku: after.sku, name: after.name, barcode: after.barcode,
          sale_price_vnd: after.salePriceVnd === undefined ? undefined : String(after.salePriceVnd),
          min_stock: after.minStock, max_stock: after.maxStock,
        }).where('id', '=', id).execute();
        const before = Object.fromEntries(changes.map(([field]) => [field, beforeFields[field as keyof ProductUpdate]]));
        await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.update', entity_id: id,
          details: JSON.stringify({ before, after }) }).execute();
      }

      if (input.unitSetup) await applyUnitSetup(trx, actor, id, input.unitSetup);
      if (input.specialPrices) await saveSpecialPrices(trx, actor, id, input.specialPrices);
      const updated = await productRows(trx).select('products.barcode')
        .where('products.id', '=', id).executeTakeFirstOrThrow();
      const salePrice = input.salePriceVnd ?? current.salePriceVnd;
      return !includeSalePrice || salePrice === null ? updated : { ...updated, salePrice };
    });
  } catch (error) {
    throw writeProblem(error);
  }
}

function writeProblem(error: unknown) {
  if (error instanceof Error && 'code' in error && error.code === '23505' && 'constraint' in error) {
    if (error.constraint === 'products_sku_key') return new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
    if (error.constraint === 'products_barcode_unique') return new Problem(409, 'BARCODE_DUPLICATE', 'Mã vạch đã tồn tại');
    if (error.constraint === 'products_group_variant_unique') return new Problem(409, 'VARIANT_DUPLICATE', 'Tổ hợp thuộc tính đã tồn tại');
  }
  return error;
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
