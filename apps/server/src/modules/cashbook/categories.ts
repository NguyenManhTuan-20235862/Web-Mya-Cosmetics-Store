import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {cashId,cashOperation,auditCash,type CashTrx} from './operations.js';
export const categoryKey=z.string().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/u);
export const categoryInput=z.strictObject({requestId:cashId,name:z.string().trim().min(1).max(100).refine(v=>!/[\p{Cc}\p{Cf}]/u.test(v)),direction:z.enum(['receipt','expense']),accounted:z.boolean()});
export const disableCategoryInput=z.strictObject({requestId:cashId,confirmed:z.literal(true)});
type Category={id:string;name:string;direction:'receipt'|'expense';active:boolean;system:boolean;accounted:boolean;manual:boolean};
const labels:Record<string,string>={POS_INVOICE:'Thu tiền bán hàng',DELIVERY_INVOICE_PAYMENT:'Thu tiền bán hàng giao',CUSTOMER_DEBT_RECEIPT:'Thu tiền khách trả nợ',DEPOSIT:'Thu tiền đặt cọc',DELIVERY_COD:'Thu tiền COD',SUPPLIER_REFUND:'Thu tiền NCC hoàn lại',PURCHASE_RECEIPT:'Chi tiền nhập hàng',SUPPLIER_PAYMENT:'Chi thanh toán công nợ NCC',QUICK_RETURN:'Chi hoàn trả nhanh',POS_RETURN:'Chi hoàn tiền khách hàng',DELIVERY_SALES_REFUND:'Chi hoàn hàng giao',DELIVERY_INVOICE_REFUND:'Chi hoàn tiền trước giao',DEPOSIT_REFUND:'Chi hoàn lại tiền đặt cọc',DELIVERY_COD_FEE:'Chi phí hãng vận chuyển',TRANSFER_RECEIPT:'Thu chuyển quỹ nội bộ',TRANSFER_EXPENSE:'Chi chuyển quỹ nội bộ',REVERSAL_RECEIPT:'Đảo phiếu (thu)',REVERSAL_EXPENSE:'Đảo phiếu (chi)',LEGACY_RECEIPT:'Thu thủ công (lịch sử)',LEGACY_EXPENSE:'Chi thủ công (lịch sử)'};
const receipts=new Set(['POS_INVOICE','DELIVERY_INVOICE_PAYMENT','CUSTOMER_DEBT_RECEIPT','DEPOSIT','DELIVERY_COD','SUPPLIER_REFUND','TRANSFER_RECEIPT','REVERSAL_RECEIPT','LEGACY_RECEIPT']);
export const categoryLabel=(id:string,name:string|null)=>name??labels[id]??id;
export const categoryExpr=sql`coalesce(e.category_id,case when e.entry_kind in ('TRANSFER','REVERSAL','MANUAL') then (case when e.entry_kind='MANUAL' then 'LEGACY' else e.entry_kind end)||case when e.amount_vnd>0 then '_RECEIPT' else '_EXPENSE' end else coalesce(e.entry_kind,case when e.invoice_id is not null then 'POS_INVOICE' when e.return_id is not null then 'POS_RETURN' else 'PURCHASE_RECEIPT' end) end)`;
export async function listCashCategories(db:Kysely<Schema>){
 const {rows}=await sql<Category>`select *,true as manual from cashbook_categories order by direction,name,id`.execute(db);
 return {items:[...rows,...Object.entries(labels).map(([id,name]):Category=>({id,name,direction:receipts.has(id)?'receipt':'expense',active:true,system:true,accounted:false,manual:false}))]};
}
export async function lockManualCategory(trx:CashTrx,id:string,direction:string){
 const {rows:[r]}=await sql<Category>`select * from cashbook_categories where id=${id} and active and direction=${direction} for share`.execute(trx);
 if(!r)throw new Problem(422,'CASH_CATEGORY_INVALID','Chọn loại thu chi thủ công đúng chiều và đang hoạt động.');return r;
}
export function addCashCategory(db:Kysely<Schema>,actor:string,input:z.infer<typeof categoryInput>){
 return cashOperation(db,actor,'category.create',input.requestId,input,async trx=>{
 if(Object.entries(labels).some(([id,name])=>name.toLocaleLowerCase('vi')===input.name.toLocaleLowerCase('vi')&&(receipts.has(id)?'receipt':'expense')===input.direction))throw new Problem(409,'CASH_CATEGORY_DUPLICATE','Tên loại thu chi hệ thống đã tồn tại.');
 const {rows:[r]}=await sql<Category>`insert into cashbook_categories(id,name,direction,accounted) values(gen_random_uuid()::text,${input.name},${input.direction},${input.accounted}) on conflict do nothing returning *,true as manual`.execute(trx);
 if(!r)throw new Problem(409,'CASH_CATEGORY_DUPLICATE','Tên loại thu chi đã tồn tại.');await auditCash(trx,actor,'cashbook.category.create',r.id,r);return r;
 });
}
export function disableCashCategory(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof disableCategoryInput>){
 return cashOperation(db,actor,'category.disable',input.requestId,{id,...input},async trx=>{
 const {rows:[r]}=await sql<Category>`update cashbook_categories set active=false where id=${id} and not system and active returning *,true as manual`.execute(trx);
 if(!r)throw new Problem(409,'CASH_CATEGORY_BLOCKED','Chỉ ngừng loại tùy chỉnh đang hoạt động.');await auditCash(trx,actor,'cashbook.category.disable',r.id,r);return r;
 });
}
