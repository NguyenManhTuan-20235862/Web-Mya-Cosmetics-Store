import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addProductVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { listRelatedSkus } from '../../apps/server/src/modules/catalog/service.js';
import { makeDb } from '../../apps/server/src/platform/db.js';

const schema = 'related_skus_' + randomUUID().replaceAll('-', '');
const currentId = randomUUID();
const siblingId = randomUUID();
const archivedUnassignedId = randomUUID();
const otherArchivedId = randomUUID();
const archivedAssignedId = randomUUID();
const standaloneId = randomUUID();

let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let baseUnit: { id: string; name: string };

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await initial(db);
  await db.transaction().execute(addPermissions);
  await addBaseUnits(db);
  await db.transaction().execute(addProductGroups);
  await db.transaction().execute(addProductVariants);
  await addProductStockThresholds(db);

  const [group, unrelatedGroup] = await db.insertInto('product_groups').values([
    { name: 'Son màu' }, { name: 'Son dưỡng' },
  ]).returning('id').execute();
  baseUnit = await db.insertInto('units').values({ name: 'Thỏi', normalized_name: 'thỏi' })
    .returning(['id', 'name']).executeTakeFirstOrThrow();
  await db.insertInto('products').values([
    { id: currentId, sku: 'SON-02', name: 'Đỏ', product_group_id: group.id, base_unit_id: baseUnit.id, sale_price_vnd: '0', barcode: '123' },
    { id: siblingId, sku: 'SON-01', name: 'Cam', product_group_id: group.id },
    { id: archivedUnassignedId, sku: 'SON-03', name: 'Hồng', product_group_id: group.id, active: false },
    { id: otherArchivedId, sku: 'SON-04', name: 'Tím', product_group_id: group.id, active: false },
    { id: archivedAssignedId, sku: 'SON-05', name: 'Nâu', product_group_id: group.id, active: false, base_unit_id: baseUnit.id },
    { sku: 'SON-06', name: 'Son dưỡng', product_group_id: unrelatedGroup.id },
    { id: standaloneId, sku: 'DON-01', name: 'Hàng đơn' },
  ]).execute();

  const warehouse = await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' })
    .returning('id').executeTakeFirstOrThrow();
  const oldWarehouse = await db.insertInto('warehouses').values({ code: 'OLD', name: 'Kho cũ', active: false })
    .returning('id').executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values([
    { warehouse_id: warehouse.id, product_id: currentId, on_hand: 3 },
    { warehouse_id: oldWarehouse.id, product_id: currentId, on_hand: 8 },
    { warehouse_id: oldWarehouse.id, product_id: siblingId, on_hand: 5 },
  ]).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

describe('related SKUs', () => {
  it('returns the current SKU and active siblings sorted by SKU with active warehouse stock', async () => {
    expect(await listRelatedSkus(db, currentId, 'STAFF')).toStrictEqual([
      { id: siblingId, sku: 'SON-01', name: 'Cam', onHand: 0, minStock: 5, maxStock: 999_999_999, baseUnit: null },
      { id: currentId, sku: 'SON-02', name: 'Đỏ', onHand: 3, minStock: 5, maxStock: 999_999_999, baseUnit, salePrice: 0 },
    ]);
  });

  it('includes only the requested archived SKU for an admin, including an assigned SKU', async () => {
    const rows = await listRelatedSkus(db, archivedUnassignedId, 'ADMIN');
    expect(rows.map(row => row.id)).toEqual([siblingId, currentId, archivedUnassignedId]);
    await expect(listRelatedSkus(db, archivedUnassignedId, 'STAFF'))
      .rejects.toMatchObject({ status: 404, code: 'PRODUCT_NOT_FOUND' });
    expect((await listRelatedSkus(db, archivedAssignedId, 'ADMIN')).map(row => row.id))
      .toEqual([siblingId, currentId, archivedAssignedId]);
    await expect(listRelatedSkus(db, archivedAssignedId, 'STAFF'))
      .rejects.toMatchObject({ status: 404, code: 'PRODUCT_NOT_FOUND' });
  });

  it('returns an empty array for standalone SKUs and a 404 for unknown SKUs', async () => {
    expect(await listRelatedSkus(db, standaloneId, 'STAFF')).toEqual([]);
    await expect(listRelatedSkus(db, randomUUID(), 'ADMIN'))
      .rejects.toMatchObject({ status: 404, code: 'PRODUCT_NOT_FOUND' });
  });
});
