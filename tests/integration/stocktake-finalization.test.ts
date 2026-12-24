import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { up as installBalancedGuard, down as uninstallBalancedGuard } from '../../apps/server/migrations/066-stocktake-balanced-immutable.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stocktake_final_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const path = '/api/v1/stocktakes';
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let warehouse: string;
const cookie: Record<string, string> = {};
const user: Record<string, string> = {};

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Use a dedicated test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  warehouse = (await db.insertInto('warehouses').values({ code: 'ST', name: 'Kho kiểm thử' }).returning('id').executeTakeFirstOrThrow()).id;
  for (const name of ['admin', 'creator', 'other', 'reader', 'denied']) {
    const row = await db.insertInto('users').values({ subject: name, issuer: 'stocktake-test',
      display_name: name, role: name === 'admin' ? 'ADMIN' : 'STAFF' }).returning('id').executeTakeFirstOrThrow();
    user[name] = row.id;
    const cap = name === 'creator' || name === 'other' ? ['stocktake.view', 'stocktake.create'] : name === 'reader' ? ['stocktake.view'] : [];
    if (cap.length) await db.insertInto('user_permissions').values(cap.map(permission_code => ({ user_id: row.id, permission_code }))).execute();
    const token = randomUUID();
    cookie[name] = 'mya_session=' + token;
    await db.insertInto('sessions').values({ token_hash: createHash('sha256').update(token).digest('hex'), user_id: row.id,
      expires_at: new Date(Date.now() + 300000) }).execute();
  }
  const env: Config = { NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost:58080/realms/test', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test-only',
    S3_REGION: 'us-east-1', S3_BUCKET: 'test-stocktake', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1 };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
}, 45_000);
afterAll(async () => {
  await app?.close();
  storage?.destroy();
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});
const post = (payload: unknown, name = 'creator', from = origin) => app.inject({ method: 'POST', url: path,
  headers: { origin: from, cookie: cookie[name]!, 'content-type': 'application/json' }, payload: JSON.stringify(payload) });


let counter = 0;
async function sku(onHand?: number, average?: string) {
  counter += 1;
  const unit = await db.insertInto('units').values({ name: 'Cái ' + counter, normalized_name: 'cái ' + counter })
    .returning('id').executeTakeFirstOrThrow();
  const product = await db.insertInto('products').values({ sku: 'ST-' + counter, name: 'Mẫu', base_unit_id: unit.id })
    .returning(['id','sku']).executeTakeFirstOrThrow();
  if (onHand !== undefined) await db.insertInto('stock_balances').values({
    warehouse_id: warehouse, product_id: product.id, on_hand: onHand, version: 1,
    avg_cost: average ?? null,
  }).execute();
  return product;
}
const action = (id: string, suffix: string, payload: object, name = 'admin', from = origin) => app.inject({
  method: 'POST', url: path + '/' + id + '/' + suffix,
  headers: { origin: from, cookie: cookie[name]!, 'content-type': 'application/json' }, payload: JSON.stringify(payload),
});
async function draft(lines: { productId: string; version: number; actual: number | null }[]) {
  const created = await post({ requestId: randomUUID(), note: 'Kiểm thử', lines });
  expect(created.statusCode, created.body).toBe(201);
  const { id } = created.json<{ id: string }>();
  return db.selectFrom('stocktakes').select(['id','version']).where('id','=',id).executeTakeFirstOrThrow();
}

it('checks and names a changed SKU even if its original delta was zero', async () => {
  const a = await sku(3,'50');
  const b = await sku(0,'50');
  const row = await draft([{ productId: a.id, version: 1, actual: 2 }, { productId: b.id, version: 1, actual: 0 }]);
  const preview = await action(row.id, 'balance-preview', { expectedVersion: row.version });
  expect(preview.statusCode, preview.body).toBe(200);
  const ready = preview.json();
  expect(ready).toMatchObject({ canBalance: true, netDelta: -1, valueVnd: '-50.000000', lines: [
    { sku: a.sku, valueVnd: '-50.000000' }, { sku: b.sku, delta: 0, valueVnd: '0.000000' },
  ] });
  const receipt = await db.insertInto('purchase_receipts').values({ code: 'PN-ST-FIXTURE', supplier_name: 'NCC thử',
    created_by: user.admin!, warehouse_id: warehouse, status: 'DRAFT', note: '', completed_at: null }).returning('id').executeTakeFirstOrThrow();
  const recv = await db.insertInto('purchase_receipt_lines').values({ receipt_id: receipt.id, product_id: b.id, sku_snapshot: b.sku,
    name_snapshot: 'Mẫu', quantity: 1, unit_price_minor: '30' }).returning('id').executeTakeFirstOrThrow();
  await db.transaction().execute(trx => postStock(trx, { kind: 'RECEIPT', warehouseId: warehouse, documentId: receipt.id },
    [{ lineId: recv.id, productId: b.id, quantityBase: 1, netAmountVnd: '30' }]));
  const stale = await action(row.id, 'balance-preview', { expectedVersion: row.version });
  expect(stale.json()).toMatchObject({ canBalance: false, previewToken: null, valueVnd: null,
    lines: [{ issue: null }, { sku: b.sku, issue: 'RECOUNT', currentOnHand: 1 }] });
  const failed = await action(row.id, 'balance', { expectedVersion: row.version, previewToken: ready.previewToken, operationId: randomUUID() });
  expect(failed.statusCode, failed.body).toBe(409);
  expect(await db.selectFrom('stock_movements').select('id').where('document_id', '=', row.id).execute()).toEqual([]);
  expect((await db.selectFrom('stocktakes').select('status').where('id', '=', row.id).executeTakeFirstOrThrow()).status).toBe('DRAFT');
});

it('keeps valuations Admin-only; binds previews, finalizes once and stores exact immutable snapshot', async () => {
  const a = await sku(2,'18.125000');
  const b = await sku();
  const row = await draft([{ productId: a.id, version: 1, actual: 1 }, { productId: b.id, version: 0, actual: 2 }]);
  expect((await action(row.id, 'balance-preview', { expectedVersion: row.version }, 'creator')).statusCode).toBe(403);
  const needsCost = await action(row.id, 'balance-preview', { expectedVersion: row.version });
  expect(needsCost.json()).toMatchObject({ canBalance: false, lines: [{ issue: null }, { issue: 'COST_REQUIRED', requiresInitialCost: true }] });
  const initialCosts = [{ productId: b.id, unitCost: '10.250000' }];
  const valid = await action(row.id, 'balance-preview', { expectedVersion: row.version, initialCosts });
  expect(valid.statusCode, valid.body).toBe(200);
  expect(valid.json()).toMatchObject({ netDelta: 1, valueVnd: '2.375000' });
  const body = { expectedVersion: row.version, previewToken: valid.json().previewToken, operationId: randomUUID(), initialCosts };
  expect((await action(row.id, 'balance', { ...body, initialCosts: [{ productId: b.id, unitCost: '11' }] })).statusCode).toBe(409);
  const [one, replay] = await Promise.all([action(row.id,'balance',body), action(row.id,'balance',body)]);
  expect(one.statusCode, one.body).toBe(200);
  expect(replay.statusCode, replay.body).toBe(200);
  expect(one.json()).toMatchObject({ status: 'BALANCED' });
  expect(replay.json()).toEqual(one.json());
  expect((await action(row.id, 'balance', { ...body, operationId: randomUUID() })).statusCode).toBe(409);
  expect((await action(row.id, 'cancel', { reason: 'Không được hủy' }, 'creator')).statusCode).toBe(409);
  const state = await db.selectFrom('stocktakes').select(['final_snapshot','finalized_at','version']).where('id','=',row.id).executeTakeFirstOrThrow();
  expect(state.version).toBe(row.version + 1);
  expect(state.final_snapshot).toMatchObject({ postedAt: state.finalized_at?.toISOString(), valueVnd: '2.375000', lines: [
    { productId: a.id, quantityBefore: 2, actual: 1, valueVnd: '-18.125000', movementId: expect.any(String) },
    { productId: b.id, quantityBefore: 0, actual: 2, valueVnd: '20.500000', movementId: expect.any(String) },
  ] });
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',row.id).execute()).toHaveLength(2);
});

it('enforces finalized stocktake immutability in PostgreSQL and permits an audited note edit', async () => {
  const product = await sku(2, '50');
  const other = await sku();
  const row = await draft([{ productId: product.id, version: 1, actual: 3 }]);
  const input = { expectedVersion: row.version };
  const preview = await action(row.id, 'balance-preview', input);
  expect(preview.statusCode, preview.body).toBe(200);
  const command = { ...input, previewToken: preview.json().previewToken, operationId: randomUUID() };
  expect((await action(row.id, 'balance', command)).statusCode).toBe(200);
  const readHeader = () => db.selectFrom('stocktakes').selectAll().where('id','=',row.id).executeTakeFirstOrThrow();
  const readLines = () => db.selectFrom('stocktake_lines').selectAll().where('stocktake_id','=',row.id).execute();
  const readBalances = () => db.selectFrom('stock_balances').selectAll().where('product_id','=',product.id).execute();
  const readMovements = () => db.selectFrom('stock_movements').selectAll().where('document_id','=',row.id).execute();
  const header = await readHeader();
  const lines = await readLines();
  const balances = await readBalances();
  const movements = await readMovements();
  const line = lines[0]!;
  const headerError = { code: '23514', constraint: 'stocktake_balanced_immutable' };
  const lineError = { code: '23514', constraint: 'stocktake_balanced_lines_immutable' };

  // These writes bypass the HTTP layer; both replacement header states would
  // previously have satisfied the final-state CHECK constraint.
  for (const status of ['CANCELLED','DRAFT']) {
    await expect(sql`update stocktakes set status=${status}, final_snapshot=null,
      cancel_reason=${status === 'CANCELLED' ? 'Sửa trái phép' : null},
      finalized_at=${status === 'CANCELLED' ? header.finalized_at : null},
      finalized_by=${status === 'CANCELLED' ? header.finalized_by : null},
      final_operation_id=null, final_input_hash=null where id=${row.id}`.execute(db)).rejects.toMatchObject(headerError);
  }
  await expect(sql`update stocktakes set final_snapshot='{}'::jsonb where id=${row.id}`.execute(db)).rejects.toMatchObject(headerError);
  await expect(db.updateTable('stocktakes').set({ code: 'CHANGED' }).where('id','=',row.id).execute()).rejects.toMatchObject(headerError);
  await expect(db.updateTable('stocktakes').set({ note: 'No version' }).where('id','=',row.id).execute()).rejects.toMatchObject(headerError);
  await expect(db.deleteFrom('stocktakes').where('id','=',row.id).execute()).rejects.toMatchObject(headerError);
  await expect(db.updateTable('stocktake_lines').set({ actual_quantity: 100 }).where('id','=',line.id).execute()).rejects.toMatchObject(lineError);
  await expect(db.deleteFrom('stocktake_lines').where('id','=',line.id).execute()).rejects.toMatchObject(lineError);
  const otherDraft = await draft([{ productId: other.id, version: 0, actual: 0 }]);
  const otherLine = await db.selectFrom('stocktake_lines').selectAll().where('stocktake_id','=',otherDraft.id).executeTakeFirstOrThrow();
  await expect(db.insertInto('stocktake_lines').values({ ...otherLine, id: randomUUID(),stocktake_id: row.id,position: 1 }).execute()).rejects.toMatchObject(lineError);
  await expect(db.updateTable('stocktake_lines').set({ stocktake_id: otherDraft.id, position: 1 }).where('id','=',line.id).execute()).rejects.toMatchObject(lineError);
  await expect(db.updateTable('stocktake_lines').set({ stocktake_id: row.id, position: 1 }).where('id','=',otherLine.id).execute()).rejects.toMatchObject(lineError);
  expect(await readHeader()).toEqual(header);
  expect(await readLines()).toEqual(lines);

  const note = await app.inject({ method:'PATCH',url: path + '/' + row.id + '/note',
    headers: { origin, cookie:cookie.admin!, 'content-type':'application/json' },
    payload: JSON.stringify({ expectedVersion: header.version, note:'Ghi chú sau cân bằng' }) });
  expect(note.statusCode, note.body).toBe(200);
  const changed = await readHeader();
  expect(changed).toEqual({ ...header, note:'Ghi chú sau cân bằng',version:header.version+1,updated_at:changed.updated_at });
  expect(await readLines()).toEqual(lines);
  expect(await readBalances()).toEqual(balances);
  expect(await readMovements()).toEqual(movements);
  expect(await db.selectFrom('audit_logs').select(['action','details']).where('entity_id','=',row.id).where('action','=','stocktake.note').execute())
    .toEqual([{ action:'stocktake.note', details:{ before:{note:header.note}, after:{note:'Ghi chú sau cân bằng'} } }]);
  expect((await action(row.id,'balance',command)).statusCode).toBe(200);
  expect(await readMovements()).toEqual(movements);
  // Migration rollback/reapply on an already finalized row is metadata-only.
  await db.transaction().execute(uninstallBalancedGuard);
  await db.transaction().execute(installBalancedGuard);
  expect(await readHeader()).toEqual(changed);
  expect(await readLines()).toEqual(lines);
  expect(await readBalances()).toEqual(balances);
  expect(await readMovements()).toEqual(movements);
  await expect(db.updateTable('stocktake_lines').set({ actual_quantity: 4 }).where('id','=',line.id).execute()).rejects.toMatchObject(lineError);
});

it('serializes direct draft line changes with balancing and rejects the stale preview', async () => {
  const product = await sku(2,'50');
  const row = await draft([{productId:product.id,version:1,actual:3}]);
  const input = {expectedVersion:row.version};
  const preview = await action(row.id,'balance-preview',input);
  expect(preview.statusCode, preview.body).toBe(200);
  let balancing: ReturnType<typeof action> | undefined;
  let blocked = false;
  await db.transaction().execute(async trx => {
    const { rows: [backend] } = await sql<{ pid: number }>`select pg_backend_pid() as pid`.execute(trx);
    await trx.updateTable('stocktake_lines').set({actual_quantity:4}).where('stocktake_id','=',row.id).execute();
    balancing = action(row.id,'balance',{...input,previewToken:preview.json().previewToken,operationId:randomUUID()});
    // Observe the actual server-side lock wait, not a timed guess. Without
    // the line trigger the finalizer can see the old count and post before commit.
    for (let attempt = 0; attempt < 100; attempt++) {
      const { rows: [wait] } = await sql<{ blocked: boolean }>`select exists(
        select 1 from pg_stat_activity where datname = current_database()
          and ${backend!.pid} = any(pg_blocking_pids(pid))
      ) as blocked`.execute(root);
      if (wait?.blocked) { blocked = true; break; }
      await delay(25);
    }
  });
  expect(blocked).toBe(true);
  const denied = await balancing!;
  expect(denied.statusCode, denied.body).toBe(409);
  expect(denied.json().code).toBe('STOCKTAKE_PREVIEW_CHANGED');
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',row.id).execute()).toEqual([]);
});


it('distinguishes zero from uncounted and lets only the creator or Admin cancel without stock writes', async () => {
  const a = await sku();
  const row = await draft([{ productId: a.id, version: 0, actual: null }]);
  const preview = await action(row.id, 'balance-preview', { expectedVersion: row.version });
  expect(preview.json()).toMatchObject({ canBalance: false, lines: [{ issue: 'UNCOUNTED', actual: null }] });
  const zero = await draft([{ productId: a.id, version: 0, actual: 0 }]);
  const valid = await action(zero.id, 'balance-preview', { expectedVersion: zero.version });
  expect(valid.json()).toMatchObject({ canBalance: true, valueVnd: '0.000000' });
  const done = await action(zero.id, 'balance', { expectedVersion: zero.version, previewToken: valid.json().previewToken, operationId: randomUUID() });
  expect(done.statusCode, done.body).toBe(200);
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',zero.id).execute()).toEqual([]);
  const payload = { reason: 'Đếm lại', expectedVersion: row.version, operationId: randomUUID() };
  await db.updateTable('stocktakes').set({ assigned_to: user.other! }).where('id','=',row.id).execute();
  expect((await action(row.id,'cancel',payload,'other')).statusCode).toBe(404);
  expect((await action(row.id,'cancel',payload,'creator','http://localhost:9999')).statusCode).toBe(403);
  const first = await action(row.id,'cancel',payload,'creator');
  expect(first.statusCode, first.body).toBe(200);
  expect(first.json()).toMatchObject({ status: 'CANCELLED' });
  expect((await action(row.id,'cancel',payload,'creator')).statusCode).toBe(200);
  expect((await action(row.id,'cancel',{ ...payload, reason: 'Khác' },'creator')).statusCode).toBe(409);
  expect(await db.selectFrom('stock_movements').select('id').where('document_id','=',row.id).execute()).toEqual([]);
});
