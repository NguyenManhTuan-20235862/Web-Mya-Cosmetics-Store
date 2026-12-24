import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table sales_list_column_preferences (
    user_id uuid not null references users(id) on delete cascade,
    directory text not null check(directory in ('BOOKING','INVOICE','RETURN','SHIPMENT','CASHBOOK','CUSTOMER')),
    visible_columns text[] not null check(cardinality(visible_columns) between 1 and 32
      and array_position(visible_columns, null) is null),
    primary key (user_id, directory)
  )`.execute(db);
  await sql`create table sales_list_stars (
    user_id uuid not null references users(id) on delete cascade,
    directory text not null check(directory in ('BOOKING','INVOICE','RETURN','SHIPMENT','CASHBOOK','CUSTOMER')),
    document_id uuid not null,
    starred_at timestamptz not null default now(),
    primary key(user_id, directory, document_id)
  )`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await db.schema.dropTable('sales_list_stars').execute();
  await db.schema.dropTable('sales_list_column_preferences').execute();
}
