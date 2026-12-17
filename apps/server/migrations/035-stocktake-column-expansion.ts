import { sql, type Kysely } from 'kysely';

async function updateLimit(db: Kysely<unknown>, limit: 8 | 17) {
  await sql`alter table stocktake_list_column_preferences
    drop constraint stocktake_list_column_preferences_visible_columns_check,
    add constraint stocktake_list_column_preferences_visible_columns_check
      check (cardinality(visible_columns) between 1 and ${sql.lit(limit)})`.execute(db);
}
export async function up(db: Kysely<unknown>) { await updateLimit(db, 17); }
export async function down(db: Kysely<unknown>) { await updateLimit(db, 8); }
