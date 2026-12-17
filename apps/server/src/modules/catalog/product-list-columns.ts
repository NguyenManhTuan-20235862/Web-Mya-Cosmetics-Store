import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';

export const productListColumnKeys = [
  'image', 'sku', 'barcode', 'name', 'category', 'salePrice', 'brand',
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

export async function getProductListColumns(db: Kysely<Schema>, userId: string, includeSalePrice = true): Promise<ProductListColumns> {
  const saved = await db.selectFrom('product_list_column_preferences').select('visible_columns')
    .where('user_id', '=', userId).executeTakeFirst();
  const columns = saved?.visible_columns.filter(key => key !== 'productType' && (includeSalePrice || key !== 'salePrice'));
  return columns?.length ? parse(productListColumnsSchema, { columns }) : { columns: [...defaults] };
}

export async function saveProductListColumns(db: Kysely<Schema>, userId: string, input: unknown,
  includeSalePrice = true): Promise<ProductListColumns> {
  const requested = parse(productListColumnsSchema, input);
  const visible = requested.columns.filter(key => includeSalePrice || key !== 'salePrice');
  const preference = { columns: visible.length ? visible : [...defaults] };
  await db.insertInto('product_list_column_preferences').values({ user_id: userId, visible_columns: preference.columns })
    .onConflict(conflict => conflict.column('user_id').doUpdateSet({ visible_columns: preference.columns })).execute();
  return preference;
}
