import { z } from 'zod';
import {type Kysely,sql} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';

const date=z.iso.date();
export const periodLockPatch=z.object({enabled:z.boolean(),lockDate:date.nullable(),expectedVersion:z.number().int().positive(),reason:z.string().trim().max(500).optional()}).strict();
export type LockPatch=z.infer<typeof periodLockPatch>;
const fields=['enabled','version',sql<string|null>`lock_date::text`.as('lockDate')] as const;
export async function readPeriodLock(db:Kysely<Schema>){
 return db.selectFrom('period_lock_settings').select(fields).where('id','=',true).executeTakeFirstOrThrow();
}
export function needsLockReauth(old:Awaited<ReturnType<typeof readPeriodLock>>,next:LockPatch){
 return old.enabled&&(!next.enabled||!!old.lockDate&&!!next.lockDate&&next.lockDate<old.lockDate);
}
export function vietnamToday(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=(kind:string)=>parts.find(p=>p.type===kind)?.value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
export async function updatePeriodLock(db:Kysely<Schema>,actorId:string,input:LockPatch,confirm:()=>Promise<void>){
 if((input.enabled&&!input.lockDate)||(input.lockDate&&input.lockDate>vietnamToday()))throw new Problem(422,'INVALID_LOCK_DATE','Chọn ngày khóa không vượt quá hôm nay.');
 // Exclusive row lock serializes with guard triggers taking FOR SHARE.
 return db.transaction().execute(async tx=>{
  const old=await tx.selectFrom('period_lock_settings').select(fields).where('id','=',true).forUpdate().executeTakeFirstOrThrow();
  if(old.version!==input.expectedVersion)throw new Problem(409,'PERIOD_LOCK_STALE','Thiết lập đã thay đổi. Tải lại trước khi lưu.');
  const confirmation=needsLockReauth(old,input);
  if(confirmation){
   if(!input.reason)throw new Problem(422,'LOCK_REASON_REQUIRED','Nhập lý do tắt hoặc lùi ngày khóa.');
   await confirm();
  }
  if(old.version===input.expectedVersion&&old.lockDate===input.lockDate&&old.enabled===input.enabled)return old;
  const next=await tx.updateTable('period_lock_settings').set({enabled:input.enabled,lock_date:input.lockDate,version:old.version+1}).where('id','=',true).returning(fields).executeTakeFirstOrThrow();
  await tx.insertInto('audit_logs').values({actor_id:actorId,entity_id:'00000000-0000-4000-8000-000000000178',action:'security.period_lock_changed',details:JSON.stringify({before:old,after:next,reason:confirmation?input.reason:null})}).execute();
  return next;
 });
}
