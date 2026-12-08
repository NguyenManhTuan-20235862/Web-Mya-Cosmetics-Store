import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  const statements = [
    `create table warehouses (id uuid primary key default gen_random_uuid(), code text not null unique, name text not null, active boolean not null default true)`,
    `create unique index warehouses_one_active on warehouses ((active)) where active`,
    `create table users (id uuid primary key default gen_random_uuid(), issuer text not null, subject text not null, display_name text not null, role text not null check (role in ('ADMIN','WAREHOUSE','ORDERS','ACCOUNTING')), active boolean not null default true, unique(issuer, subject))`,
    `create table sessions (token_hash text primary key, user_id uuid not null references users(id), expires_at timestamptz not null)`,
    `create index sessions_expiry on sessions (expires_at)`,
    `create table oidc_flows (state_hash text primary key, verifier text not null, nonce text not null, expires_at timestamptz not null)`,
    `create index oidc_flows_expiry on oidc_flows (expires_at)`,
    `create table products (id uuid primary key default gen_random_uuid(), sku text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'), name text not null, active boolean not null default true, created_at timestamptz not null default now())`,
    `create table stock_balances (warehouse_id uuid not null references warehouses(id), product_id uuid not null references products(id), on_hand integer not null default 0, reserved integer not null default 0, version integer not null default 0, primary key (warehouse_id, product_id), check (reserved between 0 and on_hand))`,
    `create sequence receipt_number_seq`,
    `create table purchase_receipts (id uuid primary key default gen_random_uuid(), code text not null unique, status text not null check(status in ('DRAFT','COMPLETED')), warehouse_id uuid not null references warehouses(id), supplier_name text not null, note text not null, created_by uuid not null references users(id), created_at timestamptz not null default now(), completed_at timestamptz, check ((status = 'COMPLETED') = (completed_at is not null)))`,
    `create index receipts_created on purchase_receipts (created_at desc, id desc)`,
    `create table purchase_receipt_lines (id uuid primary key default gen_random_uuid(), receipt_id uuid not null references purchase_receipts(id), product_id uuid not null references products(id), sku_snapshot text not null, name_snapshot text not null, quantity integer not null check (quantity > 0), unit_price_minor numeric(18,0) not null check (unit_price_minor >= 0), unique (receipt_id, product_id))`,
    `create table stock_movements (id uuid primary key default gen_random_uuid(), warehouse_id uuid not null references warehouses(id), product_id uuid not null references products(id), receipt_line_id uuid not null unique references purchase_receipt_lines(id), kind text not null check (kind = 'RECEIPT'), delta integer not null check (delta > 0), quantity_before integer not null check (quantity_before >= 0), quantity_after integer not null, occurred_at timestamptz not null default now(), check (quantity_after = quantity_before + delta))`,
    `create index stock_movements_ledger on stock_movements (warehouse_id, product_id, occurred_at desc, id desc)`,
    `create table documents (id uuid primary key default gen_random_uuid(), receipt_id uuid not null unique references purchase_receipts(id), snapshot jsonb not null, status text not null check (status in ('PENDING','READY','FAILED')), object_key text unique, sha256 text, created_at timestamptz not null default now(), check ((status = 'READY') = (object_key is not null and sha256 is not null)))`,
    `create table jobs (id uuid primary key default gen_random_uuid(), document_id uuid not null unique references documents(id), status text not null check (status in ('PENDING','RUNNING','DONE','FAILED')), attempts integer not null default 0, run_at timestamptz not null default now(), lease_until timestamptz, claim_token uuid, last_error text, check ((status = 'RUNNING') = (lease_until is not null and claim_token is not null)))`,
    `create index jobs_waiting on jobs (status, run_at, id) where status in ('PENDING','RUNNING')`,
    `create table audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid not null references users(id), action text not null, entity_id uuid not null, details jsonb not null, created_at timestamptz not null default now())`,
  ];
  for (const statement of statements) await sql.raw(statement).execute(db);
}
