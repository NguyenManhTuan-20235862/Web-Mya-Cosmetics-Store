import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';

export const receiptWorkspaceProductQuery = z.strictObject({ q: z.string().trim().max(100).default('') });

const folded = (value: RawBuilder<unknown>) =>
  sql`lower(translate(normalize(${value}, NFD), ${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'}, 'Dd'))`;

function unitPrice(base: string | null, factor: number) {
  if (base === null) return null;
  const match = /^(\d+)(?:\.(\d{1,6}))?$/u.exec(base);
  if (!match) return null;
  const value = (BigInt(match[1]!) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0'))) * BigInt(factor);
  const whole = value / 1_000_000n;
  if (whole > 999_999_999_999n) return null;
  const decimal = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/u, '');
  return whole.toString() + (decimal ? '.' + decimal : '');
}

export async function listReceiptWorkspaceProducts(db: Kysely<Schema>, q: string, admin: boolean) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const warehouse = await trx.selectFrom('warehouses').select('id').where('active', '=', true).executeTakeFirst();
    const products = await trx.selectFrom('products as p').select(['p.id','p.sku','p.name','p.barcode','p.base_unit_id','p.active'])
      // ADR 0011: stopped SKUs remain receivable; expose state for a warning.
      .$if(Boolean(q), query => query.where(eb => eb.or([
        sql<boolean>`strpos(lower(p.sku),lower(${q})) > 0`,
        sql<boolean>`strpos(${folded(sql`p.name`)},${folded(sql`${q}::text`)}) > 0`,
        sql<boolean>`strpos(lower(coalesce(p.barcode,'')),lower(${q})) > 0`,
      ])))
      .orderBy('p.sku').orderBy('p.id').limit(20).execute();
    if (!products.length) return [];
    const productIds = products.map(product => product.id);
    const units = await trx.selectFrom('product_units as u').innerJoin('units as label','label.id','u.unit_id')
      .select(['u.product_id','u.unit_id as id','label.name','u.factor'])
      .where('u.product_id','in',productIds).where('u.active','=',true).orderBy('u.factor').orderBy('u.unit_id').execute();
    const stock = warehouse ? await trx.selectFrom('stock_balances').select(['product_id','on_hand'])
      .where('warehouse_id','=',warehouse.id).where('product_id','in',productIds).execute() : [];
    const costs = admin && warehouse ? (await sql<{ product_id: string; cost: string }>`
      select product_id, cost::text from receipt_last_purchase_costs
      where warehouse_id = ${warehouse.id}::uuid and product_id = any(${productIds}::uuid[])
    `.execute(trx)).rows : [];
    const stockById = new Map(stock.map(row => [row.product_id, row.on_hand]));
    const costById = new Map(costs.map(row => [row.product_id, row.cost]));
    return products.map(({ base_unit_id, ...product }) => {
      const productUnits = units.filter(unit => unit.product_id === product.id).map(({ id, name, factor }) => ({ id, name, factor }));
      const selectable: { id: string | null; name: string; factor: number }[] = base_unit_id
        ? productUnits
        : [{ id: null, name: 'Đơn vị cơ bản', factor: 1 }, ...productUnits];
      return { ...product, units: selectable.map(unit => ({ ...unit,
        referencePrice: unitPrice(costById.get(product.id) ?? null, unit.factor),
        onHand: warehouse ? Math.floor((stockById.get(product.id) ?? 0) / unit.factor) : null,
      })) };
    });
  });
}

export async function listReceiptWorkspaceReceivers(db: Kysely<Schema>) {
  return db.selectFrom('users').select(['id','display_name as name']).where('active','=',true)
    .orderBy('display_name').orderBy('id').execute();
}
