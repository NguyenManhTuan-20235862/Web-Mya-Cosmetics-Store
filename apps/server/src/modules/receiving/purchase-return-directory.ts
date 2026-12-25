import { many, uuidList } from '../sales/sales-directory-query.js';
import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { hasPermission, requirePermissions, type Access } from '../identity/permissions.js';
import { costScale, divideCost, formatCost } from '../inventory/stock-cost.js';
import { receiptSnapshotSchema } from './receipt-snapshot.js';

type Actor = Access & { id: string };
const text = z.string().trim().max(100).optional();
const date = z.iso.date().refine(value => value >= '0001-01-01', 'Ngày không hợp lệ').optional();
type PageSize = 10 | 20 | 50 | 100;
const pagination = {
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).transform(v => Number(v) as PageSize).default(20),
};
const statuses = z.enum(['DRAFT', 'RETURNED', 'CANCELLED']);
export const purchaseReturnDirectoryFilters = z.strictObject({
  q: text, source: text, product: text, supplier: text, note: text, lineNote: text, from: date, to: date, status: many(statuses),
  creatorId: uuidList, receiverId: uuidList, starred: z.literal('1').optional(),
}).refine(f => !f.from || !f.to || f.from <= f.to, 'Ngày kết thúc phải từ ngày bắt đầu');
export const purchaseReturnDirectoryQuery = purchaseReturnDirectoryFilters.safeExtend(pagination);
export const purchaseReturnSourceQuery = z.strictObject({ q: text, ...pagination });
export const purchaseReturnHistoryQuery = z.strictObject(pagination);
type DirectoryFilters = z.infer<typeof purchaseReturnDirectoryFilters>;

const folded = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
function contains(field: RawBuilder<unknown>, value: string) {
  return sql<boolean>`strpos(translate(regexp_replace(normalize(lower(coalesce(${field}, '')), NFD), '[̀-ͯ]', '', 'g'), 'đ', 'd'), ${folded(value)}) > 0`;
}
const sourceScope = (actor: Actor) => sql<boolean>`(receipt.created_by = ${actor.id} or receipt.assigned_to = ${actor.id})`;

export function purchaseReturnDirectoryRows(db: Kysely<Schema>, actor: Actor, filters: DirectoryFilters, includeIds?: string[]) {
  requirePermissions(actor, 'purchase.return.view', 'purchase.view');
  const readOthers = hasPermission(actor, 'purchase.view.others');
  const supplierView = hasPermission(actor, 'supplier.view');
  const edit = hasPermission(actor, 'purchase.return.create');
  const post = hasPermission(actor, 'purchase.return.complete');
  const admin = actor.role === 'ADMIN';
  const starred = sql<boolean>`exists (select 1 from purchase_return_favorites f where f.return_id = r.id and f.user_id = ${actor.id})`;
  return db.selectFrom('purchase_returns as r')
    .innerJoin('purchase_receipts as receipt', 'receipt.id', 'r.receipt_id')
    .innerJoin('users as creator', 'creator.id', 'r.created_by')
    .leftJoin('users as returned', 'returned.id', 'r.posted_by')
    .leftJoin('suppliers as directory_supplier', 'directory_supplier.id', 'r.supplier_id')
    .select(['r.id', 'r.code', 'r.status', 'r.receipt_id as receiptId', 'r.receipt_code as receiptCode',
      'r.supplier_name as supplier', 'r.note', 'r.created_at as createdAt', 'r.completed_at as completedAt',
      'creator.id as creatorId', 'creator.display_name as createdByName', 'r.version', 'r.updated_at as updatedAt',
      'r.posted_by as returnedById', 'returned.display_name as returnedByName'])
    .select([
      (supplierView ? sql<string | null>`r.supplier_id` : sql<null>`null`).as('supplierId'),
      (supplierView ? sql<string | null>`directory_supplier.code` : sql<null>`null`).as('supplierCode'),
      (admin ? sql<string | null>`r.total_minor::text` : sql<null>`null`).as('totalMinor'),
      sql<number>`(select count(*)::int from purchase_return_lines l where l.return_id = r.id)`.as('itemCount'),
      sql<number>`(select coalesce(sum(l.quantity),0)::int from purchase_return_lines l where l.return_id = r.id)`.as('quantityTotal'),
      sql<boolean>`(r.status = 'DRAFT' and ${edit} and (${admin} or r.created_by = ${actor.id}))`.as('canEdit'),
      sql<boolean>`(r.status = 'DRAFT' and (${admin} or r.created_by = ${actor.id}))`.as('canCancel'),
      sql<boolean>`(r.status = 'DRAFT' and ${post} and (${admin} or r.created_by = ${actor.id}))`.as('canComplete'),
      starred.as('starred'),
    ])
    .$if(!readOthers, query => query.where(sourceScope(actor)))
    .$if(includeIds !== undefined, query => (includeIds?.length ? query.where('r.id', 'in', includeIds) : query.where(sql<boolean>`false`)))
    .$if(Boolean(filters.q), query => query.where(contains(sql`r.code`, filters.q!)))
    .$if(Boolean(filters.source), query => query.where(contains(sql`r.receipt_code`, filters.source!)))
    .$if(Boolean(filters.product), query => query.where(sql<boolean>`exists (
      select 1 from purchase_return_lines l where l.return_id = r.id and
      (${contains(sql`l.sku_snapshot`, filters.product!)} or ${contains(sql`l.name_snapshot`, filters.product!)})
    )`))
    .$if(Boolean(filters.note), query => query.where(contains(sql`r.note`, filters.note!)))
    .$if(Boolean(filters.lineNote), query => query.where(sql<boolean>`exists (
      select 1 from purchase_return_lines l where l.return_id = r.id and ${contains(sql`l.note`, filters.lineNote!)}
    )`))
    .$if(Boolean(filters.supplier), query => query.where(eb => eb.or([
      contains(sql`r.supplier_name`, filters.supplier!),
      ...(supplierView ? [contains(sql`directory_supplier.code`, filters.supplier!)] : []),
    ])))
    .$if(Boolean(filters.status?.length), query => query.where('r.status', 'in', filters.status!))
    .$if(Boolean(filters.creatorId?.length), query => query.where('r.created_by', 'in', filters.creatorId!))
    .$if(Boolean(filters.receiverId?.length), query => query.where('r.posted_by', 'in', filters.receiverId!))
    .$if(Boolean(filters.from), query => query.where(sql<boolean>`r.completed_at >= (${filters.from!}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`))
    .$if(Boolean(filters.to), query => query.where(sql<boolean>`r.completed_at < ((${filters.to!}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')`))
    .$if(Boolean(filters.starred), query => query.where(starred));
}

export async function listPurchaseReturns(
  db: Kysely<Schema>, actor: Actor, { page, pageSize, ...filters }: z.infer<typeof purchaseReturnDirectoryQuery>,
  supplierId?: string,
) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const query = purchaseReturnDirectoryRows(trx, actor, filters)
      .$if(supplierId !== undefined, q => q.where('r.supplier_id', '=', supplierId!));
    const { total, completedTotalMinor } = await query.clearSelect().select([
      sql<number>`count(*)::int`.as('total'),
      (actor.role === 'ADMIN'
        ? sql<string | null>`case when count(*) filter (where r.status = 'RETURNED' and r.total_minor is null) > 0 then null
             else coalesce(sum(r.total_minor) filter (where r.status = 'RETURNED'),0)::text end`
        : sql<null>`null`).as('completedTotalMinor'),
    ]).executeTakeFirstOrThrow();
    const sorted = supplierId === undefined ? query.orderBy('r.created_at', 'desc') : query.orderBy('r.completed_at', 'desc');
    const items = await sorted.orderBy('r.id', 'desc')
      .offset((page - 1) * pageSize).limit(pageSize).execute();
    const scoped = purchaseReturnDirectoryRows(trx, actor, {}).clearSelect()
      .$if(supplierId !== undefined, q => q.where('r.supplier_id', '=', supplierId!));
    const creators = await scoped.select([
      'creator.id', 'creator.display_name as name', 'creator.active',
    ]).distinct().orderBy('name').orderBy('id').execute();
    const returning = await scoped.select(['returned.id', 'returned.display_name as name', 'returned.active'])
      .where('returned.id', 'is not', null).distinct().orderBy('name').orderBy('id').execute();
    const receivers = returning.flatMap(row => row.id && row.name
      ? [{ id: row.id, name: row.name, active: row.active === true }] : []);
    return { items, total, completedTotalMinor, page, pageSize, people: { creators, receivers } };
  });
}

export async function readPurchaseReturn(db: Kysely<Schema>, actor: Actor, id: string) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const row = await purchaseReturnDirectoryRows(trx, actor, {}, [id])
      .select(['r.cancel_reason as cancelReason']).executeTakeFirst();
    if (!row) throw new Problem(404, 'PURCHASE_RETURN_NOT_FOUND', 'Không tìm thấy phiếu trả hàng nhập.');
    const productLink = hasPermission(actor, 'product.view');
    const inactiveLink = hasPermission(actor, 'product.inactive.view');
    const canEditNote = row.status === 'RETURNED' && hasPermission(actor, 'purchase.return.create') &&
      (actor.role === 'ADMIN' || row.creatorId === actor.id);
    const money = actor.role === 'ADMIN' || row.canEdit || row.canComplete || canEditNote;
    const lines = await trx.selectFrom('purchase_return_lines as l')
      .leftJoin('products as item', 'item.id', 'l.product_id')
      .select(['l.id', 'l.receipt_line_id as receiptLineId', 'l.sku_snapshot as sku', 'l.name_snapshot as name',
        'l.unit_id as unitId', 'l.unit_name as unitName', 'l.unit_factor as unitFactor', 'l.quantity',
        'l.quantity_base as quantityBase', 'l.note'])
      .select([
        (productLink ? sql<string | null>`case when item.active or ${inactiveLink} then item.sku else null end`
          : sql<null>`null`).as('currentSku'),
        (productLink || row.canEdit ? sql<string | null>`l.product_id` : sql<null>`null`).as('productId'),
        (money ? sql<string | null>`l.net_minor::text` : sql<null>`null`).as('netMinor'),
      ]).where('l.return_id', '=', id).orderBy('l.position').orderBy('l.id').execute();
    const document = row.status === 'RETURNED' && hasPermission(actor, 'purchase.print')
      ? await trx.selectFrom('documents').select('status').where('purchase_return_id', '=', id).executeTakeFirst() : undefined;
    return { ...row, canEditNote, lines, documentStatus: document?.status ?? null };
  });
}

export async function readPurchaseReturnPdfRecord(db: Kysely<Schema>, actor: Actor, id: string) {
  requirePermissions(actor, 'purchase.print');
  return purchaseReturnDirectoryRows(db, actor, {}, [id]).clearSelect()
    .innerJoin('documents as print_document', 'print_document.purchase_return_id', 'r.id')
    .where('r.status', '=', 'RETURNED')
    .select(['print_document.status', 'print_document.object_key', 'print_document.staff_object_key']).executeTakeFirst();
}

function sourceReceiptRows(db: Kysely<Schema>, actor: Actor) {
  requirePermissions(actor, 'purchase.return.view', 'purchase.view');
  return db.selectFrom('purchase_receipts as receipt')
    .innerJoin('documents as d', 'd.receipt_id', 'receipt.id')
    .innerJoin('suppliers as s', 's.id', 'receipt.supplier_id')
    .innerJoin('warehouses as warehouse', 'warehouse.id', 'receipt.warehouse_id')
    .where('receipt.status', '=', 'COMPLETED').where('receipt.workspace', '=', true)
    .where('receipt.completed_at', 'is not', null).where('receipt.supplier_name', 'is not', null)
    .where('warehouse.active', '=', true)
    .$if(!hasPermission(actor, 'purchase.view.others'), q => q.where(sourceScope(actor)));
}
const sourceEligibility = sql<boolean>`
  d.snapshot ->> 'templateVersion' = 'receipt-v1'
  and d.snapshot ->> 'code' = receipt.code
  and d.snapshot ->> 'supplier' = receipt.supplier_name
  and d.snapshot ->> 'completedAt' = to_char(receipt.completed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  and (select count(*) from purchase_receipt_lines l where l.receipt_id = receipt.id) =
    jsonb_array_length(case when jsonb_typeof(d.snapshot -> 'lines') = 'array' then d.snapshot -> 'lines' else '[]'::jsonb end)
  and (select sum(case when sl ->> 'lineTotalMinor' ~ '^[0-9]+$' then (sl ->> 'lineTotalMinor')::numeric else null end)
    from jsonb_array_elements(case when jsonb_typeof(d.snapshot -> 'lines') = 'array' then d.snapshot -> 'lines' else '[]'::jsonb end) sl) =
    (case when d.snapshot ->> 'totalMinor' ~ '^[0-9]+$' then (d.snapshot ->> 'totalMinor')::numeric else null end)
  and exists (select 1 from purchase_receipt_lines l where l.receipt_id = receipt.id and l.quantity_base >
    coalesce((select sum(rl.quantity_base) from purchase_return_lines rl join purchase_returns r on r.id = rl.return_id
      where rl.receipt_line_id = l.id and r.status = 'RETURNED'), 0))
  and not exists (select 1 from purchase_receipt_lines l where l.receipt_id = receipt.id and (
    l.unit_id is null or not exists (select 1 from stock_movements m where m.kind = 'RECEIPT' and m.document_id = receipt.id
      and m.line_id = l.id and m.receipt_line_id = l.id and m.product_id = l.product_id
      and m.warehouse_id = receipt.warehouse_id and m.delta = l.quantity_base)
    or not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(d.snapshot -> 'lines') = 'array'
      then d.snapshot -> 'lines' else '[]'::jsonb end) sl where sl ->> 'id' = l.id::text
      and sl ->> 'sku' = l.sku_snapshot and sl ->> 'name' = l.name_snapshot
      and sl ->> 'quantity' = l.quantity::text and sl ->> 'unitFactor' = l.unit_factor::text
      and sl ->> 'quantityBase' = l.quantity_base::text and sl ->> 'unitName' = l.unit_name
      and sl ->> 'lineTotalMinor' ~ '^[0-9]+$')
  ))`;

export async function listPurchaseReturnSources(db: Kysely<Schema>, actor: Actor, { q, page, pageSize }: z.infer<typeof purchaseReturnSourceQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const source = sourceReceiptRows(trx, actor).where(sourceEligibility).$if(Boolean(q), query => query.where(eb => eb.or([
      contains(sql`receipt.code`, q!), contains(sql`receipt.supplier_name`, q!),
      ...(hasPermission(actor, 'supplier.view') ? [contains(sql`s.code`, q!)] : []),
    ])));
    const { total } = await source.select(sql<number>`count(*)::int`.as('total')).executeTakeFirstOrThrow();
    const items = await source.select(['receipt.id', 'receipt.code', 'receipt.supplier_id as supplierId',
      'receipt.supplier_name as supplier', 'receipt.completed_at as completedAt'])
      .orderBy('receipt.completed_at', 'desc').orderBy('receipt.id', 'desc')
      .offset((page - 1) * pageSize).limit(pageSize).execute();
    return { items, total, page, pageSize };
  });
}

function unverified(): never {
  throw new Problem(409, 'PURCHASE_RETURN_SOURCE_UNVERIFIED', 'Phiếu nhập gốc chưa đủ dữ liệu đối soát để trả hàng.');
}

// Passed the caller's transaction for draft/post. Posting must lock the source receipt first,
// and stock posting still rechecks available stock under balance locks.
export async function readPurchaseReturnSource(db: Kysely<Schema>, actor: Actor, id: string) {
  const source = await sourceReceiptRows(db, actor)
    .select(['receipt.id', 'receipt.code', 'receipt.warehouse_id as warehouseId', 'receipt.supplier_id as supplierId',
      'receipt.supplier_name as supplier', 'receipt.completed_at as completedAt', 'd.snapshot'])
    .where('receipt.id', '=', id).executeTakeFirst();
  if (!source || !source.supplierId || !source.supplier || !source.completedAt) {
    throw new Problem(404, 'PURCHASE_RETURN_SOURCE_NOT_FOUND', 'Không tìm thấy phiếu nhập gốc đủ điều kiện.');
  }
  const snapshot = receiptSnapshotSchema.safeParse(source.snapshot);
  if (!snapshot.success || snapshot.data.supplier !== source.supplier || snapshot.data.code !== source.code ||
      new Date(snapshot.data.completedAt).getTime() !== source.completedAt.getTime()) unverified();
  const originals = await db.selectFrom('purchase_receipt_lines as l')
    .leftJoin('products as lookup_item', 'lookup_item.id', 'l.product_id')
    .innerJoin('stock_movements as m', join => join.onRef('m.receipt_line_id', '=', 'l.id')
      .onRef('m.line_id', '=', 'l.id').onRef('m.document_id', '=', 'l.receipt_id').onRef('m.product_id', '=', 'l.product_id')
      .on('m.warehouse_id', '=', source.warehouseId).on('m.kind', '=', 'RECEIPT').onRef('m.delta', '=', 'l.quantity_base'))
    .leftJoin('stock_balances as b', join => join.onRef('b.product_id', '=', 'l.product_id').on('b.warehouse_id', '=', source.warehouseId))
    .select(['l.id', 'l.product_id as productId', 'l.sku_snapshot as sku', 'l.name_snapshot as name',
      'l.unit_id as unitId', 'l.unit_name as unitName', 'l.unit_factor as unitFactor', 'l.quantity', 'l.quantity_base as quantityBase',
      'm.id as sourceMovementId', 'lookup_item.barcode', 'lookup_item.active'])
    .select([
      sql<number>`coalesce(b.on_hand,0)`.as('onHand'),
      sql<string>`coalesce((select sum(rl.quantity_base) from purchase_return_lines rl join purchase_returns r on r.id = rl.return_id
        where rl.receipt_line_id = l.id and r.status = 'RETURNED'),0)::text`.as('returned'),
    ]).where('l.receipt_id', '=', id).orderBy('l.position').orderBy('l.id').execute();
  const byId = new Map(snapshot.data.lines.map(line => [line.id, line]));
  if (!originals.length || originals.length !== snapshot.data.lines.length || byId.size !== originals.length ||
      originals.length !== new Set(originals.map(line => line.id)).size ||
      snapshot.data.lines.reduce((total, line) => total + BigInt(line.lineTotalMinor), 0n) !== BigInt(snapshot.data.totalMinor)) unverified();
  const lines = originals.map(({ returned, ...line }) => {
    const snap = byId.get(line.id);
    if (!snap || !line.unitId || snap.sku !== line.sku || snap.name !== line.name || snap.quantity !== line.quantity ||
        snap.unitFactor !== line.unitFactor || snap.quantityBase !== line.quantityBase || snap.unitName !== line.unitName) unverified();
    const returnedQuantityBase = Number(returned);
    const remainingQuantityBase = line.quantityBase - returnedQuantityBase;
    if (!Number.isSafeInteger(returnedQuantityBase) || returnedQuantityBase < 0 || remainingQuantityBase < 0 ||
        remainingQuantityBase % line.unitFactor !== 0) unverified();
    return { ...line, returnedQuantityBase, remainingQuantityBase, remainingQuantity: remainingQuantityBase / line.unitFactor,
      originalUnitPriceMinor: snap.unitPriceMinor, netMinor: snap.lineTotalMinor, unitPriceMinor: formatCost(divideCost(BigInt(snap.lineTotalMinor) * costScale, line.quantity)) };
  });
  return { id: source.id, code: source.code, supplierId: source.supplierId, supplier: source.supplier,
    warehouseId: source.warehouseId, completedAt: source.completedAt, lines };
}

export async function readPurchaseReturnSourceForViewer(db: Kysely<Schema>, actor: Actor, id: string) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const source = await readPurchaseReturnSource(trx, actor, id);
    const values = hasPermission(actor, 'purchase.return.create') || hasPermission(actor, 'purchase.return.complete');
    const productLink = hasPermission(actor, 'product.view');
    const inactiveLink = hasPermission(actor, 'product.inactive.view');
    const visibleProducts = source.lines.filter(line => productLink && (line.active || inactiveLink)).map(line => line.productId);
    const photos = visibleProducts.length ? await trx.selectFrom('product_images')
      .select(['product_id', 'id']).where('product_id', 'in', visibleProducts).where('position', '=', 0)
      .where('ready', '=', true).execute() : [];
    const imageByProduct = new Map(photos.map(photo => [photo.product_id, photo.id]));
    return { ...source, lines: source.lines.map(line => ({ ...line, barcode: productLink ? line.barcode : null,
      primaryImageId: imageByProduct.get(line.productId) ?? null,
      originalUnitPriceMinor: values ? line.originalUnitPriceMinor : null,
      netMinor: values ? line.netMinor : null, unitPriceMinor: values ? line.unitPriceMinor : null })) };
  });
}
