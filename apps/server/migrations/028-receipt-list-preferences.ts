import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table receipt_list_column_preferences (
    user_id uuid primary key references users(id) on delete cascade,
    visible_columns text[] not null check (cardinality(visible_columns) between 1 and 11)
  )`.execute(db);
  await sql`create table receipt_favorites (
    user_id uuid not null references users(id) on delete cascade,
    receipt_id uuid not null references purchase_receipts(id) on delete cascade,
    primary key(user_id, receipt_id)
  )`.execute(db);
  await sql`create index receipt_favorites_receipt_id_idx on receipt_favorites(receipt_id)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await db.schema.dropTable('receipt_favorites').execute();
  await db.schema.dropTable('receipt_list_column_preferences').execute();
}
