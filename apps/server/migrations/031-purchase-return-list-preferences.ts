import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table purchase_return_list_column_preferences (
    user_id uuid primary key references users(id) on delete cascade,
    visible_columns text[] not null check (cardinality(visible_columns) between 1 and 13)
  )`.execute(db);
  await sql`create table purchase_return_favorites (
    user_id uuid not null references users(id) on delete cascade,
    return_id uuid not null references purchase_returns(id) on delete cascade,
    primary key(user_id, return_id)
  )`.execute(db);
  await sql`create index purchase_return_favorites_return_id_idx on purchase_return_favorites(return_id)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await db.schema.dropTable('purchase_return_favorites').execute();
  await db.schema.dropTable('purchase_return_list_column_preferences').execute();
}
