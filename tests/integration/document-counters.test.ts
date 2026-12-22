import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { up as counters } from '../../apps/server/migrations/015-document-counters.js';
import { nextDocumentCode, allocateSkus } from '../../apps/server/src/platform/document-codes.js';
import { createProduct, productSchema } from '../../apps/server/src/modules/catalog/service.js';
import { createDraft } from '../../apps/server/src/modules/receiving/receipts.js';

const schema = 'codes_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let actor: string;
let baseUnitId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Isolated database required');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  for (const migration of Object.values(migrations)) await db.transaction().execute(migration.up);
  await db.insertInto('warehouses').values({ code: 'TEST', name: 'Test' }).execute();
  actor = (await db.insertInto('users').values({ issuer: 'test', subject: 'test', display_name: 'Owner', role: 'ADMIN' })
    .returning('id').executeTakeFirstOrThrow()).id;
  baseUnitId = (await db.insertInto('units').values({ name: 'Cái', normalized_name: 'cái' })
    .returning('id').executeTakeFirstOrThrow()).id;
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

const create = (sku?: string) => createProduct(db, actor, productSchema.parse({ name: 'Son', sku, baseUnitId }));
const batch = Array.from({ length: 20 }, (_, index) => index + 1);
const code = (prefix: string, n: number) => prefix + String(n).padStart(6, '0');

it('serializes 20 SKU and 20 receipt saves, skipping manual codes without consuming rolled-back numbers', async () => {
  expect((await db.selectFrom('document_counters').select('prefix').execute()).map(row=>row.prefix).sort())
    .toEqual(['DH','HD','KH','KK','NCC','NCD','NV','PC','PN','PT','SP','TH','THN','VD']);
  const manual = await create(' sp000003 ');
  expect(manual.sku).toBe('SP000003');
  await expect(db.transaction().execute(async trx => {
    expect(await allocateSkus(trx, ['', 'SP000001', ''])).toEqual(['SP000002', 'SP000001', 'SP000004']);
    throw new Error('abort');
  })).rejects.toThrow('abort');
  const products = await Promise.all(batch.map(i => create(i % 2 ? undefined : '  ')));
  expect(products.map(p => p.sku).sort()).toEqual(batch.map(n => code('SP', n >= 3 ? n + 1 : n)));
  expect(productSchema.safeParse({ name: 'Bad', sku: '-bad', baseUnitId }).success).toBe(false);
  const line = { productId: manual.id, quantity: 1, unitPriceMinor: '123' };
  const draft = { supplier: 'NCC', note: '', lines: [line] };
  await expect(createDraft(db, actor, { ...draft, lines: [{ ...line, unitId: randomUUID() }] }))
    .rejects.toMatchObject({ code: 'UNIT_INVALID' });
  const receipts = await Promise.all(batch.map(() => createDraft(db, actor, draft)));
  expect(receipts.map(r => r.code).sort()).toEqual(batch.map(n => code('PN', n)));
  expect(await db.selectFrom('stock_movements').selectAll().execute()).toEqual([]);
}, 30000);

it('keeps other prefixes independent, expands past six digits and rolls back failed allocations', async () => {
  await db.transaction().execute(async trx => {
    await trx.updateTable('document_counters').set({ last_number: '999999' }).where('prefix', '=', 'HD').execute();
    expect(await nextDocumentCode(trx, 'HD')).toBe('HD1000000');
    expect(await nextDocumentCode(trx, 'THN')).toBe('THN000001');
    expect(await nextDocumentCode(trx, 'NCD')).toBe('NCD000001');
  });
  await expect(db.transaction().execute(async trx => {
    await nextDocumentCode(trx, 'TH');
    throw new Error('abort');
  })).rejects.toThrow('abort');
  expect(await db.transaction().execute(trx => nextDocumentCode(trx, 'TH'))).toBe('TH000001');
});

it('initializes from existing numeric codes without rewriting historical identifiers', async () => {
  await db.transaction().execute(async trx => {
    await sql`create temporary table products (sku text) on commit drop;
      create temporary table purchase_receipts (code text) on commit drop;
      insert into products values ('SP042852'), ('SPX9'), ('SP123');
      insert into purchase_receipts values ('PN1'), ('PN000226')`.execute(trx);
    const other = schema + '_legacy';
    await trx.schema.createSchema(other).execute();
    await sql`set local search_path to ${sql.id(other)}`.execute(trx);
    await counters(trx);
    expect(await allocateSkus(trx, [''])).toEqual(['SP042853']);
    expect(await nextDocumentCode(trx, 'PN')).toBe('PN000227');
    expect(await trx.selectFrom('purchase_receipts').select('code').where('code', '=', 'PN1').execute()).toHaveLength(1);
    await trx.schema.dropSchema(other).cascade().execute();
  });
});
