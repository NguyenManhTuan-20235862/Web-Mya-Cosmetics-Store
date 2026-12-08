import { Migrator, type Kysely } from 'kysely';
import { up } from '../../migrations/001-initial.js';
import type { Schema } from './db.js';

export async function migrate(db: Kysely<Schema>) {
  const migrator = new Migrator({ db, provider: { async getMigrations() { return { '001_initial': { up } }; } } });
  const result = await migrator.migrateToLatest();
  if (result.error) throw result.error;
  return result.results ?? [];
}
