import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { crc32, deflateSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { processPdfJob } from '../../apps/server/src/platform/pdf-jobs.js';
import { Storage } from '../../apps/server/src/platform/storage.js';
import { renderA4Html, renderReceiptHtml } from '../../apps/server/src/modules/documents/receipt-pdf.js';
import { renderPurchaseReturnHtml } from '../../apps/server/src/modules/documents/purchase-return-pdf.js';

const schema = 'branding72_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const profile = '/api/v1/settings/store-profile';
const logo = profile + '/logo';
const receipts = '/api/v1/purchase-receipts';
const returns = '/api/v1/purchase-returns';
const browserRequired = Boolean(process.env.CI || process.env.MYA_BRANDING_TEST);
const log = { error: () => undefined };
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let app: Awaited<ReturnType<typeof createApp>>;
let storage: Storage;
let admin: string;
let staff: string;
let privateStaff: string;
let noPrint: string;
let unitId: string;
let supplierId: string;
let productId: string;
let fundId: string;
let legacyDocId: string;
let denyUpload = false;
let pauseUpload: { arrived: () => void; released: Promise<void> } | undefined;
const objects = new Map<string, { body: Buffer; type: string }>();

const s3 = createServer(async (req, res) => {
  const key = new URL(req.url ?? '/', 'http://localhost').pathname.replace(/^\/brand-test\//u, '');
  if (req.method === 'PUT') {
    const chunks: Buffer[] = [];
    for await (const piece of req) chunks.push(piece as Buffer);
    if (denyUpload) { res.writeHead(503, { 'content-type': 'application/xml' }).end('<Error><Code>ServiceUnavailable</Code></Error>'); return; }
    if (pauseUpload) {
      const pending = pauseUpload;
      pauseUpload = undefined;
      pending.arrived();
      await pending.released;
    }
    objects.set(key, { body: Buffer.concat(chunks), type: req.headers['content-type'] ?? '' });
    res.writeHead(200, { etag: '"test-s3"' }).end();
  } else if (req.method === 'GET') {
    const value = objects.get(key);
    if (!value) { res.writeHead(404, { 'content-type': 'application/xml' }).end('<Error><Code>NoSuchKey</Code></Error>'); return; }
    res.writeHead(200, { 'content-type': value.type, 'content-length': value.body.length }).end(value.body);
  } else res.writeHead(405).end();
});

async function account(role: 'ADMIN' | 'STAFF', permissions: string[] = []) {
  const { id } = await db.insertInto('users').values({
    issuer: 'brand-test', subject: randomUUID(), role, display_name: 'Tài khoản thử',
  }).returning('id').executeTakeFirstOrThrow();
  if (permissions.length) await db.insertInto('user_permissions').values(permissions.map(permission_code => ({ user_id: id, permission_code }))).execute();
  const token = randomUUID();
  await db.insertInto('sessions').values({
    token_hash: createHash('sha256').update(token).digest('hex'), user_id: id, expires_at: new Date(Date.now() + 300_000),
  }).execute();
  return { id, cookie: 'mya_session=' + token };
}

beforeAll(async () => {
  if (!browserRequired) return;
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) throw Error('Requires isolated loopback *_test DB');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  const legacySchema = '038_store_profile';
  for (const [key, migration] of Object.entries(migrations)) {
    if (key > legacySchema) break;
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  const owner = await account('ADMIN');
  admin = owner.cookie;
  staff = (await account('STAFF', ['purchase.view', 'purchase.view.others', 'purchase.return.view', 'purchase.print'])).cookie;
  privateStaff = (await account('STAFF', ['purchase.view', 'purchase.return.view', 'purchase.print'])).cookie;
  noPrint = (await account('STAFF', ['purchase.view', 'purchase.view.others', 'purchase.return.view'])).cookie;
  unitId = (await db.insertInto('units').values({ name: 'Chai', normalized_name: 'chai' }).returning('id').executeTakeFirstOrThrow()).id;
  productId = (await db.insertInto('products').values({ name: 'Sản phẩm thử', sku: 'BRAND-01', base_unit_id: unitId })
    .returning('id').executeTakeFirstOrThrow()).id;
  supplierId = (await db.insertInto('suppliers').values({ name: 'Nhà cung cấp thử' }).returning('id').executeTakeFirstOrThrow()).id;
  const { id: warehouse } = await db.insertInto('warehouses').values({ code: 'CENTRAL', name: 'Kho thử' }).returning('id').executeTakeFirstOrThrow();
  fundId = (await sql<{ id: string }>`insert into cashbook_cash_accounts(warehouse_id,name)
    values (${warehouse},'Quỹ nghiệm thu') returning id`.execute(db)).rows[0]!.id;
  const sale = (await sql<{ id: string }>`insert into sales_pos_invoices(warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,completed_at)
    values (${warehouse},${fundId},${owner.id},${randomUUID()},'fixture','HD-S73',500000,now()) returning id`.execute(db)).rows[0]!.id;
  await sql`insert into cashbook_cash_entries (account_id,code,amount_vnd,invoice_id,created_by,posted_at)
    values (${fundId},'PT-S73',500000,${sale},${owner.id},now())`.execute(db);

  // A document already queued before the branding/PDF migrations must retain the previous template.
  const old = (await sql<{ id: string }>`insert into purchase_receipts(code,status,warehouse_id,supplier_name,note,created_by,completed_at)
    values ('LEGACY-S73','COMPLETED',${warehouse},'NCC cũ','',${owner.id},'2026-01-01T01:00:00Z') returning id`.execute(db)).rows[0]!.id;
  const legacy = { templateVersion: 'receipt-v1', code: 'LEGACY-S73', supplier: 'NCC cũ', note: '', completedAt: '2026-01-01T01:00:00Z',
    totalMinor: '1000', lines: [{sku: 'LEGACY', name: 'Hàng cũ', quantity: 1, unitPriceMinor: '1000', lineTotalMinor: '1000'}] };
  legacyDocId = (await db.insertInto('documents').values({ receipt_id: old, snapshot: JSON.stringify(legacy),
    status: 'PENDING', object_key: null, sha256: null }).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('jobs').values({ document_id: legacyDocId, status:'PENDING', lease_until: null, claim_token: null, last_error: null }).execute();
  // Upgrade the historical fixture to the full schema used by the current receipt writer.
  for (const [key, migration] of Object.entries(migrations)) {
    if (key <= legacySchema) continue;
    await db.transaction().execute(trx => migration.up(trx as unknown as Parameters<typeof migration.up>[0]));
  }
  await new Promise<void>(resolve => { s3.listen(0, '127.0.0.1', resolve); });
  const address = s3.address();
  if (!address || typeof address === 'string') throw Error('No local S3 fixture port');
  const env: Config = {
    NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost/auth-unused', OIDC_CLIENT_ID: 'fixture', OIDC_CLIENT_SECRET: 'fixture',
    S3_BUCKET: 'brand-test', S3_ENDPOINT: 'http://127.0.0.1:' + address.port, S3_REGION: 'us-east-1',
    S3_ACCESS_KEY: 'test-only', S3_SECRET_KEY: 'test-only', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1,
  };
  storage = new Storage(env);
  app = await createApp(env, db, storage);
  await app.init();
});

afterAll(async () => {
  await app?.close();
  storage?.destroy();
  if (s3.listening) { s3.closeAllConnections(); await new Promise<void>(resolve => { s3.close(() => resolve()); }); }
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schema).ifExists().cascade().execute();
    await root.destroy();
  }
});

function png(red: number, padding = 0) {
  const chunk = (type: string, bytes: Buffer) => {
    const kind = Buffer.concat([Buffer.from(type), bytes]);
    const out = Buffer.alloc(kind.length + 8);
    out.writeUInt32BE(bytes.length); kind.copy(out, 4);
    out.writeUInt32BE(crc32(kind), out.length - 4);
    return out;
  };
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR', Buffer.from([0,0,0,1,0,0,0,1,8,2,0,0,0])),
    ...(padding ? [chunk('tEXt', Buffer.concat([Buffer.from('Comment\0'), Buffer.alloc(padding, 65)]))] : []),
    chunk('IDAT', deflateSync(Buffer.from([0, red, 20, 30]))), chunk('IEND', Buffer.alloc(0))]);
}
function read(url: string, cookie = admin) {
  return app.inject({ method: 'GET', url, headers: { cookie } });
}
function mut(method: 'POST' | 'PATCH' | 'DELETE', url: string, body?: object) {
  return app.inject({ method, url, ...(body ? { payload: body } : {}), headers: { cookie: admin, origin } });
}
function put(version: number, payload: Buffer, contentType = 'image/png', cookie = admin, sender = origin) {
  return app.inject({ method: 'PUT', url: logo + '?expectedVersion=' + version, payload,
    headers: { cookie, origin: sender, 'content-type': contentType } });
}
const businessTables = [
  'stock_balances', 'stock_movements', 'purchase_receipts', 'purchase_receipt_lines', 'purchase_returns', 'purchase_return_lines',
  'supplier_receipt_debt_entries', 'supplier_purchase_return_debt_entries', 'cashbook_cash_entries', 'sales_pos_invoices', 'documents',
];
async function businessState() {
  const rows = await Promise.all(businessTables.map(async table => (await sql<{ record: unknown }>`
    select to_jsonb(t) as record from ${sql.table(table)} as t order by to_jsonb(t)::text
  `.execute(db)).rows.map(row => row.record)));
  return Object.fromEntries(businessTables.map((table, index) => [table, rows[index]!]));
}
// Chromium timestamps vary between renders. Keep all page, font and image streams in the comparison.
function pdfDigest(pdf: Buffer) {
  const normalized = pdf.toString('latin1').replace(/\/(CreationDate|ModDate) \(D:\d{14}/gu, '/$1 (D:00000000000000');
  return createHash('sha256').update(normalized, 'latin1').digest('hex');
}

async function postedReceipt(paid = '0', quantity = 4, unitPriceMinor = '123456') {
  const draft = await mut('POST', receipts + '/workspace', {
    supplierId, requestId: randomUUID(), discountType: 'AMOUNT', discountValue: '0',
    lines: [{ productId, unitId, quantity, unitPriceMinor, discountType: 'AMOUNT', discountValue: '0' }],
  });
  expect(draft.statusCode, draft.body).toBe(201);
  const { id, version } = draft.json();
  const posted = await mut('POST', receipts + '/' + id + '/post', { expectedVersion: version, operationId: randomUUID(), paidVnd: paid, ...(paid === '0' ? {} : { cashAccountId: fundId }) });
  expect(posted.statusCode, posted.body).toBe(200);
  return { id, documentId: posted.json().documentId as string };
}

it.skipIf(!browserRequired)('keeps historic logos and metadata through S3, receipt commits, return commits and PDF generation', async () => {
  const a = png(35, 310_000); const b = png(90);
  expect((await read(logo, '')).statusCode).toBe(401);
  expect((await read(logo, staff)).statusCode).toBe(403);
  expect((await put(1, a, 'image/png', staff)).statusCode).toBe(403);
  expect((await put(1, a, 'image/png', admin, 'http://127.0.0.1:5174')).statusCode).toBe(403);
  expect((await put(1, a, 'image/jpeg')).statusCode).toBe(422);
  expect((await put(1, a, 'image/svg+xml')).statusCode).toBe(415);
  expect((await put(1, Buffer.alloc(2_097_153))).statusCode).toBe(413);
  const first = await put(1, a);
  expect(first.statusCode, first.body).toBe(200);
  const aId = first.json().logo.id as string;
  expect((await read(logo)).rawPayload.equals(a)).toBe(true);
  expect((await put(2, a)).json().version).toBe(2);
  expect((await put(1, b)).statusCode).toBe(409);
  denyUpload = true;
  expect((await put(2, b)).statusCode).toBe(503);
  denyUpload = false;
  expect((await read(profile)).json().logo.id).toBe(aId);

  let arrived!: () => void; let resume!: () => void;
  const reachedS3 = new Promise<void>(resolve => { arrived = resolve; });
  const released = new Promise<void>(resolve => { resume = resolve; });
  pauseUpload = { arrived, released };
  const competingUpload = put(2, b);
  try {
    await Promise.race([reachedS3, competingUpload.then(response => { throw new Error('Expected staged S3 upload, got ' + response.statusCode); })]);
    expect((await mut('PATCH', profile, { expectedVersion: 2, name: 'Mya A', addressLine: 'Đường A', provinceCode: '01',
      wardCode: '00004', phone: '0901234567' })).statusCode).toBe(200);
  } finally { resume(); }
  expect((await competingUpload).statusCode).toBe(409);
  expect((await read(profile)).json()).toMatchObject({ name: 'Mya A', logo: { id: aId }, version: 3 });
  const receiptA = await postedReceipt('10000', 8, '120000.125');
  const payment = await sql`select account_name_snapshot from cashbook_cash_entries
    where purchase_receipt_id = ${receiptA.id}`.execute(db);
  expect(payment.rows).toEqual([{ account_name_snapshot: 'Quỹ nghiệm thu' }]);
  const source = await read('/api/v1/purchase-return-sources/' + receiptA.id);
  expect(source.statusCode, source.body).toBe(200);
  const sourceLine = source.json().lines[0].id;
  const draft = await mut('POST', returns, { receiptId: receiptA.id, requestId: randomUUID(),
    lines: [{ receiptLineId: sourceLine, quantity: 1 }] });
  expect(draft.statusCode, draft.body).toBe(201);
  const ret = draft.json();
  const beforeSettings = await businessState();
  const replacement = await put(3, b);
  expect(replacement.statusCode, replacement.body).toBe(200);
  const bId = replacement.json().logo.id;
  expect((await mut('PATCH', profile, { expectedVersion: 4, name: 'Mya B', addressLine: 'Đường B' })).statusCode).toBe(200);
  expect(await businessState()).toEqual(beforeSettings);
  const receiptB = await postedReceipt('0', 8, '125000.125');

  const action = { expectedVersion: ret.version, operationId: randomUUID() };
  const result = await mut('POST', returns + '/' + ret.id + '/post', action);
  expect(result.statusCode, result.body).toBe(200);
  expect((await mut('POST', returns + '/' + ret.id + '/post', action)).json()).toMatchObject(result.json());
  const docs = await db.selectFrom('documents').selectAll().execute();
  expect(docs).toHaveLength(4);
  const aDoc = docs.find(d => d.id === receiptA.documentId)!;
  const bDoc = docs.find(d => d.id === receiptB.documentId)!;
  const returned = docs.find(d => d.purchase_return_id === ret.id)!;
  expect(aDoc.snapshot).toMatchObject({ templateVersion: 'receipt-v1', storeBrand: {
    name: 'Mya A', address: 'Đường A, Phường Ba Đình, Thành phố Hà Nội', phone: '0901234567', logoAssetId: aId,
  } });
  expect(bDoc.snapshot).toMatchObject({ storeBrand: { name: 'Mya B', logoAssetId: bId } });
  expect(aDoc.snapshot).toMatchObject({ totalMinor: '960001', lines: [{ quantity: 8, unitPriceMinor: '120000.125', lineTotalMinor: '960001' }] });
  expect(bDoc.snapshot).toMatchObject({ totalMinor: '1000001', lines: [{ quantity: 8, unitPriceMinor: '125000.125', lineTotalMinor: '1000001' }] });
  expect(returned.snapshot).toMatchObject({ storeBrand: { name: 'Mya B', address: expect.stringContaining('Đường B'), logoAssetId: bId } });

  const beforeRemove = await businessState();
  expect(beforeRemove.cashbook_cash_entries).toHaveLength(2);
  expect(beforeRemove.supplier_receipt_debt_entries).toHaveLength(3);
  expect(beforeRemove.supplier_purchase_return_debt_entries).toHaveLength(1);
  expect((await mut('DELETE', logo + '?expectedVersion=5')).json()).toMatchObject({ logo: null, version: 6 });
  expect((await read(logo)).statusCode).toBe(404);
  expect(await businessState()).toEqual(beforeRemove);
  expect(objects.get('store-logos/' + aId)?.body.equals(a)).toBe(true);
  expect(objects.get('store-logos/' + bId)?.body.equals(b)).toBe(true);
  const audits = await db.selectFrom('audit_logs').select(['action', 'details'])
    .where('action', 'in', ['store_profile.logo_uploaded', 'store_profile.logo_replaced', 'store_profile.logo_removed']).execute();
  expect(audits.map(row => row.action).sort()).toEqual(['store_profile.logo_removed', 'store_profile.logo_replaced', 'store_profile.logo_uploaded']);
  expect(audits.find(row => row.action === 'store_profile.logo_replaced')?.details).toMatchObject({
    before: { logoAssetId: aId }, after: { logoAssetId: bId },
  });
  const url = returns + '/' + ret.id + '/pdf';
  expect((await read(url)).statusCode).toBe(409);
  expect((await read(url, noPrint)).statusCode).toBe(403);
  expect((await read(url, privateStaff)).statusCode).toBe(404);

  const legacyBefore = docs.find(d => d.id === legacyDocId)!;
  expect(legacyBefore.brand_logo_asset_id).toBeNull();
  expect(legacyBefore.snapshot).not.toHaveProperty('storeBrand');
  expect(renderReceiptHtml(legacyBefore.snapshot)).toContain('Mya Cosmetics Store');
  expect(await processPdfJob(db, storage, log)).toBe(true); // older job is served first
  const assetKey = 'store-logos/' + aId;
  const savedAsset = objects.get(assetKey)!;
  objects.delete(assetKey);
  try {
    expect(await processPdfJob(db, storage, log)).toBe(true);
    const failed = await db.selectFrom('jobs').select(['status', 'last_error']).where('document_id', '=', aDoc.id).executeTakeFirstOrThrow();
    expect(failed).toEqual({ status: 'PENDING', last_error: 'PDF_FAILED' });
    const notSubstituted = await db.selectFrom('documents').select(['object_key', 'status']).where('id', '=', aDoc.id).executeTakeFirstOrThrow();
    expect(notSubstituted).toEqual({ status: 'PENDING', object_key: null });
  } finally { objects.set(assetKey, savedAsset); }
  await db.updateTable('jobs').set({ run_at: new Date(0) }).where('document_id', '=', aDoc.id).execute();
  for (let i = 0; i < 3; i++) expect(await processPdfJob(db, storage, log)).toBe(true);
  const legacyAfter = await db.selectFrom('documents').select('snapshot').where('id', '=', legacyDocId).executeTakeFirstOrThrow();
  expect(legacyAfter.snapshot).toEqual(legacyBefore.snapshot);
  expect(await processPdfJob(db, storage, log)).toBe(false);
  const beforeReprint = await businessState();
  const pdf = await read(url);
  const staffPdf = await read(url, staff);
  const receiptPdf = await read('/api/v1/documents/' + receiptA.documentId + '/pdf');
  const legacyPdf = await read('/api/v1/documents/' + legacyDocId + '/pdf');
  const receiptBPdf = await read('/api/v1/documents/' + receiptB.documentId + '/pdf');
  for (const response of [pdf, staffPdf, receiptPdf, receiptBPdf, legacyPdf]) {
    expect(response.statusCode, response.body.slice(0, 180)).toBe(200);
    expect(response.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
  }
  expect(pdf.rawPayload.equals(staffPdf.rawPayload)).toBe(false);
  const swappedLogo = await renderA4Html(renderReceiptHtml(aDoc.snapshot, { bytes: b, type: 'image/png' }));
  expect(pdfDigest(receiptPdf.rawPayload)).not.toBe(pdfDigest(swappedLogo));
  for (const [doc, bytes, name, unitPrice, total, firstPdf] of [
    [aDoc, a, 'Mya A', '120.000,125', '960.001', receiptPdf],
    [bDoc, b, 'Mya B', '125.000,125', '1.000.001', receiptBPdf],
  ] as const) {
    const html = renderReceiptHtml(doc.snapshot, { bytes, type: 'image/png' });
    for (const content of [name, unitPrice, total, bytes.toString('base64')]) expect(html).toContain(content);
    const expectedPdf = await renderA4Html(html);
    expect(pdfDigest(firstPdf.rawPayload)).toBe(pdfDigest(expectedPdf));
    const replayed = await read('/api/v1/documents/' + doc.id + '/pdf');
    expect(replayed.statusCode).toBe(200);
    expect(replayed.rawPayload.equals(firstPdf.rawPayload)).toBe(true);
  }
  expect(await businessState()).toEqual(beforeReprint);
  const html = renderPurchaseReturnHtml(returned.snapshot, false, { bytes: b, type: 'image/png' });
  expect(html).toContain('Mya B');
  expect(html).not.toContain('Giá trị trả');
  expect(renderPurchaseReturnHtml(returned.snapshot, true, { bytes: b, type: 'image/png' })).toContain('Giá trị trả');
  const oldHtml = renderReceiptHtml({ ...aDoc.snapshot as object, storeBrand: undefined });
  expect(oldHtml).toContain('Mya Cosmetics Store');
  expect(oldHtml).not.toContain('Đường A');
}, 60_000);
