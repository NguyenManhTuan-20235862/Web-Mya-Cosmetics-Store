import {randomUUID} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {uuid,version,vnd,textValue,confirmation,digest,requestLock} from './create.js';
import {lockShipment,checkVersion} from './workflow.js';
import {deliveryFinancialProof} from './financial-returns.js';
export const carrierShortfallInput=z.strictObject({requestId:uuid,expectedVersion:version,amountVnd:vnd,reason:textValue(500),confirmed:confirmation});
export function recordCarrierShortfall(db:Kysely<Schema>,actor:string,shipmentId:string,input:z.infer<typeof carrierShortfallInput>){
 return db.transaction().execute(async trx=>{
   const hash=digest([shipmentId,input.expectedVersion,input.amountVnd,input.reason,input.confirmed]);
   await requestLock(trx,'carrier-shortfall',actor,input.requestId);
   const {rows:[old]}=await sql<{id:string;hash:string;amountVnd:string}>`select id,input_hash as hash,amount_vnd::text as "amountVnd" from delivery_carrier_shortfalls where actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
   if(old){if(old.hash!==hash)throw new Problem(409,'DELIVERY_REPLAY_MISMATCH','Mã yêu cầu đã ghi nội dung khác.');return {id:old.id,amountVnd:old.amountVnd};}
   const s=await lockShipment(trx,shipmentId);checkVersion(s,input.expectedVersion);
   if(s.state!=='DELIVERED'||s.status!=='COMPLETED')throw new Problem(409,'CARRIER_SHORTFALL_BLOCKED','Chỉ đối soát nợ hãng trên vận đơn giao thành công.');
   const proof=await deliveryFinancialProof(trx,shipmentId);
   if(BigInt(proof.invoice.carrierShortfall)>0n||proof.debt<=0n||String(proof.debt)!==input.amountVnd)throw new Problem(409,'CARRIER_SHORTFALL_CHANGED','Khoản COD thiếu đã thay đổi hoặc đã được ghi nợ hãng.');
   const id=randomUUID(),at=new Date();
   await sql`insert into delivery_carrier_shortfalls(id,shipment_id,actor_id,request_id,input_hash,amount_vnd,prior_cod_ids,posted_at,reason)
    values(${id},${shipmentId},${actor},${input.requestId},${hash},${input.amountVnd},array(select a.id from delivery_cod_allocations a where a.shipment_id=${shipmentId} order by a.id),${at},${input.reason})`.execute(trx);
   await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'delivery.carrier_shortfall.recorded',details:JSON.stringify({shipmentId,amountVnd:input.amountVnd,reason:input.reason})}).execute();
   return {id,amountVnd:input.amountVnd};
 });
}
