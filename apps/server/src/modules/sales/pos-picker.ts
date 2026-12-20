import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {listSalePriceLists} from '../pricing/product-prices.js';
import {matches} from './invoice-directory.js';

export const posCustomerQuery=z.strictObject({q:z.string().trim().max(100).default('')});
export const posItemQuery=posCustomerQuery.extend({warehouseId:z.uuid(),priceListId:z.uuid().optional()});
export async function posOptions(db:Kysely<Schema>) {
  const [warehouses,lists,banks]=await Promise.all([
    db.selectFrom('warehouses').select(['id','name']).where('active','=',true).orderBy('name').orderBy('id').limit(100).execute(),
    listSalePriceLists(db,true),
    sql<{id:string;name:string}>`select id,name from cashbook_cash_accounts where kind='BANK' and active order by name,id limit 100`.execute(db),
  ]);
  return {warehouses,priceLists:lists.map(({id,name})=>({id,name})),banks:banks.rows};
}
export async function currentPriceList(db:Kysely<Schema>|Transaction<Schema>,id:string,lock=false) {
  const now=new Date();
  const list=await db.selectFrom('sale_price_lists').select(['id','name']).where('id','=',id).where('active','=',true)
    .where('starts_at','<=',now).where('ends_at','>',now).$if(lock,q=>q.forShare()).executeTakeFirst();
  if(!list) throw new Problem(409,'POS_PRICE_LIST_UNAVAILABLE','Bảng giá không còn hiệu lực.');
  return list;
}
type PickRow={productId:string;unitId:string;sku:string;name:string;unitName:string;factor:number;onHand:number;unitPriceVnd:string|null};
export async function posItems(db:Kysely<Schema>,q:z.infer<typeof posItemQuery>) {
  if(q.priceListId) await currentPriceList(db,q.priceListId);
  const warehouse=await db.selectFrom('warehouses').select('id').where('id','=',q.warehouseId).where('active','=',true).executeTakeFirst();
  if(!warehouse) throw new Problem(409,'POS_WAREHOUSE_REQUIRED','Kho đã ngừng hoạt động.');
  const {rows}=await sql<PickRow>`select p.id as "productId",u.unit_id as "unitId",p.sku,p.name,n.name as "unitName",
    u.factor,coalesce(b.on_hand,0)::int as "onHand",
    coalesce(o.price_vnd,case when p.base_unit_id=u.unit_id then p.sale_price_vnd else u.sale_price_vnd end)::text as "unitPriceVnd"
    from products p join product_units u on u.product_id=p.id join units n on n.id=u.unit_id
    left join stock_balances b on b.product_id=p.id and b.warehouse_id=${q.warehouseId}
    left join sale_price_overrides o on o.product_id=p.id and o.unit_id=u.unit_id and o.price_list_id=${q.priceListId??null}
    where p.active and u.active and u.direct_sale
      and ${q.q?sql`(${matches(sql`p.name`,q.q)} or ${matches(sql`p.sku`,q.q)} or p.barcode=${q.q})`:sql`true`}
    order by p.name,p.sku,u.factor,u.unit_id limit 30`.execute(db);
  return {items:rows};
}
export async function posCustomers(db:Kysely<Schema>,query:string) {
  if(!query) return {items:[]};
  const {rows}=await sql<{id:string;code:string;name:string}>`select id,code,name from customers where active and
    (${matches(sql`code`,query)} or ${matches(sql`name`,query)}) order by name,id limit 20`.execute(db);
  return {items:rows};
}
