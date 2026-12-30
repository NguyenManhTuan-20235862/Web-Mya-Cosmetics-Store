import { expect, test, type Page } from '@playwright/test';
import { pickDatePreset } from './filter-date.js';
import { reportScreen } from './report-panel.js';

const id = (n: number) => '17600000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-28T09:00:00Z';
const pending = '2 đơn giao chưa lấy hàng nên chưa có giá vốn; lợi nhuận liên quan hiện N/A đến khi lấy hàng.';
type Sent = Record<string, unknown> & { report: string };

async function open(page: Page, path: string, fixture: (filters: Sent) => object) {
  const sent: Sent[] = [];
  const snapshot = () => ({ id: id(100 + sent.length), filters: sent.at(-1), asOf: at, expiresAt: at, coverage: 'POSTED_TEST', storeName: 'Mya',
    page: 1, pageSize: 20, count: 1, matched: 1, totalVnd: '1000', series: [], top10: [], ...fixture(sent.at(-1)!) });
  await page.route('**/api/v1/**', r => r.fulfill({ status: 404, json: { detail: 'Không có dữ liệu thử' } }));
  await page.route('**/api/v1/session', r => r.fulfill({ json: { id: id(1), displayName: 'Admin mẫu', role: 'ADMIN', permissions: [], enabledModules: ['goods', 'stocktake', 'sales', 'reports'] } }));
  await page.route('**/api/v1/reports/filter-options*', r => r.fulfill({ json: { truncated: false, creators: [], sellers: [{ id: id(3), label: 'Người bán mẫu' }],
    customers: [{ id: id(4), label: 'Khách mẫu' }], suppliers: [], categories: [{ id: id(5), label: 'Nhóm mẫu' }] } }));
  await page.route('**/api/v1/reports/snapshots', r => { sent.push(r.request().postDataJSON() as Sent); return r.fulfill({ status: 201, json: snapshot() }); });
  await page.route('**/api/v1/reports/snapshots/*', r => r.fulfill({ json: snapshot() }));
  await page.goto(path);
  return { sent, ...reportScreen(page) };
}
const row = (n: number, code: string, label: string, values: (string | null)[] = []) => ({ id: id(n), code, label, at, amountVnd: '1000', values });
const profit = { rows: [row(10, 'KH000001', 'Khách mẫu', ['44.75', '12500']), row(11, '', 'Khách lẻ', [null, '3'])], count: 2, matched: 2,
  projection: { money: true, amountLabel: 'Doanh thu thuần (VND)', columns: [{ label: 'Tỷ suất gộp (%)', money: false, numeric: true }, { label: 'SL', money: false, numeric: true }],
    notes: [pending, 'Khách lẻ gộp một dòng.'], stats: [{ label: 'Tỷ suất gộp (%)', value: '67.10' }, { label: 'Số khách', value: '1200' }] } };

test('Bộ lọc đang dùng hiện ở đầu báo cáo, đổi lọc thì tự lập lại', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { sent, sheet, panel, send, customer, pick } = await open(page, '/reports?report=CUSTOMER_GOODS', () => profit);
  await expect(sheet.getByRole('rowheader', { name: 'KH000001' })).toBeVisible();
  const applied = sheet.getByText('Khách hàng: Khách mẫu', { exact: true });
  await expect(applied).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Xóa bộ lọc' })).toHaveCount(0);

  expect(await send(() => customer('Khách mẫu'))).toMatchObject({ customerId: id(4) });
  expect(await send(() => pick('Nhóm hàng', 'Nhóm mẫu'))).toMatchObject({ customerId: id(4), categoryIds: [id(5)] });
  await expect(applied).toBeVisible();
  await expect(sheet.getByText('Nhóm hàng: Nhóm mẫu', { exact: true })).toBeVisible();
  expect(sent).toHaveLength(3);

  const cleared = await send(() => panel.getByRole('button', { name: 'Xóa bộ lọc' }).click());
  expect(cleared).not.toHaveProperty('customerId');
  expect(cleared).not.toHaveProperty('categoryIds');
  await expect(applied).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Xóa bộ lọc' })).toHaveCount(0);
  expect(sent).toHaveLength(4);
});

test('Xóa bộ lọc xóa cả ô giờ', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { sheet, panel } = await open(page, '/reports?report=SALES_TIME', () => profit);
  await expect(sheet.getByRole('rowheader', { name: 'KH000001' })).toBeVisible();
  await panel.getByLabel('Từ giờ').fill('09:00');
  await panel.getByLabel('Đến trước giờ').fill('08:00');
  await expect(panel.getByRole('alert')).toHaveText('Giờ kết thúc phải sau giờ bắt đầu.');
  await expect(sheet.getByRole('rowheader', { name: 'KH000001' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(panel.getByLabel('Từ giờ')).toHaveValue('');
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await expect(sheet.getByRole('rowheader', { name: 'KH000001' })).toBeVisible();
});

test('Cảnh báo thiếu giá vốn luôn hiện, cách tính để gập, số viết kiểu Việt Nam', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { sheet } = await open(page, '/reports?report=CUSTOMER_PROFIT', () => profit);
  await expect(sheet.getByText(pending)).toBeVisible();
  await expect(sheet.getByText('Khách lẻ gộp một dòng.')).toBeHidden();
  await sheet.getByText('Cách tính', { exact: true }).click();
  await expect(sheet.getByText('Khách lẻ gộp một dòng.')).toBeVisible();
  await expect(sheet.locator('.report-extra dd')).toHaveText(['1.200']);
  await expect(sheet.locator('tr.work-total')).toContainText('67,10');
  await expect(sheet.getByRole('columnheader')).toHaveText(['Mã khách', 'Gần nhất', 'Khách hàng', 'Doanh thu thuần', 'Tỷ suất gộp (%)', 'SL']);
  await expect(sheet.getByRole('row', { name: /^KH000001/ })).toContainText('44,75');
  await expect(sheet.getByRole('row', { name: /^KH000001/ })).toContainText('12.500');
  await expect(sheet.getByRole('row', { name: /Khách lẻ/ }).getByRole('rowheader')).toHaveText('—');
});

test('Báo cáo tồn ghi thời điểm một lần; chi tiết không in nguyên ID nguồn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const stock = { money: false, notes: [], columns: [{ label: 'Kho', money: false }] };
  const { sheet, panel } = await open(page, '/reports?report=GOODS_STOCK_MOVEMENT', f => ({ totalVnd: null, projection: stock, count: 2, matched: 2,
    rows: f.report === 'GOODS_STOCK_DETAIL' ? [row(20, id(77), 'Serum'), row(21, 'Tồn đầu kỳ', 'Toner')] : [row(22, 'SP000001', 'Serum'), row(23, 'SP000002', 'Toner')] }));
  await expect(sheet.getByRole('columnheader')).toHaveText(['Mã hàng', 'Tên hàng', 'Kho']);
  await expect(sheet.getByText('Tồn tính đến 28/12/2026 16:00', { exact: true })).toBeVisible();
  await panel.getByLabel('Mối quan tâm').selectOption('GOODS_STOCK_DETAIL');
  await expect(sheet.getByRole('rowheader', { name: 'Thiếu mã (17600000)' })).toBeVisible();
  await expect(sheet.getByTitle(id(77))).toBeVisible();
  await expect(sheet.getByRole('rowheader', { name: 'Tồn đầu kỳ' })).toBeVisible();
  await expect(sheet.getByRole('columnheader', { name: 'Thời gian' })).toBeVisible();
});

test('Biểu đồ đứng trên vạch 0 và cao theo đúng tỷ lệ khi không có số âm', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date(at));
  const { result, view, panel } = await open(page, '/reports?report=SALES_TIME', () => ({ rows: [row(30, 'HD000001', 'Hóa đơn tại quầy')],
    projection: { money: true, notes: [], columns: [] }, series: [{ day: '2026-12-27', amountVnd: '1000' }, { day: '2026-12-28', amountVnd: '500' }] }));
  await pickDatePreset(page, 'Thời gian', '7 ngày qua');
  await view('Biểu đồ');
  await expect(panel.getByRole('button', { name: 'Biểu đồ', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const chart = result.getByRole('region', { name: 'Biểu đồ theo ngày' });
  const bar = async (name: string) => {
    const column = chart.getByRole('button', { name, exact: true });
    return { space: (await column.locator('span').boundingBox())!, bar: (await column.locator('i').boundingBox())! };
  };
  const full = await bar('27/12/2026: 1.000 ₫'), half = await bar('28/12/2026: 500 ₫');
  for (const x of [full, half]) expect(Math.abs(x.bar.y + x.bar.height - x.space.y - x.space.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(full.bar.height - half.bar.height * 2)).toBeLessThanOrEqual(1);
});

test('Điện thoại: báo cáo không tràn ngang, mở được menu xuất file', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { result, sheet, panel } = await open(page, '/reports?report=EMPLOYEE_PROFIT', () => profit);
  await expect(sheet.getByRole('rowheader', { name: 'KH000001' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo nhân viên' })).toBeInViewport();
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(result.getByRole('button', { name: 'Xuất Excel' })).toBeHidden();
  await result.getByRole('button', { name: 'Xuất file' }).click();
  await expect(result.getByRole('button', { name: 'Xuất Excel' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  await expect(panel.getByLabel('Hướng giấy')).toBeVisible();
});
