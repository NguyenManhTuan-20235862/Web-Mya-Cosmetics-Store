import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { requireAdmin, type Access } from './permissions.js';
import type { StaffProvider } from './staff-provider.js';
import { readUserAccount } from './user-directory.js';
import { addEmployeeRecord,employeeAudit } from './employee-profile.js';

type Actor = Access & { id: string };
type DB = Kysely<Schema>;
type Tx = Transaction<Schema>;
const displayName = z.string().trim().min(1).max(100);
const password = z.string().min(15).max(128);
const phone = z.string().trim().regex(/^[+0-9(). -]{7,20}$/u).refine(value => value.replace(/\D/g, '').length >= 7).nullable();
const email = z.string().trim().max(254).email().nullable();
export const staffPasswordInput = z.strictObject({ password });
export const staffActiveInput = z.strictObject({ active: z.boolean() });
export const staffEditInput = z.strictObject({ displayName, phone, email });
export const staffCreateInput = z.strictObject({
  username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,64}$/u).toLowerCase(), password,
  employeeId: z.uuid().optional(), displayName: displayName.optional(),
  phone: phone.optional(), email: email.optional(),
}).refine(row => !!row.employeeId !== !!row.displayName, 'Chọn một nhân viên hoặc nhập tên nhân viên mới.');

export function listAvailableEmployees(db: DB, actor: Actor) {
  requireAdmin(actor);
  return db.selectFrom('employees').select(['id', 'display_name as displayName','code'])
    .where('active', '=', true).where('user_id', 'is', null).orderBy('display_name').orderBy('id').execute();
}

async function audit(trx: Tx, actor: Actor, id: string, action: string) {
  await trx.insertInto('audit_logs').values({
    actor_id: actor.id, action: 'staff.' + action, entity_id: id, details: '{}',
  }).execute();
}

const duplicate = () => new Problem(409, 'USERNAME_TAKEN', 'Tên đăng nhập đã được sử dụng.');
const unavailable = () => new Problem(409, 'EMPLOYEE_UNAVAILABLE', 'Cần hồ sơ nhân viên đang hoạt động và chưa có tài khoản.');
const syncFailure = () => new Problem(503, 'STAFF_SYNC_FAILED', 'Chưa đồng bộ được Keycloak. Tài khoản đang bị chặn trên Store; kiểm tra và thử lại.');

export async function createStaff(db: DB, actor: Actor, provider: StaffProvider, input: z.infer<typeof staffCreateInput>) {
  requireAdmin(actor);
  let created:string|undefined;
  let createdSafely=false;
  try {
    return await db.transaction().execute(async trx => {
      await sql`select pg_advisory_xact_lock(hashtextextended(${input.username}, 61))`.execute(trx);
      if (await trx.selectFrom('users').select('id').where(sql<boolean>`lower(username collate "C") = ${input.username}`).executeTakeFirst()) throw duplicate();
      const owner=await trx.selectFrom('users').select('display_name').where('id','=',actor.id).executeTakeFirstOrThrow();
      const id=input.employeeId??await addEmployeeRecord(trx,{id:actor.id,displayName:owner.display_name},{
        displayName:input.displayName!,...(input.phone===undefined?{}:{phone:input.phone}),...(input.email===undefined?{}:{email:input.email}),
      });
      const employee=await trx.selectFrom('employees').selectAll().where('id','=',id)
        .where('active','=',true).where('user_id','is',null).forUpdate().executeTakeFirst();
      if(!employee) throw unavailable();
      created=await provider.create(input.username,input.password);
      if(await trx.selectFrom('users').select('id').where('issuer','=',provider.issuer).where('subject','=',created).executeTakeFirst()) throw duplicate();
      createdSafely=true;
      const user=await trx.insertInto('users').values({username:input.username,display_name:employee.display_name,
        role:'STAFF',issuer:provider.issuer,subject:created}).returning('id').executeTakeFirstOrThrow();
      await trx.updateTable('employees').set({user_id:user.id,phone:input.phone??employee.phone,email:input.email??employee.email,
        updated_at:new Date(),version:employee.version+1}).where('id','=',employee.id).execute();
      await employeeAudit(trx,actor.id,employee.id,'link_account',{accountId:user.id});
      await audit(trx,actor,user.id,'create');
      return await readUserAccount(trx,actor,user.id);
    });
  } catch(error) {
    if(createdSafely&&created) {
      const linked=await db.selectFrom('users').select('id').where('issuer','=',provider.issuer).where('subject','=',created)
        .executeTakeFirst().then(row=>!!row).catch(()=>null);
      if(linked===false) {
        try { await provider.remove(created); } catch { throw new Problem(503,'STAFF_CREATE_RECONCILE','Chưa hoàn tác được tài khoản Keycloak. Cần đối soát trước khi cấp lại.'); }
      }
    }
    throw error;
  }
}

async function lockStaff(trx: Tx, id: string) {
  const employee = await trx.selectFrom('employees').select(['id','active','version']).where('user_id', '=', id).forUpdate().executeTakeFirst();
  const user = await trx.selectFrom('users').select(['role','subject','issuer','active','password_reset_pending','disable_sync_pending'])
    .where('id', '=', id).forUpdate().executeTakeFirst();
  if (!user) throw new Problem(404, 'USER_ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  if (user.role !== 'STAFF') throw new Problem(403, 'OWNER_PROTECTED', 'Không được thay đổi tài khoản chủ shop.');
  return { employee, user };
}

export async function editStaff(db: DB, actor: Actor, id: string, input: z.infer<typeof staffEditInput>) {
  requireAdmin(actor);
  return db.transaction().execute(async trx => {
    const { employee } = await lockStaff(trx, id);
    if (!employee) throw new Problem(409, 'EMPLOYEE_NOT_LINKED', 'Tài khoản chưa liên kết hồ sơ nhân viên.');
    await trx.updateTable('employees').set({ display_name: input.displayName, email: input.email, phone: input.phone,
      updated_at:new Date(),version:employee.version+1 }).where('id', '=', employee.id).execute();
    await trx.updateTable('users').set({ display_name: input.displayName }).where('id', '=', id).execute();
    await employeeAudit(trx,actor.id,employee.id,'edit_contact',{before:{version:employee.version},after:{version:employee.version+1}});
    await audit(trx, actor, id, 'edit');
    return readUserAccount(trx, actor, id);
  });
}

export function providerSubject(issuer:string,subject:string,provider:StaffProvider) {
  if(issuer!==provider.issuer||!subject.trim()) throw new Problem(409,'STAFF_IDENTITY_MISMATCH','Cần đối soát tài khoản đăng nhập trước khi tiếp tục.');
  return subject;
}

async function changeAccess(db: DB, actor: Actor, provider: StaffProvider, id: string,
  input: z.infer<typeof staffActiveInput> | z.infer<typeof staffPasswordInput>) {
  requireAdmin(actor);
  const result = await db.transaction().execute(async trx => {
    const { user, employee } = await lockStaff(trx, id);
    const subject=providerSubject(user.issuer,user.subject,provider);
    const reset = 'password' in input;
    if ((reset || input.active) && !employee?.active) throw new Problem(409, 'EMPLOYEE_INACTIVE', 'Cần hồ sơ nhân viên đang hoạt động.');
    if (reset && !user.active&&!user.password_reset_pending) throw new Problem(409, 'STAFF_INACTIVE', 'Tài khoản đang ngừng hoạt động.');
    if (!reset&&input.active&&(user.password_reset_pending||user.disable_sync_pending)) throw new Problem(409,'STAFF_SYNC_PENDING','Hoàn tất đồng bộ khóa hoặc đặt lại mật khẩu trước khi mở đăng nhập.');
    if (!reset&&input.active&&user.active) return readUserAccount(trx,actor,id);
    await trx.deleteFrom('sessions').where('user_id','=',id).execute();
    if(!reset&&!input.active) await trx.updateTable('users').set({active:false,disable_sync_pending:true}).where('id','=',id).execute();
    try {
      if(reset) await provider.resetPassword(subject,input.password); else await provider.setEnabled(subject,input.active);
    } catch {
      if(!reset&&input.active) {
        await audit(trx,actor,id,'enable_sync_failed');
        return null;
      }
      await trx.updateTable('users').set({login_not_before:new Date(),...(reset?{password_reset_pending:true}:{})}).where('id','=',id).execute();
      await audit(trx,actor,id,reset?'password_reset_failed':'disable_sync_failed');
      return null;
    }
    await trx.updateTable('users').set({login_not_before:new Date(),...(reset?{password_reset_pending:false}:{active:input.active,disable_sync_pending:false})})
      .where('id','=',id).execute();
    await audit(trx,actor,id,reset?'password_reset':input.active?'activate':'disable');
    return readUserAccount(trx,actor,id);
  });
  if(!result) throw syncFailure();
  return result;
}

export function setStaffActive(db: DB, actor: Actor, provider: StaffProvider, id: string, input: z.infer<typeof staffActiveInput>) {
  return changeAccess(db, actor, provider, id, input);
}

export function resetStaffPassword(db: DB, actor: Actor, provider: StaffProvider, id: string, input: z.infer<typeof staffPasswordInput>) {
  return changeAccess(db, actor, provider, id, input);
}
