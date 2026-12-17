import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table stock_balances add column avg_cost numeric(18,6) check (avg_cost >= 0)`.execute(db);
  await sql`alter table stock_movements
    add column unit_cost numeric(18,6) check (unit_cost >= 0),
    add column avg_cost_after numeric(18,6) check (avg_cost_after >= 0)`.execute(db);

  // Replay the persisted ledger order, rounding each step as the live writer does.
  await sql`
    with recursive priced as not materialized (
      select m.id, m.warehouse_id, m.product_id, m.balance_version, m.delta,
             m.quantity_before, m.quantity_after, l.unit_price_minor::numeric(18,6) as unit_cost
      from stock_movements m join purchase_receipt_lines l on l.id = m.receipt_line_id
    ), history as (
      select p.id, p.warehouse_id, p.product_id, p.balance_version, p.unit_cost, p.unit_cost as avg_cost
      from priced p where p.balance_version = 1
      union all
      select p.id, p.warehouse_id, p.product_id, p.balance_version, p.unit_cost,
        round((p.quantity_before * h.avg_cost + p.delta * p.unit_cost) /
          p.quantity_after::numeric(28,18), 6)::numeric(18,6)
      from history h
      join priced p on p.warehouse_id = h.warehouse_id and p.product_id = h.product_id
        and p.balance_version = h.balance_version + 1
    )
    update stock_movements m set unit_cost = h.unit_cost, avg_cost_after = h.avg_cost
    from history h where h.id = m.id;
  `.execute(db);
  await sql`
    update stock_balances b set avg_cost = m.avg_cost_after
    from stock_movements m where m.warehouse_id = b.warehouse_id and m.product_id = b.product_id
      and m.balance_version = b.version;
  `.execute(db);
}
