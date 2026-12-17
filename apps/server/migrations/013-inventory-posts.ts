import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table inventory_posts (
      kind text not null,
      document_id uuid not null,
      warehouse_id uuid not null references warehouses(id),
      input_hash text not null,
      result jsonb,
      primary key (kind, document_id)
    )
  `.execute(db);
  await sql`
    create table inventory_post_requests (
      actor_id uuid not null references users(id),
      kind text not null,
      request_key text not null,
      document_id uuid not null,
      primary key (actor_id, kind, request_key),
      foreign key (kind, document_id) references inventory_posts(kind, document_id)
    )
  `.execute(db);
}
