// Capture only actual production screens in the dedicated synthetic HTTPS fixture.
// This script never posts business mutations; identity login and read-style queries are allowed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';

const supplied = process.argv[2];
const requested = process.argv[3];
if (!supplied || process.argv.length > 4 || requested && !requested.startsWith('--only=')) throw Error('Provide the dedicated .164security-fixture directory and optionally --only=name,name');
const staffNames = ['01-dang-nhap','02-ban-tai-quay','03-dat-hang','19-them-khach-nhanh'];
const adminNames = ['04-giao-hang','05-tra-hang','06-kiem-kho','07-them-hang','08-nhap-hang','09-doi-soat-cod','10-thu-no','11-chot-quy','12-bao-cao','13-cap-quyen','18-web-ngung-nhan-don','22-doi-hang','23-khoa-so-bao-mat'];
const deliveryNames=['20-van-don-staff','21-tra-hang-staff'];
const allNames = [...staffNames, ...adminNames,...deliveryNames];
const wanted = new Set(requested ? requested.slice(7).split(',') : allNames);
if (!wanted.size || [...wanted].some(name => !allNames.includes(name))) throw Error('Unknown guide image in --only');
const fixture = realpathSync(supplied);
if (basename(fixture) !== '.164security-fixture' || basename(dirname(fixture)) !== 'node_modules') throw Error('Only dedicated stage 164 fixture');
const fixtureRoot = dirname(dirname(fixture));
const envFile = resolve(fixture, 'trial.env'), override = resolve(fixture, 'override.json');
const env = parseEnv(readFileSync(envFile, 'utf8'));
const project = readFileSync(resolve(fixture, 'project'), 'utf8').trim();
if (!/^mya164security[a-f0-9]{8}$/u.test(project) || env.TRIAL_DB_NAME !== 'mya_164security_test') throw Error('Only isolated stage 164 synthetic test DB');
const store = new URL(env.TRIAL_STORE_ORIGIN ?? ''), identity = new URL(env.TRIAL_IDENTITY_ORIGIN ?? '');
if (store.origin !== 'https://mya-trial-164.localhost:53163' || identity.origin !== 'https://mya-identity-164.localhost:53163') throw Error('Only named local HTTPS fixture origins');
const compose = ['compose', '--project-name', project, '--env-file', envFile, '-f', resolve(fixtureRoot, 'infra/trial/compose.yaml'), '-f', override];
function docker(args) {
  const result = spawnSync('docker', args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw Error('Fixture Docker verification failed'); // never print command output with configuration
  return result.stdout.trim();
}
const apiContainer = docker([...compose, 'ps', '-q', 'api']);
if (!/^[0-9a-f]{12,64}$/u.test(apiContainer) || docker(['inspect', '--format', '{{index .Config.Labels "com.docker.compose.project"}}', apiContainer]) !== project) throw Error('API is not the named fixture');
const proof = docker([...compose, 'exec', '-T', 'postgres', 'psql', '-U', 'trial', '-d', env.TRIAL_DB_NAME, '-tAc',
  "select count(*) from trial_fixture_marker where state='READY' and not exists(select 1 from products where sku not like 'TRIAL-%') and not exists(select 1 from customers where code not like 'TRIAL-%' and not (name='Khách thử nhanh' and primary_phone='0000000099'))"]);
assert.equal(proof, '1', 'Require synthetic marker and only fixture catalog/client codes');
for (const key of ['TRIAL_ADMIN_PASSWORD', 'TRIAL_STAFF_PASSWORD','TRIAL_DELIVERY_PASSWORD']) if (!env[key] || env[key].length < 15) throw Error('Missing fixture password');
const output = resolve('docs/huong-dan/anh');
mkdirSync(output, { recursive: true });
const require = createRequire(resolve('apps/server/package.json'));
const { chromium } = require('playwright');
const browser = await chromium.launch({ headless: true, args: ['--host-resolver-rules=MAP ' + store.hostname + ' 127.0.0.1,MAP ' + identity.hostname + ' 127.0.0.1'] });
const files = [];
const image = async (page, name) => {
  if (!/^\d{2}-[a-z-]+$/u.test(name)) throw Error('Invalid guide image name');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(output, name + '.png'), animations: 'disabled' });
  files.push(name);
  console.log('Ảnh mẫu: ' + name);
};
async function enter(page, path, heading) {
  await page.goto(store.origin + path, { timeout: 90000 });
  await page.getByRole('heading', { level: 1, name: heading }).first().waitFor({ timeout: 60000 });
  if (new URL(page.url()).pathname !== path.split('?')[0]) throw Error('Unexpected route for guide');
}
async function login(role) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  // Reject external destinations and every business mutation (report snapshots and customer search are read-side POST queries).
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (![store.origin, identity.origin].includes(url.origin)) return route.abort();
    if (url.origin === store.origin && url.pathname.startsWith('/api/v1/') && !['GET', 'HEAD'].includes(route.request().method()) &&
      !(route.request().method() === 'POST' && ['/api/v1/reports/snapshots', '/api/v1/customers/search'].includes(url.pathname))) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(store.origin + '/auth/login', { timeout: 90000 });
  await page.locator('#username').waitFor({ timeout: 60000 });
  if (role === 'STAFF' && wanted.has('01-dang-nhap')) await image(page, '01-dang-nhap'); // before entering username/password
  await page.locator('#username').fill(role==='DELIVERY'?'trial-delivery':role === 'STAFF' ? 'trial-staff' : 'trial-admin');
  await page.locator('#password').fill(env[role==='DELIVERY'?'TRIAL_DELIVERY_PASSWORD':role === 'STAFF' ? 'TRIAL_STAFF_PASSWORD' : 'TRIAL_ADMIN_PASSWORD']);
  await page.locator('#kc-login').click();
  await page.waitForURL(store.origin + '/', { timeout: 90000 });
  const session = await page.evaluate(async () => {
    const r = await fetch('/api/v1/session');
    if (!r.ok) throw Error('No synthetic session');
    return r.json();
  });
  assert.equal(session.role, role==='DELIVERY'?'STAFF':role); assert.equal(session.trialMode, true);
  assert.equal(session.displayName, role==='DELIVERY'?'Nhân viên giao hàng mẫu':role === 'ADMIN' ? 'Quản trị mẫu' : 'Nhân viên mẫu');
  await page.getByText('Bản dùng thử, dữ liệu mẫu', { exact: true }).waitFor();
  return { context, page };
}
const failed = [];
async function step(name, work) {
  if (!wanted.has(name)) return;
  try { await work(); } catch { failed.push(name); console.error('Không chụp được ' + name); }
}
try {
  if (staffNames.some(name => wanted.has(name))) {
  const staff = await login('STAFF');
  try {
    await step('02-ban-tai-quay', async () => {
      await enter(staff.page, '/orders/pos', 'Bán hàng POS');
      const finder = staff.page.getByLabel('Hàng hóa (F3)', { exact: true });
      await finder.fill('TRIAL-001');
      await staff.page.getByRole('button', { name: /^TRIAL-001.*Hộp/u }).click();
      await staff.page.getByLabel('Số lượng', { exact: true }).waitFor();
      await image(staff.page, '02-ban-tai-quay');
    });
    await step('19-them-khach-nhanh', async () => {
      await enter(staff.page, '/orders/pos', 'Bán hàng POS');
      await staff.page.getByRole('button',{name:'Thêm khách',exact:true}).click();
      await staff.page.getByRole('dialog').getByLabel('Tên khách hàng').waitFor();
      await image(staff.page,'19-them-khach-nhanh');
    });
    await step('03-dat-hang', async () => {
      await enter(staff.page, '/orders/bookings', 'Phiếu đặt');
      await staff.page.getByRole('button', { name: 'Lập phiếu đặt' }).click();
      await staff.page.getByRole('heading', { name: 'Lập phiếu đặt' }).waitFor();
      await staff.page.getByPlaceholder('Tìm theo SKU hoặc tên hàng').fill('TRIAL-001');
      await staff.page.getByRole('button', { name: 'Tìm hàng', exact: true }).click();
      await staff.page.getByRole('button', { name: /^Thêm TRIAL-001/ }).click();
      await image(staff.page, '03-dat-hang');
    });
  } finally { await staff.context.close(); }
  }
  if(deliveryNames.some(name=>wanted.has(name))){
    const delivery=await login('DELIVERY');
    try{
      await step('20-van-don-staff',async()=>{
        await enter(delivery.page,'/orders/shipments','Vận đơn');
        await delivery.page.getByRole('region',{name:'Bảng vận đơn'}).getByRole('button',{name:/^VD\d+$/u}).first().waitFor();
        await image(delivery.page,'20-van-don-staff');
      });
      await step('21-tra-hang-staff',async()=>{
        await enter(delivery.page,'/orders/sales-returns','Trả hàng bán');
        await delivery.page.getByRole('button',{name:'Lập phiếu trả',exact:true}).waitFor();
        await image(delivery.page,'21-tra-hang-staff');
      });
    }finally{await delivery.context.close();}
  }
  if (adminNames.some(name => wanted.has(name))) {
  const admin = await login('ADMIN');
  try {
    const page = admin.page;
    await step('18-web-ngung-nhan-don', async () => {
      await page.getByRole('heading', { name: 'Tổng quan', exact: true }).waitFor();
      await page.getByText('Doanh thu thực thu', { exact: true }).waitFor({ timeout: 60000 });
      await image(page, '18-web-ngung-nhan-don');
    });
    await step('04-giao-hang', async () => {
      await enter(page, '/orders/shipments', 'Vận đơn');
      const table = page.getByRole('region', { name: 'Bảng vận đơn' });
      await table.getByRole('button', { name: /^VD\d+$/u }).first().waitFor();
      const status = page.getByRole('combobox', { name: 'Trạng thái', exact: true });
      if (!await status.isVisible()) await page.getByRole('button', { name: /^Bộ lọc/ }).click();
      await status.selectOption('PENDING');
      const pending = table.getByRole('row').filter({ hasText: 'Chờ xử lý' }).getByRole('button', { name: /^VD\d+$/u }).first();
      await pending.click();
      await page.getByRole('region', { name: 'Chi tiết vận đơn' }).getByText('Cập nhật vận đơn', { exact: true }).waitFor();
      await image(page, '04-giao-hang');
    });
    await step('05-tra-hang', async () => {
      await enter(page, '/orders/sales-returns', 'Trả hàng bán');
      await page.getByRole('button', { name: 'Lập phiếu trả', exact: true }).click();
      await page.getByLabel('Mã hóa đơn gốc').waitFor();
      const invoices = await page.evaluate(async () => {
        const r = await fetch('/api/v1/invoices?sourceKind=POS&pageSize=10'); if (!r.ok) throw Error('No synthetic invoice'); return r.json();
      });
      const invoice = invoices.items.find(item => item.status === 'COMPLETED');
      if (!invoice) throw Error('No synthetic POS invoice');
      await page.getByLabel('Mã hóa đơn gốc').fill(invoice.code);
      await page.getByRole('button', { name: 'Tìm hóa đơn gốc' }).click();
      await page.getByLabel('Hóa đơn nguồn').selectOption(invoice.id);
      await page.getByRole('button', { name: 'Ghi nhận hàng trả', exact: true }).waitFor();
      await image(page, '05-tra-hang');
    });
    await step('06-kiem-kho', async () => {
      await enter(page, '/inventory/stocktakes?new=1', 'Lập phiếu kiểm kho');
      await page.getByRole('button', { name: 'Lưu tạm' }).waitFor();
      await page.getByPlaceholder('Tìm theo mã, tên hoặc mã vạch').fill('TRIAL-001');
      await page.getByRole('button', { name: 'Tìm SKU', exact: true }).click();
      await page.getByRole('button', { name: /^TRIAL-001/ }).click();
      await image(page, '06-kiem-kho');
    });
    await step('07-them-hang', async () => {
      await enter(page, '/products', 'Hàng hóa');
      await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
      await page.getByRole('dialog').getByRole('heading', { name: 'Tạo hàng hóa' }).waitFor();
      await page.waitForFunction(() => !document.querySelector('[role=dialog]')?.innerText.includes('Đang tải'), undefined, { timeout: 60000 });
      await image(page, '07-them-hang');
    });
    await step('08-nhap-hang', async () => {
      await enter(page, '/warehouse/receipts/new', 'Lập phiếu nhập');
      await page.getByRole('button', { name: 'Hoàn thành', exact: true }).waitFor();
      await page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' }).fill('TRIAL-001');
      await page.getByRole('button', { name: /^TRIAL-001/ }).first().click();
      await image(page, '08-nhap-hang');
    });
    await step('09-doi-soat-cod', async () => {
      await enter(page, '/orders/delivery/cod', 'Xác nhận COD thực nhận');
      await page.getByLabel('Tài khoản nhận').waitFor();
      await image(page, '09-doi-soat-cod');
    });
    await step('10-thu-no', async () => {
      await enter(page, '/customers', 'Khách hàng');
      await page.getByRole('button', { name: 'TRIAL-KH1', exact: true }).click();
      await page.getByText('Nợ POS có thể thu', { exact: true }).waitFor();
      await image(page, '10-thu-no');
    });
    await step('11-chot-quy', async () => {
      await enter(page, '/cashbook', 'Sổ quỹ');
      await page.getByRole('button', { name: 'Đối soát nội bộ' }).waitFor();
      await page.getByText('Cuối kỳ', { exact: true }).waitFor();
      await image(page, '11-chot-quy');
    });
    await step('12-bao-cao', async () => {
      // Wait for actual read-side snapshot result, not mocked data.
      await enter(page, '/reports', /Báo cáo/u);
      await page.getByText(/Lập lúc/u).first().waitFor({ timeout: 60000 });
      await image(page, '12-bao-cao');
    });
    await step('13-cap-quyen', async () => {
      await enter(page, '/settings/users', 'Quản lý người dùng');
      await page.getByRole('link', { name: /Nhân viên giao hàng mẫu/u }).click();
      await page.getByRole('button', { name: 'Phân quyền', exact: true }).click();
      await page.getByRole('heading', { name: 'Phân quyền Staff' }).waitFor();
      await page.getByRole('button', { name: 'Lưu quyền', exact: true }).waitFor();
      await image(page, '13-cap-quyen');
    });
    await step('22-doi-hang', async () => {
      await enter(page, '/orders/sales-returns', 'Trả hàng bán');
      const code = await page.evaluate(async () => {
        const r = await fetch('/api/v1/invoices?sourceKind=POS&pageSize=10'); if (!r.ok) throw Error('No synthetic invoice');
        return (await r.json()).items.find(item => item.status === 'COMPLETED')?.code;
      });
      if (!code) throw Error('No synthetic POS invoice');
      await page.getByRole('button', { name: 'Đổi hàng (F7)' }).click();
      await page.getByLabel('Mã hóa đơn đổi').fill(code);
      await page.getByRole('button', { name: 'Tìm hóa đơn đổi', exact: true }).click();
      await page.getByRole('region', { name: 'Hàng trả khi đổi' }).waitFor();
      await image(page, '22-doi-hang');
    });
    await step('23-khoa-so-bao-mat', async () => {
      await enter(page, '/settings/security', 'Khóa sổ và bảo mật');
      await page.getByLabel('Bật khóa sổ').waitFor();
      await page.getByRole('button', { name: 'Bật nhập lại mật khẩu', exact: true }).waitFor();
      await image(page, '23-khoa-so-bao-mat');
    });
  } finally { await admin.context.close(); }
  }
} catch {
  // Playwright errors may include navigation URLs (OIDC state), so do not print raw errors.
  failed.push('Đăng nhập/fixture');
} finally {
  await browser.close();
}
if (files.length !== wanted.size || failed.length) {
  console.error('Guide capture incomplete: ' + files.length + '/' + wanted.size + '; failed: ' + failed.join(', '));
  process.exitCode = 1;
} else console.log(files.length + ' current UI screenshots captured from synthetic HTTPS fixture.');
