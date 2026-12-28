import {sql,type Kysely} from 'kysely';
import type {FastifyRequest} from 'fastify';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import type {Auth} from './session.js';
import {fetchExportEvents,nextExportRate,type ExportEventEnv} from './export-events.js';

export const exportPurposes=new Set([
 'export:POST:/api/v1/bookings/export','export:POST:/api/v1/cashbook/vouchers/export',
 'export:POST:/api/v1/product-catalog/export','export:POST:/api/v1/customers/export',
 'export:POST:/api/v1/delivery/overview/export','export:POST:/api/v1/shipments/export',
 'export:POST:/api/v1/products/:id/stock-ledger/export','export:POST:/api/v1/purchase-returns/export',
 'export:POST:/api/v1/purchase-receipts/export','export:POST:/api/v1/reports/snapshots/:id/export',
 'export:POST:/api/v1/sales-returns/export','export:POST:/api/v1/invoices/export',
 'export:POST:/api/v1/stocktakes/export','export:POST:/api/v1/stocktakes/:id/export',
 'export:POST:/api/v1/suppliers/export','export:GET:/api/v1/purchase-return-sources/:id/template',
]);
type Setting={enabled:boolean;version:number;enabled_at:Date|null};
async function setting(db:Kysely<Schema>,lock?:'update'|'share'){
 const result=await sql<Setting>`select enabled,version,enabled_at from export_security where singleton=true ${lock==='update'?sql`for update`:lock==='share'?sql`for share`:sql``}`.execute(db);
 const row=result.rows[0];if(!row)throw new Problem(503,'EXPORT_SECURITY_UNAVAILABLE','Không đọc được chính sách xuất file.');
 return row;
}
export async function readExportSecurity(db:Kysely<Schema>){
 const {enabled,version}=await setting(db);return {enabled,version};
}
export const exportSecurityInput=z.strictObject({enabled:z.boolean(),expectedVersion:z.number().int().positive()});
async function identity(db:Kysely<Schema>,actorId:string){
 const actor=await db.selectFrom('users').select(['subject','issuer']).where('id','=',actorId).executeTakeFirst();
 if(!actor)throw new Problem(403,'FORBIDDEN','Không có quyền xuất file.');
 return actor;
}
export async function updateExportSecurity(db:Kysely<Schema>,env:ExportEventEnv,actorId:string,input:z.infer<typeof exportSecurityInput>){
 if(input.enabled){
  const actor=await identity(db,actorId);
  if(actor.issuer!==env.OIDC_ISSUER)throw new Problem(503,'EXPORT_EVENTS_UNAVAILABLE','Tài khoản chưa được liên kết với Keycloak cấu hình.');
  await fetchExportEvents(env,actor.subject,Date.now());
 }
 return db.transaction().execute(async trx=>{
  const old=await setting(trx,'update');
  if(old.version!==input.expectedVersion)throw new Problem(409,'EXPORT_SECURITY_CHANGED','Thiết lập đã thay đổi. Tải lại trước khi lưu.');
  if(old.enabled===input.enabled)return {enabled:old.enabled,version:old.version};
  const next={enabled:input.enabled,version:old.version+1};
  await sql`update export_security set enabled=${next.enabled},version=${next.version},enabled_at=${next.enabled?new Date():null} where singleton=true`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actorId,entity_id:actorId,action:'settings.export_security',details:JSON.stringify({before:{enabled:old.enabled,version:old.version},after:next})}).execute();
  return next;
 });
}
export async function checkExportRate(db:Kysely<Schema>,env:ExportEventEnv,actorId:string){
 const locked=await db.transaction().execute(async trx=>{
  // Serialize security policy changes and cursor folding, including concurrent challenges.
  const policy=await setting(trx,'share');
  if(!policy.enabled)return null;
  await sql`select pg_advisory_xact_lock(hashtextextended(${'export-rate:'+actorId},0))`.execute(trx);
  const actor=await identity(trx,actorId);
  if(actor.issuer!==env.OIDC_ISSUER||!policy.enabled_at)throw new Problem(503,'EXPORT_EVENTS_UNAVAILABLE','Không xác minh được tài khoản Keycloak.');
  const min=policy.enabled_at.getTime();
  const row=(await sql<{settings_version:number;last_time:string;last_ids:string[];failures:number;locked_until:Date|null}>`select settings_version,last_time,last_ids,failures,locked_until from export_security_activity where actor_id=${actorId}`.execute(trx)).rows[0];
  const previous=row?.settings_version===policy.version?{lastTime:Number(row.last_time),lastIds:row.last_ids,failures:row.failures,lockedUntil:row.locked_until?.getTime()??null}:{lastTime:min,lastIds:[],failures:0,lockedUntil:null};
  if(previous.lockedUntil!==null&&previous.lockedUntil>Date.now())return previous.lockedUntil;
  const events=await fetchExportEvents(env,actor.subject,previous.lastTime);
  const state=nextExportRate(previous,events,Date.now());
  await sql`insert into export_security_activity(actor_id,settings_version,last_time,last_ids,failures,locked_until)
   values(${actorId},${policy.version},${state.lastTime},${state.lastIds},${state.failures},${state.lockedUntil===null?null:new Date(state.lockedUntil)})
   on conflict(actor_id) do update set settings_version=excluded.settings_version,last_time=excluded.last_time,last_ids=excluded.last_ids,
    failures=excluded.failures,locked_until=excluded.locked_until`.execute(trx);
  if(state.lockedUntil!==null&&state.lockedUntil>Date.now()&&state.lockedUntil!==previous.lockedUntil)
   await trx.insertInto('audit_logs').values({actor_id:actorId,entity_id:actorId,action:'security.export_locked',
    details:JSON.stringify({lockedUntil:new Date(state.lockedUntil).toISOString()})}).execute();
  return state.lockedUntil;
 });
 if(locked!==null&&locked>Date.now())throw new Problem(429,'EXPORT_REAUTH_LOCKED','Đã sai mật khẩu 5 lần. Xuất file tạm khóa 15 phút, đến '+new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}).format(new Date(locked))+'.');
}
export async function requireExportReauth(db:Kysely<Schema>,auth:Auth,req:FastifyRequest){
 const policy=await readExportSecurity(db);
 if(!policy.enabled)return;
 const purpose='export:'+req.method+':'+req.routeOptions.url;
 if(!exportPurposes.has(purpose))throw new Problem(503,'EXPORT_SECURITY_ROUTE','Không xác minh được thao tác xuất file.');
 await auth.consumeReauth(req,purpose);
}

