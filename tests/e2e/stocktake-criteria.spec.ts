import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dateBoxes, pickDateRange } from '../ui/filter-date.js';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { renderTableExport } from '../../apps/server/src/modules/common-export/table-export.js';

// Tiêu chí Kiểm kho trước đây chỉ bấm tay ở chặng 166; tên mỗi test ghi mã tiêu chí trong ma trận.
const path = '/inventory/stocktakes';
const origin = 'http://localhost:5177';
const tag = 'KKE' + randomUUID().slice(0, 6).toUpperCase();
const first = tag + '-A';
const second = tag + '-B';
let balanced: { id: string; code: string };
let cancelled: { id: string; code: string };
let latest: { id: string; code: string };
const total = 12;

const cookie = (value: string) => ({ name: 'mya_session', value, url: origin });
const listed = (page: Page) => page.locator('a.stocktake-code');
const detail = (page: Page) => page.getByRole('region', { name: 'Chi tiết phiếu kiểm kho', exact: true });
const scoped = path + '?product=' + tag;
const count = (page: Page) => page.getByRole('navigation', { name: 'Phân trang phiếu kiểm kho' }).locator('.list-page-count');

async function openFilters(page: Page) {
  const panel = page.locator('aside.work-filter');
  if (!await panel.isVisible()) await page.getByRole('button', { name: /^Bộ lọc/u }).click();
  return panel;
}

// Ô lọc đổi theo địa chỉ trang nên cập nhật sau cú bấm một nhịp; check() của Playwright không chờ.
async function tickFilter(panel: Locator, name: string) {
  const box = panel.getByRole('checkbox', { name, exact: true });
  await box.click();
  await expect(box).toBeChecked();
}

async function pick(page: Page, sku: string) {
  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  await search.fill(sku);
  await search.press('Enter');
  await page.getByRole('list', { name: 'Kết quả tìm SKU' }).getByRole('button').filter({ hasText: sku }).click();
}

async function send(request: APIRequestContext, url: string, data: object, status = 201) {
  const response = await request.post(origin + '/api/v1/' + url, { headers: { origin }, data });
  expect(response.status(), url + ' ' + await response.text()).toBe(status);
  return response.json();
}

test.beforeAll(async ({ browser }) => {
  const adminToken = process.env.MYA_HH29_E2E_SESSION, staffToken = process.env.MYA_STOCKTAKE_STAFF_E2E_SESSION;
  if (!adminToken || !staffToken) throw new Error('Run through tests/fixtures/run-goods-e2e.mjs');
  const adminContext = await browser.newContext(), staffContext = await browser.newContext();
  await adminContext.addCookies([cookie(adminToken)]);
  await staffContext.addCookies([cookie(staffToken)]);
  const admin = adminContext.request, staff = staffContext.request;
  try {
    const unit = await send(admin, 'units', { name: 'Thỏi ' + tag });
    const category = await send(admin, 'catalog-settings/categories', { name: 'Nhóm ' + tag });
    const products = [];
    for (const [sku, name] of [[first, 'Son môi đỏ ' + tag], [second, 'Kem nền ' + tag]]) {
      products.push(await send(admin, 'products', { sku, name, categoryId: category.id, baseUnitId: unit.id }));
    }
    const supplier = await send(admin, 'suppliers', { name: 'NCC ' + tag, requestId: randomUUID() });
    const receipt = await send(admin, 'purchase-receipts/workspace', { requestId: randomUUID(), supplierId: supplier.id, note: '',
      lines: products.map(({ id }, index) => ({ productId: id, unitId: unit.id, quantity: 5 - index, unitPriceMinor: '1000' })) });
    await send(admin, 'purchase-receipts/' + receipt.id + '/post', { expectedVersion: receipt.version, operationId: randomUUID(), paidVnd: '0' }, 200);
    // Staff lập, Admin cân bằng: hai tên trên phiếu phải khác nhau.
    const candidates = [];
    for (const { sku } of [{ sku: first }, { sku: second }]) {
      const response = await staff.get(origin + '/api/v1/stocktake-products?q=' + sku);
      expect(response.status(), await response.text()).toBe(200);
      candidates.push((await response.json())[0]);
    }
    const lines = candidates.map((item, index) => ({ productId: item.id, version: item.version, actual: [4, 4][index] }));
    const drafts = [];
    for (let index = 0; index < total; index++) {
      drafts.push(await send(staff, 'stocktakes', { requestId: randomUUID(), note: '', lines }));
    }
    balanced = drafts[0]; cancelled = drafts[1]; latest = drafts.at(-1)!;
    const preview = await send(admin, 'stocktakes/' + balanced.id + '/balance-preview', { expectedVersion: drafts[0].version, initialCosts: [] }, 200);
    await send(admin, 'stocktakes/' + balanced.id + '/balance', { expectedVersion: drafts[0].version, initialCosts: [],
      operationId: randomUUID(), previewToken: preview.previewToken }, 200);
    await send(admin, 'stocktakes/' + cancelled.id + '/cancel', { reason: 'Đếm nhầm khu', expectedVersion: drafts[1].version, operationId: randomUUID() }, 200);
  } finally { await adminContext.close(); await staffContext.close(); }
});

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([cookie(process.env.MYA_HH29_E2E_SESSION!)]);
});

test('AC-IC-001/002 menu opens Hàng hóa and Kiểm kho directly and has no unplanned stock exits', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Quản lý' });
  const goods = nav.getByRole('button', { name: 'Hàng hóa', exact: true });
  await goods.press('Enter');
  await nav.getByRole('link', { name: 'Danh sách hàng hóa', exact: true }).click();
  await expect(page).toHaveURL(/\/products(?:\?|$)/u);
  await goods.press('Enter');
  await nav.getByRole('link', { name: 'Kiểm kho', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Phiếu kiểm kho', exact: true })).toBeVisible();
  // Kể cả mục nằm trong nhóm đang đóng.
  await expect(nav.locator('a').filter({ hasText: /Xuất dùng nội bộ|Xuất hủy/u })).toHaveCount(0);
});

test('AC-IC-011/039 TC-IC-014 one inline detail names the creator and the Admin who balanced', async ({ page }) => {
  await page.goto(scoped);
  await page.getByRole('link', { name: balanced.code, exact: true }).click();
  await expect(detail(page).getByRole('heading', { name: balanced.code, exact: true })).toBeVisible();
  const fact = (label: string) => detail(page).locator('dl.work-doc-facts > div').filter({ has: page.getByText(label + ':', { exact: true }) }).locator('dd');
  await expect(fact('Người tạo')).toHaveText('Nhân viên kiểm kho');
  await expect(fact('Người cân bằng')).not.toHaveText('Nhân viên kiểm kho');
  await expect(fact('Người cân bằng')).toHaveText(/\S/u);
  for (const label of ['Ngày tạo', 'Ngày cân bằng']) await expect(fact(label)).toHaveText(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/u);
  await page.getByRole('link', { name: latest.code, exact: true }).click();
  await expect(detail(page)).toHaveCount(1);
  await expect(detail(page).getByRole('heading', { name: latest.code, exact: true })).toBeVisible();
  await expect(detail(page).getByText('Người cân bằng:', { exact: true })).toHaveCount(0);
});

test('AC-IC-013/014 finds a line by code or unaccented name without changing document totals', async ({ page }) => {
  await page.goto(scoped + '&draft=' + balanced.id);
  const rows = detail(page).getByRole('rowheader');
  const totals = detail(page).locator('dl.work-totals');
  const code = detail(page).getByRole('searchbox', { name: 'Tìm mã hàng trong phiếu' });
  const name = detail(page).getByRole('searchbox', { name: 'Tìm tên hàng trong phiếu' });
  await expect(rows).toHaveCount(2);
  const before = await totals.innerText();
  await code.fill(second);
  await expect(rows).toHaveText([second]);
  await expect(totals).toHaveText(before, { useInnerText: true });
  await code.fill('');
  await name.fill('son moi do');
  await expect(rows).toHaveText([first]);
  await expect(totals).toHaveText(before, { useInnerText: true });
  await name.fill('');
  await expect(rows).toHaveCount(2);
});

test('AC-IC-038 TC-IC-007 each page size limits rows and keeps the total', async ({ page }) => {
  await page.goto(scoped);
  const size = page.getByLabel('Hiển thị số dòng mỗi trang');
  for (const [value, rows] of [['10', 10], ['20', total], ['50', total], ['100', total]] as const) {
    await size.selectOption(value);
    await expect(size).toHaveValue(value);
    await expect(listed(page)).toHaveCount(rows);
    await expect(count(page)).toContainText('trong ' + total + ' phiếu');
  }
  await size.selectOption('10');
  await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
  await expect(listed(page)).toHaveCount(total - 10);
});

test('AC-IC-019 a hidden column stays hidden after reload', async ({ page }) => {
  await page.goto(scoped);
  const header = page.getByRole('columnheader', { name: 'SL thực tế', exact: true });
  const toggle = async (checked: boolean) => {
    await page.getByRole('button', { name: 'Cấu hình cột' }).click();
    await page.getByRole('checkbox', { name: 'SL thực tế', exact: true }).setChecked(checked);
    await page.getByRole('button', { name: 'Lưu cột', exact: true }).click();
  };
  await toggle(true);
  await expect(header).toBeVisible();
  await toggle(false);
  await expect(header).toHaveCount(0);
  await page.reload();
  await expect(listed(page)).toHaveCount(total);
  await expect(header).toHaveCount(0);
});

test('AC-IC-035 TC-IC-003 EC-IC-004/019 status filter combines values and restores all three states', async ({ page }) => {
  await page.goto(scoped);
  await expect(listed(page)).toHaveCount(total);
  const panel = await openFilters(page);
  const states = page.locator('td .stocktake-status');
  await tickFilter(panel, 'Phiếu tạm');
  await expect(states).toHaveText(Array<string>(total - 2).fill('Phiếu tạm'));
  await tickFilter(panel, 'Đã hủy');
  await expect(listed(page)).toHaveCount(total - 1);
  await expect(page.getByRole('link', { name: balanced.code, exact: true })).toHaveCount(0);
  for (const name of ['Phiếu tạm', 'Đã hủy']) {
    const box = panel.getByRole('checkbox', { name, exact: true });
    await box.click();
    await expect(box).not.toBeChecked();
  }
  await expect(listed(page)).toHaveCount(total);
  for (const state of ['Phiếu tạm', 'Đã cân bằng kho', 'Đã hủy']) await expect(states.filter({ hasText: state }).first()).toBeVisible();
});

test('AC-IC-033/080 exports only the ticked documents; detail export has no scope choice', async ({ page }) => {
  await page.goto(scoped);
  await page.getByRole('checkbox', { name: 'Chọn các phiếu trên trang' }).check();
  await expect(page.getByText('Đã chọn ' + total + ' phiếu', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ chọn tất cả', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Chọn ' + balanced.code, exact: true }).check();
  await page.getByRole('button', { name: 'Xuất file', exact: true }).click();
  const fields = page.locator('.stocktake-popover label.field');
  await expect(fields).toHaveCount(2);
  await expect(fields.nth(0)).toContainText('Phạm vi xuất');
  await expect(fields.nth(1)).toContainText('Định dạng');
  await expect(page.getByLabel('Phạm vi xuất')).toHaveValue('selected');
  await page.getByLabel('Định dạng').selectOption('csv');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải file', exact: true }).click()]);
  const text = await readFile(await download.path(), 'utf8');
  expect(text.match(/KK\d+/gu)).toEqual([balanced.code]);
  await page.getByRole('link', { name: balanced.code, exact: true }).click();
  await detail(page).getByRole('button', { name: 'Xuất file', exact: true }).click();
  await expect(detail(page).getByLabel('Định dạng')).toBeVisible();
  await expect(detail(page).getByLabel('Phạm vi xuất')).toHaveCount(0);
});

test('AC-IC-063 TC-IC-011 EC-IC-002/014/023/037 changing the search or status clears ticks; empty results export nothing', async ({ page }) => {
  await page.goto(scoped);
  const tick = page.getByRole('checkbox', { name: 'Chọn ' + balanced.code, exact: true });
  const chosen = page.getByText(/^Đã chọn \d+ phiếu$/u);
  await tick.check();
  await expect(chosen).toBeVisible();
  const panel = await openFilters(page);
  await tickFilter(panel, 'Đã cân bằng kho');
  await expect(listed(page)).toHaveCount(1);
  await expect(chosen).toHaveCount(0);
  await expect(tick).not.toBeChecked();
  await tick.check();
  await expect(chosen).toBeVisible();
  await page.getByRole('searchbox', { name: 'Mã phiếu', exact: true }).fill('KK-KHONG-CO');
  await expect(page.getByText('Không có phiếu phù hợp bộ lọc.', { exact: true })).toBeVisible();
  await expect(count(page)).toHaveText('0 phiếu');
  await expect(chosen).toHaveCount(0);
  let downloads = 0;
  page.on('download', () => { downloads++; });
  await page.getByRole('button', { name: 'Xuất file', exact: true }).click();
  await expect(page.getByLabel('Phạm vi xuất')).toHaveValue('filtered');
  await page.getByRole('button', { name: 'Tải file', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Không có phiếu kiểm phù hợp để xuất' })).toBeVisible();
  expect(downloads).toBe(0);
});

test('AC-IC-065 TC-IC-012 EC-IC-001/016 filtering a document out closes its detail; clearing restores page 1 and every filter', async ({ page }) => {
  await page.goto(scoped + '&pageSize=10&page=2');
  await listed(page).first().click();
  await expect(detail(page)).toBeVisible();
  const panel = await openFilters(page);
  await pickDateRange(page, 'Ngày tạo', '2099-01-01', '2099-01-02');
  await expect(page.getByText('Không có phiếu phù hợp bộ lọc.', { exact: true })).toBeVisible();
  await expect(detail(page)).toHaveCount(0);
  await expect(listed(page)).toHaveCount(0);
  await tickFilter(panel, 'Phiếu tạm');
  await page.getByRole('searchbox', { name: 'Mã phiếu', exact: true }).fill('KK');
  await expect(page).toHaveURL(/[?&]q=KK(?:&|$)/u);
  await panel.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await expect(dateBoxes(page, 'Ngày tạo').nth(0)).toContainText('Toàn thời gian');
  await expect(panel.getByRole('checkbox', { name: 'Phiếu tạm', exact: true })).not.toBeChecked();
  await expect(page.getByRole('searchbox', { name: 'Mã phiếu', exact: true })).toHaveValue('');
  await expect(page.getByLabel('Số trang')).toHaveValue('1');
  await expect(page.getByRole('link', { name: latest.code, exact: true })).toBeVisible();
  // Đổi trạng thái khi đang mở phiếu cũng phải đóng chi tiết.
  await page.getByRole('link', { name: latest.code, exact: true }).click();
  await expect(detail(page)).toBeVisible();
  await tickFilter(panel, 'Đã hủy');
  await expect(page.getByRole('link', { name: latest.code, exact: true })).toHaveCount(0);
  await expect(detail(page)).toHaveCount(0);
});

test('AC-ICC-001/011/020 TC-ICC-001/012/020/023 entry form keeps one line per SKU, warns before leaving and asks before Excel overwrites', async ({ page }) => {
  await page.goto(path + '?new=1');
  const actual = page.getByRole('spinbutton', { name: 'Thực tế ' + first, exact: true });
  await pick(page, first);
  await expect(actual).toHaveValue('');
  await page.getByRole('textbox', { name: 'Ghi chú', exact: true }).fill('Đếm kệ 1');
  await pick(page, first);
  await expect(actual).toHaveCount(1);
  await expect(actual).toBeFocused();
  await actual.fill('1');

  await page.getByRole('link', { name: 'Quay lại', exact: true }).click();
  const asked = page.getByRole('alertdialog', { name: 'Rời trang?' });
  await expect(asked).toContainText('thay đổi chưa lưu');
  await asked.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kiểm kho', exact: true })).toBeVisible();
  await expect(actual).toHaveValue('1');
  await expect(page.getByRole('textbox', { name: 'Ghi chú', exact: true })).toHaveValue('Đếm kệ 1');

  const upload = async (header: string) => {
    const file = await renderTableExport('xlsx', ['SKU', header], [[first, 2]], 'Kiểm kho', { textColumns: [0] });
    await page.locator('input[type=file]').setInputFiles({ name: 'kiem.xlsx', mimeType: file.type, buffer: file.body });
  };
  const preview = page.getByRole('dialog', { name: 'Xem trước số đếm Excel', exact: true });
  await upload('Thiếu cột thực tế');
  await expect(page.getByRole('alert').filter({ hasText: /không đúng mẫu|Không đọc được/u })).toBeVisible();
  await expect(actual).toHaveValue('1');
  await upload('Số thực tế');
  await expect(preview).toContainText('1 dòng đã có sẽ được ghi đè khi áp dụng');
  await preview.getByRole('button', { name: 'Không áp dụng', exact: true }).click();
  await expect(actual).toHaveValue('1');
  await upload('Số thực tế');
  await preview.getByRole('button', { name: 'Áp dụng số đếm', exact: true }).click();
  await expect(actual).toHaveCount(1);
  await expect(actual).toHaveValue('2');
  const saved = await page.request.get('/api/v1/stocktakes?product=' + tag);
  expect((await saved.json()).total).toBe(total);
});

test('AC-IC-024/057 Admin opens the saved A4 PDF of a balanced document', async ({ page }) => {
  await page.goto(scoped + '&draft=' + balanced.id);
  const link = detail(page).getByRole('link', { name: 'Mở PDF A4', exact: true });
  await expect(link).toBeVisible({ timeout: 60_000 });
  const response = await page.request.get((await link.getAttribute('href'))!);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  const body = await response.body();
  expect(body.subarray(0, 5).toString()).toBe('%PDF-');
  expect(body.length).toBeGreaterThan(1000);
});

test('TC-SGO-X10 a new category order reaches the goods, stocktake and report filters and keeps the parent', async ({ page }) => {
  const parent = await send(page.request, 'catalog-settings/categories', { name: 'Thứ tự ' + tag });
  const ids: string[] = [];
  for (const name of ['A', 'B']) ids.push((await send(page.request, 'catalog-settings/categories', { name: name + ' ' + tag, parentId: parent.id })).id);
  const read = async (url: string) => {
    const response = await page.request.get(origin + '/api/v1/' + url);
    expect(response.status(), url).toBe(200);
    return response.json();
  };
  const orders = async () => {
    const own = (rows: { id: string }[]) => rows.map(row => row.id).filter(id => ids.includes(id));
    const goods = (await read('product-catalog?includeFilters=true')).filterOptions;
    const stocktake = (await read('stocktakes')).categories;
    const report = (await read('reports/filter-options')).categories;
    for (const rows of [goods, stocktake]) {
      for (const row of rows.filter((item: { id: string }) => ids.includes(item.id))) expect(row.parentId).toBe(parent.id);
    }
    for (const row of report.filter((item: { id: string }) => ids.includes(item.id))) expect(row.label).toContain('Thứ tự ' + tag + ' / ');
    return [own(goods), own(stocktake), own(report)];
  };
  expect(await orders()).toEqual([ids, ids, ids]);
  const reversed = [...ids].reverse();
  const saved = await page.request.put(origin + '/api/v1/catalog-settings/categories/order', { headers: { origin }, data: { parentId: parent.id, ids: reversed } });
  expect(saved.status(), await saved.text()).toBe(204);
  expect(await orders()).toEqual([reversed, reversed, reversed]);
});
