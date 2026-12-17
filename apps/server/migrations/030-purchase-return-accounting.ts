import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table purchase_return_lines add column stock_unit_cost numeric(18,6)
      check (stock_unit_cost >= 0);
    alter table purchase_returns add column stock_cost_vnd numeric(30,6) check (stock_cost_vnd >= 0),
      add column purchase_difference_vnd numeric(30,6),
      add constraint purchase_return_accounting_fields check (
        (status = 'RETURNED' and stock_cost_vnd is not null and purchase_difference_vnd is not null and purchase_difference_vnd = total_minor - stock_cost_vnd)
        or (status <> 'RETURNED' and stock_cost_vnd is null and purchase_difference_vnd is null)
      );
    create table supplier_purchase_return_debt_entries (
      return_id uuid primary key references purchase_returns(id),
      supplier_id uuid not null references suppliers(id),
      receipt_id uuid not null references purchase_receipts(id),
      amount_vnd numeric(18,0) not null check (amount_vnd < 0),
      actor_id uuid not null references users(id),
      posted_at timestamptz not null
    );
    create index supplier_purchase_return_debt_by_supplier
      on supplier_purchase_return_debt_entries(supplier_id, posted_at, return_id);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table purchase_returns, purchase_return_lines, supplier_purchase_return_debt_entries in access exclusive mode;
    do $$ begin
      if exists (select 1 from purchase_returns where status = 'RETURNED')
        or exists (select 1 from supplier_purchase_return_debt_entries) then
        raise exception 'Posted purchase returns exist; rollback is blocked';
      end if;
    end $$;
    drop table supplier_purchase_return_debt_entries;
    alter table purchase_returns drop constraint purchase_return_accounting_fields,
      drop column stock_cost_vnd, drop column purchase_difference_vnd;
    alter table purchase_return_lines drop column stock_unit_cost;
  `.execute(db);
}
