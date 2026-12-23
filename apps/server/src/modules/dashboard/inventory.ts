import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
type Stock={quantity:string;inStock:number;lowStock:number;zeroStock:number;negative:number;valueVnd:string|null};
export async function dashboardInventory(db:Kysely<Schema>,admin:boolean,includeInactive:boolean){
 const {rows:[r]}=await sql<Stock>`
 with stock as (
 select p.id,p.active,p.min_stock,coalesce(sum(b.on_hand),0) quantity,
 case when count(*) filter(where b.on_hand<>0 and b.avg_cost is null)>0 then null else coalesce(sum(b.on_hand::numeric*b.avg_cost),0) end value
 from products p left join stock_balances b on b.product_id=p.id where (${includeInactive} or p.active) group by p.id
 )
 select coalesce(sum(quantity),0)::text quantity,count(*) filter(where quantity>0)::int "inStock",
 count(*) filter(where active and quantity>0 and quantity<=min_stock)::int "lowStock",
 count(*) filter(where quantity=0)::int "zeroStock",count(*) filter(where quantity<0)::int negative,
 case when ${admin} and count(*) filter(where value is null)=0 then round(coalesce(sum(value),0),6)::text end "valueVnd"
 from stock`.execute(db);
 return {...r!,canSeeValue:admin,asOf:new Date().toISOString()};
}
