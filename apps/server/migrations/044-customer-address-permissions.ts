import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`insert into permissions (code) values ('customer.address.edit'), ('customer.deactivate'), ('customer.reactivate')`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`delete from permissions where code in ('customer.address.edit', 'customer.deactivate', 'customer.reactivate')`.execute(db);
}
