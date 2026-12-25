import {deliveryFinancialProof,recordDeliveryFinancialReturn} from './financial-returns.js';
import {salesRefundForQuantity} from '../../platform/sales-pricing.js';
import {randomUUID} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {postStock,withStockTransaction} from '../inventory/post.js';
import {confirmation,digest,requestLock,textValue,uuid,version,vnd} from './create.js';
import {appendEvent,checkVersion,existingEvent,lockShipment} from './workflow.js';

const unique=<T>(values:T[])=>new Set(values).size===values.length;
const cap=999_999_999_999_999_999n;
const quantity=z.number().int().min(0).max(2147483647);
export const returnInput=z.strictObject({requestId:uuid,expectedVersion:version,confirmed:confirmation,
  lines:z.array(z.strictObject({id:uuid,good:quantity,reason:textValue(300).optional()})).min(1).max(100)
    .refine(rows=>unique(rows.map(r=>r.id)))});
export const codInput=z.strictObject({requestId:uuid,accountId:uuid,confirmed:confirmation,reference:textValue(100),
  rows:z.array(z.strictObject({shipmentId:uuid,expectedVersion:version,netVnd:vnd,feeVnd:vnd})).min(1).max(50)
    .refine(rows=>unique(rows.map(r=>r.shipmentId)))});
type ReturnLine={id:string;productId:string;quantity:number;factor:number;unitPriceVnd:string;netVnd:string;movementId:string};

export async function receiveReturn(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof returnInput>,owner?:string) {
  return withStockTransaction(db,async trx=>{
    const s=await lockShipment(trx,id,false,owner);
    const lines=[...input.lines].sort((a,b)=>a.id.localeCompare(b.id));
    const hash=digest(['return',input.expectedVersion,lines.map(l=>[l.id,l.good,l.reason??null])]);
    const replay=await existingEvent(trx,id,actor,input.requestId,hash);
    if(replay)return replay;
    checkVersion(s,input.expectedVersion);
    if(s.state!=='RETURNING'||!s.pickedUpAt||s.status!=='PROCESSING') {
      throw new Problem(409,'DELIVERY_RETURN_BLOCKED','Chỉ xác nhận thực nhận khi vận đơn đang chuyển hoàn.');
    }
    const {rows}=await sql<ReturnLine>`select l.id,l.product_id as "productId",l.quantity,l.factor,
      l.unit_price_vnd::text as "unitPriceVnd",coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)::text as "netVnd",m.id as "movementId" from delivery_invoice_lines l
      join stock_movements m on m.document_type='SHIPMENT' and m.kind='PICKUP' and m.document_id=${id}
        and m.line_id=l.id and m.product_id=l.product_id and m.warehouse_id=${s.warehouseId} and m.delta=-l.quantity_base
      where l.invoice_id=${s.invoiceId} order by l.id`.execute(trx);
    const count=await sql<{n:number}>`select count(*)::int as n from delivery_invoice_lines where invoice_id=${s.invoiceId}`.execute(trx);
    if(rows.length!==lines.length||rows.length!==count.rows[0]?.n)throw new Problem(422,'DELIVERY_RETURN_SOURCE','Cần đủ dòng đã xuất hợp lệ.');
    const byId=new Map(rows.map(r=>[r.id,r]));
    const result=lines.map(line=>{
      const src=byId.get(line.id);
      if(!src||line.good>src.quantity||((line.good<src.quantity)!==Boolean(line.reason))) {
        throw new Problem(422,'DELIVERY_RETURN_QUANTITY','Kiểm tra lượng nhận tốt và lý do chênh lệch từng dòng.');
      }
      return {line,src,gap:src.quantity-line.good};
    });
    if((await sql`select 1 from delivery_cod_allocations where shipment_id=${id} limit 1`.execute(trx)).rows.length) {
      throw new Problem(409,'DELIVERY_RETURN_COD_POSTED','Vận đơn đã thu tiền; không tự hoàn hoặc đảo COD.');
    }
    const reduction=result.reduce((sum,{line,src})=>sum+(line.good===0?0n:BigInt(salesRefundForQuantity({quantity:src.quantity,netVnd:src.netVnd},0,line.good))),0n);
    const proof=await deliveryFinancialProof(trx,id);
    const offset=reduction<proof.debt?reduction:proof.debt;
    const at=new Date();
    const eligible=result.filter(r=>r.line.good>0);
    if(eligible.length)await postStock(trx,{kind:'DELIVERY_RETURN',documentId:id,warehouseId:s.warehouseId,postedAt:at},
      eligible.map(({line,src})=>({lineId:line.id,productId:src.productId,quantityBase:line.good*src.factor,sourceMovementId:src.movementId})));
    await sql`insert into shipment_returns(shipment_id,received_at,actor_id,cod_reduction_vnd)
      values(${id},${at},${actor},${String(offset)})`.execute(trx);
    for(const {line,src,gap} of result)await sql`insert into shipment_return_items(shipment_id,invoice_line_id,good_quantity,gap_quantity,gap_reason,source_movement_id)
      values(${id},${line.id},${line.good},${gap},${line.reason??null},${src.movementId})`.execute(trx);
    if(eligible.length)await recordDeliveryFinancialReturn(trx,s,actor,{id:randomUUID(),at,kind:'CARRIER_RETURN',requestId:input.requestId,hash,reason:'Nhận hàng chuyển hoàn'},
      eligible.map(({line,src})=>({id:randomUUID(),invoiceLineId:line.id,quantity:line.good,quantityBase:line.good*src.factor,movementId:src.movementId,netVnd:salesRefundForQuantity({quantity:src.quantity,netVnd:src.netVnd},0,line.good)})),reduction,proof.debt);
    return appendEvent(trx,s,actor,input.requestId,hash,'RETURNED',null,at);
  });
}

export async function settleCod(db:Kysely<Schema>,actor:string,input:z.infer<typeof codInput>) {
  const rows=[...input.rows].sort((a,b)=>a.shipmentId.localeCompare(b.shipmentId));
  const ref=input.reference.normalize('NFC').toUpperCase();
  const hash=digest([input.accountId,ref,rows.map(r=>[r.shipmentId,r.expectedVersion,r.netVnd,r.feeVnd])]);
  return db.transaction().execute(async trx=>{
    await requestLock(trx,'cod',actor,input.requestId);
    const {rows:[previous]}=await sql<{id:string;hash:string}>`select id,input_hash as hash from delivery_cod_batches
      where actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
    if(previous) {
      if(previous.hash!==hash)throw new Problem(409,'DELIVERY_REPLAY_MISMATCH','Mã yêu cầu đã ghi nội dung khác.');
      return {id:previous.id};
    }
    const claims=[];
    for(const r of rows) {
      const s=await lockShipment(trx,r.shipmentId);
      checkVersion(s,r.expectedVersion);
      if(s.state!=='DELIVERED'||s.status!=='COMPLETED')throw new Problem(409,'COD_SHIPMENT_INELIGIBLE','Chỉ thu COD trên vận đơn giao thành công.');
      const gross=BigInt(r.netVnd)+BigInt(r.feeVnd);
      const {rows:[total]}=await sql<{n:string}>`select coalesce(sum(gross_vnd),0)::text as n from delivery_cod_allocations
        where shipment_id=${s.id}`.execute(trx);
      if(gross<=0n||gross>cap||gross>BigInt(s.codVnd)-BigInt(total!.n)) {
        throw new Problem(422,'COD_AMOUNT_OUT_OF_RANGE','Khoản xác nhận phải dương và không vượt số còn phải thu.');
      }
      claims.push({r,s,gross});
    }
    const {rows:[fund]}=await sql<{name:string}>`select name from cashbook_cash_accounts where id=${input.accountId} and active for update`.execute(trx);
    if(!fund)throw new Problem(409,'COD_ACCOUNT_UNAVAILABLE','Tài khoản nhận không còn hoạt động.');
    const batch=randomUUID(),at=new Date();
    const inserted=await sql`insert into delivery_cod_batches(id,actor_id,request_id,input_hash,account_id,reference,posted_at)
      values(${batch},${actor},${input.requestId},${hash},${input.accountId},${ref},${at})
      on conflict(account_id,reference) do nothing returning id`.execute(trx);
    if(!inserted.rows.length)throw new Problem(409,'COD_REFERENCE_EXISTS','Tham chiếu đối soát đã ghi vào tài khoản này.');
    // Allocate PT then PC per batch to keep counter lock order deterministic.
    const allocated=[];
    for(const {r,s,gross} of claims) {
      const id=randomUUID();
      await sql`insert into delivery_cod_allocations(id,batch_id,shipment_id,account_id,net_vnd,fee_vnd,gross_vnd)
        values(${id},${batch},${s.id},${input.accountId},${r.netVnd},${r.feeVnd},${String(gross)})`.execute(trx);
      allocated.push({id,gross,fee:BigInt(r.feeVnd)});
    }
    async function leg(id:string,amount:bigint,receive:boolean) {
      const code=await nextDocumentCode(trx,receive?'PT':'PC');
      await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,delivery_cod_id)
        values(${input.accountId},${code},${String(amount)},${actor},${at},${receive?'DELIVERY_COD':'DELIVERY_COD_FEE'},
          ${fund!.name},${receive?'Xác nhận COD thực nhận':'Phí hãng đã trừ khi đối soát COD'},${id})`.execute(trx);
    }
    for(const x of allocated)await leg(x.id,x.gross,true);
    for(const x of allocated)if(x.fee>0n)await leg(x.id,-x.fee,false);
    await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:batch,action:'delivery.cod_settled',
      details:JSON.stringify({reference:ref,accountId:input.accountId,shipmentIds:rows.map(r=>r.shipmentId)})}).execute();
    return {id:batch};
  });
}
