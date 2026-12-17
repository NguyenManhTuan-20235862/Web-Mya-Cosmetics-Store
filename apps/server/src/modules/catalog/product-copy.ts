import { type Kysely } from 'kysely';
import { jsonArrayFrom } from 'kysely/helpers/postgres';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { allocateSkus } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { infoShape, validateProductInfo } from './product-info.js';
import { productConstraintProblem, productGroupSchema, relatedSkuSchema, variantKey } from './product-variants.js';

type CopyKind = 'single' | 'group';

export const productCopySchema = z.strictObject({
  categoryId: infoShape.categoryId,
  name: productGroupSchema.shape.name,
  rows: z.array(z.strictObject({
    sourceId: relatedSkuSchema.shape.baseUnitId,
    sku: relatedSkuSchema.shape.sku,
    name: productGroupSchema.shape.name.optional(),
    baseUnitId: relatedSkuSchema.shape.baseUnitId,
    salePriceVnd: relatedSkuSchema.shape.salePriceVnd.optional(),
    barcode: relatedSkuSchema.shape.barcode,
    values: z.array(relatedSkuSchema.shape.values.element)
      .refine(values => new Set(values.map(value => value.attributeId)).size === values.length, 'Thuộc tính bị trùng'),
  })).min(1),
});

type CopyInput = z.infer<typeof productCopySchema>;
const unavailable = () => new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa gốc');
const invalid = (message: string) => new Problem(422, 'INVALID_INPUT', message);

function activeSources(db: Kysely<Schema>, kind: CopyKind, id: string) {
  return db.selectFrom('products').where('products.active', '=', true)
    .$if(kind === 'group', query => query.where('products.product_group_id', '=', id))
    .$if(kind === 'single', query => query.where('products.id', '=', id).where('products.product_group_id', 'is', null));
}

export async function readProductCopy(db: Kysely<Schema>, kind: CopyKind, id: string, includeSalePrice = true) {
  const sources = await activeSources(db, kind, id)
    .leftJoin('product_groups', 'product_groups.id', 'products.product_group_id')
    .select([
      'products.id', 'products.sku', 'products.name', 'products.base_unit_id as baseUnitId',
      'products.sale_price_vnd', 'product_groups.name as groupName', 'products.category_id as categoryId',
    ])
    .select(eb => jsonArrayFrom(eb.selectFrom('product_variant_values as variant')
      .innerJoin('product_attributes as attribute', 'attribute.id', 'variant.attribute_id')
      .select(['variant.attribute_id as attributeId', 'attribute.name', 'variant.value'])
      .whereRef('variant.product_id', '=', 'products.id').orderBy('variant.attribute_id')).as('values'))
    .orderBy('products.sku').execute();
  const first = sources[0];
  if (!first) throw unavailable();
  return {
    name: first.groupName ?? first.name,
    ...(first.categoryId && sources.every(row => row.categoryId === first.categoryId) ? { categoryId: first.categoryId } : {}),
    rows: sources.map(({ id, sku, name, baseUnitId, sale_price_vnd, values }) => ({
      id, sku, name, baseUnitId, values,
      ...(includeSalePrice ? { salePriceVnd: sale_price_vnd === null ? null : Number(sale_price_vnd) } : {}),
    })),
  };
}

export async function createProductCopy(db: Kysely<Schema>, actor: string, kind: CopyKind, id: string, input: CopyInput) {
  const sourceIds = input.rows.map(row => row.sourceId);
  if (new Set(sourceIds).size !== sourceIds.length) throw invalid('SKU gốc bị trùng');
  if (kind === 'single' && (sourceIds.length !== 1 || sourceIds[0] !== id
    || input.rows[0]!.values.length !== 0 || input.rows[0]!.name !== undefined)) {
    throw invalid('Cần đúng một SKU gốc và dùng tên hàng ở đầu form');
  }
  const unitIds = [...new Set(input.rows.map(row => row.baseUnitId))];

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await db.transaction().execute(async trx => {
        if (kind === 'group') {
          const group = await trx.selectFrom('product_groups').select('id').where('id', '=', id).forKeyShare().executeTakeFirst();
          if (!group) throw unavailable();
        }
        const sources = await activeSources(trx, kind, id).select(['products.id', 'products.name'])
          .where('products.id', 'in', sourceIds).orderBy('products.id').forUpdate().execute();
        if (sources.length !== sourceIds.length) {
          if (kind === 'single') throw unavailable();
          throw invalid('Danh sách SKU không còn khớp với nhóm gốc');
        }
        const skus = await allocateSkus(trx, input.rows.map(row => row.sku));
        const sourceNames = new Map(sources.map(source => [source.id, source.name]));

        const sourceAxes = new Map<string, string[]>();
        const axes = kind === 'group' ? await trx.selectFrom('product_variant_values').select(['product_id', 'attribute_id'])
          .where('product_id', 'in', sourceIds).orderBy('attribute_id').execute() : [];
        for (const { product_id, attribute_id } of axes) {
          const ids = sourceAxes.get(product_id) ?? [];
          ids.push(attribute_id);
          sourceAxes.set(product_id, ids);
        }
        const variants = input.rows.map((row, index) => {
          const attributeIds = sourceAxes.get(row.sourceId) ?? [];
          const supplied = new Map(row.values.map(({ attributeId, value }) => [attributeId, value]));
          if (kind === 'group' && (row.salePriceVnd === undefined || attributeIds.length === 0
            || attributeIds.length !== supplied.size || attributeIds.some(axis => !supplied.has(axis)))) {
            throw invalid('Cần có giá bán và thuộc tính khớp với SKU gốc');
          }
          const values = attributeIds.map(attribute_id => ({ attribute_id, value: supplied.get(attribute_id)! }));
          const name = kind === 'group' ? row.name ?? sourceNames.get(row.sourceId)! : input.name;
          return {
            values,
            product: {
              sku: skus[index]!, name, base_unit_id: row.baseUnitId, barcode: row.barcode,
              sale_price_vnd: row.salePriceVnd === undefined ? null : String(row.salePriceVnd),
              variant_key: kind === 'group' ? variantKey(values) : null,
            },
          };
        }).sort((left, right) => left.product.sku.localeCompare(right.product.sku, 'en-US'));

        const units = await trx.selectFrom('units').select('id').where('id', 'in', unitIds).orderBy('id').forKeyShare().execute();
        if (units.length !== unitIds.length) throw invalid('Đơn vị cơ bản không tồn tại');

        const info = await validateProductInfo(trx, { categoryId: input.categoryId });
        const group = kind === 'group'
          ? await trx.insertInto('product_groups').values({ name: input.name }).returning('id').executeTakeFirstOrThrow()
          : null;
        const products = await trx.insertInto('products')
          .values(variants.map(({ product }) => ({ ...product, ...info, product_group_id: group?.id ?? null })))
          .returning(['id', 'sku']).execute();
        if (group) {
          const productIds = new Map(products.map(({ id, sku }) => [sku, id]));
          await trx.insertInto('product_variant_values').values(variants.flatMap(({ product, values }) =>
            values.map(value => ({ ...value, product_id: productIds.get(product.sku)! })))).execute();
        }
        const copyId = group?.id ?? products[0]!.id;
        await trx.insertInto('audit_logs').values({
          actor_id: actor, action: 'product.copy', entity_id: copyId,
          details: JSON.stringify({ sourceKind: kind, sourceId: id, skuCount: products.length, categoryId: input.categoryId }),
        }).execute();
        return { id: copyId };
      });
    } catch (error) {
      // Two copy batches can acquire unique barcode entries in opposite orders.
      if (error instanceof Error && 'code' in error && error.code === '40P01' && attempt === 0) continue;
      throw productConstraintProblem(error);
    }
  }
}
