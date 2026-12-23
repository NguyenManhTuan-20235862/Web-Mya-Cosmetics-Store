import { zipEntry } from '../xlsx-zip-fixture.js';
import { inflateRawSync } from 'node:zlib';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../apps/server/src/bootstrap/app.js';
import type { Config } from '../../apps/server/src/platform/config.js';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { Storage } from '../../apps/server/src/platform/storage.js';

const schema = 'stocktake_files_' + randomUUID().replaceAll('-', '');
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
  await products();
  const env: Config = { NODE_ENV: 'test',ENABLED_MODULES:'goods,stocktake', APP_ORIGIN: origin, API_HOST: '127.0.0.1', PORT: 3000, DATABASE_URL: url.href,
    OIDC_ISSUER: 'http://localhost:58080/realms/test', OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test-only',
    S3_REGION: 'us-east-1', S3_BUCKET: 'test-stocktake', PINO_LEVEL: 'silent', WORKER_CONCURRENCY: 1 };
  storage = new Storage(env);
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
const get = (url: string, name = 'creator') => app.inject({ method: 'GET', url, headers: { cookie: cookie[name]! } });

const receiver = (method: 'POST'|'PUT', url: string, payload: object, name = 'admin', from = origin) =>
  app.inject({ method, url, headers: { origin: from, cookie: cookie[name]! }, payload });
const preview = '/api/v1/stocktake-import/preview';
const prefs = '/api/v1/stocktake-list-columns';
const outbound = '/api/v1/stocktakes/export';

async function products() {
  const unit = await db.insertInto('units').values({name:'Chai',normalized_name:'chai'}).returning('id').executeTakeFirstOrThrow();
  const [one, two] = await db.insertInto('products').values([
    { sku: '000124', name: 'Chai giữ số đầu', base_unit_id: unit.id },
    { sku: 'ST57-B', name: 'Chai ngừng bán', base_unit_id: unit.id, active: false, barcode: 'EAN-BARCODE' },
  ]).returning(['id','sku']).execute();
  expect(one).toBeDefined();
  await db.insertInto('stock_balances').values({warehouse_id:warehouse,product_id:two!.id,on_hand:3,version:5}).execute();
}

it('serves controlled XLSX, authorizes preview, and matches SKU exactly without writing stock or draft', async () => {
  const one = await db.selectFrom('products').select('id').where('sku','=','000124').executeTakeFirstOrThrow();
  const before = await db.selectFrom('stock_balances').selectAll().execute();
  const template = await get('/api/v1/stocktake-template');
  expect(template.statusCode).toBe(200);
  expect(template.headers['content-disposition']).toBe('attachment; filename="KiemKho_Mau.xlsx"');
  expect((await get('/api/v1/stocktake-template', 'reader')).statusCode).toBe(403);
  const zip = template.rawPayload;
  let sheet = '';
  for (let offset = 0; zip.readUInt32LE(offset) === 0x04034b50;) {
    const nameLength = zip.readUInt16LE(offset + 26);
    const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('ascii');
    const start = offset + 30 + nameLength + zip.readUInt16LE(offset + 28);
    const end = start + zip.readUInt32LE(offset + 18);
    if (name === 'xl/worksheets/sheet1.xml') { sheet = inflateRawSync(zip.subarray(start, end)).toString('utf8'); break; }
    offset = end;
  }
  for (const expected of ['SKU','Số thực tế','<col min="1" max="1" style="3"/>']) expect(sheet).toContain(expected);
  const lines = [{ sku: '000124', actual: 0 }, { sku: 'st57-b', actual: null }];
  const ready = await receiver('POST', preview, { lines }, 'creator');
  expect(ready.statusCode, ready.body).toBe(200);
  expect(ready.json()).toMatchObject({ errors: [], items:[
    { id:one.id,sku:'000124',actual:0,version:0 }, { sku:'ST57-B',actual:null,active:false,onHand:3,version:5 },
  ] });
  expect((await receiver('POST', preview, { lines }, 'reader')).statusCode).toBe(403);
  for (const invalid of ['124','Chai','EAN-BARCODE','st57-b']) {
    const result = await receiver('POST', preview, { lines: [...lines,{sku:invalid,actual:0}] }, 'creator');
    expect(result.statusCode).toBe(200);
    expect(result.json()).toMatchObject({ items: [], errors: expect.any(Array) });
    expect(result.json().errors).toHaveLength(1);
  }
  expect(await db.selectFrom('stocktakes').select('id').execute()).toEqual([]);
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual(before);
});

it('stores separate columns; exports exact selected/filtered/detailed data without costs or inventory changes', async () => {
  const product = await db.selectFrom('products').select('id').where('sku','=','000124').executeTakeFirstOrThrow();
  const another = await db.selectFrom('products').select('id').where('sku','=','ST57-B').executeTakeFirstOrThrow();
  const make = async (note: string) => {
    const result = await receiver('POST', path, { requestId:randomUUID(), note, lines:[
      {productId:product.id,version:0,actual:0},{productId:another.id,version:5,actual:null},
    ]}, 'creator');
    expect(result.statusCode,result.body).toBe(201);
    return result.json() as { id:string;code:string };
  };
  const a = await make('=1+1');
  const b = await make('Ghi chú lọc');
  const defaults = ['code','createdAt','status','creator','lineCount'];
  expect((await get(prefs,'other')).json()).toEqual({ columns:defaults });
  expect((await receiver('PUT',prefs,{columns:['note']},'creator')).json()).toEqual({columns:['note']});
  expect((await get(prefs,'other')).json()).toEqual({ columns:defaults });
  expect((await receiver('PUT',prefs,{columns:[]},'creator')).json()).toEqual({columns:defaults});
  expect((await receiver('PUT',prefs,{columns:['code','note']})).statusCode).toBe(200);
  expect((await receiver('PUT',prefs,{columns:['stockCost']})).statusCode).toBe(422);
  const selected = {scope:'selected',format:'csv',ids:[a.id]};
  const csv = await receiver('POST',outbound,selected);
  expect(csv.statusCode,csv.body).toBe(200);
  expect(csv.headers['content-disposition']).toMatch(/KiemKho_DanhSach_.*\.csv/);
  expect(csv.body).toContain('"'+a.code+'","\'=1+1"');
  expect(csv.body).not.toContain(b.code);
  const filtered = await receiver('POST',outbound,{scope:'filtered',format:'csv',filters:{q:b.code}});
  expect(filtered.statusCode).toBe(200);
  expect(filtered.body).toContain(b.code);
  expect(filtered.body).not.toContain(a.code);
  expect((await receiver('POST',outbound,{...selected,ids:[a.id,randomUUID()]})).statusCode).toBe(409);
  expect((await receiver('POST',outbound,selected,'creator')).statusCode).toBe(403);
  const detail = path+'/'+a.id+'/export';
  const full = await receiver('POST',detail,{format:'csv'});
  expect(full.statusCode).toBe(200);
  expect(full.body).toContain('"000124","Chai giữ số đầu","Chai",0,0,0');
  expect(full.body).toContain('"ST57-B","Chai ngừng bán","Chai",3,,');
  expect(full.body).not.toMatch(/giá vốn|stockCost/iu);
  const xlsx = await receiver('POST',detail,{format:'xlsx'});
  expect(xlsx.rawPayload.subarray(0,2).toString()).toBe('PK');
  expect((await receiver('POST',detail,{format:'csv'},'creator')).statusCode).toBe(403);
  const audits = await db.selectFrom('audit_logs').where('action','=','stocktake.export').select('details').execute();
  expect(audits).toHaveLength(4);
  expect(JSON.stringify(audits)).not.toContain(b.code);
  expect(JSON.stringify(audits)).not.toContain('Ghi chú lọc');
  expect(await db.selectFrom('stock_movements').select('id').execute()).toEqual([]);
});

it('admits 17 grounded columns, hides saved financial keys from Staff, and exports exact final costs', async () => {
  const known = ['code','createdAt','status','creator','lineCount','note','countedCount','differenceCount',
    'finalizedByName','finalizedAt','totalActual','netDelta','totalIncrease','totalDecrease',
    'valueVnd','increaseValueVnd','decreaseValueVnd'];
  const saved = await receiver('PUT', prefs, { columns: known });
  expect(saved.statusCode,saved.body).toBe(200);
  expect(saved.json()).toEqual({ columns: known });
  expect((await receiver('PUT', prefs, { columns:['valueVnd'] }, 'creator')).statusCode).toBe(403);
  expect((await receiver('PUT', prefs, { columns:['increaseValueVnd'] }, 'creator')).statusCode).toBe(403);
  expect((await receiver('PUT', prefs, { columns:['decreaseValueVnd'] }, 'creator')).statusCode).toBe(403);
  await db.insertInto('stocktake_list_column_preferences').values({
    user_id: user.reader!, visible_columns: ['note','valueVnd','increaseValueVnd','decreaseValueVnd'],
  }).execute();
  expect((await get(prefs, 'reader')).json()).toEqual({ columns:['note'] });

  const products = await db.selectFrom('products').where('sku','in',['000124','ST57-B']).select(['id','sku']).orderBy('sku').execute();
  const response = await receiver('POST', path, { requestId:randomUUID(), note:'Cột cuối', lines:products.map(p => ({
    productId:p.id,version:p.sku === '000124' ? 0 : 5,actual:p.sku === '000124' ? 2 : 0,
  })) }, 'creator');
  expect(response.statusCode,response.body).toBe(201);
  const draft = response.json();
  expect((await receiver('PUT',prefs,{columns:known.slice(8)})).statusCode).toBe(200);
  const payload = {scope:'selected',format:'csv',ids:[draft.id]};
  const blank = await receiver('POST',outbound,payload);
  expect(blank.statusCode).toBe(200);
  expect(blank.body).toContain(',,2,-1,2,3,,,\r\n');

  await db.updateTable('stocktakes').where('id','=',draft.id).set({
    status:'BALANCED',finalized_at:new Date('2026-12-17T17:00:00Z'),finalized_by:user.admin!,
    final_snapshot:JSON.stringify({valueVnd:'10.123456',lines:[{delta:2,valueVnd:'12.123456'},{delta:-3,valueVnd:'-2.000000'}]}),
  }).execute();
  const exact = await receiver('POST',outbound,payload);
  expect(exact.statusCode,exact.body).toBe(200);
  expect(exact.body).toContain('"admin","2026-12-18 00:00",2,-1,2,3,"10.123456","12.123456","2.000000"');
  const workbook = await receiver('POST', outbound, { ...payload, format: 'xlsx' });
  expect(workbook.statusCode, workbook.body).toBe(200);
  const sheet = zipEntry(workbook.rawPayload, 'xl/worksheets/sheet1.xml');
  expect(sheet).toContain('<c r="G2"><v>10.123456</v></c>');
  expect(sheet).toContain('<c r="H2"><v>12.123456</v></c>');
  expect(sheet).toContain('<c r="I2"><v>2.000000</v></c>');
  const visible = await get(path+'?q='+encodeURIComponent(draft.code),'creator');
  expect(visible.json().items).toMatchObject([{ valueVnd:null,increaseValueVnd:null,decreaseValueVnd:null }]);
});
