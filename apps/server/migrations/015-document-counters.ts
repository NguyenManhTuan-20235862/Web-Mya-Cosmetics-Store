import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table document_counters (
    prefix text primary key,
    last_number numeric(62,0) not null default 0 check (last_number >= 0)
  )`.execute(db);
  // Preserve existing identifiers, including legacy receipts such as PN1.
  await sql`insert into document_counters(prefix, last_number) values
    ('SP', (select coalesce(max(substr(sku, 3)::numeric), 0) from products where sku ~ '^SP[0-9]+$')),
    ('PN', (select coalesce(max(substr(code, 3)::numeric), 0) from purchase_receipts where code ~ '^PN[0-9]+$')),
    ('THN', 0), ('KK', 0), ('DH', 0), ('HD', 0), ('TH', 0), ('VD', 0),
    ('PT', 0), ('PC', 0), ('KH', 0), ('NCC', 0), ('NV', 0)`.execute(db);
}
