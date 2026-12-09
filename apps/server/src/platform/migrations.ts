import { Migrator, type Kysely } from 'kysely';
import { up as initial } from '../../migrations/001-initial.js';
import { up as productBaseUnits } from '../../migrations/002-product-base-units.js';
import type { Schema } from './db.js';

export async function migrate(db: Kysely<Schema>) {
  const migrator = new Migrator({ db, provider: { async getMigrations() { return { '001_initial': { up: initial }, '002_product_base_units': { up: productBaseUnits } }; } } });
  const result = await migrator.migrateToLatest();
  if (result.error) throw result.error;
  return result.results ?? [];
}
