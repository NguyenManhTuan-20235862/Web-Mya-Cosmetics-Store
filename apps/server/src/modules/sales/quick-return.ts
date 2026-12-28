import {randomUUID} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {withStockTransaction,postStock} from '../inventory/post.js';
import {lockCashFunds,assertCanSpend} from '../cashbook/workflow.js';
import {returnDigest,lockReturnRequest,returnConflict} from './return-post.js';
const uuid=z.uuid().toLowerCase(),quantity=z.number().int().min(1).max(2147483647),vnd=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
export const quickReturnInput=z.strictObject({
  requestId:uuid,warehouseId:uuid,accountId:uuid,reason:z.string().trim().min(1).max(500),confirmed:z.literal(true),expectedValueVnd:vnd,
  lines:z.array(z.strictObject({productId:uuid,unitId:uuid,quantity,expectedFactor:quantity,unitRefundVnd:vnd,sellable:z.boolean()})).min(1).max(100)
    .refine(rows=>new Set(rows.map(x=>x.productId+'/'+x.unitId)).size===rows.length)
});
type Input=z.infer<typeof quickReturnInput>;
type Result={id:string;code:string;returnValueVnd:string;voucherId:string|null};
export function receiveQuickReturn(db:Kysely<Schema>,actor:string,input:Input){
  const items=[...input.lines].sort((a,b)=>(a.productId+'/'+a.unitId).localeCompare(b.productId+'/'+b.unitId));
  const digest=returnDigest({...input,lines:items});
  return withStockTransaction(db,async trx=>{
    await lockReturnRequest(trx,'quick-return',actor,input.requestId);
    const {rows:[old]}=await sql<Result&{hash:string}>`select r.id,r.code,r.return_value_vnd::text "returnValueVnd",r.input_hash hash,v.id "voucherId"
      from quick_sales_returns r left join cashbook_cash_entries v on v.quick_return_id=r.id where actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
    if(old){if(old.hash!==digest)returnConflict();return {id:old.id,code:old.code,returnValueVnd:old.returnValueVnd,voucherId:old.voucherId};}
    const {rows:[warehouse]}=await sql`select id from warehouses where id=${input.warehouseId} and active for share`.execute(trx);
    if(!warehouse)throw new Problem(409,'QUICK_RETURN_WAREHOUSE','Kho không hoạt động.');
    const amount=items.reduce((sum,l)=>sum+BigInt(l.quantity)*BigInt(l.unitRefundVnd),0n);
    if(String(amount)!==input.expectedValueVnd)throw new Problem(409,'QUICK_RETURN_VALUE_CHANGED','Giá trị trả nhanh đã thay đổi.');
    const fund=(await lockCashFunds(trx,[input.accountId])).get(input.accountId)!;await assertCanSpend(trx,fund.id,amount);
    const {rows:skus}=await sql<{productId:string;sku:string;name:string;unitId:string;unitName:string;factor:number}>`select p.id "productId",p.sku,p.name,u.id "unitId",u.name "unitName",pu.factor
      from products p join product_units pu on pu.product_id=p.id join units u on u.id=pu.unit_id where p.id=any(${items.map(x=>x.productId)}::uuid[]) and pu.active
      order by p.id,u.id for update of p,pu`.execute(trx);
    const lines=items.map(item=>{
      const src=skus.find(s=>s.productId===item.productId&&s.unitId===item.unitId);
      if(!src||src.factor!==item.expectedFactor)throw new Problem(409,'QUICK_RETURN_UNIT_CHANGED','Hàng hoặc đơn vị không phù hợp.');
      const base=BigInt(src.factor)*BigInt(item.quantity);
      if(base>2147483647n)throw new Problem(422,'QUICK_RETURN_QUANTITY','Số lượng quy đổi vượt giới hạn.');
      return {...item,...src,lineId:randomUUID(),quantityBase:Number(base),netVnd:String(BigInt(item.unitRefundVnd)*BigInt(item.quantity))};
    });
    const id=randomUUID(),code=await nextDocumentCode(trx,'TH'),at=new Date();
    await sql`insert into quick_sales_returns(id,code,warehouse_id,actor_id,request_id,input_hash,reason,posted_at,return_value_vnd)
      values(${id},${code},${input.warehouseId},${actor},${input.requestId},${digest},${input.reason},${at},${String(amount)})`.execute(trx);
    for(const l of lines)await sql`insert into quick_sales_return_lines(id,return_id,product_id,unit_id,sku,name,unit_name,factor,quantity,quantity_base,unit_refund_vnd,net_vnd,sellable)
      values(${l.lineId},${id},${l.productId},${l.unitId},${l.sku},${l.name},${l.unitName},${l.factor},${l.quantity},${l.quantityBase},${l.unitRefundVnd},${l.netVnd},${l.sellable})`.execute(trx);
    const accepted=lines.filter(l=>l.sellable);
    if(accepted.length)await postStock(trx,{kind:'QUICK_RETURN',warehouseId:input.warehouseId,documentId:id,postedAt:at},accepted);
    let voucherId:string|null=null;
    if(amount>0n){
      voucherId=randomUUID();const cashCode=await nextDocumentCode(trx,'PC');
      await sql`insert into cashbook_cash_entries(id,account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,quick_return_id)
        values(${voucherId},${fund.id},${cashCode},${String(-amount)},${actor},${at},'QUICK_RETURN',${fund.name},${input.reason},${id})`.execute(trx);
    }
    await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'sales_return.quick_completed',details:JSON.stringify({code,amount:String(amount),voucherId,lines:lines.length,damaged:lines.filter(x=>!x.sellable).length})}).execute();
    return {id,code,returnValueVnd:String(amount),voucherId};
  });
}
