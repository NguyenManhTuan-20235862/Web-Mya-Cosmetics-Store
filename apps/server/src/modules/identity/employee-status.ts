import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {employeeAudit,lockEmployee} from './employee-profile.js';
import {readEmployee} from './employee-directory.js';
import {providerSubject} from './staff-accounts.js';
import type {StaffProvider} from './staff-provider.js';

type DB=Kysely<Schema>;
type Tx=Transaction<Schema>;
export const employeeStatus=z.strictObject({status:z.enum(['ACTIVE','INACTIVE']),expectedVersion:z.int().positive().max(2_147_483_647),requestId:z.uuid()});
type Input=z.infer<typeof employeeStatus>;
const stale=()=>new Problem(409,'EMPLOYEE_VERSION_CONFLICT','Hồ sơ đã thay đổi. Tải lại trước khi tiếp tục.');

async function lockAccount(trx:Tx,id:string|null) {
  return id?trx.selectFrom('users').select(['id','role','issuer','subject','active','disable_sync_pending'])
    .where('id','=',id).forUpdate().executeTakeFirst():undefined;
}

export async function changeEmployeeStatus(db:DB,provider:StaffProvider,actorId:string,id:string,input:Input) {
  const result=await db.transaction().execute(async trx=>{
    await sql`select pg_advisory_xact_lock(hashtextextended(${input.requestId},121))`.execute(trx);
    const row=await lockEmployee(trx,id);
    const user=await lockAccount(trx,row.user_id);
    if(user?.role==='ADMIN')throw new Problem(403,'OWNER_PROTECTED','Không được ngừng hoặc thay đổi trạng thái hồ sơ chủ shop.');
    const previous=await trx.selectFrom('employee_status_requests').selectAll().where('request_id','=',input.requestId).executeTakeFirst();
    const active=input.status==='ACTIVE';
    if(previous) {
      if(previous.employee_id!==id||previous.actor_id!==actorId||previous.target_active!==active||previous.expected_version!==input.expectedVersion)
        throw new Problem(409,'EMPLOYEE_REQUEST_REUSED','Yêu cầu đã dùng cho dữ liệu khác.');
      if(previous.applied_version!==row.version||row.active!==active)throw stale();
      if(active||!user?.disable_sync_pending)return readEmployee(trx,id);
    }else{
      if(row.version!==input.expectedVersion)throw stale();
      if(active&&user?.disable_sync_pending)throw new Problem(409,'STAFF_SYNC_PENDING','Cần hoàn tất đồng bộ khóa Keycloak trước khi kích hoạt lại.');
      const needsSync=!active&&!!user&&(row.active||user.active||user.disable_sync_pending);
      const change=row.active!==active;
      if(change) {
        await trx.updateTable('employees').set({active,version:row.version+1,updated_at:new Date()}).where('id','=',id).execute();
        await employeeAudit(trx,actorId,id,active?'activate':'deactivate',
          {before:{active:row.active,version:row.version},after:{active,version:row.version+1}});
      }
      await trx.insertInto('employee_status_requests').values({request_id:input.requestId,employee_id:id,actor_id:actorId,
        target_active:active,expected_version:input.expectedVersion,applied_version:row.version+Number(change)}).execute();
      if(!needsSync)return readEmployee(trx,id);
    }
    if(!user)return readEmployee(trx,id);
    await trx.updateTable('users').set({active:false,disable_sync_pending:true,password_reset_restore:false,login_not_before:new Date()}).where('id','=',user.id).execute();
    await trx.deleteFrom('sessions').where('user_id','=',user.id).execute();
    try { await provider.setEnabled(providerSubject(user.issuer,user.subject,provider),false); }
    catch {
      await employeeAudit(trx,actorId,id,'disable_sync_pending',{accountId:user.id});
      return null;
    }
    await trx.updateTable('users').set({disable_sync_pending:false,login_not_before:new Date()}).where('id','=',user.id).execute();
    await employeeAudit(trx,actorId,id,'disable_synced',{accountId:user.id});
    return readEmployee(trx,id);
  });
  if(!result)throw new Problem(503,'EMPLOYEE_DISABLE_SYNC_PENDING','Hồ sơ và phiên Store đã bị khóa. Cần thử lại đồng bộ khóa Keycloak.');
  return result;
}
