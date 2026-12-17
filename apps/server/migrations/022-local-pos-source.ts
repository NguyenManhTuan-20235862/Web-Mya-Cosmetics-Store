import { sql, type Kysely } from 'kysely';

// Additive vertical slice for settled, in-store cash transactions. No default fund is provisioned.
export async function up(db: Kysely<unknown>) {
  await sql`
    create table cashbook_cash_accounts (
      id uuid primary key default gen_random_uuid(),
      warehouse_id uuid not null unique references warehouses(id),
      name text not null check (btrim(name) <> ''),
      active boolean not null default true
    );
    create table sales_pos_invoices (
      id uuid primary key default gen_random_uuid(),
      warehouse_id uuid not null references warehouses(id),
      cash_account_id uuid not null references cashbook_cash_accounts(id),
      created_by uuid not null references users(id),
      request_id uuid not null,
      input_hash text not null,
      code text not null unique,
      total_vnd numeric(18,0) not null check (total_vnd >= 0),
      completed_at timestamptz not null,
      unique (created_by, request_id)
    );
    create index sales_pos_invoices_time on sales_pos_invoices(warehouse_id, completed_at, id);
    create table sales_pos_invoice_lines (
      id uuid primary key default gen_random_uuid(),
      invoice_id uuid not null references sales_pos_invoices(id),
      product_id uuid not null references products(id),
      unit_id uuid not null references units(id),
      sku text not null,
      name text not null,
      unit_name text not null,
      unit_factor integer not null check (unit_factor > 0),
      quantity integer not null check (quantity > 0),
      quantity_base integer not null check (quantity_base = quantity::bigint * unit_factor),
      unit_price_vnd numeric(18,0) not null check (unit_price_vnd >= 0),
      unique (invoice_id, product_id, unit_id)
    );
    create index sales_pos_invoice_lines_product on sales_pos_invoice_lines(product_id);
    create table sales_pos_returns (
      id uuid primary key default gen_random_uuid(),
      invoice_id uuid not null references sales_pos_invoices(id),
      created_by uuid not null references users(id),
      request_id uuid not null,
      input_hash text not null,
      reason text not null check (btrim(reason) <> ''),
      code text not null unique,
      refund_vnd numeric(18,0) not null check (refund_vnd >= 0),
      completed_at timestamptz not null,
      unique (created_by, request_id)
    );
    create index sales_pos_returns_time on sales_pos_returns(completed_at, id);
    create index sales_pos_returns_invoice on sales_pos_returns(invoice_id);
    create table sales_pos_return_lines (
      id uuid primary key default gen_random_uuid(),
      return_id uuid not null references sales_pos_returns(id),
      invoice_line_id uuid not null references sales_pos_invoice_lines(id),
      quantity integer not null check (quantity > 0),
      quantity_base integer not null check (quantity_base > 0),
      source_movement_id uuid not null references stock_movements(id),
      unique (return_id, invoice_line_id)
    );
    create index sales_pos_return_lines_source on sales_pos_return_lines(invoice_line_id);
    create table cashbook_cash_entries (
      id uuid primary key default gen_random_uuid(),
      account_id uuid not null references cashbook_cash_accounts(id),
      code text not null unique,
      amount_vnd numeric(18,0) not null,
      invoice_id uuid unique references sales_pos_invoices(id),
      return_id uuid unique references sales_pos_returns(id),
      created_by uuid not null references users(id),
      posted_at timestamptz not null,
      check ((invoice_id is not null and return_id is null and amount_vnd > 0)
        or (invoice_id is null and return_id is not null and amount_vnd < 0))
    );
    create index cashbook_cash_entries_account on cashbook_cash_entries(account_id, posted_at, id);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table sales_pos_invoices, sales_pos_returns, cashbook_cash_accounts, cashbook_cash_entries in access exclusive mode;
    do $$ begin
      if exists (select 1 from sales_pos_invoices) or exists (select 1 from cashbook_cash_accounts) then
        raise exception 'POS or cash account data exists; do not remove the schema';
      end if;
    end $$;
    drop table cashbook_cash_entries, sales_pos_return_lines, sales_pos_returns,
      sales_pos_invoice_lines, sales_pos_invoices, cashbook_cash_accounts;
  `.execute(db);
}
