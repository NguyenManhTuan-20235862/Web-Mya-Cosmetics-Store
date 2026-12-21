import { down as rollbackStaff, up as migrateStaff } from '../../apps/server/migrations/037-staff-accounts.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { createStaff, editStaff, listAvailableEmployees, resetStaffPassword, setStaffActive, staffCreateInput } from '../../apps/server/src/modules/identity/staff-accounts.js';
import { listUserAccounts, userDirectoryQuery } from '../../apps/server/src/modules/identity/user-directory.js';

const schema = 'staff_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
const owner = { role: 'ADMIN' as const, id: randomUUID() };
const provider = {
  issuer: 'test-staff', create: vi.fn(async () => randomUUID()), remove: vi.fn(async () => {}),
  setEnabled: vi.fn(async () => {}), resetPassword: vi.fn(async () => {}),
};
const password = randomUUID();
beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw Error('Only isolated local tests');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  await db.insertInto('users').values({ ...owner, issuer: provider.issuer, subject: randomUUID(), display_name: 'Owner' }).execute();
}, 60_000);

afterAll(async () => {
  if (db) await db.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

it('rolls back an unused migration and guards populated staff data', async () => {
  await db.transaction().execute(rollbackStaff);
  await db.transaction().execute(migrateStaff);
  await db.transaction().execute(async trx => {
    await trx.updateTable('users').set({ username: 'rollback-check' }).where('id', '=', owner.id).execute();
  });
  await expect(db.transaction().execute(rollbackStaff)).rejects.toThrow('Cannot remove populated staff account fields');
  await db.updateTable('users').set({ username: null }).where('id', '=', owner.id).execute();
});

it('serializes competing names, links one real employee, and never grants permissions or audits a password', async () => {
  const emp = await db.insertInto('employees').values({ display_name: 'Duyên', user_id: null }).returning('id').executeTakeFirstOrThrow();
  const add = (username: string) => createStaff(db, owner, provider, staffCreateInput.parse({ employeeId: emp.id, username, password }));
  const results = await Promise.allSettled([add('DUYEN01'), add('duyen01')]);
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  expect(provider.create).toHaveBeenCalledTimes(1);
  await expect(add('another')).rejects.toMatchObject({ status: 409 });
  expect(await listAvailableEmployees(db, owner)).toHaveLength(0);
  const [row] = (await listUserAccounts(db, owner, userDirectoryQuery.parse({ q: 'DUYEN01' }))).items;
  expect(row).toMatchObject({ username: 'duyen01', role: 'STAFF', employee: { id: emp.id } });
  expect(await db.selectFrom('user_permissions').selectAll().execute()).toHaveLength(0);
  const id = row!.id;
  await editStaff(db, owner, id, { expectedVersion: row!.employee!.version, displayName: 'Duyên Nguyễn', phone: '0901234567', email: 'staff@example.test' });
  for (const q of ['duyen nguyen','0901234567','staff@example.test']) {
    expect((await listUserAccounts(db, owner, userDirectoryQuery.parse({ q }))).items[0]).toMatchObject({ id, employee: { displayName: 'Duyên Nguyễn' } });
  }
  const session = () => db.insertInto('sessions').values({ user_id: id, token_hash: randomUUID(), expires_at: new Date(Date.now() + 60000) }).execute();
  const sessions = () => db.selectFrom('sessions').selectAll().execute();
  await session();
  await resetStaffPassword(db, owner, provider, id, { password });
  expect(await sessions()).toHaveLength(0);
  await session();
  await setStaffActive(db, owner, provider, id, { active: false });
  expect(await sessions()).toHaveLength(0);
  await setStaffActive(db, owner, provider, id, { active: true });
  await session();
  await db.updateTable('employees').set({ active: false }).where('id', '=', emp.id).execute();
  expect(await sessions()).toHaveLength(0);
  await expect(setStaffActive(db, owner, provider, id, { active: true })).rejects.toMatchObject({ status: 409 });
  await db.updateTable('employees').set({ active: true }).where('id', '=', emp.id).execute();
  expect(await db.selectFrom('users').select('active').where('id', '=', id).executeTakeFirst()).toEqual({ active: false });
  const entries = await db.selectFrom('audit_logs').selectAll().where('entity_id', '=', id).execute();
  expect(entries).toHaveLength(6);
  expect(entries.map(entry=>entry.action)).toContain('staff.password_reset_started');
  expect(JSON.stringify(entries)).not.toContain(password);
});

it('protects the owner and rolls back a new profile on provider failure', async () => {
  await expect(setStaffActive(db, owner, provider, owner.id, { active: false })).rejects.toMatchObject({ status: 403 });
  await expect(resetStaffPassword(db, owner, provider, owner.id, { password })).rejects.toMatchObject({ status: 403 });
  const input = staffCreateInput.parse({ username: 'newstaff', password, displayName: 'New staff' });
  await expect(createStaff(db, { ...owner, role: 'STAFF' }, provider, input)).rejects.toMatchObject({ status: 403 });
  provider.create.mockRejectedValueOnce(new Error('unavailable'));
  await expect(createStaff(db, owner, provider, input)).rejects.toThrow('unavailable');
  expect(await db.selectFrom('employees').selectAll().where('display_name', '=', input.displayName!).execute()).toHaveLength(0);
  expect(await createStaff(db, owner, provider, input)).toMatchObject({ role: 'STAFF', employee: { displayName: input.displayName } });
});

it('disables Store and revokes sessions even if sign-in synchronization needs a retry', async () => {
  const row = await createStaff(db, owner, provider, staffCreateInput.parse({ username: 'retry', displayName: 'Retry', password }));
  await db.insertInto('sessions').values({ user_id: row.id, token_hash: randomUUID(), expires_at: new Date(Date.now() + 60000) }).execute();
  provider.setEnabled.mockRejectedValueOnce(new Error('offline'));
  const lock = () => setStaffActive(db, owner, provider, row.id, { active: false });
  await expect(lock()).rejects.toMatchObject({ code: 'STAFF_SYNC_FAILED' });
  expect(await db.selectFrom('sessions').selectAll().where('user_id', '=', row.id).execute()).toHaveLength(0);
  expect(await db.selectFrom('users').select('active').where('id', '=', row.id).executeTakeFirst()).toEqual({ active: false });
  expect(await lock()).toMatchObject({ active: false });
});
