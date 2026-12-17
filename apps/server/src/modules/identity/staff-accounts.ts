import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { requireAdmin, type Access } from './permissions.js';
import type { StaffProvider } from './staff-provider.js';
import { readUserAccount } from './user-directory.js';

type Actor = Access & { id: string };
type DB = Kysely<Schema>;
type Tx = Transaction<Schema>;
const displayName = z.string().trim().min(1).max(100);
const password = z.string().min(8).max(128);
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
  return db.selectFrom('employees').select(['id', 'display_name as displayName'])
    .where('active', '=', true).where('user_id', 'is', null).orderBy('display_name').orderBy('id').execute();
}

async function audit(trx: Tx, actor: Actor, id: string, action: string) {
  await trx.insertInto('audit_logs').values({
    actor_id: actor.id, action: 'staff.' + action, entity_id: id, details: '{}',
  }).execute();
}

const duplicate = () => new Problem(409, 'USERNAME_TAKEN', 'Tên đăng nhập đã được sử dụng.');
const unavailable = () => new Problem(409, 'EMPLOYEE_UNAVAILABLE', 'Cần hồ sơ nhân viên đang hoạt động và chưa có tài khoản.');

export async function createStaff(db: DB, actor: Actor, provider: StaffProvider, input: z.infer<typeof staffCreateInput>) {
  requireAdmin(actor);
  return db.transaction().execute(async trx => {
    await sql`select pg_advisory_xact_lock(hashtextextended(${input.username}, 61))`.execute(trx);
    if (await trx.selectFrom('users').select('id').where(sql<boolean>`lower(username collate "C") = ${input.username}`).executeTakeFirst()) {
      throw duplicate();
    }
    const employee = input.employeeId
      ? await trx.selectFrom('employees').selectAll().where('id', '=', input.employeeId)
        .where('active', '=', true).where('user_id', 'is', null).forUpdate().executeTakeFirst()
      : await trx.insertInto('employees').values({ display_name: input.displayName!, user_id: null })
        .returningAll().executeTakeFirstOrThrow();
    if (!employee) throw unavailable();
    const subject = await provider.create(input.username, input.password);
    // A pre-existing Store identity must never be linked to a new employee or deleted on rollback.
    if (await trx.selectFrom('users').select('id').where('issuer', '=', provider.issuer)
      .where('subject', '=', subject).executeTakeFirst()) throw duplicate();
    try {
      const user = await trx.insertInto('users').values({
        username: input.username, display_name: employee.display_name, role: 'STAFF', issuer: provider.issuer, subject,
      }).returning('id').executeTakeFirstOrThrow();
      await trx.updateTable('employees').set({ user_id: user.id, phone: input.phone ?? employee.phone,
        email: input.email ?? employee.email }).where('id', '=', employee.id).execute();
      await audit(trx, actor, user.id, 'create');
      return await readUserAccount(trx, actor, user.id);
    } catch (error) {
      await provider.remove(subject);
      throw error;
    }
  });
}

async function lockStaff(trx: Tx, id: string) {
  // Lock the employee first, in the same order as the departure trigger.
  const employee = await trx.selectFrom('employees').select(['id', 'active']).where('user_id', '=', id).forUpdate().executeTakeFirst();
  const user = await trx.selectFrom('users').select(['role', 'subject', 'issuer', 'active'])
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
    await trx.updateTable('employees').set({ display_name: input.displayName, email: input.email, phone: input.phone })
      .where('id', '=', employee.id).execute();
    await trx.updateTable('users').set({ display_name: input.displayName }).where('id', '=', id).execute();
    await audit(trx, actor, id, 'edit');
    return readUserAccount(trx, actor, id);
  });
}

async function changeAccess(db: DB, actor: Actor, provider: StaffProvider, id: string,
  input: z.infer<typeof staffActiveInput> | z.infer<typeof staffPasswordInput>) {
  requireAdmin(actor);
  const result = await db.transaction().execute(async trx => {
    const { user, employee } = await lockStaff(trx, id);
    if (user.issuer !== provider.issuer || !user.subject.trim()) {
      throw new Problem(409, 'STAFF_IDENTITY_MISMATCH', 'Cần đối soát tài khoản đăng nhập trước khi tiếp tục.');
    }
    const reset = 'password' in input;
    if ((reset || input.active) && !employee?.active) {
      throw new Problem(409, 'EMPLOYEE_INACTIVE', 'Cần hồ sơ nhân viên đang hoạt động.');
    }
    if (reset && !user.active) throw new Problem(409, 'STAFF_INACTIVE', 'Tài khoản đang ngừng hoạt động.');
    if (!reset && input.active && user.active) return readUserAccount(trx, actor, id);
    await trx.deleteFrom('sessions').where('user_id', '=', id).execute();
    if (!reset) await trx.updateTable('users').set({ active: input.active }).where('id', '=', id).execute();
    const account = await readUserAccount(trx, actor, id);
    try {
      if (reset) await provider.resetPassword(user.subject, input.password);
      else await provider.setEnabled(user.subject, input.active);
    } catch (error) {
      if (!reset && input.active) throw error;
      // Never resurrect local sessions on a partial provider failure. A disable can be retried.
      await audit(trx, actor, id, reset ? 'password_reset_failed' : 'disable_sync_failed');
      return null;
    }
    await audit(trx, actor, id, reset ? 'password_reset' : input.active ? 'activate' : 'disable');
    return account;
  });
  if (!result) {
    throw new Problem(503, 'STAFF_SYNC_FAILED', 'password' in input
      ? 'Đã thu hồi phiên Store. Cần thử lại đặt mật khẩu.'
      : 'Đã khóa trên Store. Cần thử lại đồng bộ khóa đăng nhập.');
  }
  return result;
}

export function setStaffActive(db: DB, actor: Actor, provider: StaffProvider, id: string, input: z.infer<typeof staffActiveInput>) {
  return changeAccess(db, actor, provider, id, input);
}

export function resetStaffPassword(db: DB, actor: Actor, provider: StaffProvider, id: string, input: z.infer<typeof staffPasswordInput>) {
  return changeAccess(db, actor, provider, id, input);
}
