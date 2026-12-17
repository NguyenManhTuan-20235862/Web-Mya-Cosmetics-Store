import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    do $$
    begin
      if exists (select 1 from stock_balances where reserved <> 0) then
        raise exception 'Inventory migration requires all reserved quantities to be zero';
      end if;

      if exists (
        select 1 from stock_movements m
        left join purchase_receipt_lines l on l.id = m.receipt_line_id
        left join purchase_receipts r on r.id = l.receipt_id
        where r.id is null or r.status <> 'COMPLETED' or r.warehouse_id <> m.warehouse_id
          or l.product_id <> m.product_id or l.quantity <> m.delta
      ) or exists (
        select 1 from purchase_receipts r
        join purchase_receipt_lines l on l.receipt_id = r.id
        left join stock_movements m on m.receipt_line_id = l.id
        where r.status = 'COMPLETED' and m.id is null
      ) then
        raise exception 'Inventory migration found a receipt and movement mismatch';
      end if;

      if exists (
        select 1 from (
          select quantity_before, lag(quantity_after, 1, 0) over (
            partition by warehouse_id, product_id order by quantity_before, id
          ) as previous_quantity
          from stock_movements
        ) history where quantity_before <> previous_quantity
      ) or exists (
        select 1
        from stock_balances b
        full join (
          select warehouse_id, product_id, max(quantity_after) as on_hand, count(*) as version
          from stock_movements group by warehouse_id, product_id
        ) h using (warehouse_id, product_id)
        where b.warehouse_id is null or b.on_hand <> coalesce(h.on_hand, 0)
          or b.version <> coalesce(h.version, 0)
      ) then
        raise exception 'Inventory migration found an inconsistent balance or movement chain';
      end if;
    end $$;
  `.execute(db);

  await sql`
    alter table stock_movements
      add column document_type text,
      add column document_id uuid,
      add column line_id uuid,
      add column balance_version integer,
      add column source_movement_id uuid references stock_movements(id) on delete restrict;
  `.execute(db);
  // Legacy movements only increase stock. Sort by the recorded quantity, not timestamps.
  await sql`
    with history as (
      select id, row_number() over (
        partition by warehouse_id, product_id order by quantity_before, id
      ) as version
      from stock_movements
    )
    update stock_movements m
        set document_type = 'PURCHASE_RECEIPT', document_id = l.receipt_id,
            line_id = l.id, balance_version = h.version
    from history h, purchase_receipt_lines l
    where h.id = m.id and l.id = m.receipt_line_id;
  `.execute(db);

  await sql`
    alter table stock_movements
      alter column document_type set not null,
      alter column document_id set not null,
      alter column line_id set not null,
      alter column balance_version set not null,
      alter column receipt_line_id drop not null,
      drop constraint stock_movements_kind_check,
      drop constraint stock_movements_delta_check,
      drop constraint stock_movements_quantity_before_check,
      add constraint stock_movement_event unique (document_type, document_id, line_id, kind),
      add constraint stock_movement_version unique (warehouse_id, product_id, balance_version),
      add constraint stock_movement_balance foreign key (warehouse_id, product_id)
        references stock_balances(warehouse_id, product_id) on delete restrict,
      add constraint stock_movement_positive_version check (balance_version > 0),
      add constraint stock_movement_receipt_line check (
        case when kind = 'RECEIPT' then receipt_line_id is not null and receipt_line_id = line_id
          else receipt_line_id is null end
      ),
      add constraint stock_movement_kind_quantity check (
        case
          when kind = 'RECEIPT' then document_type = 'PURCHASE_RECEIPT' and delta > 0
          when kind = 'STOCKTAKE' then document_type = 'STOCKTAKE' and quantity_after >= 0
          when kind = 'POS_SALE' then document_type = 'POS_INVOICE' and delta < 0 and quantity_after >= 0
          when kind = 'PICKUP' then document_type = 'SHIPMENT' and delta < 0 and quantity_after >= 0
          when kind = 'SALES_RETURN' then document_type = 'SALES_RETURN' and delta > 0
          when kind = 'PURCHASE_RETURN' then document_type = 'PURCHASE_RETURN' and delta < 0 and quantity_after >= 0
          when kind = 'DELIVERY_RETURN' then document_type = 'SHIPMENT' and delta > 0
          when kind = 'OPENING' then document_type = 'OPENING' and balance_version = 1 and quantity_before = 0
          else false
        end
      ),
      add constraint stock_movement_return_source check (
        (source_movement_id is not null) = (kind in ('SALES_RETURN', 'PURCHASE_RETURN', 'DELIVERY_RETURN'))
        and source_movement_id is distinct from id
      );
  `.execute(db);
  await sql`create index stock_movements_return_source on stock_movements (source_movement_id)
    where source_movement_id is not null`.execute(db);
  await sql`create index stock_movements_receipt_history on stock_movements (product_id, balance_version desc, id desc)
    where kind = 'RECEIPT'`.execute(db);
  await sql`alter table stock_balances drop column reserved,
    add constraint stock_balance_nonnegative_version check (version >= 0)`.execute(db);
}
