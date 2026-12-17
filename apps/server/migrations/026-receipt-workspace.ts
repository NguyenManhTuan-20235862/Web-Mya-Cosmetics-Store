import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table purchase_receipts
    drop constraint purchase_receipts_status_check,
    alter column supplier_name drop not null,
    add column workspace boolean not null default false,
    add column version integer not null default 1 check (version > 0),
    add column receiver_id uuid references users(id),
    add column discount_type text not null default 'AMOUNT' check (discount_type in ('AMOUNT','PERCENT')),
    add column discount_value numeric not null default 0 check (discount_value >= 0 and (discount_type <> 'PERCENT' or discount_value <= 100)),
    add column create_request_id uuid,
    add column create_request_hash text,
    add column cancel_reason text,
    add constraint purchase_receipts_status_check check (status in ('DRAFT','COMPLETED','CANCELLED')),
    add constraint purchase_receipts_cancel_reason_check check ((status = 'CANCELLED') = (cancel_reason is not null)),
    add constraint purchase_receipts_request_check check ((create_request_id is null) = (create_request_hash is null)),
    add constraint purchase_receipts_completed_supplier_check check (status <> 'COMPLETED' or supplier_name is not null),
    add constraint purchase_receipts_actor_request_unique unique (created_by,create_request_id)`.execute(db);
  await sql`alter table purchase_receipt_lines
    alter column unit_price_minor type numeric,
    alter column unit_price_minor drop not null,
    drop constraint purchase_receipt_lines_receipt_id_product_id_key,
    add constraint purchase_receipt_lines_receipt_product_unit_key unique nulls not distinct (receipt_id,product_id,unit_id),
    add column position integer not null default 1 check (position between 1 and 100),
    add column note text not null default '',
    add column discount_type text not null default 'AMOUNT' check (discount_type in ('AMOUNT','PERCENT')),
    add column discount_value numeric not null default 0 check (discount_value >= 0 and (discount_type <> 'PERCENT' or discount_value <= 100))`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  const affected = await sql<{ present: boolean }>`select exists (select 1 from purchase_receipts where workspace or status = 'CANCELLED') present`.execute(db);
  if (affected.rows[0]?.present) throw new Error('Cannot remove receipt workspace with operational records');
  await sql`alter table purchase_receipt_lines
    drop constraint purchase_receipt_lines_receipt_product_unit_key,
    add constraint purchase_receipt_lines_receipt_id_product_id_key unique (receipt_id, product_id),
    alter column unit_price_minor type numeric(18,0),
    alter column unit_price_minor set not null,
    drop column position, drop column note, drop column discount_type, drop column discount_value`.execute(db);
  await sql`alter table purchase_receipts
    drop constraint purchase_receipts_status_check,
    drop constraint purchase_receipts_cancel_reason_check,
    drop constraint purchase_receipts_request_check,
    drop constraint purchase_receipts_completed_supplier_check,
    drop constraint purchase_receipts_actor_request_unique,
    add constraint purchase_receipts_status_check check (status in ('DRAFT','COMPLETED')),
    alter column supplier_name set not null,
    drop column workspace, drop column version, drop column receiver_id, drop column discount_type,
    drop column discount_value, drop column create_request_id, drop column create_request_hash, drop column cancel_reason`.execute(db);
}
