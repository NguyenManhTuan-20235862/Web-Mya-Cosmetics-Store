import { createHash } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { nextDocumentCode } from '../../platform/document-codes.js';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { type Access, hasPermission } from '../identity/permissions.js';

const id = z.uuid().toLowerCase();
const amount = z.string().regex(/^\d{1,12}(?:\.\d{1,6})?$/);
const discount = {
  discountType: z.enum(['AMOUNT', 'PERCENT']).default('AMOUNT'),
  discountValue: amount.default('0'),
};
const validDiscount = (input: { discountType: 'AMOUNT' | 'PERCENT'; discountValue: string }) =>
  input.discountType !== 'PERCENT' || Number(input.discountValue) <= 100;
const note = z.string().trim().max(500);
const line = z.strictObject({
  productId: id, unitId: id.nullish(), quantity: z.number().int().min(1).max(1_000_000),
  unitPriceMinor: amount.nullable().default(null), note: note.default(''), ...discount,
}).refine(validDiscount, { path: ['discountValue'], message: 'Phần trăm giảm giá không vượt 100.' });
const draft = {
  supplierId: id.nullable().default(null), receiverId: id.nullable().default(null),
  note: note.default(''), ...discount, lines: z.array(line).min(1).max(100),
};
const version = z.number().int().positive().max(2147483647);
const discountRefinement = { path: ['discountValue'], message: 'Phần trăm giảm giá không vượt 100.' };
export const receiptWorkspaceCreateInput = z.strictObject({ ...draft, requestId: id }).refine(validDiscount, discountRefinement);
export const receiptWorkspaceUpdateInput = z.strictObject({ ...draft, expectedVersion: version }).refine(validDiscount, discountRefinement);
export const receiptWorkspaceCancelInput = z.strictObject({ expectedVersion: version, reason: note.min(1) });
export const receiptWorkspaceNoteInput = z.strictObject({ expectedVersion: version, note });

type Draft = Omit<z.infer<typeof receiptWorkspaceCreateInput>, 'requestId'>;
type Actor = Access & { id: string };
type Current = { created_by: string; assigned_to: string | null };

function permitted(actor: Actor, receipt: Current, edit: boolean) {
  return receipt.created_by === actor.id || receipt.assigned_to === actor.id ||
    (hasPermission(actor, 'purchase.view.others') && (!edit || hasPermission(actor, 'purchase.edit.others')));
}

function audit(db: Kysely<Schema>, actor: Actor, action: string, id: string, details: object) {
  return db.insertInto('audit_logs').values({ actor_id: actor.id, action, entity_id: id, details: JSON.stringify(details) }).execute();
}

async function acceptedContents(db: Kysely<Schema>, actor: Actor, contents: Draft, currentReceiver?: string | null) {
  if (contents.supplierId && !hasPermission(actor, 'supplier.view')) throw new Problem(403, 'FORBIDDEN', 'Không có quyền chọn nhà cung cấp.');
  const receiverId = contents.receiverId ?? currentReceiver ?? actor.id;
  if (receiverId !== currentReceiver && receiverId !== actor.id && actor.role !== 'ADMIN') {
    throw new Problem(403, 'FORBIDDEN', 'Chỉ quản trị viên được chọn người nhập khác.');
  }
  if (receiverId !== currentReceiver && !await db.selectFrom('users').select('id').where('id', '=', receiverId).where('active', '=', true).forShare().executeTakeFirst()) {
    throw new Problem(422, 'RECEIPT_RECEIVER_INVALID', 'Người nhập không còn hoạt động.');
  }
  const supplier = contents.supplierId ? await db.selectFrom('suppliers').select(['id', 'name'])
    .where('id', '=', contents.supplierId).forShare().executeTakeFirst() : undefined;
  if (contents.supplierId && !supplier) throw new Problem(422, 'RECEIPT_SUPPLIER_INVALID', 'Nhà cung cấp đã chọn không tồn tại.');

  const ids = Array.from(new Set(contents.lines.map(row => row.productId)));
  const products = await db.selectFrom('products').select(['id', 'sku', 'name', 'base_unit_id'])
    .where('id', 'in', ids).where('active', '=', true).orderBy('id').forShare().execute();
  if (products.length !== ids.length) throw new Problem(422, 'SKU_INVALID', 'Có SKU không tồn tại hoặc đã ngừng kinh doanh.');
  const units = await db.selectFrom('product_units as pu').innerJoin('units as u', 'u.id', 'pu.unit_id')
    .select(['pu.product_id', 'pu.unit_id', 'pu.factor', 'u.name']).where('pu.product_id', 'in', ids)
    .where('pu.active', '=', true).orderBy('pu.product_id').orderBy('pu.unit_id').forShare('pu').execute();
  const seen = new Set<string>();
  const sums = new Map<string, number>();
  const lines = contents.lines.map((row, index) => {
    const product = products.find(item => item.id === row.productId)!;
    const unitId = row.unitId ?? product.base_unit_id;
    const unit = unitId ? units.find(item => item.product_id === row.productId && item.unit_id === unitId) : undefined;
    if (unitId && !unit) throw new Problem(422, 'UNIT_INVALID', 'Đơn vị không thuộc SKU hoặc đã ngừng dùng.');
    const key = row.productId + ':' + (unitId ?? 'base');
    if (seen.has(key)) throw new Problem(422, 'RECEIPT_LINE_DUPLICATE', 'Mỗi SKU và đơn vị chỉ có một dòng.');
    seen.add(key);
    const factor = unit?.factor ?? 1;
    const sum = (sums.get(row.productId) ?? 0) + row.quantity * factor;
    if (sum > 2147483647) throw new Problem(422, 'QUANTITY_OVERFLOW', 'Số lượng quy đổi vượt giới hạn.');
    sums.set(row.productId, sum);
    return {
      product_id: product.id, sku_snapshot: product.sku, name_snapshot: product.name, unit_id: unitId,
      unit_name: unit?.name ?? null, unit_factor: factor, quantity: row.quantity, unit_price_minor: row.unitPriceMinor,
      position: index + 1, note: row.note, discount_type: row.discountType, discount_value: row.discountValue,
    };
  });
  return { lines, header: {
    supplier_id: supplier?.id ?? null, supplier_name: supplier?.name ?? null, note: contents.note,
    receiver_id: receiverId, discount_type: contents.discountType, discount_value: contents.discountValue,
  } };
}

export async function createReceiptWorkspace(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof receiptWorkspaceCreateInput>) {
  const { requestId, ...contents } = input;
  const hash = createHash('sha256').update(JSON.stringify(contents)).digest('hex');
  return db.transaction().execute(async trx => {
    await sql`select pg_advisory_xact_lock(hashtextextended(${'receipt-draft:' + actor.id + ':' + requestId},0::bigint))`.execute(trx);
    const existing = await trx.selectFrom('purchase_receipts').select(['id','code','status','version','create_request_hash'])
      .where('created_by', '=', actor.id).where('create_request_id', '=', requestId).executeTakeFirst();
    if (existing) {
      if (existing.create_request_hash !== hash) throw new Problem(409, 'RECEIPT_REQUEST_CHANGED', 'Yêu cầu đã dùng cho dữ liệu khác.');
      const { id, code, status, version } = existing;
      return { id, code, status, version };
    }
    const warehouse = await trx.selectFrom('warehouses').select('id').where('active', '=', true).forShare().executeTakeFirst();
    if (!warehouse) throw new Problem(409, 'WAREHOUSE_MISSING', 'Chưa thiết lập kho.');
    const { header, lines } = await acceptedContents(trx, actor, contents);
    const code = await nextDocumentCode(trx, 'PN');
    const receipt = await trx.insertInto('purchase_receipts').values({
      ...header, code, status: 'DRAFT', created_by: actor.id, warehouse_id: warehouse.id,
      workspace: true, completed_at: null, create_request_id: requestId, create_request_hash: hash,
    }).returning(['id','code','status','version']).executeTakeFirstOrThrow();
    await trx.insertInto('purchase_receipt_lines').values(lines.map(row => ({ ...row, receipt_id: receipt.id }))).execute();
    await audit(trx, actor, 'receipt.workspace.create', receipt.id, { version: receipt.version, lineCount: lines.length });
    return receipt;
  });
}

async function pickLocked(db: Kysely<Schema>, actor: Actor, receiptId: string) {
  const receipt = await db.selectFrom('purchase_receipts').select(['id','code','status','version','created_by','assigned_to','workspace','note','supplier_id','receiver_id'])
    .where('id', '=', receiptId).forUpdate().executeTakeFirst();
  if (!receipt || !permitted(actor, receipt, false)) throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập.');
  return receipt;
}
function checkVersion(actual: number, expected: number) {
  if (actual !== expected) throw new Problem(409, 'RECEIPT_CHANGED', 'Phiếu đã thay đổi, hãy tải lại trước khi tiếp tục.');
}

export async function updateReceiptWorkspace(db: Kysely<Schema>, actor: Actor, receiptId: string, input: z.infer<typeof receiptWorkspaceUpdateInput>) {
  const { expectedVersion, ...contents } = input;
  return db.transaction().execute(async trx => {
    const receipt = await pickLocked(trx, actor, receiptId);
    if (!permitted(actor, receipt, true)) throw new Problem(403, 'FORBIDDEN', 'Không có quyền sửa phiếu của người khác.');
    if (receipt.status !== 'DRAFT') throw new Problem(409, 'RECEIPT_NOT_DRAFT', 'Chỉ sửa dòng hàng của phiếu tạm.');
    if (!receipt.workspace) throw new Problem(409, 'RECEIPT_LEGACY_DRAFT', 'Phiếu tạm cũ không sửa qua màn lập phiếu mới.');
    checkVersion(receipt.version, expectedVersion);
    if (receipt.supplier_id && !hasPermission(actor, 'supplier.view')) {
      throw new Problem(403, 'FORBIDDEN', 'Không có quyền thao tác trên nhà cung cấp của phiếu này.');
    }
    const { header, lines } = await acceptedContents(trx, actor, contents, receipt.receiver_id);
    const result = await trx.updateTable('purchase_receipts').set({ ...header, version: expectedVersion + 1 })
      .where('id', '=', receiptId).returning(['id','code','status','version']).executeTakeFirstOrThrow();
    await trx.deleteFrom('purchase_receipt_lines').where('receipt_id', '=', receiptId).execute();
    await trx.insertInto('purchase_receipt_lines').values(lines.map(row => ({ ...row, receipt_id: receiptId }))).execute();
    await audit(trx, actor, 'receipt.workspace.update', receiptId, { fromVersion: expectedVersion, toVersion: result.version, lineCount: lines.length });
    return result;
  });
}

export async function cancelReceiptWorkspace(db: Kysely<Schema>, actor: Actor, receiptId: string, input: z.infer<typeof receiptWorkspaceCancelInput>) {
  return db.transaction().execute(async trx => {
    const receipt = await pickLocked(trx, actor, receiptId);
    if (actor.role !== 'ADMIN' && receipt.created_by !== actor.id) throw new Problem(403, 'FORBIDDEN', 'Chỉ người tạo hoặc quản trị viên được hủy phiếu tạm.');
    if (receipt.status !== 'DRAFT') throw new Problem(409, 'RECEIPT_NOT_DRAFT', 'Chỉ được hủy phiếu tạm.');
    checkVersion(receipt.version, input.expectedVersion);
    const result = await trx.updateTable('purchase_receipts').set({
      status: 'CANCELLED', cancel_reason: input.reason, version: receipt.version + 1,
    }).where('id', '=', receiptId).returning(['id','code','status','version']).executeTakeFirstOrThrow();
    await audit(trx, actor, 'receipt.cancel', receiptId, {
      before: { status: receipt.status, version: receipt.version }, after: { status: result.status, version: result.version }, reason: input.reason,
    });
    return result;
  });
}

export async function updateCompletedReceiptNote(db: Kysely<Schema>, actor: Actor, receiptId: string, input: z.infer<typeof receiptWorkspaceNoteInput>) {
  return db.transaction().execute(async trx => {
    const receipt = await pickLocked(trx, actor, receiptId);
    if (!permitted(actor, receipt, true)) throw new Problem(403, 'FORBIDDEN', 'Không có quyền sửa phiếu của người khác.');
    if (receipt.status !== 'COMPLETED') throw new Problem(409, 'RECEIPT_NOT_COMPLETED', 'Chỉ dùng thao tác này với phiếu đã nhập.');
    checkVersion(receipt.version, input.expectedVersion);
    if (receipt.note === input.note) return { id: receipt.id, code: receipt.code, status: receipt.status, version: receipt.version };
    const result = await trx.updateTable('purchase_receipts').set({ note: input.note, version: receipt.version + 1 })
      .where('id', '=', receiptId).returning(['id','code','status','version']).executeTakeFirstOrThrow();
    await audit(trx, actor, 'receipt.note', receiptId, { before: { note: receipt.note }, after: { note: input.note } });
    return result;
  });
}
