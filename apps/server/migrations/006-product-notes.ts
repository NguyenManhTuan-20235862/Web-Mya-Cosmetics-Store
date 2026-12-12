import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table products
    add column description text not null default '' check (char_length(description) <= 4000),
    add column order_note text not null default '' check (char_length(order_note) <= 4000),
    add column invoice_note text not null default '' check (char_length(invoice_note) <= 4000)`.execute(db);
}
