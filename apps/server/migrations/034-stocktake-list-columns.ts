import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table stocktake_list_column_preferences (
    user_id uuid primary key references users(id) on delete cascade,
    visible_columns text[] not null check (cardinality(visible_columns) between 1 and 8)
  )`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await db.schema.dropTable('stocktake_list_column_preferences').execute();
}
