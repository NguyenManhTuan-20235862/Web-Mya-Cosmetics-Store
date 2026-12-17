import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as productListColumnPreferences } from '../../apps/server/migrations/004-product-list-column-preferences.js';
import { getProductListColumns, saveProductListColumns } from '../../apps/server/src/modules/catalog/product-list-columns.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'column_prefs_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await initial(db);
  await db.transaction().execute(addPermissions);
  await db.transaction().execute(productListColumnPreferences);
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

async function createAccount() {
  return (await db.insertInto('users').values({
    issuer: 'test', subject: randomUUID(), display_name: 'Test account', role: 'STAFF',
  }).returning('id').executeTakeFirstOrThrow()).id;
}

describe('per-account product list columns', () => {
  it('ignores retired product type in old preferences and rejects it on write', async () => {
    const id = await createAccount();
    await db.insertInto('product_list_column_preferences').values({ user_id: id, visible_columns: ['brand', 'productType', 'sku'] }).execute();
    expect(await getProductListColumns(db, id)).toEqual({ columns: ['brand', 'sku'] });
    await db.updateTable('product_list_column_preferences').set({ visible_columns: ['productType'] }).where('user_id', '=', id).execute();
    expect(await getProductListColumns(db, id)).toEqual({ columns: ['sku', 'name', 'stock', 'status'] });
    await expect(saveProductListColumns(db, id, { columns: ['productType'] })).rejects.toMatchObject({ status: 422 });
  });

  it('returns defaults for an account without creating a preference', async () => {
    const account = await createAccount();
    expect(await getProductListColumns(db, account)).toEqual({ columns: ['sku', 'name', 'stock', 'status'] });
    expect(await db.selectFrom('product_list_column_preferences').select('user_id')
      .where('user_id', '=', account).executeTakeFirst()).toBeUndefined();
  });

  it('persists ordered choices independently and replaces a saved preference', async () => {
    const first = await createAccount();
    const second = await createAccount();
    await saveProductListColumns(db, first, { columns: ['stock', 'sku'] });
    expect(await getProductListColumns(db, second)).toEqual({ columns: ['sku', 'name', 'stock', 'status'] });
    await saveProductListColumns(db, second, { columns: ['name'] });
    expect(await getProductListColumns(db, first)).toEqual({ columns: ['stock', 'sku'] });
    expect(await saveProductListColumns(db, first, { columns: ['status', 'name', 'stock'] }))
      .toEqual({ columns: ['status', 'name', 'stock'] });
    expect(await getProductListColumns(db, first)).toEqual({ columns: ['status', 'name', 'stock'] });
    expect(await getProductListColumns(db, second)).toEqual({ columns: ['name'] });
  });

  it('rejects invalid requests before modifying either account', async () => {
    const first = await createAccount();
    const second = await createAccount();
    await saveProductListColumns(db, first, { columns: ['sku'] });
    await expect(saveProductListColumns(db, first, { columns: [] })).rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' });
    await expect(saveProductListColumns(db, first, { columns: ['name'], userId: second }))
      .rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' });
    expect(await getProductListColumns(db, first)).toEqual({ columns: ['sku'] });
    expect(await db.selectFrom('product_list_column_preferences').select('user_id')
      .where('user_id', '=', second).executeTakeFirst()).toBeUndefined();
  });
});
