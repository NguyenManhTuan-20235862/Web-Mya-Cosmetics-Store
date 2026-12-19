import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { up, down } from '../../apps/server/migrations/041-customer-directory-foundation.js';
import { hasDuplicateCustomerPhone } from '../../apps/server/src/modules/parties/customer-identity.js';

it('keeps immutable profile links, permits shared phones, isolates address roles and guards rollback', async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Requires an isolated PostgreSQL test database');
  const schema = 'customer80_' + randomUUID().replaceAll('-', '');
  const root = makeDb(url.href);
  url.searchParams.set('options', '-c search_path=' + schema);
  const db = makeDb(url.href);
  try {
    await root.schema.createSchema(schema).execute();
    // Exercise 041 in the schema it owns, before later migrations add foreign keys.
    const target = '041_customer_directory_foundation';
    const history = Object.keys(migrations).sort() as (keyof typeof migrations)[];
    const stop = history.indexOf(target);
    expect(stop).toBeGreaterThanOrEqual(0);
    for (const name of history.slice(0, stop + 1)) {
      await db.transaction().execute(trx => migrations[name].up(trx as unknown as Parameters<typeof up>[0]));
    }
    expect((await db.selectFrom('customers').select('id').execute())).toEqual([]);
    // Rollback an empty schema, then reapply before operational data exists.
    await db.transaction().execute(trx => down(trx as unknown as Parameters<typeof down>[0]));
    await db.transaction().execute(trx => up(trx as unknown as Parameters<typeof up>[0]));
    const user = await db.insertInto('users').values({ issuer: 'fixture', subject: randomUUID(), role: 'ADMIN',
      username: null, display_name: 'Admin fixture' }).returning('id').executeTakeFirstOrThrow();
    const base = { name: 'Khách thử', created_by: user.id };
    const a = await db.insertInto('customers').values({ ...base, code: 'KH01', secondary_phone: '0901234567' })
      .returning(['id', 'active', 'version']).executeTakeFirstOrThrow();
    expect(a).toMatchObject({ active: true, version: 1 });
    expect(await hasDuplicateCustomerPhone(db, '0901234567')).toBe(true);
    expect(await hasDuplicateCustomerPhone(db, '0901234567', a.id)).toBe(false);
    const b = await db.insertInto('customers').values({ ...base, code: 'KH02', primary_phone: '0901234567' })
      .returning('id').executeTakeFirstOrThrow();
    expect(await hasDuplicateCustomerPhone(db, '0901234567', a.id)).toBe(true);
    expect(b.id).not.toBe(a.id);
    await expect(db.insertInto('customers').values({ ...base, code: 'kh01' }).execute()).rejects.toMatchObject({ code: '23505' });
    const other = await db.insertInto('users').values({ issuer: 'fixture', subject: randomUUID(), role: 'STAFF',
      username: null, display_name: 'Other' }).returning('id').executeTakeFirstOrThrow();
    for (const change of [{ id: randomUUID() }, { created_by: other.id }, { created_at: new Date(0) }]) {
      await expect(db.updateTable('customers').set(change).where('id', '=', b.id).execute())
        .rejects.toMatchObject({ code: '23514' });
    }
    for (const blank of [' ', '\t', '\n', '\r\n', '\u00a0', '\u3000']) {
      for (const fields of [{ name: blank }, { code: blank }, { name: blank + 'Tên' }, { code: 'KH03' + blank }]) {
        await expect(db.insertInto('customers').values({ ...base, code: 'KH03', ...fields }).execute())
          .rejects.toMatchObject({ code: '23514' });
      }
    }
    const shared = { customer_id: a.id, label: 'Nhà', address_line: 'Đường thử' };
    for (const fields of [{ label: '\t' }, { recipient: '\n' }, { address_line: ' \u00a0\t' }]) {
      await expect(db.insertInto('customer_addresses').values({ ...shared, purpose: 'PROFILE', ...fields })
        .execute()).rejects.toMatchObject({ code: '23514' });
    }
    await db.insertInto('customer_addresses').values([
      { ...shared, purpose: 'PROFILE' }, { ...shared, purpose: 'BILLING' },
    ]).execute();
    await expect(db.insertInto('customer_addresses').values({ ...shared, purpose: 'SHIPPING', is_default: true })
      .execute()).rejects.toMatchObject({ code: '23514' });
    const shipping = { ...shared, purpose: 'SHIPPING' as const, recipient: 'Khách thử', phone: '0901234567',
      province_code: '01', ward_code: '00004', is_default: true };
    await db.insertInto('customer_addresses').values(shipping).execute();
    await expect(db.insertInto('customer_addresses').values(shipping).execute()).rejects.toMatchObject({ code: '23505' });
    await db.updateTable('customers').set({ name: 'Khách đã đổi tên', code: 'KH01-DOI' }).where('id', '=', a.id).execute();
    expect((await db.selectFrom('customer_addresses').select('customer_id').where('customer_id', '=', a.id).execute())
      .map(row => row.customer_id)).toEqual([a.id, a.id, a.id]);
    await expect(db.transaction().execute(trx => down(trx as unknown as Parameters<typeof down>[0])))
      .rejects.toThrow('Cannot remove a populated customer directory');
    expect((await sql<{ n: number }>`select count(*)::int as n from customers`.execute(db)).rows[0]?.n).toBe(2);
  } finally {
    await db.destroy();
    try { await root.schema.dropSchema(schema).ifExists().cascade().execute(); } finally { await root.destroy(); }
  }
});
