import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table product_images (
    id uuid primary key,
    product_id uuid references products(id) on delete restrict,
    uploaded_by uuid references users(id) on delete set null,
    object_key text not null unique,
    content_type text not null check (content_type in ('image/jpeg','image/png','image/webp')),
    byte_size integer not null check (byte_size between 1 and 2097152),
    position integer check (position between 0 and 4),
    ready boolean not null default false,
    expires_at timestamptz,
    cleanup_lease_until timestamptz,
    unique(product_id, position),
    check ((product_id is null and position is null and expires_at is not null)
      or (product_id is not null and position is not null and expires_at is null and ready and cleanup_lease_until is null))
  )`.execute(db);
  await sql`create index product_images_expiry on product_images(expires_at, id) where product_id is null`.execute(db);
  await sql`create index product_images_upload_actor on product_images(uploaded_by) where product_id is null`.execute(db);
}
export async function down(db: Kysely<unknown>) {
  // Refuse rollback if data exists; rolling deployment can keep the additive table.
  await sql`lock table product_images in access exclusive mode`.execute(db);
  await sql`do $$ begin if exists(select 1 from product_images) then
    raise exception 'Refusing to drop product image metadata while records exist';
  end if; end $$`.execute(db);
  await sql`drop table product_images`.execute(db);
}
