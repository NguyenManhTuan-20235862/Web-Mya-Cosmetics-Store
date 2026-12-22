import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create index audit_logs_created_at_idx on audit_logs(created_at desc,id desc)`.execute(db);
  await sql`create index audit_logs_actor_created_at_idx on audit_logs(actor_id,created_at desc,id desc)`.execute(db);
  await sql`create index audit_logs_entity_created_at_idx on audit_logs(entity_id,created_at desc,id desc)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`drop index audit_logs_entity_created_at_idx,audit_logs_actor_created_at_idx,audit_logs_created_at_idx`.execute(db);
}
