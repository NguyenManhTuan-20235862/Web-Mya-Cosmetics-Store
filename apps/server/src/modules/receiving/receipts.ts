import type { Kysely } from 'kysely';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { postStock, withStockTransaction } from '../inventory/post.js';
import { Problem } from '../../platform/problem.js';
import { captureStoreBrand } from '../store-profile/store-brand.js';
import { receiptSnapshotSchema } from './receipt-snapshot.js';

const lineSchema = z.object({
  unitId: z.uuid().toLowerCase().optional(),
  productId: z.uuid().toLowerCase(), quantity: z.number().int().positive().max(1_000_000),
  unitPriceMinor: z.string().regex(/^\d{1,12}$/),
});
export const draftSchema = z.object({
  supplier: z.string().trim().min(1).max(200).optional(),
  supplierId: z.uuid().toLowerCase().optional(),
  note: z.string().trim().max(500).default(''),
  lines: z.array(lineSchema).min(1).max(100)
    .refine(lines => new Set(lines.map(line => line.productId)).size === lines.length, 'Mỗi SKU chỉ có một dòng'),
}).refine(command => Boolean(command.supplierId) !== Boolean(command.supplier), 'Chọn một nhà cung cấp hoặc nhập tên thủ công');

export async function readCompletedReceipt(db: Kysely<Schema>, id: string, ownerId?: string) {
  const receipt = await db.selectFrom('purchase_receipts as receipt')
    .leftJoin('documents as document', 'document.receipt_id', 'receipt.id')
    .select(['document.id as documentId', 'document.status as documentStatus', 'document.snapshot'])
    .where('receipt.id', '=', id).where('receipt.status', '=', 'COMPLETED')
    .$if(ownerId !== undefined, query => query.where(eb => eb.or([
      eb('receipt.created_by', '=', ownerId!), eb('receipt.assigned_to', '=', ownerId!),
    ]))).executeTakeFirst();
  if (!receipt) throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập');
  if (!receipt.documentId || !receipt.documentStatus) throw new Error('Completed receipt is missing its document');
  const { code, supplier, note, completedAt, lines, totalMinor } = receiptSnapshotSchema.parse(receipt.snapshot);
  return { id, code, supplier, note, completedAt, lines, totalMinor,
    documentId: receipt.documentId, documentStatus: receipt.documentStatus };
}

export const supplierReceiptHistoryQuery = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const historyPageSize = 20;

export async function listSupplierReceiptHistory(db: Kysely<Schema>, supplierId: string, page: number, ownerId?: string) {
  const exists = await db.selectFrom('suppliers').select('id').where('id', '=', supplierId).executeTakeFirst();
  if (!exists) throw new Problem(404, 'SUPPLIER_NOT_FOUND', 'Không tìm thấy nhà cung cấp');
  const rows = await db.selectFrom('purchase_receipts as receipt')
    .leftJoin('documents as document', 'document.receipt_id', 'receipt.id')
    .leftJoin('users as creator', 'creator.id', 'receipt.created_by')
    .select(['receipt.id', 'creator.display_name as createdByName', 'document.snapshot'])
    .where('receipt.supplier_id', '=', supplierId)
    .where('receipt.status', '=', 'COMPLETED')
    .$if(ownerId !== undefined, query => query.where(eb => eb.or([
      eb('receipt.created_by', '=', ownerId!), eb('receipt.assigned_to', '=', ownerId!),
    ])))
    .orderBy('receipt.completed_at', 'desc').orderBy('receipt.id', 'desc')
    .offset((page - 1) * historyPageSize).limit(historyPageSize + 1).execute();
  const items = rows.slice(0, historyPageSize).map(row => {
    const { code, supplier, completedAt, totalMinor } = receiptSnapshotSchema.parse(row.snapshot);
    return { id: row.id, code, supplier, completedAt, totalMinor, createdByName: row.createdByName, status: 'COMPLETED' as const };
  });
  return { items, page, hasNext: rows.length > historyPageSize };
}

export async function createDraft(db: Kysely<Schema>, actor: string, command: z.infer<typeof draftSchema>) {
  return db.transaction().execute(async trx => {
    const warehouse = await trx.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirst();
    if (!warehouse) throw new Problem(409, 'WAREHOUSE_MISSING', 'Chưa thiết lập kho');
    const products = await trx.selectFrom('products').select(['id', 'sku', 'name', 'base_unit_id'])
      .where('id', 'in', command.lines.map(line => line.productId)).orderBy('id').forKeyShare().execute();
    if (products.length !== command.lines.length) throw new Problem(422, 'SKU_INVALID', 'Có SKU không tồn tại');
    const units = await trx.selectFrom('product_units as pu').innerJoin('units as u', 'u.id', 'pu.unit_id')
      .select(['pu.product_id', 'pu.unit_id', 'pu.factor', 'u.name'])
      .where('pu.product_id', 'in', products.map(p => p.id)).where('pu.active', '=', true).execute();
    const supplier = command.supplierId
      ? await trx.selectFrom('suppliers').select(['id', 'name']).where('id', '=', command.supplierId).forShare().executeTakeFirst()
      : undefined;
    if (command.supplierId && !supplier) throw new Problem(422, 'RECEIPT_SUPPLIER_INVALID', 'Nhà cung cấp đã chọn không tồn tại. Hãy chọn lại.');
    const supplierName = supplier?.name ?? command.supplier;
    if (!supplierName) throw new Problem(422, 'RECEIPT_SUPPLIER_INVALID', 'Chưa chọn nhà cung cấp.');
    const code = await nextDocumentCode(trx, 'PN');
    const draft = await trx.insertInto('purchase_receipts').values({
      code, warehouse_id: warehouse.id, supplier_name: supplierName, ...(supplier ? { supplier_id: supplier.id } : {}),
      note: command.note, created_by: actor, status: 'DRAFT', completed_at: null,
    }).returning(['id', 'code', 'status']).executeTakeFirstOrThrow();
    await trx.insertInto('purchase_receipt_lines').values(command.lines.map(line => {
      const product = products.find(item => item.id === line.productId)!;
      const unitId = line.unitId ?? product.base_unit_id;
      const unit = units.find(u => u.product_id === line.productId && u.unit_id === unitId);
      if (unitId && !unit) throw new Problem(422, 'UNIT_INVALID', 'Đơn vị không thuộc SKU hoặc đã ngừng dùng');
      if (line.quantity > Math.floor(2147483647 / (unit?.factor ?? 1))) {
        throw new Problem(422, 'QUANTITY_OVERFLOW', 'Số lượng quy đổi vượt giới hạn');
      }
      return { receipt_id: draft.id, product_id: product.id, sku_snapshot: product.sku, name_snapshot: product.name,
        unit_id: unitId, unit_name: unit?.name ?? null, unit_factor: unit?.factor ?? 1,
        quantity: line.quantity, unit_price_minor: line.unitPriceMinor };
    })).execute();
    await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'receipt.draft', entity_id: draft.id, details: '{}' }).execute();
    return draft;
  });
}

export async function completeReceipt(db: Kysely<Schema>, actor: string, id: string,
  onRetry?: (code: string, attempt: number) => void, scope?: { viewOthers: boolean; editOthers: boolean }) {
  return withStockTransaction(db, async trx => {
    const receipt = await trx.selectFrom('purchase_receipts').selectAll().where('id', '=', id).forUpdate().executeTakeFirst();
    if (!receipt || (scope && !scope.viewOthers && receipt.created_by !== actor && receipt.assigned_to !== actor)) {
      throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập');
    }
    if (scope && !scope.editOthers && receipt.created_by !== actor && receipt.assigned_to !== actor) {
      throw new Problem(403, 'FORBIDDEN', 'Bạn chưa được cấp quyền hoàn thành phiếu của người khác');
    }
    if (receipt.status === 'COMPLETED') {
      const existing = await trx.selectFrom('documents').select('id').where('receipt_id', '=', id).executeTakeFirstOrThrow();
      return { id, code: receipt.code, status: 'COMPLETED' as const, documentId: existing.id };
    }
    if (receipt.status !== 'DRAFT') throw new Problem(409, 'RECEIPT_NOT_DRAFT', 'Chỉ hoàn thành được phiếu tạm.');
    if (receipt.workspace) throw new Problem(409, 'RECEIPT_WORKSPACE_REQUIRED', 'Hãy dùng màn nhập hàng mới để hoàn thành phiếu này.');
    if (!receipt.supplier_name) throw new Problem(422, 'RECEIPT_SUPPLIER_INVALID', 'Chưa chọn nhà cung cấp.');
    const storedLines = await trx.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', id).orderBy('sku_snapshot').execute();
    const lines = storedLines.map(line => {
      if (line.unit_price_minor === null || !/^\d+$/u.test(line.unit_price_minor)) {
        throw new Problem(422, 'RECEIPT_PRICE_INVALID', 'Đơn giá phiếu cũ không hợp lệ.');
      }
      return { ...line, unit_price_minor: line.unit_price_minor };
    });
    if (!lines.length) throw new Problem(422, 'RECEIPT_EMPTY', 'Phiếu nhập chưa có hàng');
    const selected = lines.filter(line => line.unit_id !== null);
    if (selected.length) {
      const units = await trx.selectFrom('product_units as u').innerJoin('purchase_receipt_lines as l', join =>
        join.onRef('u.product_id', '=', 'l.product_id').onRef('u.unit_id', '=', 'l.unit_id'))
        .select(['l.id', 'u.active', 'u.factor', 'l.unit_factor', 'u.used'])
        .where('l.receipt_id', '=', id).orderBy('u.product_id').orderBy('u.unit_id').forUpdate('u').execute();
      if (units.length !== selected.length || units.some(u => !u.active || u.factor !== u.unit_factor)) {
        throw new Problem(409, 'UNIT_CHANGED', 'Đơn vị đã ngừng dùng hoặc hệ số đã đổi. Vui lòng lập lại phiếu.');
      }
      if (units.some(u => !u.used)) {
        await trx.updateTable('product_units as u').from('purchase_receipt_lines as l').set({ used: true })
          .whereRef('u.product_id', '=', 'l.product_id').whereRef('u.unit_id', '=', 'l.unit_id')
          .where('l.receipt_id', '=', id).where('u.used', '=', false).execute();
      }
    }
    await postStock(trx, { kind: 'RECEIPT', warehouseId: receipt.warehouse_id, documentId: id },
      lines.map(line => ({ lineId: line.id, productId: line.product_id, quantityBase: line.quantity_base,
        netAmountVnd: (BigInt(line.unit_price_minor) * BigInt(line.quantity)).toString() })));
    const completedAt = new Date();
    await trx.updateTable('purchase_receipts').set({ status: 'COMPLETED', completed_at: completedAt }).where('id', '=', id).executeTakeFirstOrThrow();
    const snapshotLines = lines.map(line => ({
      sku: line.sku_snapshot, name: line.name_snapshot, quantity: line.quantity, unitPriceMinor: line.unit_price_minor,
      ...(line.unit_name ? { unitName: line.unit_name, unitFactor: line.unit_factor, quantityBase: line.quantity_base } : {}),
      lineTotalMinor: (BigInt(line.quantity) * BigInt(line.unit_price_minor)).toString(),
    }));
    const storeBrand = await captureStoreBrand(trx);
    const snapshot = { storeBrand,
      templateVersion: 'receipt-v1', code: receipt.code, supplier: receipt.supplier_name, note: receipt.note,
      completedAt: completedAt.toISOString(), lines: snapshotLines,
      totalMinor: snapshotLines.reduce((sum, line) => sum + BigInt(line.lineTotalMinor), 0n).toString(),
    };
    const document = await trx.insertInto('documents').values({
      receipt_id: id, brand_logo_asset_id: storeBrand.logoAssetId, status: 'PENDING', snapshot: JSON.stringify(snapshot), object_key: null, sha256: null,
    }).returning('id').executeTakeFirstOrThrow();
    await trx.insertInto('jobs').values({ document_id: document.id, status: 'PENDING', lease_until: null, claim_token: null, last_error: null }).execute();
    await trx.insertInto('audit_logs').values({
      actor_id: actor, action: 'receipt.complete', entity_id: id, details: JSON.stringify({ code: receipt.code, documentId: document.id }),
    }).execute();
    return { id, code: receipt.code, status: 'COMPLETED' as const, documentId: document.id };
  }, onRetry);
}
