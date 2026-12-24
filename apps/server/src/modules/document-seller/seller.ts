import {bumpMetadata} from '../document-metadata-store/store.js';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
type DB=Transaction<Schema>;
export type Seller={employeeId:string|null;userId:string|null;name:string|null};
export const sellerChangeInput=z.strictObject({sellerId:z.uuid(),expectedSellerId:z.uuid().nullable(),reason:z.string().trim().min(1).max(500)});
const unavailable=()=>new Problem(409,'SELLER_UNAVAILABLE','Người bán không còn hoạt động hoặc không tồn tại.');
export async function resolveSeller(trx:DB,actor:string,chosen?:string):Promise<Seller>{
 const {rows:[employee]}=await sql<{id:string;name:string;active:boolean}>`select id,display_name as name,active from employees
   where ${chosen?sql`id=${chosen}`:sql`user_id=${actor}`} for share`.execute(trx);
 if(employee){if(!employee.active)throw unavailable();return {employeeId:employee.id,userId:null,name:employee.name};}
 if(chosen&&chosen!==actor)throw unavailable();
 const {rows:[account]}=await sql<{id:string;name:string;active:boolean}>`select id,display_name as name,active from users u
   where id=${chosen??actor} and not exists(select 1 from employees e where e.user_id=u.id) for share`.execute(trx);
 if(!account?.active)throw unavailable();
 return {employeeId:null,userId:account.id,name:account.name};
}
export async function bookingSeller(trx:DB,id:string):Promise<Seller>{
 const {rows:[row]}=await sql<Seller>`select seller_employee_id as "employeeId",seller_user_id as "userId",seller_name as name
   from bookings where id=${id} for share`.execute(trx);
 if(!row)throw unavailable();return row;
}
export async function listSellers(db:Kysely<Schema>,actor:string){
 const {rows}=await sql<{id:string;name:string;code:string|null;active:boolean;isMe:boolean}>`
   select e.id,e.display_name as name,e.code,e.active,coalesce(e.user_id=${actor},false) as "isMe" from employees e
   union all select u.id,u.display_name,null::text,(u.id=${actor} and u.active and not exists(select 1 from employees e where e.user_id=u.id)),u.id=${actor} from users u
   where (u.id=${actor} and not exists(select 1 from employees e where e.user_id=u.id))
     or exists(select 1 from bookings b where b.seller_user_id=u.id)
     or exists(select 1 from sales_pos_invoices i where i.seller_user_id=u.id)
     or exists(select 1 from delivery_invoices i where i.seller_user_id=u.id)
   order by name,id`.execute(db);
 return rows;
}
export async function changeSeller(db:Kysely<Schema>,actor:string,kind:'booking'|'invoice'|'delivery',id:string,input:z.infer<typeof sellerChangeInput>){
 const table={booking:'bookings',invoice:'sales_pos_invoices',delivery:'delivery_invoices'}[kind];
 return db.transaction().setIsolationLevel('read committed').execute(async trx=>{
   if(kind==='delivery')await sql`select id from shipments where invoice_id=${id} for update`.execute(trx);
   // Lock before checking related return/shipment state, so a waiting writer
   // sees the other transaction's committed return in a fresh statement.
   await sql`select id from ${sql.table(table)} where id=${id} for update`.execute(trx);
   const {rows:[previous]}=await sql<{sellerId:string|null;sellerName:string|null;allowed:boolean}>`select seller_id as "sellerId",seller_name as "sellerName",
     ${kind==='booking'?sql`status in ('DRAFT','OPEN')`:kind==='delivery'?sql`status='PROCESSING' and exists(select 1 from shipments s where s.invoice_id=${id} and s.picked_up_at is null and s.state in ('PENDING','PICKING','PICKUP_RETRY'))`:sql`not exists(select 1 from sales_pos_returns r where r.invoice_id=${id})`} as allowed
     from ${sql.table(table)} where id=${id}`.execute(trx);
   if(!previous)throw new Problem(404,'SELLER_DOCUMENT_NOT_FOUND','Không tìm thấy chứng từ.');
   if(!previous.allowed||previous.sellerId!==input.expectedSellerId)throw new Problem(409,'SELLER_DOCUMENT_CHANGED','Chứng từ đã thay đổi hoặc không còn được sửa người bán.');
   if(previous.sellerId===input.sellerId)return {sellerId:previous.sellerId,sellerName:previous.sellerName};
   const seller=await resolveSeller(trx,actor,input.sellerId);
   await sql`update ${sql.table(table)} set seller_employee_id=${seller.employeeId},seller_user_id=${seller.userId},seller_name=${seller.name}
     ${kind==='booking'?sql`,version=version+1`:sql``} where id=${id}`.execute(trx);
   if(kind==='delivery')await sql`update shipments set version=version+1 where invoice_id=${id}`.execute(trx);
   if(kind==='invoice'||kind==='delivery')await bumpMetadata(trx,'INVOICE',id);
   if(kind==='delivery'){
     const {rows:[shipment]}=await sql<{id:string}>`select id from shipments where invoice_id=${id}`.execute(trx);
     if(shipment)await bumpMetadata(trx,'SHIPMENT',shipment.id);
   }
   const result={sellerId:input.sellerId,sellerName:seller.name};
   await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:kind+'.seller_changed',details:JSON.stringify({before:previous,after:result,reason:input.reason})}).execute();
   return result;
 });
}
