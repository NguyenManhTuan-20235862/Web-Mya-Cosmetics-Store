import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table products
    add column min_stock integer not null default 5,
    add column max_stock integer not null default 999999999,
    add constraint products_stock_thresholds_check check (min_stock >= 0 and max_stock >= min_stock)
  `.execute(db);
}
