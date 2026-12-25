import { createHash } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, type Access } from '../identity/permissions.js';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';

import { listStocktakeDirectory, readStocktakeDirectoryDetail } from './directory.js';

type Actor = Access & { id: string };
const uuid = z.uuid().toLowerCase();
export const stocktakeSearch = z.string().trim().max(100);
export const stocktakePage = z.coerce.number().int().min(1).max(10000);
export const stocktakeDraftInput = z.strictObject({
  requestId: uuid, note: z.string().trim().max(1000),
  lines: z.array(z.strictObject({
    productId: uuid,
    version: z.number().int().min(0).max(2_147_483_647),
    actual: z.number().int().min(0).max(2_147_483_647).nullable(),
  })).min(1).max(100).refine(lines => new Set(lines.map(line => line.productId)).size === lines.length, 'Không được chọn trùng SKU'),
});

async function warehouse(db: Kysely<Schema>) {
  const rows = await db.selectFrom('warehouses').select('id').where('active', '=', true).limit(2).execute();
  if (rows.length !== 1) throw new Problem(409, 'STOCKTAKE_WAREHOUSE', 'Cần đúng một kho đang hoạt động để lập phiếu kiểm.');
  return rows[0]!.id;
}

export function stocktakeProductsAtWarehouse(db: Kysely<Schema>, warehouseId: string, actor?:Actor) {
  return db.selectFrom('products as p').innerJoin('units as u', 'p.base_unit_id', 'u.id')
    .leftJoin('stock_balances as b', join => join.onRef('b.product_id', '=', 'p.id').on('b.warehouse_id', '=', warehouseId))
    .select(['p.id', 'p.sku', 'p.name', 'p.active', 'u.id as unitId', 'u.name as unit'])
    .select([sql<number>`coalesce(b.on_hand, 0)`.as('onHand'), sql<number>`coalesce(b.version, 0)`.as('version')])
    .$if(actor?.role==='ADMIN', query=>query.select('b.avg_cost as unitCost'))
    .$if(!!actor&&hasPermission(actor,'product.saleprice.view'),query=>query.select('p.sale_price_vnd as salePriceVnd'));
}

export async function searchStocktakeProducts(db: Kysely<Schema>, query: string, actor: Actor, categoryId?:string, page=1) {
  if (!query&&!categoryId) return [];
  const folded = query.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '').replaceAll('đ','d');
  return stocktakeProductsAtWarehouse(db, await warehouse(db),actor)
    .$if(!!query,q=>q.where(eb => eb.or([
      sql<boolean>`strpos(lower(p.sku), lower(${query})) > 0`,
      sql<boolean>`strpos(translate(normalize(lower(p.name), NFD), ${'đ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'}, 'd'), ${folded}) > 0`,
      eb('p.barcode', '=', query),
    ])))
    .$if(!!categoryId,q=>q.where(sql<boolean>`p.category_id in (
      with recursive descendants(id) as (
        select id from categories where id=${categoryId}::uuid
        union select c.id from categories c join descendants d on c.parent_id=d.id
      ) select id from descendants)`))
    .orderBy(sql`(p.barcode = ${query}) desc nulls last`).orderBy('p.sku').orderBy('p.id')
    .limit(30).offset((page-1)*30).execute();
}

export async function listStocktakeDrafts(db: Kysely<Schema>, actor: Actor, page: number) {
  return listStocktakeDirectory(db, actor, { page, pageSize: 20 });
}

export const readStocktakeDraft = readStocktakeDirectoryDetail;

export async function createStocktakeDraft(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof stocktakeDraftInput>) {
  const digest = createHash('sha256').update(JSON.stringify({ note: input.note, lines: input.lines })).digest('hex');
  const id = await db.transaction().execute(async trx => {
    // Serialize only retries of this actor's same request; allocate the document code once.
    await sql`select pg_advisory_xact_lock(hashtextextended(${'stocktake:' + actor.id + ':' + input.requestId}, 0))`.execute(trx);
    const previous = await trx.selectFrom('stocktakes').select(['id', 'input_hash'])
      .where('created_by', '=', actor.id).where('request_id', '=', input.requestId).executeTakeFirst();
    if (previous) {
      if (previous.input_hash !== digest) throw new Problem(409, 'STOCKTAKE_RETRY_CHANGED', 'Lượt lưu này đã ghi nội dung khác. Hãy xem lại danh sách phiếu.');
      return previous.id;
    }
    const warehouseId = await warehouse(trx);
    const rows = await stocktakeProductsAtWarehouse(trx, warehouseId).where('p.id', 'in', input.lines.map(x => x.productId))
      .orderBy('p.id').forKeyShare('p').execute();
    if (rows.length !== input.lines.length) throw new Problem(422, 'STOCKTAKE_PRODUCT_UNAVAILABLE', 'Có SKU không tồn tại hoặc chưa gán đơn vị cơ bản.');
    const byId = new Map(rows.map(row => [row.id, row]));
    const lines = input.lines.map((line, position) => {
      const row = byId.get(line.productId)!;
      if (row.version !== line.version) throw new Problem(409, 'STOCKTAKE_VERSION_CHANGED',
        'Tồn của ' + row.sku + ' đã thay đổi. Bỏ dòng và chọn lại SKU để kiểm theo tồn mới.');
      return { product_id: row.id, position, unit_id: row.unitId, sku_snapshot: row.sku, name_snapshot: row.name,
        unit_snapshot: row.unit, active_snapshot: row.active, quantity_before: row.onHand,
        balance_version: row.version, actual_quantity: line.actual };
    });
    const code = await nextDocumentCode(trx, 'KK');
    const record = await trx.insertInto('stocktakes').values({ code, warehouse_id: warehouseId, created_by: actor.id,
      note: input.note, request_id: input.requestId, input_hash: digest }).returning('id').executeTakeFirstOrThrow();
    await trx.insertInto('stocktake_lines').values(lines.map(line => ({ ...line, stocktake_id: record.id }))).execute();
    await trx.insertInto('audit_logs').values({ actor_id: actor.id, action: 'stocktake.draft', entity_id: record.id,
      details: JSON.stringify({ code, lineCount: lines.length }) }).execute();
    return record.id;
  });
  return readStocktakeDraft(db, actor, id);
}
