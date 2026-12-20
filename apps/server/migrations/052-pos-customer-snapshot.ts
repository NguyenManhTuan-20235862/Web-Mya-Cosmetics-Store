import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  // Keep 048's customer identity check. Validate historical invoices without rewriting them.
  await sql`
    alter table sales_pos_invoices add constraint sales_pos_customer_snapshot_fields check (
      customer_id is null or (
        customer_snapshot ?& array['id','code','name']
        and jsonb_typeof(customer_snapshot->'code') = 'string'
        and jsonb_typeof(customer_snapshot->'name') = 'string'
        and btrim(customer_snapshot->>'code') <> ''
        and btrim(customer_snapshot->>'name') <> ''
      )
    )
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`alter table sales_pos_invoices drop constraint sales_pos_customer_snapshot_fields`.execute(db);
}
