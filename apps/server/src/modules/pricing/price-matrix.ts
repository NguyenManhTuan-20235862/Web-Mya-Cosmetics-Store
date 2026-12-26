import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const uuid = z.uuid().toLowerCase();
const ids = z.union([uuid.transform(value => [value]), z.array(uuid).min(1).max(100)])
  .transform(values => [...new Set(values)]).optional();
export const priceMatrixQuery = z.strictObject({
  q: z.string().trim().max(100).default(''),
  listId: ids, categoryId: ids,
  stock: z.enum(['below-min','above-max','in','out']).optional(),
  source: z.enum(['COST','LAST_RECEIPT']).optional(),
  comparison: z.enum(['LT','LTE','EQ','GTE','GT']).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().pipe(z.union([z.literal(10),z.literal(20),z.literal(50),z.literal(100)])).default(20),
}).refine(q => Boolean(q.source) === Boolean(q.comparison), {message:'Chọn cả nguồn giá và phép so sánh.'});

const columnKeys = ['sku','name','unit','stock'] as const;
const defaults: (typeof columnKeys)[number][] = ['sku','name','unit'];
export const priceMatrixColumns = z.strictObject({
  columns:z.array(z.enum(columnKeys)).min(1).max(columnKeys.length)
    .refine(c=>new Set(c).size===c.length,'Mỗi cột chỉ được chọn một lần.')
    .refine(c=>c.includes('sku')||c.includes('name'),'Giữ lại SKU hoặc Tên hàng.'),
});
export async function readPriceMatrixColumns(db:Kysely<Schema>, userId:string) {
  const saved=await db.selectFrom('price_list_column_preferences').select('visible_columns').where('user_id','=',userId).executeTakeFirst();
  const parsed=saved&&priceMatrixColumns.safeParse({columns:saved.visible_columns});
  return parsed?.success ? parsed.data : {columns:[...defaults]};
}
export async function savePriceMatrixColumns(db:Kysely<Schema>, userId:string, input:z.infer<typeof priceMatrixColumns>) {
  await db.insertInto('price_list_column_preferences').values({user_id:userId,visible_columns:input.columns})
    .onConflict(c=>c.column('user_id').doUpdateSet({visible_columns:input.columns})).execute();
  return input;
}

type Item = {productId:string; sku:string; name:string; active:boolean; unitId:string; unitName:string;
  commonPriceVnd:number|null; stock:number; prices:{listId:string; priceVnd:number|null}[]};

export async function listPriceMatrix(db:Kysely<Schema>, input:z.infer<typeof priceMatrixQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const listIds=input.listId??[];
    if(listIds.length){
      const lists=await trx.selectFrom('sale_price_lists').select('id').where('id','in',listIds).execute();
      if(lists.length!==listIds.length)throw new Problem(404,'PRICE_LIST_NOT_FOUND','Không tìm thấy bảng giá.');
    }
    const warehouse = sql`(select id from warehouses where active order by id limit 1)`;
    const stock = sql`coalesce(b.on_hand,0)`;
    const source = input.source === 'COST' ? sql`b.avg_cost` :
      sql`case when m.document_id is null or m.document_id = c.receipt_id then c.cost else m.unit_cost end`;
    const operators = {LT:sql`<`,LTE:sql`<=`,EQ:sql`=`,GTE:sql`>=`,GT:sql`>`};
    const stockFilters = {'below-min':sql`${stock} <= p.min_stock`,'above-max':sql`${stock} > p.max_stock`,
      in:sql`${stock} > 0`,out:sql`${stock} <= 0`};
    const {rows:[result]}=await sql<{total:number;items:Item[]}>`
      with recursive categories_selected as (
        select id from categories where id=any(${input.categoryId??[]}::uuid[])
        union select k.id from categories k join categories_selected s on k.parent_id=s.id
      ), eligible as (
        select p.id as product_id,p.sku,p.name,p.active,u.id as unit_id,u.name as unit_name,pu.sale_price_vnd,
          ${stock} as stock
        from product_units pu join products p on p.id=pu.product_id join units u on u.id=pu.unit_id
        left join stock_balances b on b.product_id=p.id and b.warehouse_id=${warehouse}
        ${input.source==='LAST_RECEIPT'?sql`
          left join receipt_last_purchase_costs c on c.product_id=p.id and c.warehouse_id=${warehouse}
          left join (
            select distinct on (product_id) product_id, document_id, unit_cost from stock_movements
            where warehouse_id=${warehouse} and kind='RECEIPT'
            order by product_id,balance_version desc,id desc
          ) m on m.product_id=p.id`:sql``}
        where pu.active and pu.direct_sale
          ${input.q?sql`and (position(lower(${input.q}) in lower(p.sku))>0 or position(lower(${input.q}) in lower(p.name))>0)`:sql``}
          ${input.categoryId?sql`and p.category_id in (select id from categories_selected)`:sql``}
          ${input.stock?sql`and ${stockFilters[input.stock]}`:sql``}
          ${input.comparison?sql`and pu.sale_price_vnd ${operators[input.comparison]} (${source} * pu.factor)`:sql``}
      ), page as (
        select * from eligible order by sku,product_id,unit_id offset ${(input.page-1)*input.pageSize} limit ${input.pageSize}
      )
      select (select count(*)::int from eligible) total,
        coalesce(jsonb_agg(jsonb_build_object(
          'productId', p.product_id,'sku',p.sku,'name',p.name,'active',p.active,'unitId',p.unit_id,'unitName',p.unit_name,
          'commonPriceVnd',p.sale_price_vnd,'stock',p.stock,'prices',coalesce((
            select jsonb_agg(jsonb_build_object('listId',o.price_list_id,'priceVnd',o.price_vnd) order by o.price_list_id)
            from sale_price_overrides o where o.product_id=p.product_id and o.unit_id=p.unit_id and o.price_list_id=any(${listIds}::uuid[])
          ),'[]'::jsonb)
        ) order by p.sku,p.product_id,p.unit_id),'[]'::jsonb) as items from page p
    `.execute(trx);
    return {page:input.page,pageSize:input.pageSize,total:result!.total,items:result!.items};
  });
}
