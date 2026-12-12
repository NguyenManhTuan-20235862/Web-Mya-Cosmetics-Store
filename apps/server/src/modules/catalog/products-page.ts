import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Role, Schema } from '../../platform/db.js';

export const productCatalogQuery = z.object({
  q: z.string().trim().max(100).default(''),
  stock: z.enum(['in', 'out']).optional(),
  unitStatus: z.literal('unassigned').optional(),
  page: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).default('20').transform(Number),
});

type Product = {
  id: string;
  sku: string;
  name: string;
  onHand: number;
  baseUnit: { id: string; name: string } | null;
};

type ProductCatalogPage = {
  items: { id: string; name: string; isGroup: boolean; skus: Product[] }[];
  page: number;
  pageSize: number;
  totalGroups: number;
  totalSkus: number;
};

export async function listProductCatalog(db: Kysely<Schema>, query: z.infer<typeof productCatalogQuery>, role: Role) {
  const { q, stock, unitStatus, page, pageSize } = query;
  const unassigned = unitStatus === 'unassigned';
  const includeInactive = role === 'ADMIN' && unassigned;
  const like = '%' + q.replace(/[\\%_]/g, char => '\\' + char) + '%';
  const stockMatches = stock === 'in' ? sql`coalesce(b.on_hand, 0) > 0`
    : stock === 'out' ? sql`coalesce(b.on_hand, 0) <= 0` : sql`true`;

  const result = await sql<ProductCatalogPage>`
    with eligible as (
      select p.id, p.sku, p.name, p.created_at,
        coalesce(b.on_hand, 0) as on_hand,
        case when u.id is not null then jsonb_build_object('id', u.id, 'name', u.name) end as base_unit,
        coalesce(g.id, p.id) as parent_id,
        coalesce(g.name, p.name) as parent_name,
        coalesce(g.created_at, p.created_at) as parent_created_at,
        (g.id is not null) as is_group
      from products p
      left join product_groups g on g.id = p.product_group_id
      left join units u on u.id = p.base_unit_id
      left join stock_balances b on b.product_id = p.id
        and b.warehouse_id = (select id from warehouses where active)
      where (${includeInactive} or p.active)
        and (not ${unassigned} or p.base_unit_id is null)
        and (p.sku ilike ${like} or p.name ilike ${like} or g.name ilike ${like})
        and ${stockMatches}
    ),
    groups as (
      select parent_id, parent_name, parent_created_at, is_group, count(*)::int as sku_count
      from eligible
      group by parent_id, parent_name, parent_created_at, is_group
    ),
    counts as (
      select count(*)::int as total_groups, coalesce(sum(sku_count), 0)::int as total_skus from groups
    ),
    paging as (
      select *, least(${page}::bigint, greatest(1, ceil(total_groups::numeric / ${pageSize})::int))::int as page
      from counts
    ),
    page_groups as (
      select parent_id, parent_name, parent_created_at, is_group
      from groups
      order by parent_created_at desc, parent_id desc, is_group desc
      limit ${pageSize}
      offset (select (page - 1)::bigint * ${pageSize} from paging)
    ),
    grouped_page as (
      select pg.parent_id, pg.parent_name, pg.parent_created_at, pg.is_group,
        jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'sku', e.sku, 'onHand', e.on_hand, 'baseUnit', e.base_unit)
          order by e.created_at desc, e.id desc) as skus
      from page_groups pg
      join eligible e on e.parent_id = pg.parent_id and e.is_group = pg.is_group
      group by pg.parent_id, pg.parent_name, pg.parent_created_at, pg.is_group
    )
    select page, ${pageSize}::int as "pageSize", total_groups as "totalGroups", total_skus as "totalSkus",
      coalesce((select jsonb_agg(jsonb_build_object('id', parent_id, 'name', parent_name, 'isGroup', is_group, 'skus', skus)
        order by parent_created_at desc, parent_id desc, is_group desc) from grouped_page), '[]'::jsonb) as items
    from paging
  `.execute(db);
  return result.rows[0]!;
}
