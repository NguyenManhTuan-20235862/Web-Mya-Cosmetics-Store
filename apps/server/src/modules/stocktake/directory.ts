import { costScale,parseCost } from '../inventory/stock-cost.js';
import { many, uuidList } from '../sales/sales-directory-query.js';
import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import { hasPermission, requirePermissions, type Access } from '../identity/permissions.js';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

type Actor = Access & { id: string };
type Size = 10 | 20 | 50 | 100;
const term = z.string().trim().max(100).optional();
const date = z.iso.date().refine(value => value >= '0001-01-01', 'Ngày không hợp lệ').optional();
const id = z.uuid().toLowerCase();
export const stocktakeDirectoryFilters = z.strictObject({
  q: term, product: term, status: many(z.enum(['DRAFT', 'BALANCED', 'CANCELLED'])),
  from: date, to: date, creatorId: uuidList, categoryId: id.optional(), starred: z.literal('1').optional(),
}).refine(f => !f.from || !f.to || f.from <= f.to, 'Ngày kết thúc phải từ ngày bắt đầu');
export const stocktakeDirectoryQuery = stocktakeDirectoryFilters.safeExtend({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).transform(value => Number(value) as Size).default(20),
});
type Filters = z.infer<typeof stocktakeDirectoryFilters>;

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const matches = (field: RawBuilder<unknown>, value: string) =>
  sql<boolean>`strpos(translate(regexp_replace(normalize(lower(coalesce(${field}, '')), NFD), '[̀-ͯ]', '', 'g'), 'đ', 'd'), ${fold(value)}) > 0`;

export function stocktakeDirectoryRows(db: Kysely<Schema>, actor: Actor, filters: Filters, includeIds?: string[]) {
  requirePermissions(actor, 'stocktake.view');
  const admin = actor.role === 'ADMIN';
  const canCreate = hasPermission(actor, 'stocktake.create');
  const owner = sql<boolean>`s.created_by = ${actor.id}`;
  const assigned = sql<boolean>`s.assigned_to is not distinct from ${actor.id}`;
  const canChange = sql<boolean>`${canCreate} and (${admin} or ${owner} or ${assigned})`;
  // Metadata columns were added after the original stocktake flow. Read them without
  // assuming all restored historical stores already have them; no fake finalizer.
  const updated = sql<Date>`coalesce((to_jsonb(s)->>'updated_at')::timestamptz, s.created_at)`;
  const finalizedBy = sql<string | null>`(to_jsonb(s)->>'finalized_by')::uuid`;
  return db.selectFrom('stocktakes as s')
    .innerJoin('users as creator', 'creator.id', 's.created_by')
    .leftJoin('users as finalizer', join => join.on(sql<boolean>`finalizer.id = ${finalizedBy}`))
    .select(['s.id', 's.code', 's.status', 's.note', 's.created_at as createdAt', 'creator.display_name as creator',
      's.created_by as creatorId', 'finalizer.display_name as finalizedByName'])
    .select([
      updated.as('updatedAt'), finalizedBy.as('finalizedBy'),
      sql<Date | null>`(to_jsonb(s)->>'finalized_at')::timestamptz`.as('finalizedAt'),
      sql<string | null>`to_jsonb(s)->>'cancel_reason'`.as('cancelReason'),
      (admin ? sql<string | null>`case when s.status = 'BALANCED' then to_jsonb(s)->'final_snapshot'->>'valueVnd' else null end`
        : sql<null>`null`).as('valueVnd'),
      sql<number>`coalesce((to_jsonb(s)->>'version')::integer, 1)`.as('version'),
      sql<number>`(select count(*)::int from stocktake_lines l where l.stocktake_id = s.id)`.as('lineCount'),
      sql<number>`(select count(l.actual_quantity)::int from stocktake_lines l where l.stocktake_id = s.id)`.as('countedCount'),
      sql<number>`(select count(*)::int from stocktake_lines l where l.stocktake_id = s.id
        and l.actual_quantity <> l.quantity_before)`.as('differenceCount'),
      sql<number | null>`(select sum(l.actual_quantity::bigint)::float8 from stocktake_lines l
        where l.stocktake_id = s.id)`.as('totalActual'),
      sql<number | null>`(select sum(greatest(l.actual_quantity::bigint - l.quantity_before::bigint, 0))::float8
        from stocktake_lines l where l.stocktake_id = s.id and l.actual_quantity is not null)`.as('totalIncrease'),
      sql<number | null>`(select sum(greatest(l.quantity_before::bigint - l.actual_quantity::bigint, 0))::float8
        from stocktake_lines l where l.stocktake_id = s.id and l.actual_quantity is not null)`.as('totalDecrease'),
      (admin ? sql<string | null>`case when s.status = 'BALANCED' and jsonb_typeof(to_jsonb(s)->'final_snapshot'->'lines') = 'array'
        then (select case when count(*) = count(line->>'valueVnd') then coalesce(sum((line->>'valueVnd')::numeric), 0)::text end
          from jsonb_array_elements(to_jsonb(s)->'final_snapshot'->'lines') line
          where (line->>'delta')::bigint > 0) end` : sql<null>`null`).as('increaseValueVnd'),
      (admin ? sql<string | null>`case when s.status = 'BALANCED' and jsonb_typeof(to_jsonb(s)->'final_snapshot'->'lines') = 'array'
        then (select case when count(*) = count(line->>'valueVnd') then coalesce(-sum((line->>'valueVnd')::numeric), 0)::text end
          from jsonb_array_elements(to_jsonb(s)->'final_snapshot'->'lines') line
          where (line->>'delta')::bigint < 0) end` : sql<null>`null`).as('decreaseValueVnd'),
      sql<number | null>`(select sum(l.actual_quantity::bigint - l.quantity_before::bigint)::float8 from stocktake_lines l
        where l.stocktake_id = s.id)`.as('netDelta'),
      sql<boolean>`(s.status = 'DRAFT' and ${canChange})`.as('canEdit'),
      sql<boolean>`(s.status in ('DRAFT','BALANCED') and ${canChange})`.as('canEditNote'),
      sql<boolean>`(s.status in ('DRAFT','BALANCED') and ${canChange})`.as('canUpdateNote'),
      sql<boolean>`${canCreate}::boolean`.as('canCopy'),
      sql<boolean>`(s.status = 'DRAFT' and ${admin})`.as('canBalance'),
      sql<boolean>`(s.status = 'DRAFT' and (${admin} or ${owner}))`.as('canCancel'),
    ])
    .$if(!hasPermission(actor, 'stocktake.view.others'), query => query.where(sql<boolean>`(${owner} or ${assigned})`))
    .$if(includeIds !== undefined, query => includeIds?.length ? query.where('s.id', 'in', includeIds) : query.where(sql<boolean>`false`))
    .$if(Boolean(filters.q), q => q.where(matches(sql`s.code`, filters.q!)))
    .$if(Boolean(filters.product), q => q.where(sql<boolean>`exists (select 1 from stocktake_lines l where l.stocktake_id=s.id
      and (${matches(sql`l.sku_snapshot`, filters.product!)} or ${matches(sql`l.name_snapshot`, filters.product!)}))`))
    .$if(Boolean(filters.status?.length), q => q.where('s.status', 'in', filters.status!))
    .$if(Boolean(filters.creatorId?.length), q => q.where('s.created_by', 'in', filters.creatorId!))
    .$if(Boolean(filters.from), q => q.where(sql<boolean>`s.created_at >= (${filters.from!}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`))
    .$if(Boolean(filters.to), q => q.where(sql<boolean>`s.created_at < ((${filters.to!}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')`))
    .$if(Boolean(filters.starred), q => q.where(sql<boolean>`exists(select 1 from stocktake_favorites f where f.user_id=${actor.id} and f.stocktake_id=s.id)`))
    .$if(Boolean(filters.categoryId), q => q.where(sql<boolean>`exists (
      with recursive descendants(id) as (
        select id from categories where id = ${filters.categoryId!}::uuid
        union
        select next.id from categories next join descendants d on next.parent_id = d.id
      )
      select 1 from stocktake_lines l join products p on p.id = l.product_id join descendants d on d.id = p.category_id
      where l.stocktake_id = s.id
    )`));
}

export async function listStocktakeDirectory(
  db: Kysely<Schema>, actor: Actor, { page, pageSize, ...filters }: z.infer<typeof stocktakeDirectoryQuery>,
) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const query = stocktakeDirectoryRows(trx, actor, filters);
    const { total } = await query.clearSelect().select(sql<number>`count(*)::int`.as('total')).executeTakeFirstOrThrow();
    const items = await query.orderBy('s.created_at', 'desc').orderBy('s.id', 'desc')
      .offset((page - 1) * pageSize).limit(pageSize).execute();
    const creators = await stocktakeDirectoryRows(trx, actor, {}).clearSelect()
      .select(['creator.id', 'creator.display_name as name', 'creator.active']).distinct().orderBy('name').orderBy('id').execute();
    const categories = await trx.selectFrom('categories').select(['id', 'name', 'parent_id as parentId']).orderBy('sort_order').orderBy('name').orderBy('id').execute();
    return { items, hasMore: total > page * pageSize, total, page, pageSize, people: { creators }, categories };
  });
}

export async function readStocktakeDirectoryDetail(db: Kysely<Schema>, actor: Actor, id: string) {
  const run = async (view: Kysely<Schema>) => {
    const draft = await stocktakeDirectoryRows(view, actor, {}, [id]).executeTakeFirst();
    if (!draft) throw new Problem(404, 'STOCKTAKE_NOT_FOUND', 'Không tìm thấy phiếu kiểm kho.');
    const productLink = hasPermission(actor, 'product.view');
    const inactive = hasPermission(actor, 'product.inactive.view');
    const lines = await view.selectFrom('stocktake_lines as l').leftJoin('products as p', 'p.id', 'l.product_id')
      .where('l.stocktake_id', '=', id).orderBy('l.position').orderBy('l.id')
      .select(['l.id', 'l.product_id as productId', 'l.sku_snapshot as sku', 'l.name_snapshot as name', 'l.unit_snapshot as unit',
        'l.unit_id as unitId', 'l.active_snapshot as active', 'l.quantity_before as onHand',
        'l.balance_version as version', 'l.actual_quantity as actual'])
      .select([
        sql<string | null>`case when ${productLink} and (p.active or ${inactive}) then p.sku else null end`.as('currentSku'),
        sql<number | null>`(l.actual_quantity::bigint - l.quantity_before::bigint)::float8`.as('difference'),
      ])
      .$if(actor.role==='ADMIN'&&draft.status==='DRAFT',q=>q.select(sql<string|null>`(select b.avg_cost
        from stock_balances b join stocktakes st on st.warehouse_id=b.warehouse_id
        where st.id=l.stocktake_id and b.product_id=l.product_id and b.version=l.balance_version
          and b.on_hand=l.quantity_before and p.base_unit_id=l.unit_id)`.as('unitCost'))
        .select(sql<boolean>`(p.base_unit_id is distinct from l.unit_id or not exists(select 1
          from stocktakes st left join stock_balances b on b.warehouse_id=st.warehouse_id and b.product_id=l.product_id
          where st.id=l.stocktake_id and coalesce(b.version,0)=l.balance_version
            and coalesce(b.on_hand,0)=l.quantity_before))`.as('basisChanged')))
      .execute();
    const counted=lines.filter(line=>line.actual!==null);
    const missing=counted.some(line=>line.actual!==line.onHand&&line.unitCost==null);
    const scaled=missing||!counted.length?null:counted.reduce((sum,line)=>sum+(line.unitCost==null?0n:parseCost(line.unitCost)*BigInt(line.actual!-line.onHand)),0n);
    const magnitude=scaled===null?null:scaled<0n?-scaled:scaled;
    const estimateValueVnd=magnitude===null?null:(scaled!<0n?'-':'')+(magnitude/costScale)+'.'+String(magnitude%costScale).padStart(6,'0');
    return { ...draft, lines, ...(actor.role==='ADMIN'&&draft.status==='DRAFT'?{estimateValueVnd}:{}) };
  };
  return db.isTransaction ? run(db) : db.transaction().setIsolationLevel('repeatable read').execute(run);
}
