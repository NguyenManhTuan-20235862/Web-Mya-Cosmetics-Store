import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const attributeSchema = z.object({
  name: z.string()
    .refine(name => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name), 'Tên thuộc tính không được chứa ký tự điều khiển')
    .transform(name => name.normalize('NFC').trim().replace(/\s+/gu, ' '))
    .refine(name => name.length > 0 && [...name].length <= 100, 'Tên thuộc tính phải có từ 1 đến 100 ký tự'),
}).strict();

const duplicateName = () => new Problem(409, 'ATTRIBUTE_DUPLICATE', 'Tên thuộc tính đã tồn tại');
const attributeNotFound = () => new Problem(404, 'ATTRIBUTE_NOT_FOUND', 'Không tìm thấy thuộc tính');
const nameColumns = (name: string) => ({ name, normalized_name: name.toLowerCase().normalize('NFC') });

export function listAttributes(db: Kysely<Schema>) {
  return db.selectFrom('product_attributes').select(['id', 'name']).orderBy('normalized_name').execute();
}

export async function createAttribute(db: Kysely<Schema>, actor: string, name: string) {
  return db.transaction().execute(async trx => {
    const attribute = await trx.insertInto('product_attributes').values(nameColumns(name))
      .onConflict(conflict => conflict.column('normalized_name').doNothing())
      .returning(['id', 'name']).executeTakeFirst();
    if (!attribute) throw duplicateName();
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product_attribute.create',
      entity_id: attribute.id, details: JSON.stringify({ after: name }) }).execute();
    return attribute;
  });
}

export async function renameAttribute(db: Kysely<Schema>, actor: string, id: string, name: string) {
  return db.transaction().execute(async trx => {
    const before = await trx.selectFrom('product_attributes').select('name').where('id', '=', id)
      .forUpdate().executeTakeFirst();
    if (!before) throw attributeNotFound();
    if (before.name === name) return { id, name };

    try {
      await trx.updateTable('product_attributes').set(nameColumns(name)).where('id', '=', id).execute();
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === '23505') throw duplicateName();
      throw error;
    }
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product_attribute.rename',
      entity_id: id, details: JSON.stringify({ before: before.name, after: name }) }).execute();
    return { id, name };
  });
}

export async function deleteAttribute(db: Kysely<Schema>, actor: string, id: string) {
  await db.transaction().execute(async trx => {
    const attribute = await trx.deleteFrom('product_attributes').where('id', '=', id)
      .returning('name').executeTakeFirst().catch(error => {
        // PostgreSQL 18 reports RESTRICT separately from other foreign key violations.
        if (error instanceof Error && 'code' in error && (error.code === '23001' || error.code === '23503')) {
          throw new Problem(409, 'ATTRIBUTE_IN_USE', 'Thuộc tính đang được sử dụng');
        }
        throw error;
      });
    if (!attribute) throw attributeNotFound();
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product_attribute.delete',
      entity_id: id, details: JSON.stringify({ before: attribute.name }) }).execute();
  });
}
