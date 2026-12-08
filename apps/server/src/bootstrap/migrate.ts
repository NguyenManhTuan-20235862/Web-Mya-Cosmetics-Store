import { databaseUrl } from '../platform/config.js';
import { makeDb } from '../platform/db.js';
import { migrate } from '../platform/migrations.js';

const db = makeDb(databaseUrl());
try {
  console.log(await migrate(db));
} finally {
  await db.destroy();
}
