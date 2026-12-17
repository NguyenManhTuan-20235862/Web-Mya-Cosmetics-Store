import { createHash } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { hasPermission, type Access } from '../identity/permissions.js';
import { readPurchaseReturnSource } from './purchase-return-directory.js';

const id = z.uuid().toLowerCase();
const text = z.string().trim().max(500);
const expectedVersion = z.number().int().positive().max(2147483646);
const line = z.strictObject({ receiptLineId: id, quantity: z.number().int().min(1).max(1_000_000), note: text.default('') });
const lines = z.array(line).min(1).max(100).refine(input => new Set(input.map(row => row.receiptLineId)).size === input.length,
  'Mỗi dòng phiếu nhập chỉ được chọn một lần.');
export const purchaseReturnCreateInput = z.strictObject({ requestId: id, receiptId: id, lines, note: text.default('') });
export const purchaseReturnUpdateInput = z.strictObject({ expectedVersion, lines, note: text.default('') });
export const purchaseReturnCancelInput = z.strictObject({ expectedVersion, reason: text.min(1) });
export const purchaseReturnNoteInput = z.strictObject({ expectedVersion, note: text });

type Actor = Access & { id: string };
type DraftLines = z.infer<typeof lines>;

function selectedRows(source: Awaited<ReturnType<typeof readPurchaseReturnSource>>, requested: DraftLines) {
  return requested.map((input, index) => {
    const line = source.lines.find(row => row.id === input.receiptLineId);
    if (!line) throw new Problem(422, 'PURCHASE_RETURN_LINE_INVALID', 'Có dòng không thuộc phiếu nhập đã chọn.');
    if (input.quantity > Math.floor(line.remainingQuantityBase / line.unitFactor)) {
      throw new Problem(409, 'PURCHASE_RETURN_EXCEEDS_SOURCE', 'Số lượng vượt phần còn được trả của ' + line.sku + '.');
    }
    return {
      receipt_id: source.id, receipt_line_id: line.id, source_movement_id: line.sourceMovementId, product_id: line.productId,
      sku_snapshot: line.sku, name_snapshot: line.name, unit_id: line.unitId, unit_name: line.unitName, unit_factor: line.unitFactor,
      quantity: input.quantity, position: index + 1, note: input.note,
    };
  });
}

async function audit(db: Kysely<Schema>, actor: Actor, action: string, id: string, details: object) {
  await db.insertInto('audit_logs').values({ actor_id: actor.id, action, entity_id: id, details: JSON.stringify(details) }).execute();
}

const result = ['id','code','status','version'] as const;
async function lockReturn(db: Kysely<Schema>, actor: Actor, returnId: string) {
  const row = await db.selectFrom('purchase_returns as ret').innerJoin('purchase_receipts as receipt', 'receipt.id', 'ret.receipt_id')
    .select(['ret.id','ret.code','ret.status','ret.version','ret.receipt_id','ret.note']).where('ret.id', '=', returnId)
    .$if(actor.role !== 'ADMIN', query => query.where('ret.created_by', '=', actor.id))
    .$if(!hasPermission(actor,'purchase.view.others'), query => query.where(eb => eb.or([
      eb('receipt.created_by', '=', actor.id), eb('receipt.assigned_to', '=', actor.id),
    ]))).forUpdate('ret').executeTakeFirst();
  if (!row) throw new Problem(404, 'PURCHASE_RETURN_NOT_FOUND', 'Không tìm thấy phiếu trả hàng nhập.');
  return row;
}
function checkVersion(actual: number, expected: number) {
  if (actual !== expected) throw new Problem(409, 'PURCHASE_RETURN_CHANGED', 'Phiếu đã thay đổi, hãy tải lại.');
}

export async function createPurchaseReturnDraft(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof purchaseReturnCreateInput>) {
  const { requestId, ...contents } = input;
  const hash = createHash('sha256').update(JSON.stringify(contents)).digest('hex');
  return db.transaction().execute(async trx => {
    await sql`select pg_advisory_xact_lock(hashtextextended(${'purchase-return-draft:' + actor.id + ':' + requestId},0::bigint))`.execute(trx);
    const existing = await trx.selectFrom('purchase_returns as ret')
      .innerJoin('purchase_receipts as receipt','receipt.id','ret.receipt_id')
      .select(['ret.id','ret.code','ret.status','ret.version','ret.create_request_hash']).where('ret.created_by', '=', actor.id)
      .where('ret.create_request_id', '=', requestId)
      .$if(!hasPermission(actor,'purchase.view.others'), query => query.where(eb => eb.or([
        eb('receipt.created_by', '=', actor.id), eb('receipt.assigned_to', '=', actor.id),
      ]))).executeTakeFirst();
    if (existing) {
      if (existing.create_request_hash !== hash) throw new Problem(409, 'PURCHASE_RETURN_REQUEST_CHANGED', 'Yêu cầu đã dùng cho dữ liệu khác.');
      const { id, code, status, version } = existing;
      return { id, code, status, version };
    }
    const source = await readPurchaseReturnSource(trx, actor, input.receiptId);
    const rows = selectedRows(source, input.lines);
    const code = await nextDocumentCode(trx, 'THN');
    const receipt = await trx.insertInto('purchase_returns').values({
      code, receipt_id: source.id, receipt_code: source.code, supplier_id: source.supplierId, supplier_name: source.supplier,
      warehouse_id: source.warehouseId, created_by: actor.id, create_request_id: requestId, create_request_hash: hash, note: input.note,
    }).returning(result).executeTakeFirstOrThrow();
    await trx.insertInto('purchase_return_lines').values(rows.map(row => ({ ...row, return_id: receipt.id }))).execute();
    await audit(trx, actor, 'purchase_return.draft.create', receipt.id, { version: receipt.version, sourceId: source.id, lineCount: rows.length });
    return receipt;
  });
}

export async function updatePurchaseReturnDraft(db: Kysely<Schema>, actor: Actor, id: string, input: z.infer<typeof purchaseReturnUpdateInput>) {
  return db.transaction().execute(async trx => {
    const receipt = await lockReturn(trx, actor, id);
    if (receipt.status !== 'DRAFT') throw new Problem(409, 'PURCHASE_RETURN_NOT_DRAFT', 'Chỉ sửa dòng hàng của phiếu tạm.');
    checkVersion(receipt.version, input.expectedVersion);
    const source = await readPurchaseReturnSource(trx, actor, receipt.receipt_id);
    const rows = selectedRows(source, input.lines);
    const updated = await trx.updateTable('purchase_returns').set({ note: input.note, version: receipt.version + 1, updated_at: new Date() })
      .where('id', '=', id).returning(result).executeTakeFirstOrThrow();
    await trx.deleteFrom('purchase_return_lines').where('return_id', '=', id).execute();
    await trx.insertInto('purchase_return_lines').values(rows.map(row => ({ ...row, return_id: id }))).execute();
    await audit(trx, actor, 'purchase_return.draft.update', id, { fromVersion: receipt.version, toVersion: updated.version, lineCount: rows.length });
    return updated;
  });
}

export async function cancelPurchaseReturnDraft(db: Kysely<Schema>, actor: Actor, id: string, input: z.infer<typeof purchaseReturnCancelInput>) {
  return db.transaction().execute(async trx => {
    const receipt = await lockReturn(trx, actor, id);
    if (receipt.status !== 'DRAFT') throw new Problem(409, 'PURCHASE_RETURN_NOT_DRAFT', 'Chỉ hủy được phiếu tạm.');
    checkVersion(receipt.version, input.expectedVersion);
    const updated = await trx.updateTable('purchase_returns').set({
      status: 'CANCELLED', cancel_reason: input.reason, version: receipt.version + 1, updated_at: new Date(),
    }).where('id', '=', id).returning(result).executeTakeFirstOrThrow();
    await audit(trx, actor, 'purchase_return.cancel', id, {
      before: { status: receipt.status, version: receipt.version }, after: { status: updated.status, version: updated.version }, reason: input.reason,
    });
    return updated;
  });
}

export async function updatePurchaseReturnNotes(db: Kysely<Schema>, actor: Actor, id: string, input: z.infer<typeof purchaseReturnNoteInput>) {
  return db.transaction().execute(async trx => {
    const receipt = await lockReturn(trx, actor, id);
    if (receipt.status !== 'RETURNED') throw new Problem(409, 'PURCHASE_RETURN_NOT_RETURNED', 'Đây không phải phiếu đã trả.');
    checkVersion(receipt.version, input.expectedVersion);
    if (receipt.note === input.note) return { id, code: receipt.code, status: receipt.status, version: receipt.version };
    const updated = await trx.updateTable('purchase_returns').set({ note: input.note, version: receipt.version + 1, updated_at: new Date() })
      .where('id', '=', id).returning(result).executeTakeFirstOrThrow();
    await audit(trx, actor, 'purchase_return.note', id, { before: { note: receipt.note }, after: { note: input.note } });
    return updated;
  });
}
