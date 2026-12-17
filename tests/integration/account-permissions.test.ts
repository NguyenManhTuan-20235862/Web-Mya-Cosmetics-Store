import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as upgrade } from '../../apps/server/migrations/014-account-permissions.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';

let db: ReturnType<typeof makeDb>;
let root: ReturnType<typeof makeDb>;
let schema: string;
beforeEach(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  schema = 'inventory_' + randomUUID().replaceAll('-', '');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await db.transaction().execute(initial);
});

afterEach(async () => {
  await db.destroy();
  await root.schema.dropSchema(schema).cascade().execute();
  await root.destroy();
});

it('keeps the owner, migrates old roles without grants and permits employees without a login', async () => {
  await sql`insert into users(issuer, subject, display_name, role)
    select 'test', r, r, r from unnest(array['ADMIN','WAREHOUSE','ACCOUNTING','ORDERS']) r`.execute(db);
  await db.transaction().execute(upgrade);
  const roles = await db.selectFrom('users').select('role').orderBy('role').execute();
  expect(roles.map(u => u.role)).toEqual(['ADMIN', 'STAFF', 'STAFF', 'STAFF']);
  expect(await db.selectFrom('user_permissions').selectAll().execute()).toEqual([]);
  expect(await db.selectFrom('employees').selectAll().execute()).toHaveLength(4);
  await db.insertInto('employees').values({ display_name: 'No login', user_id: null }).execute();
  await expect(db.updateTable('users').set({ active: false }).where('role', '=', 'ADMIN').execute()).rejects.toMatchObject({ code: '23514' });
  await expect(db.updateTable('users').set({ role: 'STAFF' }).where('role', '=', 'ADMIN').execute()).rejects.toMatchObject({ code: '23514' });
  await expect(db.deleteFrom('users').where('role', '=', 'ADMIN').execute()).rejects.toMatchObject({ code: '23514' });
  await expect(db.insertInto('users').values({ issuer: 't', subject: 'x', role: 'ADMIN', display_name: 'Other' })
    .execute()).rejects.toMatchObject({ code: '23505' });
});
