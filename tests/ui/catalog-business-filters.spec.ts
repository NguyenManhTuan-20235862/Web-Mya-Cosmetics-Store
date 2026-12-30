import {uiPreviewUrl} from './ui-preview-url.js';
import { catalogSession } from './staff.js';
import { expect, test, type Page } from '@playwright/test';

const categoryId = 'bf99dbba-d3b9-41c0-9276-e29ced5a7e31';
const stoppedSku = {
  id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371', sku: 'SKU-STOP', name: 'Son ngừng kinh doanh',
  onHand: 2, baseUnit: null, active: false, category: 'Son',
};

async function mockCatalog(page: Page, role: 'ADMIN' | 'EDITOR' | 'READER', options: { stopped?: boolean } = {}) {
  const requests: URLSearchParams[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'catalog-filter-account', ...catalogSession(role), displayName: 'Tài khoản kiểm thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({
    json: { columns: ['sku', 'name', 'stock', 'status'] },
  }));
  await page.route('**/api/v1/products/*/delete-check', route => route.fulfill({
    json: { ...stoppedSku, reasons: ['NONZERO_STOCK'], version: null },
  }));
  await page.route('**/api/v1/products/*/notes', route => route.fulfill({
    json: { description: 'Ghi chú chỉ đọc của SKU ngừng.', orderNote: '', invoiceNote: '' },
  }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const query = new URL(route.request().url()).searchParams;
    requests.push(query);
    const hasDirectSale = query.has('directSale');
    const item = options.stopped && !hasDirectSale ? stoppedSku : {
      ...stoppedSku, id: '3a438f16-403a-415d-9c91-17c93c5e3c08', sku: 'SKU-01',
      name: 'Son đang kinh doanh', active: true,
      baseUnit: { id: '8fa29996-16b5-4553-aeb8-8489af36bc71', name: 'Thỏi' },
    };
    const items = hasDirectSale && options.stopped || options.stopped && query.get('businessStatus') === 'active'
      ? [] : [{ id: categoryId, name: 'Son', isGroup: true, skus: [item] }];
    return route.fulfill({ json: {
      page: Number(query.get('page') ?? 1), pageSize: Number(query.get('pageSize') ?? 20),
      totalGroups: items.length, totalSkus: items.reduce((count, group) => count + group.skus.length, 0), items,
      ...(query.get('includeFilters') === 'true' ? { filterOptions: [
        { key: 'categoryId', id: categoryId, name: 'Son', count: 1 },
      ] } : {}),
    } });
  });
  return requests;
}

async function openFilters(page: Page, width: number) {
  const panel = page.getByRole('complementary', { name: 'Bộ lọc' });
  if (width < 1200 && !(await panel.isVisible())) {
    await page.getByRole('button', { name: /^Bộ lọc/u }).press('Enter');
  }
  await expect(panel).toBeVisible();
  return panel;
}

test('staff combines HH07 and direct-sale filters, restores URL and cannot request inactive SKUs', async ({ page }) => {
  const requests = await mockCatalog(page, 'EDITOR');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/products?page=3&pageSize=10&categoryId=${categoryId}&businessStatus=inactive&unitStatus=unassigned`);
  await expect.poll(() => new URL(page.url()).search).toBe(`?page=3&pageSize=10&categoryId=${categoryId}`);
  const filters = await openFilters(page, 390);
  await expect(filters.getByRole('combobox', { name: 'Trạng thái hàng hóa' })).toHaveCount(0);
  await expect(filters.getByRole('combobox', { name: 'Đơn vị tính' })).toHaveCount(0);
  const directSale = filters.getByRole('group', { name: 'Bán trực tiếp' }).getByRole('radio');
  await expect(directSale.nth(0)).toBeChecked();
  await directSale.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(directSale.nth(1)).toBeChecked();
  await expect.poll(() => requests.at(-1)?.get('directSale')).toBe('yes');
  expect(requests.at(-1)?.has('businessStatus')).toBe(false);
  expect(requests.at(-1)?.has('unitStatus')).toBe(false);

  const category = page.getByRole('dialog', { name: 'Nhóm hàng', exact: true });
  await filters.getByRole('button', { name: /^Nhóm hàng/ }).press('Enter');
  await category.getByLabel('Son (1)').check();
  await category.getByRole('button', { name: 'Áp dụng' }).press('Enter');
  await expect.poll(() => requests.at(-1)?.getAll('categoryId')).toEqual([categoryId]);
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBeNull();
  await expect.poll(() => new URL(page.url()).searchParams.get('directSale')).toBe('yes');
  expect(requests.at(-1)?.get('page')).toBe('1');

  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill('SKU-01');
  await expect.poll(() => requests.at(-1)?.get('q')).toBe('SKU-01');
  expect(requests.at(-1)?.getAll('categoryId')).toEqual([categoryId]);
  expect(requests.at(-1)?.get('directSale')).toBe('yes');
  await expect(page.getByRole('row', { name: /Son đang kinh doanh/ })).toBeVisible();

  await page.reload();
  await expect.poll(() => requests.at(-1)?.get('q')).toBe('SKU-01');
  await expect.poll(() => requests.at(-1)?.get('directSale')).toBe('yes');
  expect(requests.at(-1)?.getAll('categoryId')).toEqual([categoryId]);
  const restoredFilters = await openFilters(page, 390);
  await restoredFilters.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).press('Enter');
  await expect.poll(() => new URL(page.url()).search).toBe(`?pageSize=10`);
  await expect.poll(() => requests.at(-1)?.has('directSale')).toBe(false);
  expect(requests.at(-1)?.has('categoryId')).toBe(false);

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const filterPanel = page.getByRole('complementary', { name: 'Bộ lọc' });
    if (width < 1200) {
      if (await filterPanel.isVisible()) await page.getByRole('button', { name: 'Bộ lọc', exact: true }).press('Enter');
      await expect(filterPanel).toBeHidden();
      await page.getByRole('button', { name: 'Bộ lọc', exact: true }).press('Enter');
      await expect(filterPanel).toBeVisible();
    } else await expect(filterPanel).toBeVisible();
    expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('Admin can select business status and combines it with direct-sale filtering; unassigned defaults include stopped SKU', async ({ page }) => {
  const requests = await mockCatalog(page, 'ADMIN', { stopped: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/products?unitStatus=unassigned&page=4');
  await expect.poll(() => requests.at(-1)?.get('unitStatus')).toBe('unassigned');
  expect(requests.at(-1)?.has('businessStatus')).toBe(false);
  const filters = page.getByRole('complementary', { name: 'Bộ lọc' });
  const status = filters.getByRole('combobox', { name: 'Trạng thái hàng hóa' });
  await expect(status).toHaveValue('all');
  await expect(filters.getByRole('combobox', { name: 'Đơn vị tính' })).toHaveValue('unassigned');

  await status.selectOption('active');
  await expect.poll(() => requests.at(-1)?.get('businessStatus')).toBe('active');
  await expect(page.getByText('Không tìm thấy hàng phù hợp.')).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBeNull();

  await status.selectOption('inactive');
  await expect.poll(() => requests.at(-1)?.get('businessStatus')).toBe('inactive');
  await expect(page.getByRole('row', { name: /Son ngừng kinh doanh/ })).toBeVisible();
  await page.getByRole('button', { name: 'Son ngừng kinh doanh' }).click();
  const details = page.getByRole('region', { name: 'Chi tiết SKU-STOP' });
  await expect(details).toBeVisible();
  await expect(details.getByRole('button', { name: 'Chỉnh sửa', exact: true })).toHaveCount(0);
  await details.getByRole('button', { name: 'Thao tác khác' }).click();
  await expect(details.getByRole('button', { name: 'Ngừng kinh doanh', exact: true })).toHaveCount(0);
  await expect(details.getByRole('button', { name: 'Kinh doanh trở lại', exact: true })).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(details.getByRole('button', { name: 'Xóa SKU', exact: true })).toBeDisabled();
  await expect(details.getByText('Tồn kho khác 0.')).toBeVisible();
  await details.getByRole('tab', { name: 'Mô tả, ghi chú' }).click();
  await expect(details.getByText('Ghi chú chỉ đọc của SKU ngừng.')).toBeVisible();
  await expect(details.getByRole('button', { name: 'Chỉnh sửa mô tả, ghi chú' })).toHaveCount(0);

  await filters.getByRole('group', { name: 'Bán trực tiếp' }).getByRole('radio', { name: 'Không' }).click();
  await expect.poll(() => requests.at(-1)?.get('businessStatus')).toBe('inactive');
  await expect.poll(() => requests.at(-1)?.get('directSale')).toBe('no');
  expect(requests.at(-1)?.get('unitStatus')).toBe('unassigned');
  await expect(page.getByText('Không tìm thấy hàng phù hợp.')).toBeVisible();
});

test('keeps preview-only filter examples disconnected from live catalog filters', async ({ page }) => {
  await page.route('**/api/**', route => route.abort());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(uiPreviewUrl + '/products');
  await expect(page.getByText('Dữ liệu mẫu', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Bán trực tiếp' }).getByRole('radio')).toHaveCount(3);
  await expect(page.getByRole('combobox', { name: 'Trạng thái hàng hóa' })).toHaveValue('active');
  await expect(page.getByRole('combobox', { name: 'Trạng thái hàng hóa' }).locator('option')).toHaveCount(3);
});
