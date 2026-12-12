import { createHash } from 'node:crypto';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { productSchema } from './service.js';

const maxVariants = 100;
const idSchema = z.uuid().toLowerCase();
const cleanText = z.string().refine(value => !/[\p{Cc}\p{Cs}]/u.test(value), 'Giá trị chứa ký tự không hợp lệ');
const valueSchema = cleanText.transform(value => value.normalize('NFC').trim().replace(/\s+/gu, ' '))
  .pipe(z.string().min(1).max(100));

export const productGroupSchema = z.strictObject({
  name: cleanText.pipe(productSchema.shape.name),
  attributes: z.array(z.strictObject({
    attributeId: idSchema,
    values: z.array(valueSchema).min(1).max(maxVariants),
  })).min(1),
  variants: z.array(z.strictObject({
    sku: productSchema.shape.sku,
    baseUnitId: idSchema,
    barcode: cleanText.pipe(z.string().trim().max(64)).optional().transform(value => value || null),
    salePriceVnd: z.number().int().min(0).max(999_999_999_999),
    values: z.array(valueSchema).min(1),
  })).min(1).max(maxVariants),
});

type ProductGroupInput = z.infer<typeof productGroupSchema>;

const canonicalValue = (value: string) => value.toLowerCase().normalize('NFC');
const invalid = (message: string) => new Problem(422, 'INVALID_INPUT', message);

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
      return { attribute_id: attribute.id, value: display, normalized };
    });
    const canonical = JSON.stringify(values.map(({ attribute_id, normalized }) => [attribute_id, normalized]).sort());
    const key = createHash('sha256').update(canonical).digest('hex');
    if (variantKeys.has(key)) throw invalid('Tổ hợp thuộc tính bị trùng');
    variantKeys.add(key);

    const name = input.name + ' — ' + values.map(value => value.value).join(' / ');
    if (name.length > 200) throw invalid('Tên biến thể không được vượt quá 200 ký tự');
    return {
      product: { sku: variant.sku, name, base_unit_id: variant.baseUnitId, barcode: variant.barcode,
        sale_price_vnd: String(variant.salePriceVnd), variant_key: key },
      values: values.map(({ attribute_id, value }) => ({ attribute_id, value })),
    };
  }).sort((left, right) => left.product.sku.localeCompare(right.product.sku, 'en-US'));
}

export async function createProductGroup(db: Kysely<Schema>, actor: string, input: ProductGroupInput) {
  const variants = prepareVariants(input);
  const attributeIds = input.attributes.map(attribute => attribute.attributeId);
  const unitIds = [...new Set(variants.map(variant => variant.product.base_unit_id))];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await db.transaction().execute(async trx => {
        const attributes = await trx.selectFrom('product_attributes').select('id')
          .where('id', 'in', attributeIds).orderBy('id').forKeyShare().execute();
        if (attributes.length !== attributeIds.length) throw invalid('Thuộc tính không tồn tại');
        const units = await trx.selectFrom('units').select('id')
          .where('id', 'in', unitIds).orderBy('id').forKeyShare().execute();
        if (units.length !== unitIds.length) throw invalid('Đơn vị cơ bản không tồn tại');

        const group = await trx.insertInto('product_groups').values({ name: input.name }).returning('id').executeTakeFirstOrThrow();
        const products = await trx.insertInto('products')
          .values(variants.map(({ product }) => ({ ...product, product_group_id: group.id })))
          .returning(['id', 'sku']).execute();
        const productIds = new Map(products.map(product => [product.sku, product.id]));
        await trx.insertInto('product_variant_values').values(variants.flatMap(({ product, values }) =>
          values.map(value => ({ ...value, product_id: productIds.get(product.sku)! })))).execute();
        await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.group_create', entity_id: group.id,
          details: JSON.stringify({ skuCount: products.length }) }).execute();
        return group;
      });
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        // Concurrent batches can acquire distinct barcode entries in opposite orders.
        if (error.code === '40P01' && attempt === 0) continue;
        if (error.code === '23505' && 'constraint' in error) {
          if (error.constraint === 'products_sku_key') throw new Problem(409, 'SKU_DUPLICATE', 'Mã SKU đã tồn tại');
          if (error.constraint === 'products_barcode_unique') throw new Problem(409, 'BARCODE_DUPLICATE', 'Mã vạch đã tồn tại');
        }
      }
      throw error;
    }
  }
}
