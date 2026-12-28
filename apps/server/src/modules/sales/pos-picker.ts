import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {listSalePriceLists} from '../pricing/product-prices.js';
import {matches,searchTerm} from './invoice-directory.js';
import {hasPickupAddress} from '../store-profile/store-profile.js';

export const posCustomerQuery=z.strictObject({q:searchTerm.default('')});
const multiple=(item:z.ZodType<string>)=>z.union([item.transform(v=>[v]),z.array(item).min(1).max(100)]).optional();
export const posItemQuery=posCustomerQuery.extend({warehouseId:z.uuid(),priceListId:z.uuid().optional(),requireListPrice:z.literal('1').optional(),
  categoryId:multiple(z.uuid()),productId:multiple(z.uuid()),attributeValue:multiple(z.string().max(137).regex(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}:[^\0]+$/i)),
  page:z.coerce.number().int().min(1).max(1000000).default(1),pageSize:z.coerce.number().int().min(1).max(100).default(30)}).refine(q=>!q.requireListPrice||!!q.priceListId);
export async function posOptions(db:Kysely<Schema>) {
  const [warehouses,lists,banks,pickupAddressConfigured]=await Promise.all([
    db.selectFrom('warehouses').select(['id','name']).where('active','=',true).orderBy('name').orderBy('id').limit(100).execute(),
    listSalePriceLists(db,true),
    sql<{id:string;name:string}>`select id,name from cashbook_cash_accounts where kind='BANK' and active order by name,id limit 100`.execute(db),
    hasPickupAddress(db),
  ]);
  return {warehouses,priceLists:lists.map(({id,name})=>({id,name})),banks:banks.rows,pickupAddressConfigured};
}
export async function currentPriceList(db:Kysely<Schema>|Transaction<Schema>,id:string,lock=false) {
  const now=new Date();
  const list=await db.selectFrom('sale_price_lists').select(['id','name']).where('id','=',id).where('active','=',true)
    .where('starts_at','<=',now).where('ends_at','>',now).$if(lock,q=>q.forShare()).executeTakeFirst();
  if(!list) throw new Problem(409,'POS_PRICE_LIST_UNAVAILABLE','Bảng giá không còn hiệu lực.');
  return list;
}
type PickRow={productId:string;unitId:string;sku:string;name:string;unitName:string;factor:number;onHand:number;unitPriceVnd:string|null;primaryImageId:string|null;bookedQuantity:string|null;unitCostVnd?:string|null};
export async function posItems(db:Kysely<Schema>,q:z.infer<typeof posItemQuery>,includeDemand:boolean,includeCost=false) {
  if(q.priceListId) await currentPriceList(db,q.priceListId);
  const warehouse=await db.selectFrom('warehouses').select('id').where('id','=',q.warehouseId).where('active','=',true).executeTakeFirst();
  if(!warehouse) throw new Problem(409,'POS_WAREHOUSE_REQUIRED','Kho đã ngừng hoạt động.');
  const attributes=new Map<string,string[]>();
  for(const value of q.attributeValue??[]){
    const id=value.slice(0,36).toLowerCase();
    attributes.set(id,[...(attributes.get(id)??[]),value.slice(37)]);
  }
  const attrPredicates=[...attributes].map(([id,values])=>sql`exists(select 1 from product_variant_values v where v.product_id=p.id and v.attribute_id=${id}::uuid and v.value=any(${values}::text[]))`);
  const {rows:[result]}=await sql<{items:PickRow[];total:number}>`with recursive selected_categories as (
    select id from categories where id=any(${q.categoryId??[]}::uuid[])
    union
    select c.id from categories c join selected_categories root on root.id=c.parent_id
  ), eligible as (
    select p.id as "productId",u.unit_id as "unitId",p.sku,p.name,n.name as "unitName",
      u.factor,coalesce(b.on_hand,0)::int as "onHand",
      (case when ${!!q.requireListPrice} then o.price_vnd else coalesce(o.price_vnd,case when p.base_unit_id=u.unit_id then p.sale_price_vnd else u.sale_price_vnd end) end)::text as "unitPriceVnd"
    ${includeCost?sql`,(b.avg_cost*u.factor)::text as "unitCostVnd"`:sql``}
    from products p join product_units u on u.product_id=p.id join units n on n.id=u.unit_id
    left join stock_balances b on b.product_id=p.id and b.warehouse_id=${q.warehouseId}
    left join sale_price_overrides o on o.product_id=p.id and o.unit_id=u.unit_id and o.price_list_id=${q.priceListId??null}
    where p.active and u.active and u.direct_sale
      and ${q.categoryId?sql`p.category_id in (select id from selected_categories)`:sql`true`}
      and ${q.productId?sql`p.id=any(${q.productId}::uuid[])`:sql`true`}
      and ${attrPredicates.length?sql.join(attrPredicates,sql` and `):sql`true`}
      and ${q.q?sql`(${matches(sql`p.name`,q.q)} or ${matches(sql`p.sku`,q.q)} or p.barcode=${q.q})`:sql`true`}
  ), paged as (
    select * from eligible order by name,sku,factor,"unitId" limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}
  ) ${includeDemand?sql`, page_demand as (select l.product_id,sum(l.quantity_base)::numeric booked from booking_lines l join bookings k on k.id=l.booking_id where k.status='OPEN' and l.product_id in (select "productId" from paged) group by l.product_id)`:sql``} select (select count(*)::int from eligible) as total,
    coalesce((select jsonb_agg(to_jsonb(paged)||jsonb_build_object('primaryImageId',img.id,'bookedQuantity',
      ${includeDemand?sql`coalesce(demand.booked,0)::text`:sql`null::text`}) order by paged.name,paged.sku,paged.factor,paged."unitId")
      from paged left join product_images img on img.product_id=paged."productId" and img.position=0 and img.ready
      ${includeDemand?sql`left join page_demand demand on demand.product_id=paged."productId"`:sql``}), '[]'::jsonb) as items`.execute(db);
  return {items:result!.items,total:result!.total,page:q.page,pageSize:q.pageSize};
}
export async function posCustomers(db:Kysely<Schema>,query:string) {
  if(!query) return {items:[]};
  const {rows}=await sql<{id:string;code:string;name:string}>`select id,code,name from customers where active and
    (${matches(sql`code`,query)} or ${matches(sql`name`,query)}) order by name,id limit 20`.execute(db);
  return {items:rows};
}
