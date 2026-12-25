import { many, uuidList } from '../sales/sales-directory-query.js';
import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { hasPermission, type Access } from '../identity/permissions.js';

type Actor = Access & { id: string };
const term = z.string().trim().max(100).optional();
const date = z.iso.date().refine(value => value >= '0001-01-01', 'Ngày không hợp lệ').optional();
const status = z.enum(['DRAFT', 'COMPLETED', 'CANCELLED']);
export const receiptDirectoryFilters = z.strictObject({
  q: term, product: term, supplier: term, note: term, lineNote: term,
  status: many(status), from: date, to: date,
  creatorId: uuidList, receiverId: uuidList, starred: z.literal('1').optional(),
}).refine(f => !f.from || !f.to || f.from <= f.to, 'Ngày kết thúc phải từ ngày bắt đầu');
type PageSize = 10 | 20 | 50 | 100;
export const receiptDirectoryQuery = receiptDirectoryFilters.safeExtend({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).transform(v => Number(v) as PageSize).default(20),
});

function folded(input: string) {
  return input.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function contains(field: RawBuilder<unknown>, pattern: string) {
  return sql<boolean>`strpos(translate(regexp_replace(normalize(lower(coalesce(${field}, '')), NFD), '[̀-ͯ]', '', 'g'), 'đ', 'd'), ${folded(pattern)}) > 0`;
}

// All readers (including full export) use the same row scope and filter contract.
export function receiptDirectoryRows(db: Kysely<Schema>, actor: Actor, filters: z.infer<typeof receiptDirectoryFilters>, includeIds?: string[]) {
  const viewOthers = hasPermission(actor, 'purchase.view.others');
  const canComplete = hasPermission(actor, 'purchase.complete');
  const canEditOthers = viewOthers && hasPermission(actor, 'purchase.edit.others');
  const supplierLink = hasPermission(actor, 'supplier.view');
  const amount = actor.role === 'ADMIN';
  const returnView = hasPermission(actor, 'purchase.return.view');
  const snapshotMoney = (key: 'totalMinor' | 'merchandiseMinor' | 'discountMinor' | 'paidMinor') => amount
    ? sql<string | null>`case when r.status = 'COMPLETED' and (d.snapshot ->> ${key}::text) ~ '^[0-9]+$' then d.snapshot ->> ${key}::text else null end` : sql<null>`null`;
  const starred = sql<boolean>`exists (select 1 from receipt_favorites rf where rf.receipt_id = r.id and rf.user_id = ${actor.id})`;
  const own = sql<boolean>`(r.created_by = ${actor.id} or r.assigned_to is not distinct from ${actor.id})`;
  return db.selectFrom('purchase_receipts as r')
    .innerJoin('users as creator', 'creator.id', 'r.created_by')
    .leftJoin('users as receiver', 'receiver.id', 'r.receiver_id')
    .leftJoin('suppliers as s', 's.id', 'r.supplier_id')
    .leftJoin('documents as d', 'd.receipt_id', 'r.id')
    .select(['r.id', 'r.code', 'r.status', 'r.supplier_name as supplier', 'r.note',
      'r.created_at as createdAt', 'r.completed_at as completedAt', 'creator.display_name as createdByName',
      'd.id as documentId', 'd.status as documentStatus', 'r.workspace', 'r.version'])
    .select([
      'receiver.display_name as receiverName', 'r.receiver_id as receiverId',
      (supplierLink ? sql<string | null>`r.supplier_id` : sql<null>`null`).as('supplierId'),
      (supplierLink ? sql<string | null>`s.code` : sql<null>`null`).as('supplierCode'),
      snapshotMoney('totalMinor').as('totalMinor'),
      snapshotMoney('merchandiseMinor').as('merchandiseMinor'),
      snapshotMoney('discountMinor').as('discountMinor'),
      snapshotMoney('paidMinor').as('paidMinor'),
      // Actual receipt lifecycle/notes audit times, never the read time.
      sql<Date>`greatest(r.created_at,r.completed_at,(select max(a.created_at) from audit_logs a
        where a.entity_id=r.id and a.action in ('receipt.draft','receipt.workspace.create','receipt.workspace.update','receipt.complete','receipt.cancel','receipt.note')))`.as('updatedAt'),
      (returnView ? sql<string | null>`(select string_agg(pr.code, ', ' order by pr.created_at, pr.id) from purchase_returns pr where pr.receipt_id=r.id and pr.status='RETURNED')`
        : sql<null>`null`).as('returnCodes'),
      sql<number>`(select count(*)::int from purchase_receipt_lines l where l.receipt_id = r.id)`.as('itemCount'),
      sql<number>`(select coalesce(sum(l.quantity),0)::float8 from purchase_receipt_lines l where l.receipt_id=r.id)`.as('quantityTotal'),
      sql<boolean>`(r.status = 'DRAFT' and ${canComplete} and (${canEditOthers} or ${own}))`.as('canComplete'),
      starred.as('starred'),
    ])
    .$if(!viewOthers, query => query.where(own))
    .$if(Boolean(includeIds), query => (includeIds!.length ? query.where('r.id', 'in', includeIds!) : query.where(sql<boolean>`false`)))
    .$if(Boolean(filters.q), query => query.where(contains(sql`r.code`, filters.q!)))
    .$if(Boolean(filters.product), query => query.where(sql<boolean>`exists (
      select 1 from purchase_receipt_lines l where l.receipt_id = r.id and
      (${contains(sql`l.sku_snapshot`, filters.product!)} or ${contains(sql`l.name_snapshot`, filters.product!)})
    )`))
    .$if(Boolean(filters.note), query => query.where(contains(sql`r.note`, filters.note!)))
    .$if(Boolean(filters.lineNote), query => query.where(sql<boolean>`exists (
      select 1 from purchase_receipt_lines l where l.receipt_id = r.id and ${contains(sql`l.note`, filters.lineNote!)}
    )`))
    .$if(Boolean(filters.supplier), query => query.where(eb => eb.or([
      contains(sql`r.supplier_name`, filters.supplier!),
      ...(supplierLink ? [contains(sql`s.code`, filters.supplier!)] : []),
    ])))
    .$if(Boolean(filters.status?.length), query => query.where('r.status', 'in', filters.status!))
    .$if(Boolean(filters.creatorId?.length), query => query.where('r.created_by', 'in', filters.creatorId!))
    .$if(Boolean(filters.receiverId?.length), query => query.where('r.receiver_id', 'in', filters.receiverId!))
    .$if(Boolean(filters.from), query => query.where(sql<boolean>`r.completed_at >= (${filters.from!}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`))
    .$if(Boolean(filters.to), query => query.where(sql<boolean>`r.completed_at < ((${filters.to!}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')`))
    .$if(Boolean(filters.starred), query => query.where(starred));
}

export async function listReceiptDirectory(db: Kysely<Schema>, actor: Actor, { page, pageSize, ...filters }: z.infer<typeof receiptDirectoryQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const query = receiptDirectoryRows(trx, actor, filters);
    const { total, completedTotalMinor } = await query.clearSelect().select([
      sql<number>`count(*)::int`.as('total'),
      (actor.role === 'ADMIN'
        ? sql<string | null>`case
             when count(*) filter (where r.status = 'COMPLETED' and coalesce(d.snapshot ->> 'totalMinor', '') !~ '^[0-9]+$') > 0 then null
             else coalesce(sum(case when r.status = 'COMPLETED' and (d.snapshot ->> 'totalMinor') ~ '^[0-9]+$'
               then (d.snapshot ->> 'totalMinor')::numeric else null end), 0)::text
           end`
        : sql<null>`null`).as('completedTotalMinor'),
    ]).executeTakeFirstOrThrow();
    const items = await query.orderBy('r.created_at', 'desc').orderBy('r.id', 'desc')
      .offset((page - 1) * pageSize).limit(pageSize).execute();
    const scoped = receiptDirectoryRows(trx, actor, {}).clearSelect();
    const creators = await scoped.select(['r.created_by as id', 'creator.display_name as name', 'creator.active'])
      .distinct().orderBy('name').orderBy('id').execute();
    const receivers = await scoped.select(['receiver.id', 'receiver.display_name as name', 'receiver.active'])
      .where('receiver.id', 'is not', null).distinct().orderBy('name').orderBy('id').execute();
    const availableReceivers = receivers.flatMap(row => row.id && row.name ? [{ id: row.id, name: row.name, active: row.active === true }] : []);
    return { items, total, completedTotalMinor, page, pageSize, people: { creators, receivers: availableReceivers } };
  });
}

type Discount = 'AMOUNT' | 'PERCENT';
export async function readReceiptWorkspace(db: Kysely<Schema>, actor: Actor, id: string) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const result = await receiptDirectoryRows(trx, actor, {}, [id])
      .select(['r.discount_type as discountType', 'r.discount_value as discountValue', 'r.created_by as creatorId', 'r.assigned_to as assignedTo', 'r.cancel_reason as cancelReason'])
      .select(sql<boolean>`r.supplier_id is not null`.as('hasLinkedSupplier'))
      .executeTakeFirst();
    if (!result) throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập');
    const { hasLinkedSupplier, ...receipt } = result;
    const canWrite = hasPermission(actor, 'purchase.create') && (receipt.creatorId === actor.id ||
      receipt.assignedTo === actor.id || (hasPermission(actor, 'purchase.view.others') && hasPermission(actor, 'purchase.edit.others')));
    const canEdit = receipt.status === 'DRAFT' && receipt.workspace && canWrite &&
      (!hasLinkedSupplier || hasPermission(actor, 'supplier.view'));
    const canEditNote = receipt.status === 'COMPLETED' && canWrite;
    const amount = actor.role === 'ADMIN' || canEdit;
    const productLink = hasPermission(actor, 'product.view');
    const inactiveLink = hasPermission(actor, 'product.inactive.view');
    const lines = await trx.selectFrom('purchase_receipt_lines as l')
      .leftJoin('products as item', 'item.id', 'l.product_id')
      .select(['l.id', 'l.sku_snapshot as sku', 'l.name_snapshot as name', 'l.quantity',
        'l.unit_id as unitId', 'l.unit_name as unitName', 'l.unit_factor as unitFactor', 'l.note'])
      .select([
        (productLink ? sql<string | null>`case when item.active or ${inactiveLink} then item.sku else null end`
          : sql<null>`null`).as('currentSku'),
        // Người lập phiếu cần biết hàng đã ngừng bán (ADR 0011), cùng quyền với ô chọn hàng.
        (hasPermission(actor, 'purchase.create') ? sql<boolean | null>`item.active` : sql<null>`null`).as('productActive'),
        (productLink || canEdit ? sql<string | null>`l.product_id` : sql<null>`null`).as('productId'),
        (amount ? sql<string | null>`l.unit_price_minor::text` : sql<null>`null`).as('unitPriceMinor'),
        (amount ? sql<Discount | null>`l.discount_type` : sql<null>`null`).as('discountType'),
        (amount ? sql<string | null>`l.discount_value::text` : sql<null>`null`).as('discountValue'),
      ]).where('l.receipt_id', '=', id).orderBy('l.position').orderBy('l.id').execute();
    type SnapshotLine = { id?: string; sku?: string; unitName?: string; lineTotalMinor?: string;
      lineDiscountMinor?: string; receiptDiscountMinor?: string };
    let snapshot: { lines?: SnapshotLine[]; cashVoucherCode?: string } | null | undefined;
    let lineTotals: SnapshotLine[] = [];
    if (amount && receipt.documentId) {
      const row = await trx.selectFrom('documents').select('snapshot').where('id', '=', receipt.documentId).executeTakeFirst();
      snapshot = row?.snapshot as typeof snapshot;
      lineTotals = Array.isArray(snapshot?.lines) ? snapshot.lines : [];
    }
    return { ...receipt, canEdit, canEditNote, canCancel: receipt.status === 'DRAFT' && (actor.role === 'ADMIN' || receipt.creatorId === actor.id),
      cashVoucherCode: snapshot?.cashVoucherCode ?? null, discountType: amount ? receipt.discountType : null, discountValue: amount ? receipt.discountValue : null,
      lines: lines.map(line => {
        const total = lineTotals.find(l => l.id === line.id) ?? lineTotals.find(l => !l.id && l.sku === line.sku &&
          (l.unitName ?? null) === line.unitName);
        return { ...line, lineTotalMinor: total?.lineTotalMinor ?? null,
          lineDiscountMinor: total?.lineDiscountMinor ?? null, receiptDiscountMinor: total?.receiptDiscountMinor ?? null };
      }) };
  });
}
