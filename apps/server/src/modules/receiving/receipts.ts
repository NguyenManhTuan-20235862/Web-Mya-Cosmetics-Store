import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { receiveStock } from '../inventory/receive.js';
import { Problem } from '../../platform/problem.js';
import { receiptSnapshotSchema } from './receipt-snapshot.js';

const lineSchema = z.object({
  productId: z.uuid(), quantity: z.number().int().positive().max(1_000_000),
  unitPriceMinor: z.string().regex(/^\d{1,12}$/),
});
export const draftSchema = z.object({
  supplier: z.string().trim().min(1).max(200), note: z.string().trim().max(500).default(''),
  lines: z.array(lineSchema).min(1).max(100)
    .refine(lines => new Set(lines.map(line => line.productId)).size === lines.length, 'Mỗi SKU chỉ có một dòng'),
});

export async function readCompletedReceipt(db: Kysely<Schema>, id: string) {
  const receipt = await db.selectFrom('purchase_receipts as receipt')
    .leftJoin('documents as document', 'document.receipt_id', 'receipt.id')
    .select(['document.id as documentId', 'document.status as documentStatus', 'document.snapshot'])
    .where('receipt.id', '=', id).where('receipt.status', '=', 'COMPLETED').executeTakeFirst();
  if (!receipt) throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập');
  if (!receipt.documentId || !receipt.documentStatus) throw new Error('Completed receipt is missing its document');
  const { code, supplier, note, completedAt, lines, totalMinor } = receiptSnapshotSchema.parse(receipt.snapshot);
  return { id, code, supplier, note, completedAt, lines, totalMinor,
    documentId: receipt.documentId, documentStatus: receipt.documentStatus };
}

export async function createDraft(db: Kysely<Schema>, actor: string, command: z.infer<typeof draftSchema>) {
  return db.transaction().execute(async trx => {
    const warehouse = await trx.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirst();
    if (!warehouse) throw new Problem(409, 'WAREHOUSE_MISSING', 'Chưa thiết lập kho');
    const products = await trx.selectFrom('products').select(['id', 'sku', 'name']).where('active', '=', true)
      .where('id', 'in', command.lines.map(line => line.productId)).execute();
    if (products.length !== command.lines.length) throw new Problem(422, 'SKU_INVALID', 'Có SKU không tồn tại hoặc đã ngừng hoạt động');
    const code = await sql<{ code: string }>`select 'PN' || nextval('receipt_number_seq')::text as code`.execute(trx);
    const draft = await trx.insertInto('purchase_receipts').values({
      code: code.rows[0]!.code, warehouse_id: warehouse.id, supplier_name: command.supplier,
      note: command.note, created_by: actor, status: 'DRAFT', completed_at: null,
    }).returning(['id', 'code', 'status']).executeTakeFirstOrThrow();
    await trx.insertInto('purchase_receipt_lines').values(command.lines.map(line => {
      const product = products.find(item => item.id === line.productId)!;
      return { receipt_id: draft.id, product_id: product.id, sku_snapshot: product.sku, name_snapshot: product.name,
        quantity: line.quantity, unit_price_minor: line.unitPriceMinor };
    })).execute();
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'receipt.draft', entity_id: draft.id, details: '{}' }).execute();
    return draft;
  });
}

export async function completeReceipt(db: Kysely<Schema>, actor: string, id: string) {
  return db.transaction().execute(async trx => {
    const receipt = await trx.selectFrom('purchase_receipts').selectAll().where('id', '=', id).forUpdate().executeTakeFirst();
    if (!receipt) throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập');
    if (receipt.status === 'COMPLETED') {
      const existing = await trx.selectFrom('documents').select('id').where('receipt_id', '=', id).executeTakeFirstOrThrow();
      return { id, code: receipt.code, status: 'COMPLETED' as const, documentId: existing.id };
    }
    const lines = await trx.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', id).orderBy('sku_snapshot').execute();
    if (!lines.length) throw new Problem(422, 'RECEIPT_EMPTY', 'Phiếu nhập chưa có hàng');
    await receiveStock(trx, receipt.warehouse_id, lines);
    const completedAt = new Date();
    await trx.updateTable('purchase_receipts').set({ status: 'COMPLETED', completed_at: completedAt }).where('id', '=', id).executeTakeFirstOrThrow();
    const snapshotLines = lines.map(line => ({
      sku: line.sku_snapshot, name: line.name_snapshot, quantity: line.quantity, unitPriceMinor: line.unit_price_minor,
      lineTotalMinor: (BigInt(line.quantity) * BigInt(line.unit_price_minor)).toString(),
    }));
    const snapshot = {
      templateVersion: 'receipt-v1', code: receipt.code, supplier: receipt.supplier_name, note: receipt.note,
      completedAt: completedAt.toISOString(), lines: snapshotLines,
      totalMinor: snapshotLines.reduce((sum, line) => sum + BigInt(line.lineTotalMinor), 0n).toString(),
    };
    const document = await trx.insertInto('documents').values({
      receipt_id: id, status: 'PENDING', snapshot: JSON.stringify(snapshot), object_key: null, sha256: null,
    }).returning('id').executeTakeFirstOrThrow();
    await trx.insertInto('jobs').values({ document_id: document.id, status: 'PENDING', lease_until: null, claim_token: null, last_error: null }).execute();
    await trx.insertInto('audit_logs').values({
      actor_id: actor, action: 'receipt.complete', entity_id: id, details: JSON.stringify({ code: receipt.code, documentId: document.id }),
    }).execute();
    return { id, code: receipt.code, status: 'COMPLETED' as const, documentId: document.id };
  });
}
