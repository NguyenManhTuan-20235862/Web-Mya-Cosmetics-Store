import { type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const unitSchema = z.object({
  name: z.string().transform(name => name.normalize('NFC').trim().replace(/\s+/gu, ' '))
    .refine(name => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name), 'Tên đơn vị không được chứa ký tự điều khiển')
    .refine(name => name.length > 0 && [...name].length <= 100, 'Tên đơn vị phải có từ 1 đến 100 ký tự'),
});

const duplicateName = () => new Problem(409, 'UNIT_DUPLICATE', 'Tên đơn vị tính đã tồn tại');
const unitNotFound = () => new Problem(404, 'UNIT_NOT_FOUND', 'Không tìm thấy đơn vị tính');

function unitRows(db: Kysely<Schema>) {
  return db.selectFrom('units').select(['units.id', 'units.name'])
    .select(eb => eb.selectFrom('product_units').select(count => count.fn.countAll<string>().as('total'))
      .whereRef('product_units.unit_id', '=', 'units.id').as('skuCount'));
}

export async function listUnits(db: Kysely<Schema>) {
  const rows = await unitRows(db).orderBy('units.normalized_name').execute();
  return rows.map(row => ({ ...row, skuCount: Number(row.skuCount) }));
}

export async function requireUnit(trx: Transaction<Schema>, id: string) {
  const unit = await trx.selectFrom('units').select(['id', 'name']).where('id', '=', id).forKeyShare().executeTakeFirst();
  if (!unit) throw new Problem(422, 'INVALID_INPUT', 'Đơn vị cơ bản không tồn tại');
  return unit;
}

export async function createUnit(db: Kysely<Schema>, actor: string, name: string) {
  return db.transaction().execute(async trx => {
    const unit = await trx.insertInto('units').values({ name, normalized_name: name.toLowerCase().normalize('NFC') })
      .onConflict(conflict => conflict.column('normalized_name').doNothing()).returning(['id', 'name']).executeTakeFirst();
    if (!unit) throw duplicateName();
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'unit.create', entity_id: unit.id,
      details: JSON.stringify({ after: name }) }).execute();
    return { ...unit, skuCount: 0 };
  });
}

export async function renameUnit(db: Kysely<Schema>, actor: string, id: string, name: string) {
  return db.transaction().execute(async trx => {
    const before = await trx.selectFrom('units').select('name').where('id', '=', id).forUpdate().executeTakeFirst();
    if (!before) throw unitNotFound();
    if (before.name !== name) {
      try {
        await trx.updateTable('units').set({ name, normalized_name: name.toLowerCase().normalize('NFC') })
          .where('id', '=', id).execute();
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === '23505') throw duplicateName();
        throw error;
      }
      await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'unit.rename', entity_id: id,
        details: JSON.stringify({ before: before.name, after: name }) }).execute();
    }
    const unit = await unitRows(trx).where('units.id', '=', id).executeTakeFirstOrThrow();
    return { ...unit, skuCount: Number(unit.skuCount) };
  });
}

export async function deleteUnit(db: Kysely<Schema>, actor: string, id: string) {
  await db.transaction().execute(async trx => {
    const unit = await trx.deleteFrom('units').where('id', '=', id).returning('name').executeTakeFirst().catch(error => {
      // PostgreSQL 18 reports RESTRICT separately from other foreign key violations.
      if (error instanceof Error && 'code' in error && (error.code === '23001' || error.code === '23503')) {
        throw new Problem(409, 'UNIT_IN_USE', 'Đơn vị tính đang được sử dụng');
      }
      throw error;
    });
    if (!unit) throw unitNotFound();
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'unit.delete', entity_id: id,
      details: JSON.stringify({ before: unit.name }) }).execute();
  });
}
