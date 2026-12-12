import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';

export const productListColumnKeys = [
  'image', 'sku', 'barcode', 'name', 'category', 'productType', 'salePrice', 'brand',
  'stock', 'location', 'reserved', 'createdAt', 'expectedOut', 'minStock', 'maxStock', 'status',
] as const;

export const productListColumnsSchema = z.strictObject({
  columns: z.array(z.enum(productListColumnKeys, { error: 'Cột hàng hóa không hợp lệ.' }))
    .min(1, 'Chọn ít nhất một cột.')
    .max(productListColumnKeys.length, 'Danh sách cột vượt quá giới hạn.')
    .refine(columns => new Set(columns).size === columns.length, 'Mỗi cột chỉ được chọn một lần.'),
});

type ProductListColumns = z.infer<typeof productListColumnsSchema>;
const defaults: ProductListColumns['columns'] = ['sku', 'name', 'stock', 'status'];

export async function getProductListColumns(db: Kysely<Schema>, userId: string): Promise<ProductListColumns> {
  const saved = await db.selectFrom('product_list_column_preferences').select('visible_columns')
    .where('user_id', '=', userId).executeTakeFirst();
  return saved ? parse(productListColumnsSchema, { columns: saved.visible_columns }) : { columns: [...defaults] };
}

export async function saveProductListColumns(db: Kysely<Schema>, userId: string, input: unknown): Promise<ProductListColumns> {
  const preference = parse(productListColumnsSchema, input);
  await db.insertInto('product_list_column_preferences').values({ user_id: userId, visible_columns: preference.columns })
    .onConflict(conflict => conflict.column('user_id').doUpdateSet({ visible_columns: preference.columns })).execute();
  return preference;
}
