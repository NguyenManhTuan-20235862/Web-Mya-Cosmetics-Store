import { sql } from '../../apps/server/node_modules/kysely/dist/esm/index.js';
import { expect } from 'vitest';
import { makeDb } from '../../apps/server/src/platform/db.js';

// Kysely's migrator lists the tables of every schema in the database, so a file that drops its schema
// breaks another file migrating at that moment. Each worker therefore gets its own database.
const base = process.env.TEST_DATABASE_URL;
const file = expect.getState().testPath?.replaceAll('\\', '/') ?? '';
if (base && file.includes('/tests/integration/')) {
  const url = new URL(base);
  const suffix = `_w${process.env.VITEST_POOL_ID}_test`;
  if (url.hostname === '127.0.0.1' && url.pathname.endsWith('_test') && !url.pathname.endsWith(suffix)) {
    const name = url.pathname.slice(1).replace(/_test$/, suffix);
    if (!/^[a-z0-9_]{1,63}$/.test(name)) throw Error('Invalid isolated test database name');
    const root = makeDb(url.href);
    try {
      await root.connection().execute(async db => {
        // Session lock: parallel workers create their databases one at a time.
        await sql`select pg_advisory_lock(hashtext('mya-integration-database'))`.execute(db);
        try {
          const found = await sql`select 1 from pg_database where datname=${name}`.execute(db);
          if (!found.rows.length) await sql`create database ${sql.id(name)} template template0`.execute(db);
        } finally {
          await sql`select pg_advisory_unlock(hashtext('mya-integration-database'))`.execute(db);
        }
      });
    } finally {
      await root.destroy();
    }
    url.pathname = '/' + name;
    process.env.TEST_DATABASE_URL = url.href;
  }
}
