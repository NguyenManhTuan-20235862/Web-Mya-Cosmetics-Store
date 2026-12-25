import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const url = new URL(process.env.TEST_DATABASE_URL);
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== '55432' ||
    url.pathname !== '/mya_booking_browser_test' || url.username !== 'mya_dev') {
  throw Error('Only the disposable local booking browser fixture is allowed');
}
const secret = randomUUID();
const env = {
  ...process.env, ...parseEnv(readFileSync('.env.example', 'utf8')),
  DATABASE_URL: url.href, APP_ORIGIN: 'http://localhost:5191',
  API_HOST: '127.0.0.1', PORT: '3091', NODE_ENV: 'test', LOCAL_POS_FIXTURE: '1',ENABLED_MODULES:'goods,stocktake,sales,reports',
  S3_BUCKET: 'mya-booking-browser-fixture',
};
env.MYA_BOOKING_E2E_SESSION=secret;
env.MYA_INVOICE_E2E_SESSION=secret;
env.MYA_BOOKING_E2E_STAFF_SESSION=randomUUID();
const start = (cwd, args, stdio = 'inherit') =>
  spawn(process.execPath, args, { cwd, env, stdio, windowsHide: true });
const finish = p => new Promise((done, reject) => {
  p.on('error', reject);
  p.on('exit', code => done(code ?? 1));
});
const health = async () => fetch(env.APP_ORIGIN + '/health/ready', { signal: AbortSignal.timeout(1500) })
  .then(r => r.ok).catch(() => false);
if (await health()) throw Error('Booking fixture port already has a service');
if (await finish(start('apps/server', ['--import', 'tsx', 'src/bootstrap/migrate.ts'], 'ignore')))
  throw Error('Booking fixture migration failed');

const pg = createRequire(resolve('apps/server/package.json'))('pg');
const db = new pg.Client({ connectionString: url.href });
await db.connect();
try {
  const { rows: [actor] } = await db.query("insert into users(issuer,subject,display_name,role) values('fixture','booking','Admin đặt hàng thử','ADMIN') returning id");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
    [createHash('sha256').update(secret).digest('hex'), actor.id]);
  const {rows:[warehouse]}=await db.query("insert into warehouses(code,name) values('BOOK-CI','Kho thử') returning id");
  await db.query("insert into cashbook_cash_accounts(kind,warehouse_id,name) values('CASH',$1,'Quỹ tiền mặt thử')",[warehouse.id]);
  const {rows:[staff]}=await db.query("insert into users(issuer,subject,display_name,role) values('fixture','booking-staff','Staff thử','STAFF') returning id");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",[createHash('sha256').update(env.MYA_BOOKING_E2E_STAFF_SESSION).digest('hex'),staff.id]);
  await db.query("insert into user_permissions(user_id,permission_code) values($1,'product.view'),($1,'product.ledger.view')",[staff.id]);
  const {rows:[unit]}=await db.query("insert into units(name,normalized_name) values('Hộp thử','hộp thử') returning id");
  const {rows:[item]}=await db.query("insert into products(sku,name,base_unit_id,sale_price_vnd) values('INVOICE-E2E','Son Đỏ',$1,10000) returning id",[unit.id]);
  await db.query("insert into stock_balances(warehouse_id,product_id,on_hand,avg_cost) values($1,$2,4,5000)",[warehouse.id,item.id]);
} finally { await db.end(); }

const report = resolve('test-results/booking-browser-report.json');
rmSync(report, { force: true });
const servers = [
  start('apps/server', ['--import', 'tsx', 'src/bootstrap/api.ts'], 'inherit'),
  start('apps/web', ['node_modules/vite/bin/vite.js', '--configLoader', 'runner', '--config', '../../tests/fixtures/booking-vite.config.ts'], 'inherit'),
];
try {
  let ready = false;
  for (const deadline=Date.now()+180_000; Date.now()<deadline;) {
    if (servers.some(p => p.exitCode !== null)) break;
    if (await health()) { ready = true; break; }
    await sleep(450);
  }
  if (!ready) throw Error('Booking browser fixture unavailable');
  const exitCode = await finish(start('.', ['node_modules/@playwright/test/cli.js', 'test', '--config', 'playwright.booking.config.ts']));
  if (exitCode !== 0) throw Error('Booking browser tests failed');
  const { stats } = JSON.parse(readFileSync(report, 'utf8'));
  if (stats.expected !== 7 || stats.skipped !== 0 || stats.unexpected !== 0 || stats.flaky !== 0)
    throw Error('Booking fixture must prove all seven tests without skipped/flaky results');
  console.log('Booking browser fixture: 7/7 passed, 0 skipped');
} finally {
  for (const p of servers) if (p.exitCode === null) p.kill();
}
