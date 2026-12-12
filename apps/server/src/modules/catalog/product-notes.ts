import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Role, Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const note = z.string()
  .transform(value => value.replaceAll('\r\n', '\n').normalize('NFC'))
  .refine(value => !/[\p{Cc}\p{Cs}]/u.test(value.replace(/[\n\t]/g, '')), 'Ghi chú chứa ký tự không hợp lệ')
  .transform(value => value.trim())
  .refine(value => [...value].length <= 4000, 'Ghi chú tối đa 4000 ký tự');

export const productNotesUpdateSchema = z.strictObject({
  description: note.optional(),
  orderNote: note.optional(),
  invoiceNote: note.optional(),
}).refine(notes => Object.values(notes).some(value => value !== undefined), 'Cần ít nhất một trường ghi chú');

const noteColumns = ['description', 'order_note as orderNote', 'invoice_note as invoiceNote'] as const;
const notFound = () => new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');

export async function readProductNotes(db: Kysely<Schema>, id: string, role: Role) {
  const query = db.selectFrom('products').select(noteColumns).where('id', '=', id);
  const notes = await (role === 'ADMIN'
    ? query.where(eb => eb.or([eb('active', '=', true), eb('base_unit_id', 'is', null)]))
    : query.where('active', '=', true)).executeTakeFirst();
  if (!notes) throw notFound();
  return notes;
}

export async function updateProductNotes(
  db: Kysely<Schema>,
  actorId: string,
  id: string,
  input: z.infer<typeof productNotesUpdateSchema>,
) {
  return db.transaction().execute(async trx => {
    const before = await trx.selectFrom('products').select(noteColumns)
      .where('id', '=', id).where('active', '=', true).forUpdate().executeTakeFirst();
    if (!before) throw notFound();
    const fields = (['description', 'orderNote', 'invoiceNote'] as const)
      .filter(key => input[key] !== undefined && input[key] !== before[key]);
    if (!fields.length) return before;

    const columns = { description: 'description', orderNote: 'order_note', invoiceNote: 'invoice_note' } as const;
    const changes = Object.fromEntries(fields.map(key => [columns[key], input[key]]));
    const notes = await trx.updateTable('products').set(changes).where('id', '=', id)
      .returning(noteColumns).executeTakeFirstOrThrow();
    await trx.insertInto('audit_logs').values({
      actor_id: actorId, action: 'product.notes_update', entity_id: id, details: JSON.stringify({ fields }),
    }).execute();
    return notes;
  });
}
