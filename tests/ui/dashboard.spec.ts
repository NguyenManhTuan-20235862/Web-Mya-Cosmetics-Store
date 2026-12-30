import {uiPreviewUrl} from './ui-preview-url.js';
import { catalogSession } from './staff.js';
import { expect, test, type Page } from '@playwright/test';

import { mockFlatProductCatalog } from './product-catalog-fixture.js';

async function openDashboard(page: Page, role: 'ADMIN' | 'READER' = 'ADMIN') {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'dashboard-test-user', displayName: 'Nhân viên kiểm thử', ...catalogSession(role) },
  }));
  await page.route('**/api/v1/dashboard/sales', route => route.fulfill({status:404,json:{code:'DASHBOARD_SALES_DISABLED'}}));
  await page.route('**/api/v1/dashboard/inventory',route=>route.fulfill({json:{quantity:'5',inStock:1,lowStock:1,zeroStock:1,negative:0,valueVnd:role==='ADMIN'?'12345.000000':null,canSeeValue:role==='ADMIN',asOf:new Date().toISOString()}}));
  await page.goto('/');
}

test('filters the sample revenue chart and exposes its values in a table', async ({ page }) => {
  await page.goto(uiPreviewUrl + '/');
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
  await expect(page.getByText('Dữ liệu mẫu')).toBeVisible();
  const report = page.getByRole('region', { name: 'Doanh thu thuần', exact: true });
  const chart = report.getByRole('img');
  const total = await report.locator('[aria-live="polite"]').innerText();
  await expect(chart).toHaveAccessibleName(/theo ngày/);
  const peak = report.locator('.dashboard-revenue-peak');
  await expect(peak).toContainText('5.920.000');
  await expect(peak).toContainText('Ngày 13');
  await expect(chart.locator('.dashboard-chart-tick').last()).toHaveText('23');
  const highlightedBar = chart.locator('[data-peak="true"]');
  await expect(highlightedBar).toHaveAttribute('title', /^13 · 5\.920\.000/);

  await report.getByRole('combobox', { name: 'Kỳ báo cáo' }).selectOption('previous');
  await expect(page).toHaveURL(/period=previous/);
  await expect(report.locator('[aria-live="polite"]')).not.toHaveText(total);
  await expect(peak).toContainText('5.760.000');
  await expect(peak).toContainText('Ngày 11');
  await expect(chart.locator('.dashboard-chart-tick').last()).toHaveText('31');
  const hourly = report.getByRole('button', { name: 'Theo giờ' });
  await hourly.focus();
  await page.keyboard.press('Enter');
  await expect(hourly).toHaveAttribute('aria-pressed', 'true');
  await expect(chart).toHaveAccessibleName(/theo giờ/);
  await expect(peak).toContainText('18h');

  await report.getByText('Xem số liệu biểu đồ').click();
  await expect(report.getByRole('table').getByRole('row', { name: /^09h/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('img', { name: /theo giờ/ })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Kỳ báo cáo' })).toHaveValue('previous');
});

test('changes rankings, handles empty attendance and fits the supported widths', async ({ page }) => {
  await page.goto(uiPreviewUrl + '/');
  const products = page.getByRole('region', { name: 'Top 10 sản phẩm bán chạy' });
  await expect(products.getByRole('listitem')).toHaveCount(5);
  const firstRevenue = await products.getByRole('listitem').first().innerText();
  await products.getByRole('combobox').selectOption('quantity');
  await expect(products.getByRole('listitem').first()).not.toHaveText(firstRevenue);
  await products.getByRole('button', { name: 'Xem đủ 10 sản phẩm' }).click();
  await expect(products.getByRole('listitem')).toHaveCount(10);
  await products.getByRole('button', { name: 'Thu gọn danh sách sản phẩm' }).click();
  await expect(products.getByRole('listitem')).toHaveCount(5);

  await page.getByRole('button', { name: 'Làm thêm', exact: true }).click();
  await expect(page.getByText('Chưa có nhân viên trong nhóm này.')).toBeVisible();

  await openDashboard(page);
  await expect(page.getByText('Chưa có dữ liệu tổng hợp bán hàng.')).toBeVisible();
  await expect(page.getByText('Dữ liệu mẫu')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Top 10 sản phẩm bán chạy' })).toHaveCount(0);
  for (const width of [390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
    const header = page.getByRole('banner');
    if (width < 1024) {
      await expect(header.getByRole('button', { name: 'Menu' })).toBeVisible();
      await expect(header.getByRole('navigation', { name: 'Quản lý' })).toBeHidden();
    } else {
      const navigation = header.getByRole('navigation', { name: 'Quản lý' });
      await expect(navigation.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page');
      await expect(navigation.getByRole('button', { name: 'Mua hàng', exact: true })).toBeVisible();
      await expect(navigation.locator(':scope > a')).toHaveText([
        'Tổng quan', 'Khách hàng', 'Nhân viên',
      ]);
      await expect(navigation.getByRole('link', { name: 'Nhân viên', exact: true })).toHaveAttribute('href', '/employees');
      await expect(header.getByRole('button', { name: 'Thiết lập', exact: true })).toBeVisible();
      const itemBounds = await navigation.locator(':scope > a, :scope > .app-navigation-group > button').evaluateAll(items =>
        items.map(item => {
          const { top, right, left, width, height } = item.getBoundingClientRect();
          return { top, right, left, width, height };
        }));
      const navigationBounds = await navigation.boundingBox();
      expect(navigationBounds).not.toBeNull();
      for (const item of itemBounds) {
        expect(item.height).toBeGreaterThan(0);
        expect(item.width).toBeGreaterThan(0);
        expect(item.left).toBeGreaterThanOrEqual(navigationBounds!.x - 1);
        expect(item.right).toBeLessThanOrEqual(navigationBounds!.x + navigationBounds!.width + 1);
      }
      const tops = itemBounds.map(item => item.top);
      expect(Math.max(...tops) - Math.min(...tops), 'Desktop navigation must fit one row').toBeLessThanOrEqual(1);
      await expect(header.getByRole('button', { name: 'Menu' })).toBeHidden();
    }
    const dimensions = await page.locator('html').evaluate(element => ({
      content: element.scrollWidth,
      viewport: element.clientWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  }
});

test('opens the compact menu by keyboard and closes it on Escape or navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await mockFlatProductCatalog(page, () => []);
  await openDashboard(page);

  const header = page.getByRole('banner');
  const toggle = header.getByRole('button', { name: 'Menu' });
  const navigation = header.getByRole('navigation', { name: 'Quản lý' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await navigation.getByRole('button', { name: 'Hàng hóa', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(navigation).toBeHidden();

  await toggle.press('Enter');
  await navigation.getByRole('button', { name: 'Hàng hóa', exact: true }).press('Enter');
  await navigation.getByRole('link', { name: 'Danh sách hàng hóa' }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole('heading', { name: 'Hàng hóa', exact: true })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toBeHidden();
});

test('uses a full right column for recent activity on desktop and stacks it below revenue on narrow screens', async ({ page }) => {
  await page.goto(uiPreviewUrl + '/');
  const activityPanel = page.getByRole('complementary', { name: 'Hoạt động gần đây' });
  const revenuePanel = page.getByRole('region', { name: 'Doanh thu thuần', exact: true });
  const rankPanel = page.getByRole('region', { name: 'Top 10 sản phẩm bán chạy' });
  const attendancePanel = page.getByRole('region', { name: 'Theo dõi chấm công' });

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(activityPanel).toBeVisible();
  const [desktopActivity, desktopRevenue, desktopRanking, desktopAttendance] = await Promise.all([
    activityPanel.boundingBox(), revenuePanel.boundingBox(), rankPanel.boundingBox(), attendancePanel.boundingBox(),
  ]);
  if (!desktopActivity || !desktopRevenue || !desktopRanking || !desktopAttendance) {
    throw new Error('Expected all desktop dashboard panels to be visible.');
  }
  expect(desktopActivity.x).toBeGreaterThanOrEqual(desktopRevenue.x + desktopRevenue.width);
  expect(desktopActivity.y).toBeLessThan(desktopRevenue.y);
  expect(desktopActivity.y + desktopActivity.height).toBeGreaterThanOrEqual(desktopAttendance.y + desktopAttendance.height);
  expect(desktopRanking.x + desktopRanking.width).toBeLessThanOrEqual(desktopActivity.x);

  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const [activity, revenue, ranking] = await Promise.all([
      activityPanel.boundingBox(), revenuePanel.boundingBox(), rankPanel.boundingBox(),
    ]);
    if (!activity || !revenue || !ranking) throw new Error('Expected stacked dashboard panels to be visible.');
    expect(activity.x).toBe(revenue.x);
    expect(activity.width).toBe(revenue.width);
    expect(activity.y).toBeGreaterThanOrEqual(revenue.y + revenue.height);
    expect(ranking.y).toBeGreaterThanOrEqual(activity.y + activity.height);
  }
});

test('keeps access-controlled links out of the shared header for the orders role', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDashboard(page, 'READER');
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'Hàng hóa' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Nhập hàng' })).toHaveCount(0);
  await header.getByRole('button', { name: 'Tài khoản: Nhân viên kiểm thử' }).click();
  await expect(header.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
});

test('keeps the standard dashboard behind the existing session gate', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ status: 401 }));
  await page.route('**/api/v1/dashboard/sales', route => route.fulfill({status:404,json:{code:'DASHBOARD_SALES_DISABLED'}}));
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toHaveCount(0);
});

test('drills into the same live SKU scope as the low-stock count', async ({ page }) => {
  const sku = { id: 'low-stock-1', sku: 'SON-LOW', name: 'Son sắp hết', onHand: 2, minStock: 2, maxStock: 10, baseUnit: null, active: true };
  const requests: URLSearchParams[] = [];
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const query = new URL(route.request().url()).searchParams;
    requests.push(query);
    const items = query.get('stock') === 'low-stock' ? [{ id: sku.id, name: sku.name, isGroup: false, skus: [sku] }] : [];
    return route.fulfill({ json: { items, page: 1, pageSize: 20, totalGroups: items.length, totalSkus: items.length } });
  });
  await openDashboard(page, 'READER');
  const kpi = page.getByRole('region', { name: 'Sắp hết hàng', exact: true });
  await expect(kpi.getByText('1 SKU')).toBeVisible();
  expect(requests.find(query => query.get('stock') === 'low-stock')?.get('businessStatus')).toBe('active');
  await kpi.getByRole('link', { name: 'Xem hàng sắp hết' }).click();
  await expect(page).toHaveURL(/\/products\?stock=low-stock/);
  await expect(page.getByText('SON-LOW', { exact: true })).toBeVisible();
  expect(requests.at(-1)?.get('stock')).toBe('low-stock');
});

test('limits alerts by SKU and isolates a failed negative stock query', async ({ page }) => {
  let unavailable = true;
  const skus = Array.from({ length: 7 }, (_, i) => ({
    id: String(i), sku: 'SKU-' + i, name: 'Son ' + i, onHand: 2, minStock: 3, active: true,
  }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const params = new URL(route.request().url()).searchParams;
    const low = params.get('stock') === 'low-stock';
    if (!low && unavailable) {
      return route.fulfill({ status: 500, json: { detail: 'Lỗi thử' } });
    }
    const rows = low ? skus : params.get('stockTo') === '-1' && params.get('stock') === 'range'
      ? [{ ...skus[0], onHand: -2 }] : [];
    return route.fulfill({ json: { items: [{ id: 'group', isGroup: true, name: 'Son', skus: rows }],
      totalGroups: 1, totalSkus: rows.length, page: 1, pageSize: 10 } });
  });
  await openDashboard(page, 'READER');
  const low = page.getByRole('region', { name: 'Sắp hết hàng' });
  const negative = page.getByRole('region', { name: 'Tồn âm' });
  await expect(low.getByText('7 SKU')).toBeVisible();
  await expect(low.getByRole('listitem')).toHaveCount(5);
  await expect(negative.getByRole('alert')).toBeVisible();
  await expect(negative.getByText('0 SKU')).toHaveCount(0);
  unavailable = false;
  await negative.getByRole('button', { name: 'Thử lại' }).press('Enter');
  await expect(negative.getByText('-2')).toBeVisible();
  await expect(negative.getByRole('link', { name: 'Xem tất cả hàng tồn âm' })).toHaveAttribute('href', '/products?stock=range&stockTo=-1');
  await expect(negative.getByRole('link', { name: 'SKU-0 · Son 0' })).toHaveAttribute('href', '/products?q=SKU-0&inspect=0');
});

test('shows signed inventory metrics and only Admin sees inventory cost',async({page})=>{
  await openDashboard(page,'ADMIN');
  const panel=page.getByRole('region',{name:'Tổng quan tồn kho'});
  await expect(panel.getByText('12.345 ₫')).toBeVisible();
  await expect(panel.getByRole('link',{name:'SKU hết hàng'})).toHaveAttribute('href','/products?stock=range&stockFrom=0&stockTo=0&businessStatus=all');
  await page.unrouteAll();
  await openDashboard(page,'READER');
  await expect(panel.getByText('Giá trị tồn kho')).toHaveCount(0);
  await expect(panel.getByRole('link',{name:'SKU hết hàng'})).toHaveAttribute('href','/products?stock=range&stockFrom=0&stockTo=0');
});

test('avoids stock queries without product access', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/v1/product-catalog?*', route => {
    requests++;
    return route.abort();
  });
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake','origin'], id: 'no-access', displayName: 'Nhân viên', role: 'STAFF', permissions: [] },
  }));
  await page.route('**/api/v1/dashboard/sales', route => route.fulfill({status:404,json:{code:'DASHBOARD_SALES_DISABLED'}}));
  await page.goto('/');
  await expect(page.getByText('Bạn chưa được cấp quyền xem dữ liệu tổng quan.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Tồn âm' })).toHaveCount(0);
  expect(requests).toBe(0);
});

test('refreshes an empty alert without presenting an error as zero', async ({ page }) => {
  await page.clock.install();
  let replenishment = false;
  await page.route('**/api/v1/product-catalog?*', route => {
    const low = new URL(route.request().url()).searchParams.get('stock') === 'low-stock';
    const items = low && replenishment ? [{ id: 'p', name: 'Son', isGroup: false,
      skus: [{ id: 'sku', sku: 'SON', name: 'Son', onHand: 1 }] }] : [];
    return route.fulfill({ json: { items, totalGroups: items.length, totalSkus: items.length, page: 1, pageSize: 10 } });
  });
  await openDashboard(page, 'READER');
  const low = page.getByRole('region', { name: 'Sắp hết hàng' });
  await expect(low.getByText('0 SKU')).toBeVisible();
  await expect(low.getByRole('listitem')).toHaveCount(0);
  replenishment = true;
  await page.clock.fastForward(61_000);
  await expect(low.getByText('1 SKU')).toBeVisible();
  await expect(low.getByRole('listitem')).toContainText('SON');
});

async function openSalesPanels(page: Page, status: number) {
  const at = new Date(await page.evaluate(() => Date.now())).toISOString();
  const items = Array.from({ length: 18 }, (_, i) => ({
    id: String(i), kind:i===1?'DELIVERY_RECEIPT':'INVOICE', actor: 'Admin', employeeId:i===0?'00000000-0000-4000-8000-000000000001':null, shipmentId:i===1?'00000000-0000-4000-8000-000000000002':null, code: 'HD' + (100000 + i), at,
  }));
  await page.route('**/api/v1/**', route => {
    const key = new URL(route.request().url()).pathname.split('/').at(-1);
    if (key === 'sales' && status !== 200) return route.fulfill({ status, json: { detail: 'Lỗi thẻ hôm nay' } });
    const responses: Record<string, unknown> = {
      session: { id: 'admin', displayName: 'Admin', ...catalogSession('ADMIN'), cashbookWorkspace: true ,enabledModules:['goods','stocktake','sales','reports']},
      sales: { receivedVnd: '0', refundedVnd: '0', netVnd: '0', invoiceCount: 0,
        versusYesterday: null, versusPreviousMonth: null },
      revenue: { points: [], totalVnd: '0' },
      ranking: { available: true, items: [] },
      activity: { items },
      'product-catalog': { items: [], totalSkus: 0 },
      stocktakes: { items: [] },
      inventory:{quantity:'0',inStock:0,lowStock:0,zeroStock:0,negative:0,valueVnd:'0',canSeeValue:true,asOf:at},
    };
    return route.fulfill({ json: responses[key ?? ''] ?? {} });
  });
  await page.goto('/');
}

test('keeps independent sales panels mounted when today fails and retries', async ({ page }) => {
  await openSalesPanels(page, 500);
  const today = page.getByRole('region', { name: 'Kết quả bán hàng hôm nay' });
  await expect(today.getByRole('alert')).toContainText('Lỗi thẻ hôm nay');
  const period = page.getByRole('combobox', { name: 'Kỳ biểu đồ doanh thu' });
  await period.selectOption('TODAY');
  await expect(page.getByText('Tổng trong kỳ:', { exact: false })).toBeVisible();
  await expect(page.getByText('Chưa có dữ liệu trong phạm vi này.')).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'HD100000' })).toBeVisible();
  await expect(page.getByRole('link',{name:'Admin',exact:true})).toHaveAttribute('href','/employees?id=00000000-0000-4000-8000-000000000001');
  await expect(page.getByRole('link',{name:'HD100001'})).toHaveAttribute('href','/orders/shipments?q=HD100001&id=00000000-0000-4000-8000-000000000002');
  await today.getByRole('button', { name: 'Thử lại' }).click();
  await expect(today.getByRole('alert')).toBeVisible();
  await expect(period).toHaveValue('TODAY');
});

test('does not open financial panels after access is denied', async ({ page }) => {
  await openSalesPanels(page, 403);
  await expect(page.getByText('Bạn không có quyền xem dữ liệu bán hàng.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hoạt động bán hàng gần đây' })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Kỳ biểu đồ doanh thu' })).toHaveCount(0);
});

test('shows 14 complete desktop activities and scrolls to the last four', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSalesPanels(page, 200);
  const list = page.getByRole('region', { name: 'Hoạt động bán hàng gần đây' }).getByRole('list');
  await expect(list.getByRole('listitem')).toHaveCount(18);
  expect(await list.evaluate(el => Array.from(el.children).filter(row =>
    row.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 0.5).length)).toBe(14);
  await list.getByRole('link').last().focus();
  await expect(list.getByRole('link').last()).toBeInViewport();
});

test('updates activity times even when the refreshed events are identical', async ({ page }) => {
  await page.clock.install();
  await openSalesPanels(page, 200);
  const first = page.getByRole('region', { name: 'Hoạt động bán hàng gần đây' }).locator('time').first();
  await expect(first).toHaveText('Vừa xong');
  await page.clock.fastForward(125_000);
  await expect(first).toHaveText('2 phút trước');
});

test('keeps the stock retry button inside its metric at tablet and mobile widths', async ({ page }) => {
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ status: 500, json: { detail: 'Lỗi kho' } }));
  await openDashboard(page, 'READER');
  await page.route('**/api/v1/dashboard/inventory',route=>route.fulfill({status:500,json:{detail:'Lỗi kho'}}));
  await page.reload();
  const buttons = page.getByRole('region', { name: 'Tổng quan tồn kho' }).getByRole('button', { name: /Thử lại/ });
  await expect(buttons).toHaveCount(1);
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const button of await buttons.all()) {
      await expect(button).toBeVisible();
      expect(await button.evaluate(el => {
        const box = el.getBoundingClientRect();
        const metric = el.closest('dd')!.getBoundingClientRect();
        return box.left >= metric.left - 1 && box.right <= metric.right + 1 && el.scrollWidth <= el.clientWidth;
      })).toBe(true);
    }
    expect(await page.locator('html').evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
