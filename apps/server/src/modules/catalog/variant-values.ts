import { createHash } from 'node:crypto';
import type { Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const cleanText = z.string().refine(value => !/[\p{Cc}\p{Cs}]/u.test(value), 'Giá trị chứa ký tự không hợp lệ');
export const valueSchema = cleanText.transform(value => value.normalize('NFC').trim().replace(/\s+/gu, ' '))
  .pipe(z.string().min(1).max(100));

export const canonicalValue = (value: string) => value.toLowerCase().normalize('NFC');

export function variantKey(values: { attribute_id: string; value: string }[]) {
  const canonical = JSON.stringify(values.map(({ attribute_id, value }) => [attribute_id, canonicalValue(value)]).sort());
  return createHash('sha256').update(canonical).digest('hex');
}

export const variantValuesPatchSchema = z.array(z.strictObject({
  attributeId: z.uuid().toLowerCase(), expectedValue: valueSchema, value: valueSchema,
})).min(1).max(100).refine(values => new Set(values.map(value => value.attributeId)).size === values.length,
  'Thuộc tính bị trùng');

export async function updateVariantValues(trx: Transaction<Schema>, actor: string, id: string,
  groupId: string | null, patch: z.infer<typeof variantValuesPatchSchema>) {
  if (!groupId) throw new Problem(422, 'INVALID_INPUT', 'Chỉ sửa được thuộc tính của SKU đã có biến thể');
  const before = await trx.selectFrom('product_variant_values').select(['attribute_id', 'value'])
    .where('product_id', '=', id).orderBy('attribute_id').execute();
  const values = new Map(before.map(row => [row.attribute_id, row.value]));
  for (const { attributeId, expectedValue, value } of patch) {
    if (!values.has(attributeId)) throw new Problem(422, 'INVALID_INPUT', 'Không thêm hoặc xóa thuộc tính của SKU khi sửa giá trị');
    if (values.get(attributeId) !== expectedValue) throw new Problem(409, 'VARIANT_CHANGED', 'Giá trị thuộc tính đã thay đổi, vui lòng tải lại rồi thử lại');
    values.set(attributeId, value);
  }
  const after = before.map(row => ({ ...row, value: values.get(row.attribute_id)! }));
  const changes = after.filter((row, index) => row.value !== before[index]?.value);
  if (!changes.length) return;
  // Reuse the same canonical key as creation; the unique index arbitrates concurrent writes.
  await trx.updateTable('products').set({ variant_key: variantKey(after) }).where('id', '=', id).execute();
  for (const row of changes) {
    await trx.updateTable('product_variant_values').set({ value: row.value })
      .where('product_id', '=', id).where('attribute_id', '=', row.attribute_id).execute();
  }
  await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.variant_values_update', entity_id: id,
    details: JSON.stringify({ before, after }) }).execute();
}
