import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {hasProvince,provinceCodeInput,wardBelongsTo,wardCodeInput} from '../administrative-areas/catalog.js';
import {cashId,cashOperation,cashText,cashVersion,auditCash,type CashTrx} from './operations.js';

const name=cashText(150).min(1).refine(v=>!/[\p{Cc}\p{Cf}]/u.test(v));
const fields=z.strictObject({name,phone:cashText(30).default(''),address:cashText(400).default(''),
 provinceCode:provinceCodeInput.nullable().default(null),wardCode:wardCodeInput.nullable().default(null),note:cashText(500).default('')});
const validArea=(v:z.infer<typeof fields>)=>(!v.provinceCode||hasProvince(v.provinceCode))&&(!v.wardCode||!!v.provinceCode&&wardBelongsTo(v.wardCode,v.provinceCode));
export const otherPartyInput=fields.extend({requestId:cashId}).refine(validArea,{path:['wardCode']});
export const renameOtherPartyInput=z.strictObject({requestId:cashId,expectedVersion:cashVersion,name});
export const otherPartyQuery=z.strictObject({q:cashText(150).default('')});
type Row={id:string;name:string;phone:string;address:string;provinceCode:string|null;wardCode:string|null;note:string;version:number};
const columns=sql`id,name,phone,address,province_code as "provinceCode",ward_code as "wardCode",note,version`;
const fold=(value:unknown)=>sql`lower(translate(normalize(${value}::text,NFD),${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'},'Dd'))`;
export async function searchOtherParties(db:Kysely<Schema>,q:string){
 const {rows}=await sql<Row>`select ${columns} from cashbook_other_parties
 where strpos(${fold(sql`concat_ws(' ',name,phone,id)`)},${fold(q)})>0
 order by name,id limit 50`.execute(db);
 return {items:rows};
}
export function createOtherParty(db:Kysely<Schema>,actor:string,input:z.infer<typeof otherPartyInput>){
 return cashOperation(db,actor,'other_party.create',input.requestId,input,async trx=>{
  const {rows:[row]}=await sql<Row>`insert into cashbook_other_parties(name,phone,address,province_code,ward_code,note,created_by)
   values(${input.name},${input.phone},${input.address},${input.provinceCode},${input.wardCode},${input.note},${actor}) returning ${columns}`.execute(trx);
  await auditCash(trx,actor,'cashbook.other_party.create',row!.id,{name:row!.name,version:row!.version});
  return row!;
 });
}
export function renameOtherParty(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof renameOtherPartyInput>){
 return cashOperation(db,actor,'other_party.rename',input.requestId,{id,...input},async trx=>{
  const {rows:[before]}=await sql<Row>`select ${columns} from cashbook_other_parties where id=${id} for update`.execute(trx);
  if(!before)throw new Problem(404,'CASH_OTHER_PARTY_NOT_FOUND','Không tìm thấy người nộp/nhận.');
  if(before.version!==input.expectedVersion)throw new Problem(409,'CASH_OTHER_PARTY_CHANGED','Danh bạ đã thay đổi. Hãy tải lại.');
  const {rows:[after]}=await sql<Row>`update cashbook_other_parties set name=${input.name},version=version+1 where id=${id} returning ${columns}`.execute(trx);
  await auditCash(trx,actor,'cashbook.other_party.rename',id,{before:{name:before.name,version:before.version},after:{name:after!.name,version:after!.version}});
  return after!;
 });
}
export async function resolveOtherParty(trx:CashTrx,id:string){
 const {rows:[row]}=await sql<{name:string}>`select name from cashbook_other_parties where id=${id} for share`.execute(trx);
 if(!row)throw new Problem(404,'CASH_OTHER_PARTY_NOT_FOUND','Không tìm thấy người nộp/nhận.');
 return row.name;
}
