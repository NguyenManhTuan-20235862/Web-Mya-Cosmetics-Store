import { createHash } from 'node:crypto';
import { jsonArrayFrom } from 'kysely/helpers/postgres';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { validateProductInfo } from './product-info.js';
import { productNoteText } from './product-notes.js';

const uuid = z.uuid().toLowerCase();
const sharedFields = z.strictObject({
  baseName: z.string().trim().min(1).max(200).refine(name => !/[\p{Cc}\p{Cs}]/u.test(name), 'Tên chứa ký tự không hợp lệ').optional(),
  categoryId: uuid.optional(),
  brandId: uuid.nullable().optional(),
  description: productNoteText.optional(),
  orderNote: productNoteText.optional(),
  invoiceNote: productNoteText.optional(),
}).refine(row => Object.values(row).some(value => value !== undefined), 'Cần ít nhất một trường dùng chung');
export const sharedUpdateSchema = z.strictObject({
  version: z.string().regex(/^[a-f0-9]{64}$/u), confirmed: z.literal(true), changes: sharedFields,
});
const missing = () => new Problem(404, 'PRODUCT_GROUP_NOT_FOUND', 'Không tìm thấy nhóm SKU đang kinh doanh');
const changed = () => new Problem(409, 'GROUP_EDIT_CHANGED', 'Nhóm hàng đã thay đổi. Hãy tải lại danh sách rồi xác nhận lại.');
const targets = (db: Kysely<Schema>, groupId: string) => db.selectFrom('products as p')
  .select(['p.id','p.sku','p.name','p.category_id as categoryId','p.brand_id as brandId','p.description',
    'p.order_note as orderNote','p.invoice_note as invoiceNote'])
  .select(eb => jsonArrayFrom(eb.selectFrom('product_variant_values as a')
    .select(['a.attribute_id as id','a.value']).whereRef('a.product_id','=','p.id').orderBy('a.attribute_id')).as('axes'))
  .where('p.product_group_id', '=', groupId).where('p.active', '=', true).orderBy('p.id');

async function getSource(db: Kysely<Schema>, id: string) {
  const row = await db.selectFrom('products').select('product_group_id').where('id', '=', id)
    .where('active', '=', true).executeTakeFirst();
  if (!row?.product_group_id) throw missing();
  return row.product_group_id;
}

function versionFor(groupId: string, name: string, sourceId: string, rows: unknown) {
  return createHash('sha256').update(JSON.stringify([groupId, name, sourceId, rows])).digest('hex');
}

export async function previewSharedEdit(db: Kysely<Schema>, sourceId: string) {
  const groupId = await getSource(db, sourceId);
  const group = await db.selectFrom('product_groups').select('name').where('id', '=', groupId).executeTakeFirst();
  if (!group) throw missing();
  const rows = await targets(db, groupId).execute();
  const source = rows.find(row => row.id === sourceId);
  if (!source || rows.length < 2) throw missing();
  return {
    version: versionFor(groupId, group.name, sourceId, rows),
    fields: { baseName: group.name, categoryId: source.categoryId, brandId: source.brandId,
      description: source.description, orderNote: source.orderNote, invoiceNote: source.invoiceNote },
    skus: rows.map(({ id, sku, name }) => ({ id, sku, name })),
  };
}

export async function applySharedEdit(db: Kysely<Schema>, actor: string, sourceId: string, input: z.infer<typeof sharedUpdateSchema>) {
  try {
    return await db.transaction().execute(async trx => {
      const groupId = await getSource(trx, sourceId);
      const group = await trx.selectFrom('product_groups').select('name').where('id','=',groupId).forUpdate().executeTakeFirst();
      if (!group) throw missing();
      const rows = await targets(trx, groupId).forNoKeyUpdate('p').execute();
      if (rows.length < 2 || !rows.some(row => row.id === sourceId)
        || versionFor(groupId, group.name, sourceId, rows) !== input.version) throw changed();
      const change = input.changes;
      const info = await validateProductInfo(trx, change);
      const oldPrefix = group.name + ' — ';
      const rename = change.baseName !== undefined && change.baseName !== group.name;
      const names = new Map(rows.map(row => {
        const suffix = row.name.startsWith(oldPrefix) ? row.name.slice(oldPrefix.length)
          : row.axes.map(axis => axis.value).join(' / ');
        return [row.id, rename ? change.baseName! + (suffix ? ' — ' + suffix : '') : row.name];
      }));
      if ([...names.values()].some(name => name.length > 200)) {
        throw new Problem(422, 'GROUP_NAME_TOO_LONG', 'Tên cơ sở và tên biến thể không được vượt quá 200 ký tự');
      }
      let updatedSkus = 0;
      if (rename) await trx.updateTable('product_groups').set({ name: change.baseName! }).where('id', '=', groupId).execute();
      for (const row of rows) {
        const name = names.get(row.id)!;
        if (name === row.name && (change.categoryId === undefined || change.categoryId === row.categoryId)
          && (change.brandId === undefined || change.brandId === row.brandId)
          && (change.description === undefined || change.description === row.description)
          && (change.orderNote === undefined || change.orderNote === row.orderNote)
          && (change.invoiceNote === undefined || change.invoiceNote === row.invoiceNote)) continue;
        await trx.updateTable('products').set({ ...info, name,
          description: change.description, order_note: change.orderNote, invoice_note: change.invoiceNote,
        }).where('id', '=', row.id).execute();
        updatedSkus++;
      }
      if (updatedSkus || rename) {
        await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.group_shared_update', entity_id: groupId,
          details: JSON.stringify({ sourceId, reviewedSkuIds: rows.map(row => row.id), fields: Object.keys(change), updatedSkus,
            ...(rename ? { oldName: group.name, newName: change.baseName } : {}) }),
        }).execute();
      }
      return { groupId, updatedSkus };
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && (error.code === '40P01' || error.code === '40001')) throw changed();
    throw error;
  }
}
