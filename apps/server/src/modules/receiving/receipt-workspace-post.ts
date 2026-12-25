import { createHash } from 'node:crypto';
import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { captureStoreBrand } from '../store-profile/store-brand.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { lockPosCashAccount } from '../cashbook/pos-cash.js';
import { postStock, withStockTransaction } from '../inventory/post.js';
import { costScale, divideCost, formatCost } from '../inventory/stock-cost.js';
import { priceWorkspaceReceipt } from './receipt-workspace-money.js';

export const receiptPreviewInput = z.strictObject({ expectedVersion: z.number().int().positive().max(2147483647) });
export const receiptPostInput = receiptPreviewInput.extend({
  operationId: z.uuid().toLowerCase(),
  paidVnd: z.string().regex(/^\d{1,18}$/u).optional(),
  cashAccountId: z.uuid().toLowerCase().optional(),
});
type Input = z.infer<typeof receiptPostInput>;
type Scope = { id: string; viewOthers: boolean; editOthers: boolean; pay: boolean; bank?: boolean };

async function readHeader(db: Kysely<Schema>, id: string, actor: Scope, lock: boolean) {
  const row = await db.selectFrom('purchase_receipts').selectAll().select([
    sql<string | null>`posting_operation_id`.as('posting_operation_id'),
    sql<string | null>`posting_hash`.as('posting_hash'), sql<string | null>`posted_by`.as('posted_by'),
  ]).where('id', '=', id).$if(lock, query => query.forUpdate()).executeTakeFirst();
  if (!row || (!actor.viewOthers && row.created_by !== actor.id && row.assigned_to !== actor.id)) {
    throw new Problem(404, 'RECEIPT_NOT_FOUND', 'Không tìm thấy phiếu nhập.');
  }
  if (!actor.editOthers && row.created_by !== actor.id && row.assigned_to !== actor.id) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền hoàn thành phiếu của người khác.');
  }
  if (!row.workspace) throw new Problem(409, 'RECEIPT_LEGACY', 'Phiếu này thuộc luồng nhập hàng cũ.');
  return row;
}
type Header = Awaited<ReturnType<typeof readHeader>>;

async function priceDraft(db: Kysely<Schema>, receipt: Header, expectedVersion: number, lock: boolean) {
  if (receipt.status !== 'DRAFT') throw new Problem(409, 'RECEIPT_NOT_DRAFT', 'Phiếu không còn ở trạng thái tạm.');
  if (receipt.version !== expectedVersion) throw new Problem(409, 'RECEIPT_STALE', 'Phiếu đã thay đổi. Hãy tải lại trước khi hoàn thành.');
  const supplierId = receipt.supplier_id;
  if (!supplierId || !receipt.supplier_name) throw new Problem(422, 'RECEIPT_SUPPLIER_REQUIRED', 'Chọn nhà cung cấp trong danh bạ trước khi hoàn thành.');
  const supplier = await db.selectFrom('suppliers').select('id').where('id', '=', supplierId)
    .$if(lock, query => query.forShare()).executeTakeFirst();
  if (!supplier) throw new Problem(409, 'RECEIPT_SUPPLIER_INVALID', 'Nhà cung cấp không còn khả dụng.');
  const warehouse = await db.selectFrom('warehouses').select('id').where('id', '=', receipt.warehouse_id)
    .where('active', '=', true).$if(lock, query => query.forShare()).executeTakeFirst();
  if (!warehouse) throw new Problem(409, 'WAREHOUSE_MISSING', 'Kho đã ngừng hoạt động.');
  const lines = await db.selectFrom('purchase_receipt_lines').selectAll().where('receipt_id', '=', receipt.id).orderBy('position').orderBy('id').execute();
  if (!lines.length) throw new Problem(422, 'RECEIPT_EMPTY', 'Phiếu nhập chưa có hàng.');
  if (lines.some(line => !line.unit_id)) throw new Problem(409, 'UNIT_CHANGED', 'Chưa xác định đơn vị hợp lệ của dòng nhập.');
  const productIds = [...new Set(lines.map(line => line.product_id))];
  // ADR 0011 permits receiving stopped products; lock identity and validate the actual unit.
  const products = await db.selectFrom('products').select('id')
    .where('id', 'in', productIds).orderBy('id')
    .$if(lock, query => query.forShare()).execute();
  const units = await db.selectFrom('product_units as unit')
    .innerJoin('purchase_receipt_lines as line', join =>
      join.onRef('line.product_id', '=', 'unit.product_id').onRef('line.unit_id', '=', 'unit.unit_id'))
    .select(['line.id', 'unit.factor', 'unit.active'])
    .where('line.receipt_id', '=', receipt.id).orderBy('unit.product_id').orderBy('unit.unit_id')
    .$if(lock, query => query.forUpdate('unit')).execute();
  const byId = new Map(units.map(unit => [unit.id, unit]));
  if (products.length !== productIds.length || lines.some(line => {
    const unit = byId.get(line.id);
    return !unit?.active || unit.factor !== line.unit_factor;
  })) throw new Problem(409, 'UNIT_CHANGED', 'Hàng không tồn tại, đơn vị đã ngừng dùng hoặc hệ số đã đổi. Hãy cập nhật phiếu.');
  const totals = priceWorkspaceReceipt(lines.map(line => ({
    id: line.id, productId: line.product_id, quantity: line.quantity, factor: line.unit_factor,
    price: line.unit_price_minor, discount: { type: line.discount_type, value: line.discount_value },
  })), { type: receipt.discount_type, value: receipt.discount_value });
  return { supplierId, supplierName: receipt.supplier_name, lines, totals };
}

export async function previewWorkspaceReceipt(db: Kysely<Schema>, id: string, actor: Scope, expectedVersion: number) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const receipt = await readHeader(trx, id, actor, false);
    const { totals, supplierId } = await priceDraft(trx, receipt, expectedVersion, false);
    const funds = actor.pay ? await (actor.bank ? sql<{ id: string; name: string }>`
      select id, case when kind='BANK' then 'Chuyển khoản · '||name else name end as name from cashbook_cash_accounts
      where active and (warehouse_id = ${receipt.warehouse_id} or kind='BANK') order by name, id
    ` : sql<{ id: string; name: string }>`
      select id,name from cashbook_cash_accounts where active and warehouse_id=${receipt.warehouse_id} order by name,id
    `).execute(trx) : undefined;
    return { id, version: receipt.version, supplierId, merchandiseVnd: totals.merchandiseVnd,
      discountVnd: totals.discountVnd, payableVnd: totals.payableVnd, lines: totals.amounts,
      cashAccounts: funds?.rows ?? [] };
  });
}

async function payCash(trx: Transaction<Schema>, id: string, accountId: string, actorId: string, paid: bigint, timestamp: Date) {
  const fund = await sql<{ amount: string }>`
    select coalesce(sum(amount_vnd),0)::text as amount from cashbook_cash_entries where account_id = ${accountId}
  `.execute(trx);
  if (BigInt(fund.rows[0]!.amount) < paid) throw new Problem(409, 'RECEIPT_CASH_INSUFFICIENT', 'Quỹ được chọn không đủ để ghi nhận thanh toán.');
  const code = await nextDocumentCode(trx, 'PC');
  const voucher = await sql<{ id: string }>`
    insert into cashbook_cash_entries(account_id, code, amount_vnd, purchase_receipt_id, created_by, posted_at, account_name_snapshot)
    values (${accountId}, ${code}, ${(-paid).toString()}, ${id}, ${actorId}, ${timestamp}, (select name from cashbook_cash_accounts where id=${accountId})) returning id
  `.execute(trx);
  return { id: voucher.rows[0]!.id, code };
}

async function saveReceiptCosts(trx: Transaction<Schema>, receipt: Header, groups: ReturnType<typeof priceWorkspaceReceipt>['groups'], postedAt: Date) {
  for (const [productId, group] of groups) {
    const cost = formatCost(divideCost(group.value * costScale, group.quantity));
    await sql`
      insert into receipt_last_purchase_costs(warehouse_id, product_id, receipt_id, quantity_base, net_vnd, cost, posted_at)
      values (${receipt.warehouse_id}, ${productId}, ${receipt.id}, ${group.quantity}, ${group.value.toString()}, ${cost}, ${postedAt})
      on conflict (warehouse_id, product_id) do update set receipt_id = excluded.receipt_id,
        quantity_base = excluded.quantity_base, net_vnd = excluded.net_vnd,
        cost = excluded.cost, posted_at = excluded.posted_at
    `.execute(trx);
  }
}

export async function postWorkspaceReceipt(db: Kysely<Schema>, id: string, actor: Scope, input: Input) {
  const paid = BigInt(input.paidVnd ?? '0');
  if (paid > 0n && !actor.pay) throw new Problem(403, 'FORBIDDEN', 'Chỉ Admin được ghi thanh toán phiếu nhập.');
  if ((paid > 0n) !== !!input.cashAccountId) throw new Problem(422, 'RECEIPT_CASH_ACCOUNT_REQUIRED', 'Chọn quỹ khi có tiền trả.');
  const hash = createHash('sha256').update(JSON.stringify([input.expectedVersion, paid.toString(), input.cashAccountId ?? null])).digest('hex');
  return withStockTransaction(db, async trx => {
    const receipt = await readHeader(trx, id, actor, true);
    if (receipt.status === 'COMPLETED') {
      if (receipt.posting_operation_id !== input.operationId || receipt.posted_by !== actor.id || receipt.posting_hash !== hash) {
        throw new Problem(409, 'RECEIPT_ALREADY_POSTED', 'Phiếu đã được hoàn thành. Hãy mở lại chi tiết.');
      }
      const document = await trx.selectFrom('documents').select('id').where('receipt_id', '=', id).executeTakeFirstOrThrow();
      return { id, code: receipt.code, status: 'COMPLETED' as const, documentId: document.id };
    }
    if (input.cashAccountId) {
      if(actor.bank) {
        const {rows:[account]}=await sql<{id:string}>`select id from cashbook_cash_accounts
          where id=${input.cashAccountId} and active and (kind='BANK' or (kind='CASH' and warehouse_id=${receipt.warehouse_id})) for update`.execute(trx);
        if(!account)throw new Problem(409,'RECEIPT_CASH_ACCOUNT_UNAVAILABLE','Quỹ không hoạt động hoặc không thuộc kho.');
      } else await lockPosCashAccount(trx, receipt.warehouse_id, input.cashAccountId);
    }
    const { lines, totals, supplierId, supplierName } = await priceDraft(trx, receipt, input.expectedVersion, true);
    const payable = BigInt(totals.payableVnd);
    if (paid > payable) throw new Problem(422, 'RECEIPT_PAYMENT_EXCEEDS_PAYABLE', 'Tiền trả không vượt quá số cần trả.');

    await trx.updateTable('product_units as unit').from('purchase_receipt_lines as line').set({ used: true })
      .whereRef('unit.product_id', '=', 'line.product_id').whereRef('unit.unit_id', '=', 'line.unit_id')
      .where('line.receipt_id', '=', id).where('unit.used', '=', false).execute();
    const when = new Date();
    await postStock(trx, { kind: 'RECEIPT', warehouseId: receipt.warehouse_id, documentId: id, postedAt: when,
      request: { actorId: actor.id, key: input.operationId } },
    totals.amounts.map(line => ({ lineId: line.id, productId: line.productId, quantityBase: line.quantityBase, netAmountVnd: line.netVnd })));

    const voucher = input.cashAccountId ? await payCash(trx, id, input.cashAccountId, actor.id, paid, when) : undefined;
    if (payable > 0n) await sql`
      insert into supplier_receipt_debt_entries(supplier_id, receipt_id, kind, amount_vnd, posted_at, actor_id)
      values (${supplierId}, ${id}, 'PAYABLE', ${payable.toString()}, ${when}, ${actor.id})
    `.execute(trx);
    if (voucher) await sql`
      insert into supplier_receipt_debt_entries(supplier_id, receipt_id, kind, amount_vnd, cash_entry_id, posted_at, actor_id)
      values (${supplierId}, ${id}, 'PAYMENT', ${(-paid).toString()}, ${voucher.id}, ${when}, ${actor.id})
    `.execute(trx);
    await saveReceiptCosts(trx, receipt, totals.groups, when);
    await sql`
      update purchase_receipts set status = 'COMPLETED', completed_at = ${when}, version = version + 1,
        posting_operation_id = ${input.operationId}, posting_hash = ${hash}, posted_by = ${actor.id} where id = ${id}
    `.execute(trx);
    const storeBrand = await captureStoreBrand(trx);
    const snapshot = { storeBrand,
      templateVersion: 'receipt-v1', code: receipt.code, supplier: supplierName, note: receipt.note, completedAt: when.toISOString(),
      totalMinor: totals.payableVnd, merchandiseMinor: totals.merchandiseVnd, discountMinor: totals.discountVnd,
      paidMinor: paid.toString(), ...(voucher ? { cashVoucherCode: voucher.code } : {}),
      lines: lines.map((line, i) => ({
        id: line.id, sku: line.sku_snapshot, name: line.name_snapshot, quantity: line.quantity, unitPriceMinor: line.unit_price_minor,
        ...(line.unit_name ? { unitName: line.unit_name, unitFactor: line.unit_factor, quantityBase: line.quantity_base } : {}),
        lineDiscountMinor: totals.amounts[i]!.discountVnd, receiptDiscountMinor: totals.amounts[i]!.allocatedDiscountVnd,
        lineTotalMinor: totals.amounts[i]!.netVnd,
      })),
    };
    const document = await trx.insertInto('documents').values({
      receipt_id: id, brand_logo_asset_id: storeBrand.logoAssetId, status: 'PENDING', snapshot: JSON.stringify(snapshot), object_key: null, sha256: null,
    }).returning('id').executeTakeFirstOrThrow();
    await trx.insertInto('jobs').values({ document_id: document.id, status: 'PENDING', lease_until: null, claim_token: null, last_error: null }).execute();
    await trx.insertInto('audit_logs').values({
      actor_id: actor.id, action: 'receipt.complete', entity_id: id, details: JSON.stringify({ code: receipt.code, documentId: document.id }),
    }).execute();
    return { id, code: receipt.code, status: 'COMPLETED' as const, documentId: document.id };
  });
}
