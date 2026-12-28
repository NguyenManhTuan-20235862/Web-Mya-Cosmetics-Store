import {type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {requireAdmin} from './permissions.js';
import type {StaffProvider} from './staff-provider.js';

type DB=Kysely<Schema>;
type Tx=Transaction<Schema>;
type Actor={id:string;role:'ADMIN'|'STAFF'};
type Operation='MFA_RESET'|'LOGOUT';
export const staffMfaInput=z.strictObject({required:z.boolean(),expectedVersion:z.int().positive()});
const unavailable=()=>new Problem(503,'STAFF_SECURITY_SYNC_PENDING','Phiên Store đã bị thu hồi. Chưa đồng bộ được Keycloak; hãy thử lại thao tác.');
const pending=()=>new Problem(409,'STAFF_SECURITY_SYNC_PENDING','Đang chờ đồng bộ bảo mật với Keycloak.');
const identityMismatch=()=>new Problem(409,'STAFF_IDENTITY_MISMATCH','Cần đối soát tài khoản Keycloak.');
function methods(provider:StaffProvider){
  if(!provider.mfaStatus||!provider.setMfaRequired||!provider.resetMfa||!provider.logoutEverywhere)throw new Problem(503,'STAFF_PROVIDER_UNAVAILABLE','Chưa cấu hình quản lý bảo mật Keycloak.');
  return {status:provider.mfaStatus.bind(provider),required:provider.setMfaRequired.bind(provider),reset:provider.resetMfa.bind(provider),logout:provider.logoutEverywhere.bind(provider)};
}
const view=(row:{required:boolean;version:number;sync_pending:boolean})=>({required:row.required,version:row.version,syncPending:row.sync_pending});
export async function readStaffMfaPolicy(db:DB){
  return view(await db.selectFrom('staff_mfa_policy').selectAll().executeTakeFirstOrThrow());
}
async function audit(trx:Tx,actorId:string,id:string,action:string,details:object={}){
  await trx.insertInto('audit_logs').values({actor_id:actorId,entity_id:id,action,details:JSON.stringify(details)}).execute();
}
function subject(provider:StaffProvider,row:{issuer:string;subject:string}){
  if(row.issuer!==provider.issuer||!row.subject.trim())throw identityMismatch();
  return row.subject;
}
async function lockTarget(trx:Tx,id:string){
  const row=await trx.selectFrom('users').select(['id','role','issuer','subject','active','security_sync_pending']).where('id','=',id).forUpdate().executeTakeFirst();
  if(!row||row.issuer==='urn:mya:origin-service')throw new Problem(404,'USER_ACCOUNT_NOT_FOUND','Không tìm thấy tài khoản.');
  if(row.role!=='STAFF')throw new Problem(403,'OWNER_PROTECTED','Không thay đổi bảo mật tài khoản Admin tại đây.');
  return row;
}
async function revokeLocal(trx:Tx,id:string){
  await trx.updateTable('users').set({login_not_before:new Date()}).where('id','=',id).execute();
  await trx.deleteFrom('sessions').where('user_id','=',id).execute();
}
/** Lock the global setting before provisioning a Staff account (order: policy -> user). */
export async function lockMfaProvisionPolicy(trx:Tx){
  const policy=await trx.selectFrom('staff_mfa_policy').selectAll().forShare().executeTakeFirstOrThrow();
  if(policy.sync_pending)throw pending();
  return {required:policy.required,configured:policy.version>1};
}
export async function provisionStaffMfa(provider:StaffProvider,subjectId:string,required:boolean,refresh=false){
  if(required)await methods(provider).required(subjectId,true);
  else if(refresh&&provider.setMfaRequired)await provider.setMfaRequired(subjectId,false);
}
/** Called by the ordinary OIDC callback before issuing a local Store session.
 * Native Keycloak performs password/OTP/recovery authentication; this check
 * only prevents enrollment/policy drift or partial remote synchronization from
 * admitting a Staff session. No factor or credential secret is read or stored. */
export async function enforceStaffMfaAtLogin(db:DB,provider:StaffProvider,id:string){
  const user=await db.selectFrom('users').select(['role','issuer','subject','security_sync_pending']).where('id','=',id).executeTakeFirstOrThrow();
  if(user.role!=='STAFF')return;
  const policy=await readStaffMfaPolicy(db);
  if(user.security_sync_pending||policy.syncPending)throw new Problem(403,'STAFF_SECURITY_SYNC_PENDING','Tài khoản đang chờ đồng bộ bảo mật.');
  if(!policy.required)return;
  if(!provider.nativeMfaReady)throw new Problem(503,'STAFF_PROVIDER_UNAVAILABLE','Chưa cấu hình kiểm tra native MFA Keycloak.');
  await provider.nativeMfaReady();
  const native=methods(provider),subjectId=subject(provider,user),status=await native.status(subjectId);
  if(!status.otp||!status.recovery){
    await native.required(subjectId,true);
    throw new Problem(403,'STAFF_MFA_ENROLLMENT_REQUIRED','Cần đăng nhập lại ở Keycloak để đăng ký OTP và mã khôi phục trước khi vào Store.');
  }
}
export async function changeStaffMfaPolicy(db:DB,actor:Actor,provider:StaffProvider,input:z.infer<typeof staffMfaInput>){
  requireAdmin(actor);
  const native=methods(provider);
  if(input.required){
    if(!provider.nativeMfaReady)throw new Problem(503,'STAFF_PROVIDER_UNAVAILABLE','Chưa cấu hình kiểm tra native MFA Keycloak.');
    await provider.nativeMfaReady();
    const admin=await db.selectFrom('users').select(['issuer','subject']).where('id','=',actor.id).executeTakeFirstOrThrow();
    const status=await native.status(subject(provider,admin));
    if(!status.otp||!status.recovery)throw new Problem(409,'ADMIN_MFA_RECOVERY_REQUIRED','Admin cần đăng ký OTP và lưu mã khôi phục tại Keycloak trước khi bắt buộc Staff.');
  }
  const ticket=await db.transaction().execute(async trx=>{
    const previous=await trx.selectFrom('staff_mfa_policy').selectAll().forUpdate().executeTakeFirstOrThrow();
    if(previous.version!==input.expectedVersion)throw new Problem(409,'STAFF_MFA_POLICY_CHANGED','Thiết lập bảo mật đã thay đổi. Tải lại.');
    if(previous.required===input.required&&!previous.sync_pending)return null;
    const version=previous.version+1;
    await trx.updateTable('staff_mfa_policy').set({required:input.required,version,sync_pending:true}).execute();
    const staff=await trx.selectFrom('users').select('id').where('role','=','STAFF').where('active','=',true).where('issuer','<>','urn:mya:origin-service').orderBy('id').forUpdate().execute();
    for(const row of staff)await revokeLocal(trx,row.id);
    await audit(trx,actor.id,actor.id,'security.staff_mfa_policy_started',{before:{required:previous.required},after:{required:input.required},version});
    return version;
  });
  if(ticket===null)return readStaffMfaPolicy(db);
  const result=await db.transaction().execute(async trx=>{
    const policy=await trx.selectFrom('staff_mfa_policy').selectAll().forUpdate().executeTakeFirstOrThrow();
    if(policy.version!==ticket)throw pending();
    const staff=await trx.selectFrom('users').select(['id','issuer','subject']).where('role','=','STAFF').where('active','=',true).where('issuer','<>','urn:mya:origin-service').orderBy('id').forUpdate().execute();
    try{
      // Inactive accounts cannot log in; native actions for them are refreshed on reactivation.
      for(const row of staff){const id=subject(provider,row);await native.required(id,policy.required);await native.logout(id);}
    }catch{
      await audit(trx,actor.id,actor.id,'security.staff_mfa_policy_sync_failed',{version:ticket});return null;
    }
    const saved=await trx.updateTable('staff_mfa_policy').set({sync_pending:false}).returningAll().executeTakeFirstOrThrow();
    await audit(trx,actor.id,actor.id,'security.staff_mfa_policy_synced',{required:saved.required,version:ticket});
    return view(saved);
  });
  if(!result)throw unavailable();
  return result;
}
export async function staffSecurityStatus(db:DB,actor:Actor,provider:StaffProvider,id:string){
  requireAdmin(actor);
  const user=await db.selectFrom('users').select(['role','issuer','subject','security_sync_pending']).where('id','=',id).where('role','=','STAFF').where('issuer','<>','urn:mya:origin-service').executeTakeFirst();
  if(!user)throw new Problem(404,'USER_ACCOUNT_NOT_FOUND','Không tìm thấy tài khoản.');
  return {...await methods(provider).status(subject(provider,user)),syncPending:user.security_sync_pending};
}
export async function revokeStaffSecurity(db:DB,actor:Actor,provider:StaffProvider,id:string,operation:Operation){
  requireAdmin(actor);
  const native=methods(provider);
  // First commit: fail closed even if external reset/logout times out or Store crashes.
  await db.transaction().execute(async trx=>{
    const row=await lockTarget(trx,id);subject(provider,row);
    if(row.security_sync_pending&&row.security_sync_pending!==operation)throw pending();
    await trx.updateTable('users').set({security_sync_pending:operation}).where('id','=',id).execute();
    await revokeLocal(trx,id);
    await audit(trx,actor.id,id,'security.staff_operation_started',{operation});
  });
  const result=await db.transaction().execute(async trx=>{
    const row=await lockTarget(trx,id);
    if(row.security_sync_pending!==operation)throw pending();
    try{
      const subjectId=subject(provider,row);
      if(operation==='MFA_RESET')await native.reset(subjectId);
      else await native.logout(subjectId);
    }catch{await audit(trx,actor.id,id,'security.staff_operation_sync_failed',{operation});return null;}
    await trx.updateTable('users').set({security_sync_pending:null,login_not_before:new Date()}).where('id','=',id).execute();
    await audit(trx,actor.id,id,'security.staff_operation_synced',{operation});
    return {synced:true};
  });
  if(!result)throw unavailable();
  return result;
}
