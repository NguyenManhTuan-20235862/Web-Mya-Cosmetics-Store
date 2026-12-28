import { up as addAuditClientIp } from '../../apps/server/migrations/120-audit-client-ip.js';
import {installCurrentHttpSecurity} from '../fixtures/legacy-http-security.js';
import { up as addCounters } from '../../apps/server/migrations/015-document-counters.js';
import { up as addPermissions } from '../../apps/server/migrations/014-account-permissions.js';
import { testAccount, type Profile } from './accounts.js';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { up as initial } from '../../apps/server/migrations/001-initial.js';
import { up as addBaseUnits } from '../../apps/server/migrations/002-product-base-units.js';
import { up as addProductGroups } from '../../apps/server/migrations/003-product-groups.js';
import { up as addVariants } from '../../apps/server/migrations/005-product-variants.js';
import { up as addNotes } from '../../apps/server/migrations/006-product-notes.js';
import { up as addProductFavorites } from '../../apps/server/migrations/007-product-favorites.js';
import { up as addProductStockThresholds } from '../../apps/server/migrations/008-product-stock-thresholds.js';
import { up as addCatalog } from '../../apps/server/migrations/011-catalog-master-data.js';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import { createProductGroup, productGroupSchema } from '../../apps/server/src/modules/catalog/product-variants.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { parse } from '../../apps/server/src/platform/problem.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'product_variants_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: string;
let unit: string;
let color: string;
let size: string;
let originalStock: Awaited<ReturnType<typeof inventory>>;

async function user(role: Profile) {
  return (await testAccount(db, role)).id;
}

async function headers(role: Profile) {
  const token = randomUUID();
  await db.insertInto('sessions').values({ user_id: await user(role), expires_at: new Date(Date.now() + 600_000),
    token_hash: createHash('sha256').update(token).digest('hex') }).execute();
  return { origin, cookie: 'mya_session=' + token };
}

async function inventory() {
  return {
    balances: await db.selectFrom('stock_balances').selectAll().execute(),
    movements: await db.selectFrom('stock_movements').selectAll().execute(),
  };
}

function draft(prefix: string) {
  return {
    name: 'Son kem ' + prefix,
    attributes: [{ attributeId: color, values: ['Đo\u0309   Đậm', 'Do'] }, { attributeId: size, values: ['Nhỏ', 'Vừa', 'Lớn'] }],
    variants: [['đỏ đậm', 'nhỏ'], ['đỏ đậm', 'vừa'], ['đỏ đậm', 'lớn'], ['do', 'nhỏ'], ['do', 'vừa']].map((values, index) => ({
      sku: prefix + '-' + (index + 1),
      baseUnitId: unit,
      barcode: index === 0 ? '  ' + prefix + '-X  ' : index === 1 ? prefix + '-x' : '',
      salePriceVnd: index === 0 ? 999_999_999_999 : index,
      values,
    })),
  };
}

async function create(input: unknown) {
  return createProductGroup(db, admin, parse(productGroupSchema, input));
}

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await db.transaction().execute(async trx => {
    await initial(trx);
    await addCounters(trx);
    await addPermissions(trx);
    await addBaseUnits(trx);
    await addProductGroups(trx);
    await addVariants(trx);
    await addNotes(trx);
    await addProductFavorites(trx);
    await addProductStockThresholds(trx);
    await addCatalog(trx);
  });

  admin = await user('ADMIN');
  const [colorRow, sizeRow] = await db.insertInto('product_attributes').values([
    { name: 'Màu', normalized_name: 'màu' }, { name: 'Cỡ', normalized_name: 'cỡ' },
  ]).returning('id').execute();
  color = colorRow!.id;
  size = sizeRow!.id;
  unit = (await db.insertInto('units').values({ name: 'Cây', normalized_name: 'cây' }).returning('id').executeTakeFirstOrThrow()).id;
  const legacy = await db.insertInto('products').values({ sku: 'LEGACY', name: 'Hàng cũ' }).returning('id').executeTakeFirstOrThrow();
  const warehouse = await db.insertInto('warehouses').values({ code: 'TEST', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('stock_balances').values({ warehouse_id: warehouse.id, product_id: legacy.id, on_hand: 12 }).execute();
  originalStock = await inventory();

  const env: Config = {
    APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/unused-test-provider', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test',
    S3_REGION: 'us-east-1', S3_BUCKET: 'unused-test-bucket', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  // This intentionally partial schema still serves the current HTTP app, whose audit INSERT now captures client IP.
  await db.transaction().execute(trx => addAuditClientIp(trx as unknown as Parameters<typeof addAuditClientIp>[0]));
  await db.transaction().execute(trx => installCurrentHttpSecurity(trx as unknown as Parameters<typeof installCurrentHttpSecurity>[0]));
  app = await createApp(env, db, storage);
  await app.init();
});

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

describe('product group creation', () => {
  it('assigns consecutive codes in input order for blank and omitted variant SKUs', async () => {
    const input = draft('AUTO');
    const [first, second, third] = input.variants;
    const { id } = await create({ ...input, variants: [
      { ...first!, sku: ' ' }, { ...second!, sku: undefined }, { ...third!, sku: ' auto-manual ' },
    ] });
    const rows = await db.selectFrom('products').select(['sku', 'barcode'])
      .where('product_group_id', '=', id).execute();
    const firstSku = rows.find(row => row.barcode === first!.barcode.trim())?.sku;
    const secondSku = rows.find(row => row.barcode === second!.barcode)?.sku;
    expect(firstSku).toMatch(/^SP\d{6,}$/);
    expect(secondSku).toMatch(/^SP\d{6,}$/);
    expect(BigInt(secondSku!.slice(2))).toBe(BigInt(firstSku!.slice(2)) + 1n);
    expect(rows.some(row => row.sku === 'AUTO-MANUAL')).toBe(true);
  });

  it('stores five selected variant combinations and an audit entry with inventory untouched', async () => {
    const { id } = await create(draft('HAPPY'));
    const group = await db.selectFrom('product_groups').select('name').where('id', '=', id).executeTakeFirstOrThrow();
    expect(group.name).toBe('Son kem HAPPY');
    const variants = await db.selectFrom('products')
      .select(['sku', 'name', 'barcode', 'base_unit_id', 'sale_price_vnd', 'variant_key'])
      .where('product_group_id', '=', id).orderBy('sku').execute();
    expect(variants.map(row => row.sku)).toEqual(['HAPPY-1', 'HAPPY-2', 'HAPPY-3', 'HAPPY-4', 'HAPPY-5']);
    expect(variants[0]).toMatchObject({
      name: 'Son kem HAPPY — Đỏ Đậm / Nhỏ', barcode: 'HAPPY-X', base_unit_id: unit, sale_price_vnd: '999999999999',
    });
    expect(variants.map(row => row.barcode)).toEqual(['HAPPY-X', 'HAPPY-x', null, null, null]);
    const combination = JSON.stringify([[color, 'đỏ đậm'], [size, 'nhỏ']].sort());
    expect(variants[0]?.variant_key).toBe(createHash('sha256').update(combination).digest('hex'));
    const page = await listProductCatalog(db, productCatalogQuery.parse({ q: 'HAPPY' }), { id: admin, role: 'ADMIN' });
    expect(page).toMatchObject({ totalGroups: 1, totalSkus: 5, items: [{ id, isGroup: true }] });
    expect(page.items[0]?.skus.find(row => row.sku === 'HAPPY-1')).toMatchObject({
      onHand: 0, minStock: 5, maxStock: 999_999_999, salePrice: 999_999_999_999, barcode: 'HAPPY-X', baseUnit: { id: unit, name: 'Cây' },
      attributes: expect.arrayContaining([{ id: color, name: 'Màu', value: 'Đỏ Đậm' }, { id: size, name: 'Cỡ', value: 'Nhỏ' }]),
    });
    expect(await db.selectFrom('audit_logs').selectAll().where('entity_id', '=', id).execute()).toEqual([
      expect.objectContaining({ actor_id: admin, action: 'product.group_create', details: { skuCount: 5 } }),
    ]);
    expect(await inventory()).toEqual(originalStock);
  });

  it('rejects invalid combinations, Cartesian overflow and missing foreign keys', async () => {
    const { attributes, variants, ...group } = draft('INVALID');
    const [first, second] = variants;
    for (const input of [
      { ...group, attributes, variants: [{ ...first, values: ['đỏ đậm'] }] },
      { ...group, attributes, variants: [{ ...first, values: ['xanh', 'nhỏ'] }] },
      { ...group, attributes, variants: [first, { ...second, values: ['ĐỎ ĐẬM', 'NHỎ'] }] },
      { ...group, attributes: [{ attributeId: color, values: ['Do', 'do'] }, attributes[1]], variants },
      { ...group, attributes: [attributes[0], { ...attributes[1], attributeId: color }], variants },
      { ...group, attributes: [attributes[0], { ...attributes[1], attributeId: randomUUID() }], variants },
      { ...group, attributes, variants: [{ ...first, baseUnitId: randomUUID() }] },
      { ...group, attributes, variants, name: 'X'.repeat(200) },
      { ...group, attributes: [{ attributeId: color, values: Array.from({ length: 51 }, (_, i) => 'V' + i) }, attributes[1]],
        variants: [{ ...first, values: ['V0', 'nhỏ'] }] },
    ]) {
      await expect(create(input)).rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' });
    }
    expect(await db.selectFrom('product_groups').select('id').where('name', '=', group.name).execute()).toEqual([]);
  });

  it('rolls back the entire group when an existing SKU conflicts', async () => {
    const { variants, ...group } = draft('ROLLBACK');
    await expect(create({ ...group, variants: [...variants.slice(0, 4), { ...variants[4], sku: ' legacy ' }] }))
      .rejects.toMatchObject({ status: 409, code: 'SKU_DUPLICATE' });
    expect(await db.selectFrom('product_groups').select('id').where('name', '=', group.name).execute()).toEqual([]);
    expect(await db.selectFrom('products').select('id').where('sku', 'like', 'ROLLBACK-%').execute()).toEqual([]);
    expect(await inventory()).toEqual(originalStock);
  });

  it('commits exactly one concurrent writer for each conflicting unique field', async () => {
    const left = draft('RACE-A');
    const right = draft('RACE-B');
    right.variants[0]!.sku = left.variants[0]!.sku;
    const barcodeLeft = draft('BARCODE-A');
    const barcodeRight = draft('BARCODE-B');
    barcodeRight.variants[0]!.barcode = barcodeLeft.variants[1]!.barcode;
    barcodeRight.variants[1]!.barcode = barcodeLeft.variants[0]!.barcode;
    for (const { first, second, code } of [
      { first: left, second: right, code: 'SKU_DUPLICATE' },
      { first: barcodeLeft, second: barcodeRight, code: 'BARCODE_DUPLICATE' },
    ]) {
      const results = await Promise.allSettled([create(first), create(second)]);
      expect(results).toEqual(expect.arrayContaining([
        expect.objectContaining({ status: 'fulfilled' }),
        expect.objectContaining({ status: 'rejected', reason: expect.objectContaining({ status: 409, code }) }),
      ]));
      expect(await db.selectFrom('product_groups').select('id').where('name', 'in', [first.name, second.name]).execute()).toHaveLength(1);
    }
    expect(await inventory()).toEqual(originalStock);
  });

  it('requires a permitted role, a valid Origin and a stock-free payload through Fastify', async () => {
    const fastify = app.getHttpAdapter().getInstance();
    const url = '/api/v1/product-groups';
    const staff = await headers('EDITOR');
    const category = await db.insertInto('categories').values({ name: 'Danh mục API' }).returning('id').executeTakeFirstOrThrow();
    const payload = { ...draft('API'), categoryId: category.id };
    expect((await fastify.inject({ method: 'POST', url, headers: { origin }, payload })).statusCode).toBe(401);
    expect((await fastify.inject({ method: 'POST', url, headers: await headers('NONE'), payload })).statusCode).toBe(403);
    const wrongOrigin = await fastify.inject({
      method: 'POST', url, headers: { ...staff, origin: 'http://localhost:5174' }, payload,
    });
    expect(wrongOrigin.statusCode).toBe(403);
    expect(wrongOrigin.json()).toMatchObject({ code: 'ORIGIN_REJECTED' });
    const forbiddenStock = { ...payload, variants: [{ ...payload.variants[0], onHand: 4 }] };
    expect((await fastify.inject({ method: 'POST', url, headers: staff, payload: forbiddenStock })).statusCode).toBe(422);
    const response = await fastify.inject({ method: 'POST', url, headers: staff, payload });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ id: expect.any(String) });
    expect(await inventory()).toEqual(originalStock);
  });
});
