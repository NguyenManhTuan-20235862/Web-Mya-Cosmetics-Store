import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {auditCash,cashId,cashOperation,type CashTrx} from './operations.js';

export const capitalCategory=(categoryId:string|null)=>categoryId==='CAPITAL_IN'||categoryId==='CAPITAL_OUT';
export const accountedExpr=sql`coalesce(accounting.accounted,false)`;
export const accountingJoin=sql`left join cashbook_voucher_accounting accounting on accounting.voucher_id=e.id`;
export const accountingAllowedExpr=sql`e.entry_kind is not distinct from 'MANUAL' and e.category_id is distinct from 'CAPITAL_IN' and e.category_id is distinct from 'CAPITAL_OUT'`;
export const accountingVersionExpr=sql`coalesce(accounting.version,0)`;
export const accountingInput=z.strictObject({requestId:cashId,expectedVersion:z.int().min(0).max(2147483646),accounted:z.boolean()});

export async function initializeAccounting(trx:CashTrx,id:string,categoryId:string,defaultValue:boolean,choice:boolean|undefined){
 if(capitalCategory(categoryId)&&choice===true)throw new Problem(422,'CASH_ACCOUNTING_BLOCKED','Bổ sung/rút vốn không tính vào kết quả kinh doanh.');
 const accounted=capitalCategory(categoryId)?false:choice??defaultValue;
 await sql`insert into cashbook_voucher_accounting(voucher_id,accounted) values(${id},${accounted})`.execute(trx);
 return accounted;
}
export function updateAccounting(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof accountingInput>){
 return cashOperation(db,actor,'voucher.accounting',input.requestId,{id,...input},async trx=>{
  // The same source lock serializes voiding and metadata editing; never modify the cash entry.
  const {rows:[entry]}=await sql<{kind:string;categoryId:string|null}>`select entry_kind as kind,category_id as "categoryId" from cashbook_cash_entries where id=${id} for update`.execute(trx);
  if(!entry)throw new Problem(404,'CASH_VOUCHER_NOT_FOUND','Không tìm thấy phiếu.');
  const cancelled=(await sql`select 1 from cashbook_cash_entries where reverses_id=${id}`.execute(trx)).rows.length>0;
  if(entry.kind!=='MANUAL'||capitalCategory(entry.categoryId)||cancelled)throw new Problem(409,'CASH_ACCOUNTING_BLOCKED','Chỉ sửa hạch toán phiếu tay còn hiệu lực, không phải bổ sung/rút vốn.');
  const {rows:[before]}=await sql<{accounted:boolean;version:number}>`select accounted,version from cashbook_voucher_accounting where voucher_id=${id}`.execute(trx);
  const previous=before??{accounted:false,version:0};
  if(previous.version!==input.expectedVersion)throw new Problem(409,'CASH_ACCOUNTING_CHANGED','Phiếu đã thay đổi. Hãy tải lại.');
  if(previous.accounted===input.accounted)return {id,...previous};
  const {rows:[after]}=await sql<{accounted:boolean;version:number}>`insert into cashbook_voucher_accounting(voucher_id,accounted)
    values(${id},${input.accounted})
    on conflict(voucher_id) do update set accounted=excluded.accounted,version=cashbook_voucher_accounting.version+1 returning accounted,version`.execute(trx);
  await auditCash(trx,actor,'cashbook.voucher.accounting',id,{before:previous,after});
  return {id,...after!};
 });
}
