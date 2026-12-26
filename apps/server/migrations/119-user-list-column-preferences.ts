import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table user_list_column_preferences (
    user_id uuid primary key references users(id) on delete cascade,
    visible_columns text[] not null check(cardinality(visible_columns) between 1 and 11
      and array_position(visible_columns,null) is null
      and visible_columns <@ array['displayName','username','phone','role','status','email','birthDate','address','region','ward','notes']::text[])
  )`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`lock table user_list_column_preferences in access exclusive mode`.execute(db);
  const {rows} = await sql<{present:boolean}>`select exists(select 1 from user_list_column_preferences) present`.execute(db);
  if (rows[0]?.present) throw Error('User list column preferences exist; refusing destructive rollback');
  await db.schema.dropTable('user_list_column_preferences').execute();
}
