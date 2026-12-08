import { createApp } from './app.js';
import { config } from '../platform/config.js';
import { makeDb } from '../platform/db.js';
import { Storage } from '../platform/storage.js';

const env = config();
const db = makeDb(env.DATABASE_URL);
const storage = new Storage(env);
const app = await createApp(env, db, storage);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, async () => {
  await app.close();
  storage.destroy();
  await db.destroy();
});
await app.listen(env.PORT, env.API_HOST);
