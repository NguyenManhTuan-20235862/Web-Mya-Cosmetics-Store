import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table product_favorites (
    user_id uuid not null references users(id) on delete cascade,
    product_id uuid not null references products(id) on delete restrict,
    primary key (user_id, product_id)
  )`.execute(db);
  await sql`create index product_favorites_product_id_idx on product_favorites (product_id)`.execute(db);
}
