import { type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { allocateSkus } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { saveSpecialPrices, specialPricesSchema } from '../pricing/product-prices.js';
import { applyUnitSetup, unitSetupSchema } from './unit-setup.js';
import { imageIdsSchema, replaceProductImages } from './product-images.js';
import { addProductLocations, infoShape, validateProductInfo } from './product-info.js';
import { addProductSuppliers, supplierIdsSchema, validateProductSuppliers } from '../parties/product-suppliers.js';
import { productSchema } from './service.js';
import { canonicalValue, valueSchema, variantKey } from './variant-values.js';
export { variantKey } from './variant-values.js';

const maxVariants = 100;
const idSchema = z.uuid().toLowerCase();
const cleanText = z.string().refine(value => !/[\p{Cc}\p{Cs}]/u.test(value), 'Giá trị chứa ký tự không hợp lệ');
export const productGroupSchema = z.strictObject({
  ...infoShape,
  supplierIds: supplierIdsSchema.optional(),
  name: cleanText.pipe(productSchema.shape.name),
  attributes: z.array(z.strictObject({
    attributeId: idSchema,
    values: z.array(valueSchema).min(1).max(maxVariants),
  })).min(1),
  variants: z.array(z.strictObject({
    sku: productSchema.shape.sku,
    imageIds: imageIdsSchema.optional(),
    unitSetup: unitSetupSchema.optional(),
    specialPrices: specialPricesSchema.optional(),
    baseUnitId: idSchema,
    barcode: cleanText.pipe(z.string().trim().max(64)).optional().transform(value => value || null),
    salePriceVnd: z.number().int().min(0).max(999_999_999_999),
    values: z.array(valueSchema).min(1),
  })).min(1).max(maxVariants),
});

type ProductGroupInput = z.infer<typeof productGroupSchema>;

const invalid = (message: string) => new Problem(422, 'INVALID_INPUT', message);

export function productConstraintProblem(error: unknown) {
  if (error instanceof Error && 'code' in error && error.code === '23505' && 'constraint' in error) {
    if (error.constraint === 'products_sku_key') return new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
    if (error.constraint === 'products_barcode_unique') return new Problem(409, 'BARCODE_DUPLICATE', 'Mã vạch đã tồn tại');
    if (error.constraint === 'products_group_variant_unique') return new Problem(409, 'VARIANT_DUPLICATE', 'Tổ hợp thuộc tính đã tồn tại');
  }
  return error;
}

function prepareVariants(input: ProductGroupInput) {
  const attributes = input.attributes.map(({ attributeId, values }) => {
    const declared = new Map(values.map(value => [canonicalValue(value), value]));
    if (declared.size !== values.length) throw invalid('Giá trị thuộc tính bị trùng');
    return { id: attributeId, declared };
  });
  if (new Set(attributes.map(attribute => attribute.id)).size !== attributes.length) {
    throw invalid('Thuộc tính bị trùng');
  }
  const combinations = attributes.reduce((count, attribute) => count * attribute.declared.size, 1);
  if (combinations > maxVariants) throw invalid('Chỉ được tạo tối đa 100 tổ hợp thuộc tính');

  const variantKeys = new Set<string>();
  return input.variants.map(variant => {
    if (variant.values.length !== attributes.length) throw invalid('Tổ hợp chưa đủ giá trị thuộc tính');
    const values = variant.values.map((value, index) => {
      const attribute = attributes[index]!;
      const normalized = canonicalValue(value);
      const display = attribute.declared.get(normalized);
      if (!display) throw invalid('Giá trị biến thể chưa được khai báo cho thuộc tính');
      return { attribute_id: attribute.id, value: display };
    });
    const key = variantKey(values);
    if (variantKeys.has(key)) throw invalid('Tổ hợp thuộc tính bị trùng');
    variantKeys.add(key);

    const name = input.name + ' — ' + values.map(value => value.value).join(' / ');
    if (name.length > 200) throw invalid('Tên biến thể không được vượt quá 200 ký tự');
    return {
      product: { sku: variant.sku, name, base_unit_id: variant.baseUnitId, barcode: variant.barcode,
        sale_price_vnd: String(variant.salePriceVnd), variant_key: key },
      values, imageIds: variant.imageIds, unitSetup: variant.unitSetup, specialPrices: variant.specialPrices,
    };
  });
}

export async function createProductGroup(db: Kysely<Schema>, actor: string, input: ProductGroupInput) {
  const prepared = prepareVariants(input);
  const stagedImages = prepared.flatMap(row => row.imageIds ?? []);
  if (new Set(stagedImages).size !== stagedImages.length) throw invalid('Một ảnh tải lên chỉ được gắn với một SKU');
  const attributeIds = input.attributes.map(attribute => attribute.attributeId);
  const unitIds = [...new Set(prepared.map(variant => variant.product.base_unit_id))];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await db.transaction().execute(async trx => {
        const skus = await allocateSkus(trx, prepared.map(({ product }) => product.sku));
        const variants = prepared.map(({ product, values, imageIds, unitSetup, specialPrices }, index) => ({ product: { ...product, sku: skus[index]! }, values, imageIds, unitSetup, specialPrices }))
          .sort((left, right) => left.product.sku.localeCompare(right.product.sku, 'en-US'));
        const attributes = await trx.selectFrom('product_attributes').select('id')
          .where('id', 'in', attributeIds).orderBy('id').forKeyShare().execute();
        if (attributes.length !== attributeIds.length) throw invalid('Thuộc tính không tồn tại');
        const units = await trx.selectFrom('units').select('id')
          .where('id', 'in', unitIds).orderBy('id').forKeyShare().execute();
        if (units.length !== unitIds.length) throw invalid('Đơn vị cơ bản không tồn tại');

        const info = await validateProductInfo(trx, input);
        await validateProductSuppliers(trx, input.supplierIds);
        const group = await trx.insertInto('product_groups').values({ name: input.name }).returning('id').executeTakeFirstOrThrow();
        const products = await trx.insertInto('products')
          .values(variants.map(({ product }) => ({ ...product, ...info, product_group_id: group.id })))
          .returning(['id', 'sku']).execute();
        const ids = products.map(product => product.id);
        await addProductLocations(trx, ids, input.locationIds);
        await addProductSuppliers(trx, ids, input.supplierIds);
        const productIds = new Map(products.map(product => [product.sku, product.id]));
        for (const variant of variants) {
          if (variant.unitSetup) await applyUnitSetup(trx, actor, productIds.get(variant.product.sku)!, variant.unitSetup);
          if (variant.specialPrices) await saveSpecialPrices(trx, actor, productIds.get(variant.product.sku)!, variant.specialPrices);
          if (variant.imageIds?.length) await replaceProductImages(trx, actor, productIds.get(variant.product.sku)!, variant.imageIds);
        }
        await trx.insertInto('product_variant_values').values(variants.flatMap(({ product, values }) =>
          values.map(value => ({ ...value, product_id: productIds.get(product.sku)! })))).execute();
        await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.group_create', entity_id: group.id,
          details: JSON.stringify({ skuCount: products.length, categoryId: input.categoryId, brandId: input.brandId, locationIds: input.locationIds, weightGrams: input.weightGrams, supplierIds: input.supplierIds }) }).execute();
        return group;
      });
    } catch (error) {
      // Concurrent batches can acquire distinct barcode entries in opposite orders.
      if (error instanceof Error && 'code' in error && error.code === '40P01' && attempt === 0) continue;
      throw productConstraintProblem(error);
    }
  }
}

const relatedValuesSchema = z.array(z.strictObject({
  attributeId: idSchema,
  value: valueSchema,
})).min(1).refine(values => new Set(values.map(value => value.attributeId)).size === values.length, 'Thuộc tính bị trùng');

export const relatedSkuSchema = productGroupSchema.shape.variants.element.extend({
  categoryId: infoShape.categoryId,
  values: relatedValuesSchema,
  conversion: z.strictObject({
    groupName: productGroupSchema.shape.name,
    sourceValues: relatedValuesSchema,
    confirmsSource: z.literal(true),
  }).optional(),
});

type RelatedSkuInput = z.infer<typeof relatedSkuSchema>;

export async function createRelatedSku(db: Kysely<Schema>, actor: string, id: string, input: RelatedSkuInput) {
  const { conversion } = input;
  try {
    return await db.transaction().execute(async trx => {
      // Group mutations lock the group before its members, including while adding a SKU.
      const initial = await trx.selectFrom('products').select('product_group_id').where('id','=',id)
        .where('active','=',true).executeTakeFirst();
      if (!initial) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
      if (initial.product_group_id) await trx.selectFrom('product_groups').select('id')
        .where('id','=',initial.product_group_id).forNoKeyUpdate().executeTakeFirst();
      const anchor = await trx.selectFrom('products')
        .select(['product_group_id', 'base_unit_id', 'sale_price_vnd'])
        .where('id', '=', id).where('active', '=', true).forUpdate().executeTakeFirst();
      if (!anchor) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
      if (anchor.product_group_id && conversion) {
        throw new Problem(409, 'PRODUCT_ALREADY_GROUPED', 'Hàng hóa đã thuộc nhóm');
      }
      if (anchor.product_group_id !== initial.product_group_id) {
        throw new Problem(409, 'PRODUCT_GROUP_CHANGED', 'Nhóm hàng đã thay đổi, vui lòng tải lại rồi thử lại');
      }
      const [sku] = await allocateSkus(trx, [input.sku]);
      if (!anchor.product_group_id && (!conversion || !anchor.base_unit_id || anchor.sale_price_vnd === null)) {
        throw invalid('Cần có đơn vị cơ bản, giá bán và xác nhận chuyển hàng hóa vào nhóm');
      }

      const attributeIds = conversion
        ? conversion.sourceValues.map(({ attributeId }) => attributeId)
        : (await trx.selectFrom('product_variant_values').select('attribute_id')
          .where('product_id', '=', id).orderBy('attribute_id').execute()).map(row => row.attribute_id);
      const supplied = new Map(input.values.map(value => [value.attributeId, value.value]));
      if (attributeIds.length !== supplied.size || attributeIds.some(attributeId => !supplied.has(attributeId))) {
        throw invalid('Danh sách thuộc tính phải khớp với hàng hóa gốc');
      }
      const attributes = await trx.selectFrom('product_attributes').select('id')
        .where('id', 'in', attributeIds).orderBy('id').forKeyShare().execute();
      if (attributes.length !== attributeIds.length) throw invalid('Thuộc tính không tồn tại');
      const unit = await trx.selectFrom('units').select('id').where('id', '=', input.baseUnitId).forKeyShare().executeTakeFirst();
      if (!unit) throw invalid('Đơn vị cơ bản không tồn tại');

      const group = anchor.product_group_id
        ? await trx.selectFrom('product_groups').select(['id', 'name'])
          .where('id', '=', anchor.product_group_id).executeTakeFirstOrThrow()
        : await trx.insertInto('product_groups').values({ name: conversion!.groupName })
          .returning(['id', 'name']).executeTakeFirstOrThrow();
      const values = attributeIds.map(attribute_id => ({ attribute_id, value: supplied.get(attribute_id)! }));
      const name = group.name + ' — ' + values.map(row => row.value).join(' / ');
      if (name.length > 200) throw invalid('Tên biến thể không được vượt quá 200 ký tự');

      if (conversion) {
        const sourceValues = conversion.sourceValues.map(({ attributeId, value }) => ({ attribute_id: attributeId, value }));
        await trx.updateTable('products').set({ product_group_id: group.id, variant_key: variantKey(sourceValues) })
          .where('id', '=', id).execute();
        await trx.insertInto('product_variant_values').values(sourceValues.map(value => ({ ...value, product_id: id }))).execute();
        await trx.insertInto('audit_logs').values({
          actor_id: actor, action: 'product.convert_to_group', entity_id: id,
          details: JSON.stringify({ groupId: group.id, values: conversion.sourceValues }),
        }).execute();
      }

      const info = await validateProductInfo(trx, { categoryId: input.categoryId });
      const product = await trx.insertInto('products').values({
        ...info,
        sku: sku!, name, product_group_id: group.id, base_unit_id: unit.id,
        barcode: input.barcode, sale_price_vnd: String(input.salePriceVnd), variant_key: variantKey(values),
      }).returning('id').executeTakeFirstOrThrow();
      if (input.unitSetup) await applyUnitSetup(trx, actor, product.id, input.unitSetup);
      if (input.specialPrices) await saveSpecialPrices(trx, actor, product.id, input.specialPrices);
      if (input.imageIds?.length) await replaceProductImages(trx, actor, product.id, input.imageIds);
      await trx.insertInto('product_variant_values').values(values.map(value => ({ ...value, product_id: product.id }))).execute();
      await trx.insertInto('audit_logs').values({
        actor_id: actor, action: 'product.related_sku_create', entity_id: product.id,
        details: JSON.stringify({ groupId: group.id, sourceProductId: id, categoryId: input.categoryId }),
      }).execute();
      return { groupId: group.id, productId: product.id, sku: sku! };
    });
  } catch (error) {
    throw productConstraintProblem(error);
  }
}
