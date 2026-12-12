import { Migrator, type Kysely } from 'kysely';
import { up as initial } from '../../migrations/001-initial.js';
import { up as productBaseUnits } from '../../migrations/002-product-base-units.js';
import { up as productGroups } from '../../migrations/003-product-groups.js';
import { up as productListColumns } from '../../migrations/004-product-list-column-preferences.js';
import { up as productVariants } from '../../migrations/005-product-variants.js';
import { up as productNotes } from '../../migrations/006-product-notes.js';
import { up as productFavorites } from '../../migrations/007-product-favorites.js';
import { up as productStockThresholds } from '../../migrations/008-product-stock-thresholds.js';
import type { Schema } from './db.js';

const migrations = {
  '001_initial': { up: initial },
  '002_product_base_units': { up: productBaseUnits },
  '003_product_groups': { up: productGroups },
  '004_product_list_column_preferences': { up: productListColumns },
  '005_product_variants': { up: productVariants },
  '006_product_notes': { up: productNotes },
  '007_product_favorites': { up: productFavorites },
  '008_product_stock_thresholds': { up: productStockThresholds },
};

export async function migrate(db: Kysely<Schema>) {
  const migrator = new Migrator({ db, provider: { async getMigrations() { return migrations; } } });
  const result = await migrator.migrateToLatest();
  if (result.error) throw result.error;
  return result.results ?? [];
}
