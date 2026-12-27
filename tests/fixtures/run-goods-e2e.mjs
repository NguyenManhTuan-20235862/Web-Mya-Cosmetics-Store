import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const url = new URL(process.env.TEST_DATABASE_URL);
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== '55432' ||
    url.pathname !== '/mya_goods_browser_test' || url.username !== 'mya_dev') {
  throw Error('Only the disposable local goods browser fixture is allowed');
}
const secret = randomUUID(), staffSecret = randomUUID();
const env = {
  ...process.env, ...parseEnv(readFileSync('.env.example', 'utf8')),
  DATABASE_URL: url.href, APP_ORIGIN: 'http://localhost:5177',
  API_HOST: '127.0.0.1', PORT: '3097', NODE_ENV: 'test', LOCAL_POS_FIXTURE: '1',ENABLED_MODULES:'goods,stocktake,sales,reports',
  S3_BUCKET: 'mya-goods-browser-fixture',
};
for (const n of ['12','21','29','34', '37', '38', '39', '40']) env['MYA_HH' + n + '_E2E_SESSION'] = secret;
env.MYA_STOCKTAKE_STAFF_E2E_SESSION = staffSecret;
const start = (cwd, args, stdio = 'inherit') =>
  spawn(process.execPath, args, { cwd, env, stdio, windowsHide: true });
const finish = p => new Promise((done, reject) => {
  p.on('error', reject);
  p.on('exit', code => done(code ?? 1));
});
const health = async () => fetch(env.APP_ORIGIN + '/health/ready', { signal: AbortSignal.timeout(1500) })
  .then(r => r.ok).catch(() => false);
if (await health()) throw Error('Goods fixture port already has a service');
if (await finish(start('apps/server', ['--import', 'tsx', 'src/bootstrap/migrate.ts'], 'ignore')))
  throw Error('Goods fixture migration failed');

const storage = spawn(process.execPath, ['--import','tsx','src/bootstrap/storage-dev.ts'], {cwd:'apps/server',env:{...env,NODE_ENV:'development'},stdio:'inherit',windowsHide:true});
if(await finish(storage))throw Error('Goods storage fixture unavailable');
const pg = createRequire(resolve('apps/server/package.json'))('pg');
const db = new pg.Client({ connectionString: url.href });
await db.connect();
try {
  const { rows: [actor] } = await db.query("insert into users(issuer,subject,display_name,role) values('fixture','goods','Admin hÃ ng hÃ³a thá»­','ADMIN') returning id");
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
    [createHash('sha256').update(secret).digest('hex'), actor.id]);
  const { rows: [staff] } = await db.query("insert into users(issuer,subject,display_name,role) values('fixture','stocktake-staff','Nhân viên kiểm kho','STAFF') returning id");
  await db.query("insert into user_permissions(user_id,permission_code) select $1, unnest($2::text[])", [staff.id, ['stocktake.view', 'stocktake.create']]);
  await db.query("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '20 minutes')",
    [createHash('sha256').update(staffSecret).digest('hex'), staff.id]);
  await db.query("insert into warehouses(code,name) values('GOODS-CI','Kho hÃ ng hÃ³a thá»­')");
} finally { await db.end(); }

const report = resolve('test-results/goods-browser-report.json');
rmSync(report, { force: true });
const servers = [
  start('apps/server', ['--import', 'tsx', 'src/bootstrap/api.ts'], 'inherit'),
  start('apps/server', ['--import', 'tsx', 'src/bootstrap/worker.ts'], 'inherit'),
  start('apps/web', ['node_modules/vite/bin/vite.js', '--configLoader', 'runner', '--config', '../../tests/fixtures/goods-vite.config.ts'], 'inherit'),
];
try {
  let ready = false;
  for (const deadline=Date.now()+180_000; Date.now()<deadline;) {
    if (servers.some(p => p.exitCode !== null)) break;
    if (await health()) { ready = true; break; }
    await sleep(450);
  }
  if (!ready) throw Error('Goods browser fixture unavailable');
  const exitCode = await finish(start('.', ['node_modules/@playwright/test/cli.js', 'test', '--config', 'playwright.goods.config.ts']));
  if (exitCode !== 0) throw Error('Goods browser tests failed');
  const { stats } = JSON.parse(readFileSync(report, 'utf8'));
  if (stats.expected !== 21 || stats.skipped !== 0 || stats.unexpected !== 0 || stats.flaky !== 0)
    throw Error('Goods fixture must prove all 21 tests without skipped/flaky results');
  console.log('Goods browser fixture: 21/21 passed, 0 skipped');
} finally {
  for (const p of servers) if (p.exitCode === null) p.kill();
}
