import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table price_list_column_preferences (
    user_id uuid primary key references users(id) on delete cascade,
    visible_columns text[] not null check(cardinality(visible_columns) between 1 and 4
      and array_position(visible_columns,null) is null)
  )`.execute(db);
}
export async function down(db: Kysely<unknown>) {
  // Preferences are kept across rollback rather than silently destroyed.
  const {rows} = await sql<{present:boolean}>`select exists(select 1 from price_list_column_preferences) present`.execute(db);
  if (rows[0]?.present) throw Error('Price list column preferences exist; refusing destructive rollback');
  await db.schema.dropTable('price_list_column_preferences').execute();
}
