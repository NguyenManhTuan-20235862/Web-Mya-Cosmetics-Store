import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Role, Schema } from '../../platform/db.js';

const filterText = z.string().trim().max(100)
  .refine(value => !/\p{Cs}/u.test(value) && !value.includes('\0'), 'Từ khóa chứa ký tự không hợp lệ').default('');
const filterDate = z.iso.date().refine(value => !value.startsWith('0000-'), 'Ngày không hợp lệ').optional();
const stockBound = z.string().regex(/^[+-]?\d+$/).transform(Number).pipe(z.int32()).optional();

export const productCatalogQuery = z.object({
  q: z.string().trim().max(100).default(''),
  codeName: filterText,
  notes: filterText,
  createdFrom: filterDate,
  createdTo: filterDate,
  stock: z.enum(['in', 'out', 'below-min', 'above-max', 'range']).optional(),
  stockFrom: stockBound,
  stockTo: stockBound,
  unitStatus: z.literal('unassigned').optional(),
  starredOnly: z.literal('true').optional(),
  page: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).default('20').transform(Number),
}).refine(query => !query.createdFrom || !query.createdTo || query.createdFrom <= query.createdTo, {
  path: ['createdTo'], message: 'Đến ngày phải từ ngày bắt đầu trở đi',
}).refine(query => (query.stock === 'range') === (query.stockFrom !== undefined || query.stockTo !== undefined), {
  path: ['stock'], message: 'Chỉ bộ lọc theo khoảng tồn sử dụng cận tồn và cần ít nhất một cận',
}).refine(query => query.stockFrom === undefined || query.stockTo === undefined || query.stockFrom <= query.stockTo, {
  path: ['stockTo'], message: 'Tồn đến phải lớn hơn hoặc bằng tồn từ',
});

type Product = {
  id: string;
  sku: string;
  name: string;
  starred: boolean;
  createdOn: string;
  onHand: number;
  minStock: number;
  maxStock: number;
  baseUnit: { id: string; name: string } | null;
  barcode?: string | null;
  salePrice?: number;
  active?: boolean;
  attributes?: { id: string; name: string; value: string }[];
};

type ProductCatalogPage = {
  items: {
    id: string;
    name: string;
    isGroup: boolean;
    skus: Product[];
    priceSummary?: { min: number | null; max: number | null; unpricedSkuCount: number };
  }[];
  page: number;
  pageSize: number;
  totalGroups: number;
  totalSkus: number;
  stockSummary: {
    byUnit: { id: string; name: string; onHand: string }[];
    unassignedSkuCount: number;
  };
};

// NFD splits Vietnamese accents from base letters, except for Đ and đ.
const foldVietnamese = (value: RawBuilder<unknown>) =>
  sql`translate(normalize(${value}, NFD), ${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'}, 'Dd')`;
const literalPattern = (value: string) => '%' + value.replace(/[\\%_]/g, char => '\\' + char) + '%';
const foldedPattern = (value: string) => sql`nullif(${foldVietnamese(sql`${literalPattern(value)}`)}, '%%')`;

function stockPredicate({ stock, stockFrom, stockTo }: z.infer<typeof productCatalogQuery>) {
  const onHand = sql`coalesce(b.on_hand, 0)`;
  switch (stock) {
    case 'in': return sql`${onHand} > 0`;
    case 'out': return sql`${onHand} <= 0`;
    case 'below-min': return sql`${onHand} <= p.min_stock`;
    case 'above-max': return sql`${onHand} > p.max_stock`;
    case 'range': {
      const from = stockFrom === undefined ? sql`true` : sql`${onHand} >= ${stockFrom}`;
      const to = stockTo === undefined ? sql`true` : sql`${onHand} <= ${stockTo}`;
      return sql`(${from} and ${to})`;
    }
    default: return sql`true`;
  }
}

export async function listProductCatalog(
  db: Kysely<Schema>, query: z.infer<typeof productCatalogQuery>, actor: { id: string; role: Role },
) {
  const { q, codeName, notes, createdFrom, createdTo, unitStatus, starredOnly, page, pageSize } = query;
  const unassigned = unitStatus === 'unassigned';
  const includeInactive = actor.role === 'ADMIN' && unassigned;
  const favoritesJoin = starredOnly ? sql`join` : sql`left join`;
  const like = literalPattern(q);
  const nameLike = foldedPattern(q);
  const searchMatches = q ? sql`(
    p.sku ilike ${like} or p.barcode like ${like}
    or ${foldVietnamese(sql`p.name`)} ilike ${nameLike}
    or ${foldVietnamese(sql`g.name`)} ilike ${nameLike}
  )` : sql`true`;
  const codeNameLike = foldedPattern(codeName);
  const codeNameMatches = codeName ? sql`(
    ${foldVietnamese(sql`p.sku`)} ilike ${codeNameLike}
    or ${foldVietnamese(sql`p.name`)} ilike ${codeNameLike}
    or ${foldVietnamese(sql`g.name`)} ilike ${codeNameLike}
  )` : sql`true`;
  const notesLike = foldedPattern(notes);
  const notesMatch = notes ? sql`(
    ${foldVietnamese(sql`p.description`)} ilike ${notesLike}
    or ${foldVietnamese(sql`p.order_note`)} ilike ${notesLike}
  )` : sql`true`;
  const createdFromMatches = createdFrom
    ? sql`p.created_at >= (${createdFrom}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')` : sql`true`;
  const createdToMatches = createdTo
    ? sql`p.created_at < ((${createdTo}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')` : sql`true`;
  const result = await sql<ProductCatalogPage>`
    with eligible as (
      select p.id, p.sku, p.name, p.created_at, p.barcode, p.sale_price_vnd, p.active, (p.variant_key is not null) as is_variant,
        coalesce(b.on_hand, 0) as on_hand, p.min_stock, p.max_stock,
        (f.product_id is not null) as starred,
        u.id as unit_id, u.name as unit_name,
        coalesce(g.id, p.id) as parent_id,
        coalesce(g.name, p.name) as parent_name,
        coalesce(g.created_at, p.created_at) as parent_created_at,
        (g.id is not null) as is_group
      from products p
      ${favoritesJoin} product_favorites f on f.user_id = ${actor.id} and f.product_id = p.id
      left join product_groups g on g.id = p.product_group_id
      left join units u on u.id = p.base_unit_id
      left join stock_balances b on b.product_id = p.id
        and b.warehouse_id = (select id from warehouses where active)
      where (${includeInactive} or p.active)
        and (not ${unassigned} or p.base_unit_id is null)
        and ${searchMatches}
        and ${codeNameMatches}
        and ${notesMatch}
        and ${createdFromMatches}
        and ${createdToMatches}
        and ${stockPredicate(query)}
    ),
    stock_by_unit as (
      select unit_id, unit_name, count(*)::int as sku_count,
        sum(on_hand) filter (where unit_id is not null) as on_hand
      from eligible
      group by unit_id, unit_name
    ),
    stock_summary as (
      select jsonb_build_object(
        'byUnit', coalesce(jsonb_agg(jsonb_build_object('id', unit_id, 'name', unit_name, 'onHand', on_hand::text)
          order by unit_name, unit_id) filter (where unit_id is not null), '[]'::jsonb),
        'unassignedSkuCount', coalesce(max(sku_count) filter (where unit_id is null), 0)
      ) as summary
      from stock_by_unit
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
    page_skus as (
      select e.*
      from page_groups pg
      join eligible e on e.parent_id = pg.parent_id and e.is_group = pg.is_group
    ),
    variant_details as (
      select v.product_id,
        jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'value', v.value) order by a.normalized_name, a.id) as attributes
      from page_skus p
      join product_variant_values v on v.product_id = p.id
      join product_attributes a on a.id = v.attribute_id
      where p.is_variant
      group by v.product_id
    ),
    grouped_page as (
      select p.parent_id, p.parent_name, p.parent_created_at, p.is_group,
        case when p.is_group then jsonb_build_object(
          'min', min(p.sale_price_vnd),
          'max', max(p.sale_price_vnd),
          'unpricedSkuCount', count(*) filter (where p.sale_price_vnd is null)
        ) end as price_summary,
        jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'sku', p.sku,
            'onHand', p.on_hand, 'minStock', p.min_stock, 'maxStock', p.max_stock,
            'baseUnit', case when p.unit_id is not null then jsonb_build_object('id', p.unit_id, 'name', p.unit_name) end,
            'createdOn', p.created_at, 'starred', p.starred)
          || jsonb_strip_nulls(jsonb_build_object('barcode', p.barcode, 'salePrice', p.sale_price_vnd,
            'active', case when not p.active then false end))
          || case when p.is_variant then jsonb_build_object('barcode', p.barcode,
            'attributes', coalesce(d.attributes, '[]'::jsonb)) else '{}'::jsonb end
          order by p.created_at desc, p.id desc) as skus
      from page_skus p
      left join variant_details d on d.product_id = p.id
      group by p.parent_id, p.parent_name, p.parent_created_at, p.is_group
    )
    select page, ${pageSize}::int as "pageSize", total_groups as "totalGroups", total_skus as "totalSkus",
      (select summary from stock_summary) as "stockSummary",
      coalesce((select jsonb_agg(jsonb_build_object('id', parent_id, 'name', parent_name, 'isGroup', is_group, 'skus', skus)
        || case when is_group then jsonb_build_object('priceSummary', price_summary) else '{}'::jsonb end
        order by parent_created_at desc, parent_id desc, is_group desc) from grouped_page), '[]'::jsonb) as items
    from paging
  `.execute(db);
  return result.rows[0]!;
}
