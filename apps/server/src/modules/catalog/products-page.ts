import {completedForecastWindow,forecastDatePresets,forecastDateRange,type StockForecast} from './product-forecast.js';
import {forecastAvailable,forecastSources,forecastProjection,forecastPredicate} from './product-forecast-source.js';
import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { canReadBookingDemand, openBookingSums } from './booking-demand.js';
import { hasPermission, requireAdmin, requirePermissions, type Access } from '../identity/permissions.js';

const filterText = z.string().trim().max(100)
  .refine(value => !/\p{Cs}/u.test(value) && !value.includes('\0'), 'Từ khóa chứa ký tự không hợp lệ').default('');
const filterDate = z.iso.date().refine(value => !value.startsWith('0000-'), 'Ngày không hợp lệ').optional();
const stockBound = z.string().regex(/^[+-]?\d+$/).transform(Number).pipe(z.int32()).optional();
const multiple = (item: z.ZodString) => z.union([item.transform(value => [value]), z.array(item).min(1).max(100)]).optional();
const ids = multiple(z.string().uuid());

export const productCatalogQuery = z.object({
  includeFilters: z.literal('true').optional(),
  includePrimaryImage: z.literal('true').optional(),
  includeForecast:z.literal('true').optional(),forecastPreset:z.enum(forecastDatePresets).optional(),forecastFrom:filterDate,forecastTo:filterDate,
  categoryId: ids, brandId: ids, supplierId: ids, locationId: ids,
  attributeValue: multiple(z.string().max(137).regex(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}:[^\0]+$/i)),
  q: z.string().trim().max(100).default(''),
  codeName: filterText,
  notes: filterText,
  createdFrom: filterDate,
  createdTo: filterDate,
  stock: z.enum(['in', 'out', 'below-min', 'low-stock', 'above-max', 'range']).optional(),
  stockFrom: stockBound,
  stockTo: stockBound,
  unitStatus: z.literal('unassigned').optional(),
  businessStatus: z.enum(['active', 'inactive', 'all']).optional(),
  directSale: z.enum(['yes', 'no']).optional(),
  starredOnly: z.literal('true').optional(),
  page: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).default('20').transform(Number),
}).refine(query=>query.forecastPreset==='custom'?!!query.forecastFrom&&!!query.forecastTo&&query.forecastFrom<=query.forecastTo:!query.forecastFrom&&!query.forecastTo,{path:['forecastPreset'],message:'Invalid forecast date range'}).refine(query => !query.createdFrom || !query.createdTo || query.createdFrom <= query.createdTo, {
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
  bookedQuantity?: string;
  forecast?:StockForecast;
  minStock: number;
  maxStock: number;
  baseUnit: { id: string; name: string } | null;
  barcode?: string | null;
  salePrice?: number;
  active?: boolean;
  category?: string;
  categoryId?: string;
  brandId?: string;
  locationIds?: string[];
  weightGrams?: number;
  brand?: string;
  primaryImageId?: string;
  suppliers?: { id: string; name: string }[];
  locations?: string[];
  attributes?: { id: string; name: string; value: string }[];
};

type ProductCatalogPage = {
  filterOptions?: { key: string; id: string; name: string; count?: number; parentId?: string; attributeName?: string }[];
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
  bookingDemandAvailable?: true,
  forecastAvailable?: true,
  stockSummary: {
    byUnit: { id: string; name: string; onHand: string; bookedQuantity?: string }[];
    unassignedSkuCount: number;
  };
};

// NFD splits Vietnamese accents from base letters, except for Đ and đ.
const vietnameseFoldCharacters = 'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323';
const foldVietnamese = (value: RawBuilder<unknown>) =>
  // Use the same fixed literal expression as migration 065, not a parameter.
  sql`translate(normalize(${value}, NFD), ${sql.lit(vietnameseFoldCharacters)}, 'Dd')`;
const literalPattern = (value: string) => '%' + value.replace(/[\\%_]/g, char => '\\' + char) + '%';
const foldedPattern = (value: string) => sql`nullif(${foldVietnamese(sql`${literalPattern(value)}`)}, '%%')`;

// Infix searches with no extractable trigrams should keep the direct scan.
// This is only a plan choice; all matching predicates remain identical.
const hasTrigram = (value: string) =>
  /[\p{L}\p{N}]{3}/u.test(value.normalize('NFD').replace(/[\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323]/gu, ''));

function searchCandidates(term: string, mode: 'q' | 'codeName') {
  const folded = foldedPattern(term);
  const literal = literalPattern(term);
  const skuBarcode = mode === 'q' ? sql`p.sku ilike ${literal} or p.barcode like ${literal}`
    : sql`${foldVietnamese(sql`p.sku`)} ilike ${folded}`;
  // A UNION of IDs keeps the OR predicates on their own indexed tables.
  // UNION (not ALL) prevents duplicate rows when both a SKU and its group match.
  return sql`(
    select p.id from products p
    where ${skuBarcode} or ${foldVietnamese(sql`p.name`)} ilike ${folded}
    union
    select member.id from product_groups g join products member on member.product_group_id = g.id
    where ${foldVietnamese(sql`g.name`)} ilike ${folded}
  )`;
}

function stockPredicate({ stock, stockFrom, stockTo }: z.infer<typeof productCatalogQuery>) {
  const onHand = sql`coalesce(b.on_hand, 0)`;
  switch (stock) {
    case 'in': return sql`${onHand} > 0`;
    case 'out': return sql`${onHand} <= 0`;
    case 'below-min': return sql`${onHand} <= p.min_stock`;
    case 'low-stock': return sql`p.active and ${onHand} > 0 and ${onHand} <= p.min_stock`;
    case 'above-max': return sql`${onHand} > p.max_stock`;
    case 'range': {
      const from = stockFrom === undefined ? sql`true` : sql`${onHand} >= ${stockFrom}`;
      const to = stockTo === undefined ? sql`true` : sql`${onHand} <= ${stockTo}`;
      return sql`(${from} and ${to})`;
    }
    default: return sql`true`;
  }
}

function catalogScope(
  query: z.infer<typeof productCatalogQuery>, actor: Access & { id: string },
) {
  const { q, codeName, notes, createdFrom, createdTo, unitStatus, starredOnly } = query;
  const { categoryId, brandId, supplierId, locationId, attributeValue } = query;
  const includeSalePrice = hasPermission(actor, 'product.saleprice.view');
  if (supplierId) requirePermissions(actor, 'supplier.view');
  const attributes = new Map<string, string[]>();
  for (const entry of attributeValue ?? []) {
    const id = entry.slice(0, 36).toLowerCase();
    attributes.set(id, [...(attributes.get(id) ?? []), entry.slice(37)]);
  }
  const conditions = [
    ...(brandId ? [sql`p.brand_id = any(${brandId}::uuid[])`] : []),
    ...(supplierId ? [sql`exists (select 1 from product_suppliers ps where ps.product_id = p.id
      and ps.supplier_id = any(${supplierId}::uuid[]))`] : []),
    ...(locationId ? [sql`exists (select 1 from product_locations pl join locations l on l.id = pl.location_id
      join warehouses w on w.id = l.warehouse_id and w.active where pl.product_id = p.id
      and pl.location_id = any(${locationId}::uuid[]))`] : []),
    ...Array.from(attributes, ([id, values]) => sql`exists (select 1 from product_variant_values v
      where v.product_id = p.id and v.attribute_id = ${id} and v.value = any(${values}::text[]))`),
  ];
  const unassigned = unitStatus === 'unassigned';
  if (unassigned) requireAdmin(actor);
  const status = query.businessStatus ?? (actor.role === 'ADMIN' && unassigned ? 'all' : 'active');
  if (status !== 'active') requirePermissions(actor, 'product.inactive.view');
  const business = status === 'all' ? sql`true` : sql`p.active = ${status === 'active'}`;
  const directSale = query.directSale ? sql`exists (
    select 1 from product_units pu where pu.product_id = p.id and pu.unit_id = p.base_unit_id
      and pu.direct_sale = ${query.directSale === 'yes'}
  )` : sql`true`;
  const favoritesJoin = starredOnly ? sql`join` : sql`left join`;
  const like = literalPattern(q);
  const nameLike = foldedPattern(q);
  // Existing selective catalog filters can narrow the product scan first. Avoid
  // building a broad global candidate set just to intersect a few matching SKUs.
  const narrowScope = Boolean(brandId || supplierId || locationId || attributeValue || starredOnly || unitStatus);
  const useSearchIndex = !narrowScope && hasTrigram(q);
  const useCodeNameIndex = !narrowScope && hasTrigram(codeName);
  const searchMatches = q && !useSearchIndex ? sql`(
    p.sku ilike ${like} or p.barcode like ${like}
    or ${foldVietnamese(sql`p.name`)} ilike ${nameLike}
    or p.product_group_id in (select g.id from product_groups g where ${foldVietnamese(sql`g.name`)} ilike ${nameLike})
  )` : sql`true`;
  const codeNameLike = foldedPattern(codeName);
  const codeNameMatches = codeName && !useCodeNameIndex ? sql`(
    ${foldVietnamese(sql`p.sku`)} ilike ${codeNameLike}
    or ${foldVietnamese(sql`p.name`)} ilike ${codeNameLike}
    or p.product_group_id in (select g.id from product_groups g where ${foldVietnamese(sql`g.name`)} ilike ${codeNameLike})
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
  const forecast=!!query.includeForecast||!!query.forecastPreset;
  const window=completedForecastWindow(new Date());
  const range=forecastDateRange(window.today,query.forecastPreset??'all',query.forecastFrom&&query.forecastTo?{from:query.forecastFrom,to:query.forecastTo}:undefined);
  const source = sql`
    with recursive category_tree as (
      select id, parent_id, name, sort_order, array[id] as path from categories where parent_id is null
      union all
      select c.id, c.parent_id, c.name, c.sort_order, t.path || c.id
      from categories c join category_tree t on t.id = c.parent_id
    ), ${forecast?sql`${forecastSources(window)},`:sql``} matching as (
      select p.id, p.sku, p.name, p.created_at, p.barcode,
        ${includeSalePrice ? sql`p.sale_price_vnd` : sql`null::bigint`} as sale_price_vnd,
        p.active, (p.variant_key is not null) as is_variant,
        p.category_id, p.brand_id, p.weight_grams,
        case when p.base_unit_id is not null then b.on_hand end as raw_stock,coalesce(b.on_hand, 0) as on_hand, p.min_stock, p.max_stock,
        (f.product_id is not null) as starred,
        u.id as unit_id, u.name as unit_name,
        coalesce(g.id, p.id) as parent_id,
        coalesce(g.name, p.name) as parent_name,
        coalesce(g.created_at, p.created_at) as parent_created_at,
        (g.id is not null) as is_group
      from products p
      ${useSearchIndex ? sql`join ${searchCandidates(q, 'q')} search_hits on search_hits.id = p.id` : sql``}
      ${useCodeNameIndex ? sql`join ${searchCandidates(codeName, 'codeName')} code_name_hits on code_name_hits.id = p.id` : sql``}
      ${favoritesJoin} product_favorites f on f.user_id = ${actor.id} and f.product_id = p.id
      left join product_groups g on g.id = p.product_group_id
      left join units u on u.id = p.base_unit_id
      left join stock_balances b on b.product_id = p.id
        and b.warehouse_id = (select id from warehouses where active)
      where ${business} and ${directSale}
        and (not ${unassigned} or p.base_unit_id is null)
        and ${searchMatches}
        and ${codeNameMatches}
        and ${notesMatch}
        and ${createdFromMatches}
        and ${createdToMatches}
        and ${stockPredicate(query)}
        ${conditions.length ? sql`and ${sql.join(conditions, sql` and `)}` : sql``}
    )${forecast?forecastProjection(window):sql``},
    eligible as (
      select * from ${forecast?sql`forecasted`:sql`matching`} where ${categoryId ? sql`category_id in (select id from category_tree where path && ${categoryId}::uuid[])` : sql`true`}
      ${forecast?sql`and ${forecastPredicate(range)}`:sql``}
    )`;
  return { source, business, includeSalePrice,forecast,range };
}

export async function listProductCatalog(
  db: Kysely<Schema>, query: z.infer<typeof productCatalogQuery>, actor: Access & { id: string }, localBookingEnabled = false,
) {
  const { page, pageSize, includeFilters, includePrimaryImage } = query;
  const { source, business, includeSalePrice,forecast,range } = catalogScope(query, actor);
  const includeSuppliers = hasPermission(actor, 'supplier.view');
  const includeDemand = await canReadBookingDemand(db, actor, localBookingEnabled);
  const canForecast = await forecastAvailable(db);
  const result = await sql<ProductCatalogPage>`
    ${source},
    matched_demand as (
      ${includeDemand ? sql`select line.product_id, sum(line.quantity_base)::numeric as booked
        from eligible e join booking_lines line on line.product_id = e.id
        join bookings booking on booking.id = line.booking_id and booking.status = 'OPEN'
        where e.unit_id is not null group by line.product_id`
        : sql`select null::uuid as product_id, null::numeric as booked where false`}
    ),
    stock_by_unit as (
      select unit_id, unit_name, count(*)::int as sku_count,
        sum(on_hand) filter (where unit_id is not null) as on_hand,
        sum(coalesce(demand.booked, 0)) filter (where unit_id is not null) as booked
      from eligible e left join matched_demand demand on demand.product_id = e.id
      group by unit_id, unit_name
    ),
    stock_summary as (
      select jsonb_build_object(
        'byUnit', coalesce(jsonb_agg(jsonb_build_object('id', unit_id, 'name', unit_name, 'onHand', on_hand::text)
          ${includeDemand ? sql`|| jsonb_build_object('bookedQuantity', booked::text)` : sql``}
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
    page_locations as (
      select pl.product_id, jsonb_agg(l.name order by l.name, l.id) as names, jsonb_agg(l.id order by l.name, l.id) as ids
      from page_skus p join product_locations pl on pl.product_id = p.id
      join locations l on l.id = pl.location_id join warehouses w on w.id = l.warehouse_id and w.active
      group by pl.product_id
    )${includeSuppliers ? sql`, page_suppliers as (
      select ps.product_id, jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.name, s.id) as suppliers
      from page_skus p join product_suppliers ps on ps.product_id = p.id join suppliers s on s.id = ps.supplier_id
      group by ps.product_id
    )` : sql``},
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
            'category', c.name, 'brand', br.name, 'locations', loc.names,
            'categoryId', p.category_id, 'brandId', p.brand_id, 'locationIds', loc.ids, 'weightGrams', p.weight_grams,
            'active', case when not p.active then false end))
          ${includeDemand ? sql`|| jsonb_strip_nulls(jsonb_build_object('bookedQuantity', case when p.unit_id is not null then coalesce(demand.booked, 0)::text end))` : sql``}
          ${forecast ? sql`|| jsonb_build_object('forecast',case when p.forecast_reason is not null then jsonb_build_object('kind','unknown','reason',p.forecast_reason) else jsonb_build_object('kind','estimated','days',p.forecast_days::text,'date',p.forecast_date) end)` : sql``}
          ${includePrimaryImage ? sql`|| jsonb_strip_nulls(jsonb_build_object('primaryImageId', img.id))` : sql``}
          ${includeSuppliers ? sql`|| jsonb_strip_nulls(jsonb_build_object('suppliers', sup.suppliers))` : sql``}
          || case when p.is_variant then jsonb_build_object('barcode', p.barcode,
            'attributes', coalesce(d.attributes, '[]'::jsonb)) else '{}'::jsonb end
          order by p.created_at desc, p.id desc) as skus
      from page_skus p
      left join variant_details d on d.product_id = p.id
      left join matched_demand demand on demand.product_id = p.id
      left join categories c on c.id = p.category_id
      left join brands br on br.id = p.brand_id
      left join page_locations loc on loc.product_id = p.id
      ${includePrimaryImage ? sql`left join product_images img on img.product_id = p.id
        and img.position = 0 and img.ready` : sql``}
      ${includeSuppliers ? sql`left join page_suppliers sup on sup.product_id = p.id` : sql``}
      group by p.parent_id, p.parent_name, p.parent_created_at, p.is_group
    )
    select page, ${pageSize}::int as "pageSize", total_groups as "totalGroups", total_skus as "totalSkus",
      ${includeFilters ? filterOptions(business, includeSuppliers,forecast,range) : sql``}
      ${includeDemand ? sql`true as "bookingDemandAvailable",` : sql``}
      ${canForecast ? sql`true as "forecastAvailable",` : sql``}
      (select summary from stock_summary) as "stockSummary",
      coalesce((select jsonb_agg(jsonb_build_object('id', parent_id, 'name', parent_name, 'isGroup', is_group, 'skus', skus)
        || case when is_group and ${includeSalePrice} then jsonb_build_object('priceSummary', price_summary) else '{}'::jsonb end
        order by parent_created_at desc, parent_id desc, is_group desc) from grouped_page), '[]'::jsonb) as items
    from paging
  `.execute(db);
  return result.rows[0]!;
}

export type ProductExportRow = {
  sku:string;name:string;barcode:string|null;on_hand:number;min_stock:number;max_stock:number;
  sale_price_vnd:string|null;created_at:Date;category:string|null;brand:string|null;
  locations:string|null;has_image:boolean;booked_quantity:string|null;forecast_date?:string|null;
};
export async function listProductExportRows(db:Kysely<Schema>, query:z.infer<typeof productCatalogQuery>,
  actor:Access & {id:string},withImages:boolean,limit:number,withDemand=false,withForecast=false) {
  const {source,forecast}=catalogScope({...query,...(withForecast?{includeForecast:'true' as const}:{})},actor);
  const result=await sql<ProductExportRow>`
    ${source}, export_skus as (
      select * from eligible order by parent_created_at desc, parent_id desc, is_group desc, created_at desc, id desc
      limit ${limit+1}
    )
    select p.sku,p.name,p.barcode,p.on_hand,p.min_stock,p.max_stock,p.sale_price_vnd,p.created_at,
      c.name as category, b.name as brand,
      ${forecast?sql`p.forecast_date`:sql`null::text as forecast_date`},
      (select string_agg(l.name, ', ' order by l.name,l.id) from product_locations pl
        join locations l on l.id=pl.location_id join warehouses w on w.id=l.warehouse_id and w.active
        where pl.product_id=p.id) as locations,
      ${withDemand ? sql`case when p.unit_id is not null then coalesce(demand.booked, 0)::text end` : sql`null::text`} as booked_quantity, ${withImages ? sql`exists (select 1 from product_images i where i.product_id=p.id and i.position=0 and i.ready)` : sql`false`} as has_image
    from export_skus p left join categories c on c.id=p.category_id left join brands b on b.id=p.brand_id
    ${withDemand ? sql`left join (${openBookingSums}) demand on demand.product_id = p.id` : sql``}
    order by p.parent_created_at desc,p.parent_id desc,p.is_group desc,p.created_at desc,p.id desc
  `.execute(db);
  return result.rows;
}

// Count each SKU once per ancestor, after other filters and before pagination.
const filterOptions = (business: RawBuilder<unknown>, includeSuppliers: boolean, forecast:boolean,range:ReturnType<typeof forecastDateRange>) => sql`(select coalesce(jsonb_agg(option order by rank, option->>'name', option->>'id'), '[]'::jsonb) from (
  select c.sort_order as rank, jsonb_strip_nulls(jsonb_build_object('key', 'categoryId', 'id', c.id,
    'parentId', c.parent_id, 'name', c.name, 'count', coalesce(n.total, 0))) as option
  from category_tree c left join (
    select ancestor, count(*) as total from ${forecast?sql`forecasted`:sql`matching`} m join category_tree t on t.id = m.category_id
    cross join lateral unnest(t.path) as ancestor ${forecast?sql`where ${forecastPredicate(range)}`:sql``} group by ancestor
  ) n on n.ancestor = c.id
  union all select 0, jsonb_build_object('key','brandId','id',id,'name',name) from brands
  ${includeSuppliers ? sql`union all select 0, jsonb_build_object('key','supplierId','id',id,'name',name) from suppliers` : sql``}
  union all select 0, jsonb_build_object('key','locationId','id',l.id,'name',l.name)
    from locations l join warehouses w on w.id = l.warehouse_id and w.active
  union all select distinct 0, jsonb_build_object('key','attributeValue','id',a.id::text || ':' || v.value,
    'attributeName',a.name,'name',v.value)
    from product_variant_values v join product_attributes a on a.id = v.attribute_id
    join products p on p.id = v.product_id and ${business}
) choices) as "filterOptions",`;
