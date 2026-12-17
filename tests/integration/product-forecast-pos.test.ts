import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { up as localPosSource } from '../../apps/server/migrations/022-local-pos-source.js';
import { readPostedPosCashWindow } from '../../apps/server/src/modules/catalog/product-forecast-pos-source.js';
import { completedForecastWindow } from '../../apps/server/src/modules/catalog/product-forecast.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import { confirmLocalPos, confirmLocalPosReturn } from '../../apps/server/src/modules/sales/pos-source.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrate, migrations } from '../../apps/server/src/platform/migrations.js';

const schema = 'cash_forecast_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Use an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  if (!Object.hasOwn(migrations, '022_local_pos_source')) await db.transaction().execute(localPosSource);
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

it('reads only qualified internal cash POS quantities within the exact half-open window', async () => {
  const { id: warehouse } = await db.insertInto('warehouses').values({ code: 'T', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow();
  const { id: actorId } = await db.insertInto('users').values({ issuer: 'forecast-test', subject: 'admin', display_name: 'T', role: 'ADMIN' })
    .returning('id').executeTakeFirstOrThrow();
  const { id: unit } = await db.insertInto('units').values({ name: 'Chai', normalized_name: 'chai' }).returning('id').executeTakeFirstOrThrow();
  await sql`insert into cashbook_cash_accounts (warehouse_id, name) values (${warehouse}, 'Quỹ thử')`.execute(db);
  const makeSku = async (sku: string) => {
    const { id } = await db.insertInto('products').values({ sku, name: sku, base_unit_id: unit, sale_price_vnd: '100' }).returning('id').executeTakeFirstOrThrow();
    await db.transaction().execute(trx => postStock(trx, { kind: 'OPENING', warehouseId: warehouse, documentId: randomUUID() },
      [{ lineId: randomUUID(), productId: id, unitCost: '10', quantityBase: 4 }]));
    return id;
  };
  const productId = await makeSku('POS-WINDOW');
  const nakedMovementSku = await makeSku('STOCK-ONLY');
  const ctx = { actor: { id: actorId, role: 'ADMIN' as const }, environment: 'test' as const };
  const invoice = await confirmLocalPos(db, ctx, { warehouseId: warehouse, requestId: randomUUID(), receivedCashVnd: '200',
    lines: [{ productId, quantity: 2, unitId: unit }] });
  const invoiceLineId = (await sql<{ id: string }>`select id from sales_pos_invoice_lines where invoice_id = ${invoice.id}`.execute(db)).rows[0]!.id;
  const returned = await confirmLocalPosReturn(db, ctx, { invoiceId: invoice.id, requestId: randomUUID(), refundedCashVnd: '100',
    reason: 'Trả thử', lines: [{ invoiceLineId, quantity: 1 }] });
  await db.transaction().execute(trx => postStock(trx, { kind: 'POS_SALE', warehouseId: warehouse, documentId: randomUUID() },
    [{ lineId: randomUUID(), productId: nakedMovementSku, quantityBase: 1 }]));
  const window = completedForecastWindow(new Date('2026-12-16T17:00:00Z'));
  const read = () => readPostedPosCashWindow(db, warehouse, [productId, nakedMovementSku], window);
  const saleDate = (value: Date) => sql`update sales_pos_invoices set completed_at = ${value} where id = ${invoice.id}`.execute(db);
  const returnDate = (value: Date) => sql`update sales_pos_returns set completed_at = ${value} where id = ${returned.id}`.execute(db);
  const beforeStart = new Date(+window.startsAt - 1);
  await saleDate(window.startsAt);
  await returnDate(new Date(+window.endsBefore - 1));
  expect(await read()).toEqual([{ productId, soldBaseUnits: '2', returnedBaseUnits: '1' }]);
  await saleDate(beforeStart);
  expect(await read()).toEqual([{ productId, soldBaseUnits: '0', returnedBaseUnits: '1' }]);
  await saleDate(window.startsAt);
  await returnDate(window.endsBefore);
  expect(await read()).toEqual([{ productId, soldBaseUnits: '2', returnedBaseUnits: '0' }]);
  await saleDate(window.endsBefore);
  expect(await read()).toEqual([]);
  await saleDate(window.startsAt);
  await sql`delete from cashbook_cash_entries where invoice_id = ${invoice.id}`.execute(db);
  expect(await read()).toEqual([]);
});
