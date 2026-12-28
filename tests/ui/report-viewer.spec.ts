import { expect, test, type Page } from '@playwright/test';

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
  return { sent, result: page.getByRole('region', { name: 'Kết quả báo cáo' }), filters: page.getByRole('complementary', { name: 'Kỳ báo cáo' }) };
}
const row = (n: number, code: string, label: string, values: (string | null)[] = []) => ({ id: id(n), code, label, at, amountVnd: '1000', values });
const profit = { rows: [row(10, 'KH000001', 'Khách mẫu', ['44.75', '12500']), row(11, '', 'Khách lẻ', [null, '3'])], count: 2, matched: 2,
  projection: { money: true, amountLabel: 'Doanh thu thuần (VND)', columns: [{ label: 'Tỷ suất gộp (%)', money: false, numeric: true }, { label: 'SL', money: false, numeric: true }],
    notes: [pending, 'Khách lẻ gộp một dòng.'], stats: [{ label: 'Tỷ suất gộp (%)', value: '67.10' }, { label: 'Số khách', value: '1200' }] } };

test('Bộ lọc đang dùng hiện ở đầu báo cáo, đổi lọc thì nhắc lập lại', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { sent, result, filters } = await open(page, '/reports?report=CUSTOMER_GOODS', () => profit);
  await expect(result.getByText('Khách mẫu')).toBeVisible();
  await expect(result.getByText('Đang lọc:')).toHaveCount(0);
  const toggle = page.getByRole('button', { name: /^Bộ lọc/ });
  await expect(toggle).toHaveText('Bộ lọc');

  await filters.getByRole('combobox', { name: 'Khách hàng' }).selectOption(id(4));
  await filters.getByText('Nhóm hàng (gồm nhóm con)').click();
  await filters.getByRole('checkbox', { name: 'Nhóm mẫu' }).check();
  await expect(toggle).toHaveText('Bộ lọc2');
  const reminder = result.getByRole('status').filter({ hasText: 'Bộ lọc đã đổi' });
  await expect(reminder).toBeVisible();
  expect(sent).toHaveLength(1);
  await result.getByRole('button', { name: 'Lập lại' }).click();
  await expect(result.getByText('Đang lọc:')).toHaveText('Đang lọc: Khách hàng: Khách mẫu; Nhóm hàng: Nhóm mẫu');
  await expect(reminder).toHaveCount(0);
  expect(sent.at(-1)).toMatchObject({ customerId: id(4), categoryIds: [id(5)] });

  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(reminder).toBeVisible();
  await expect(toggle).toHaveText('Bộ lọc');
  expect(sent).toHaveLength(2);
});

test('Xóa bộ lọc xóa cả ô giờ', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { result, filters } = await open(page, '/reports?report=SALES_TIME', () => profit);
  await expect(result.getByText('Khách mẫu')).toBeVisible();
  await filters.getByLabel('Từ giờ (không bắt buộc)').fill('09:00');
  await filters.getByRole('button', { name: 'Lập / Làm mới báo cáo' }).click();
  await expect(filters.getByRole('alert')).toBeVisible();
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(filters.getByLabel('Từ giờ (không bắt buộc)')).toHaveValue('');
  await expect(filters.getByRole('alert')).toHaveCount(0);
  await expect(result.getByRole('status')).toHaveCount(0);
});

test('Cảnh báo thiếu giá vốn luôn hiện, cách tính để gập, số viết kiểu Việt Nam', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { result } = await open(page, '/reports?report=CUSTOMER_PROFIT', () => profit);
  await expect(result.getByText(pending)).toBeVisible();
  await expect(result.getByText('Khách lẻ gộp một dòng.')).toBeHidden();
  await result.getByText('Cách tính', { exact: true }).click();
  await expect(result.getByText('Khách lẻ gộp một dòng.')).toBeVisible();
  await expect(result.locator('.report-meta dd')).toHaveText(['67,10', '1.200']);
  const table = result.getByRole('region', { name: 'Bảng báo cáo' });
  await expect(table.getByRole('columnheader')).toHaveText(['Mã khách', 'Khách hàng', 'Gần nhất', 'Doanh thu thuần (VND)', 'Tỷ suất gộp (%)', 'SL']);
  await expect(table.getByRole('row', { name: /^KH000001/ })).toContainText('44,75');
  await expect(table.getByRole('row', { name: /^KH000001/ })).toContainText('12.500');
  await expect(table.getByRole('row', { name: /Khách lẻ/ }).getByRole('rowheader')).toHaveText('—');
});

test('Báo cáo tồn ghi thời điểm một lần; chi tiết không in nguyên ID nguồn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const stock = { money: false, notes: [], columns: [{ label: 'Kho', money: false }] };
  const { result, filters } = await open(page, '/reports?report=GOODS_STOCK_MOVEMENT', f => ({ totalVnd: null, projection: stock, count: 2, matched: 2,
    rows: f.report === 'GOODS_STOCK_DETAIL' ? [row(20, id(77), 'Serum'), row(21, 'Tồn đầu kỳ', 'Toner')] : [row(22, 'SP000001', 'Serum'), row(23, 'SP000002', 'Toner')] }));
  await expect(result.getByRole('columnheader')).toHaveText(['Mã hàng', 'Tên hàng', 'Kho']);
  await expect(result.getByText(/^Tồn tính đến 16:00 28\/12\/26$/)).toBeVisible();
  await expect(result.getByRole('button', { name: 'Bảng', exact: true })).toHaveCount(0);
  await filters.getByLabel('Nội dung').selectOption('GOODS_STOCK_DETAIL');
  await expect(result.getByRole('rowheader', { name: 'Thiếu mã (17600000)' })).toBeVisible();
  await expect(result.getByTitle(id(77))).toBeVisible();
  await expect(result.getByRole('rowheader', { name: 'Tồn đầu kỳ' })).toBeVisible();
  await expect(result.getByRole('columnheader', { name: 'Thời điểm' })).toBeVisible();
});

test('Biểu đồ bắt đầu từ mép trái khi không có số âm; cột Mã đứng yên khi cuộn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const columns = Array.from({ length: 12 }, (_, i) => ({ label: 'Cột số ' + i + ' (VND)', money: true }));
  const { result } = await open(page, '/reports?report=SALES_TIME', () => ({ rows: [row(30, 'HD000001', 'Hóa đơn tại quầy', columns.map(() => '1000000'))],
    projection: { money: true, notes: [], columns }, series: [{ day: '2026-12-27', amountVnd: '1000' }, { day: '2026-12-28', amountVnd: '500' }] }));
  const table = result.getByRole('region', { name: 'Bảng báo cáo' }), code = table.getByRole('rowheader', { name: 'HD000001' });
  const before = (await code.boundingBox())!.x;
  await table.evaluate(el => { el.scrollLeft = 400; });
  expect(Math.abs((await code.boundingBox())!.x - before)).toBeLessThanOrEqual(1);
  await result.getByRole('button', { name: 'Biểu đồ', exact: true }).click();
  const tracks = result.locator('.report-chart-track');
  const [track, full, half] = [(await tracks.first().boundingBox())!, (await tracks.first().locator('i').boundingBox())!, (await tracks.nth(1).locator('i').boundingBox())!];
  expect(Math.abs(full.x - track.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(full.width - track.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(half.width - track.width / 2)).toBeLessThanOrEqual(1);
});

test('Điện thoại: bảy loại báo cáo nằm một hàng và loại đang xem ở trong tầm nhìn', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { result } = await open(page, '/reports?report=EMPLOYEE_PROFIT', () => profit);
  await expect(result.getByRole('rowheader', { name: 'KH000001' })).toBeVisible();
  const kinds = page.getByRole('group', { name: 'Loại báo cáo' });
  const tops = await kinds.getByRole('button').evaluateAll(list => list.map(el => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  await expect(kinds.getByRole('button', { name: 'Nhân viên', exact: true })).toBeInViewport({ ratio: 0.95 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(result.getByRole('button', { name: 'Xuất Excel' })).toBeHidden();
  await result.getByRole('button', { name: 'Xuất tệp, in' }).click();
  await expect(result.getByRole('button', { name: 'Xuất Excel' })).toBeVisible();
  await expect(result.getByLabel('Hướng giấy')).toBeVisible();
});
