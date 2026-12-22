import { sql, type Kysely } from 'kysely';

// The exact immutable expression used by the catalog at migration 065.
// Keep this snapshot in the migration even if search normalization later changes.
const foldCharacters = 'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323';
const fold = (column: string) => sql`translate(normalize(${sql.ref(column)}, NFD), ${sql.lit(foldCharacters)}, 'Dd')`;

export async function up(db: Kysely<unknown>) {
  // Concurrent schema migrations (including test schemas) share the database extension.
  await sql`select pg_advisory_xact_lock(20261222, 65)`.execute(db);
  await sql`create extension if not exists pg_trgm with schema public`.execute(db);
  const extension = (await sql<{schema_name:string}>`
    select n.nspname as schema_name from pg_extension e
    join pg_namespace n on n.oid=e.extnamespace where e.extname='pg_trgm'
  `.execute(db)).rows[0];
  if (!extension) throw Error('pg_trgm extension is unavailable');
  const opclass = sql.id(extension.schema_name, 'gin_trgm_ops');

  // GIN can use any indexed column. Keep exact LIKE/ILIKE semantics; no fuzzy ranking.
  await sql`create index products_catalog_search_trgm on products using gin (
    sku ${opclass}, barcode ${opclass}, name ${opclass},
    (${fold('sku')}) ${opclass}, (${fold('name')}) ${opclass},
    (${fold('description')}) ${opclass}, (${fold('order_note')}) ${opclass}
  )`.execute(db);
  await sql`create index groups_catalog_search_trgm on product_groups using gin ((${fold('name')}) ${opclass})`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`drop index groups_catalog_search_trgm, products_catalog_search_trgm`.execute(db);
  // pg_trgm is database-wide and may serve other schemas; never drop it on rollback.
}
