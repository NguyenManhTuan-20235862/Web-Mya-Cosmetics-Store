import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create index stock_movements_product_history
    on stock_movements (product_id, balance_version desc, id desc)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`drop index stock_movements_product_history`.execute(db);
}
