import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  // Historical and system records without an HTTP request keep NULL.
  await sql`alter table audit_logs add column ip_address inet
    check(ip_address is null or masklen(ip_address) = case family(ip_address) when 4 then 32 else 128 end)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`lock table audit_logs in access exclusive mode`.execute(db);
  const {rows} = await sql<{present:boolean}>`select exists(select 1 from audit_logs where ip_address is not null) present`.execute(db);
  if (rows[0]?.present) throw Error('Audit client IP snapshots exist; retain history');
  await sql`alter table audit_logs drop column ip_address`.execute(db);
}
