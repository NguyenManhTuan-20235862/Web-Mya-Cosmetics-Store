import { catalogCategory, mockCatalogSettings } from './catalog-settings-fixture';
import { catalogSession } from './staff.js';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '@mya/api-client';

import { mockFlatProductCatalog } from './product-catalog-fixture.js';

type Product = components['schemas']['Product'];
const baseUnit = { id: '1581464c-1358-4232-915d-b32bdfd47d2e', name: 'Thỏi' };

const stocked: Product = {
  id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371',
  sku: 'SON-001',
  name: 'Son dưỡng có màu',
  onHand: 1240,
  baseUnit,
};

const empty: Product = {
  id: 'f79ae8d7-a2a7-4c05-96eb-85ed8367f95e',
  sku: 'SRM-002',
  name: 'Sữa rửa mặt làm sạch dịu nhẹ dành cho da nhạy cảm',
  onHand: 0,
  baseUnit: null,
};

async function openProducts(page: Page, role: 'ADMIN' | 'READER' = 'ADMIN') {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'preview-user', ...catalogSession(role), displayName: 'Nhân viên kiểm thử' },
  }));
  await page.goto('/products');
}

test('shows the sample toolbar, applies advanced SKU search and opens the create form', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let apiCalls = 0;
  await page.route('**/api/**', route => {
    apiCalls += 1;
    return route.abort();
  });
  await page.goto('http://127.0.0.1:5176/products');
  await expect(page.getByText('Dữ liệu mẫu', { exact: true })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Theo mã, tên hàng' });
  const advanced = page.getByRole('button', { name: 'Tìm kiếm nâng cao' });
  const actions = page.getByRole('group', { name: 'Thao tác hàng hóa' });
  const create = actions.getByRole('button', { name: 'Tạo mới', exact: true });
  for (const name of ['Import file', 'Xuất file', 'Hiển thị cột', 'Cài đặt', 'Trợ giúp']) {
    const action = actions.getByRole('button', { name, exact: true });
    await expect(action).toBeVisible();
    await expect(action).toBeDisabled();
  }

  await advanced.press('Enter');
  const form = page.getByRole('form', { name: 'Tìm kiếm nâng cao' });
  const keyword = form.getByLabel('Theo mã, tên hàng');
  await expect(keyword).toBeFocused();
  await expect(form.getByLabel('Theo ghi chú, mô tả đặt hàng')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(form).toBeHidden();
  await expect(advanced).toBeFocused();
  await advanced.click();
  await keyword.fill('MYA-005');
  await form.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(form).toBeHidden();
  await expect(search).toHaveValue('MYA-005');
  await expect(page.getByRole('row', { name: /MYA-005/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /MYA-001/ })).toHaveCount(0);

  await create.click();
  await actions.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(create).toBeFocused();
  await expect(actions.getByRole('button', { name: 'Tạo hàng hóa', exact: true })).toBeHidden();

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await advanced.click();
    await expect(form).toBeVisible();
    const bounds = await form.boundingBox();
    if (!bounds) throw new Error('Expected the advanced search to be visible.');
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    await page.getByRole('heading', { name: 'Hàng hóa', exact: true }).click();
    await expect(form).toBeHidden();
    expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(width);
  }
  expect(apiCalls).toBe(0);
});

test('selects, stars and expands sample product rows without touching the API', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let apiCalls = 0;
  await page.route('**/api/**', route => {
    apiCalls += 1;
    return route.abort();
  });
  await page.goto('http://127.0.0.1:5176/products');

  const table = page.getByRole('table').first();
  const selectPage = table.getByRole('checkbox', { name: 'Chọn tất cả hàng trên trang' });
  const selected = table.getByRole('checkbox', { name: 'Chọn MYA-001', exact: true });
  const star = table.getByRole('button', { name: 'Đánh dấu sao MYA-001' });
  const firstName = table.getByRole('button', { name: 'Sữa rửa mặt dịu nhẹ 150 ml' });
  const details = page.getByRole('region', { name: 'Chi tiết MYA-001' });

  await selected.check();
  await expect(selectPage).toHaveJSProperty('indeterminate', true);
  await selectPage.check();
  await expect(table.getByRole('checkbox', { name: 'Chọn MYA-002' })).toBeChecked();
  await selectPage.uncheck();
  await expect(selected).not.toBeChecked();
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(details).toBeHidden();

  await table.getByRole('cell', { name: 'MYA-001', exact: true }).click();
  await expect(firstName).toHaveAttribute('aria-expanded', 'true');
  await expect(details.getByRole('heading', { name: 'Sữa rửa mặt dịu nhẹ 150 ml' })).toBeVisible();
  await expect(details.getByText('Nhà cung cấp', { exact: true })).toBeVisible();
  await expect(table.locator('tbody[data-expanded="true"]')).toHaveCSS('outline-style', 'solid');
  await details.getByRole('tab', { name: 'Thông tin' }).press('ArrowRight');
  await expect(details.getByRole('tabpanel')).toContainText('Chưa có mô tả hoặc ghi chú.');
  await details.getByRole('tab', { name: 'Thẻ kho' }).click();
  await expect(details.getByRole('columnheader', { name: 'Thay đổi' })).toBeVisible();

  const next = table.getByRole('button', { name: 'Kem chống nắng Daily SPF50+ 50 ml' });
  await next.press('Enter');
  await expect(firstName).toHaveAttribute('aria-expanded', 'false');
  const nextDetails = page.getByRole('region', { name: 'Chi tiết MYA-002' });
  await expect(nextDetails.getByRole('tab', { name: 'Thông tin' })).toHaveAttribute('aria-selected', 'true');
  await expect(next.locator('.product-thumbnail')).toBeVisible();
  const text = next.locator('.product-name-text');
  expect(await text.evaluate(element => {
    const line = parseFloat(getComputedStyle(element).lineHeight);
    return Math.round(element.getBoundingClientRect().height / line);
  })).toBe(2);

  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const scroller = page.getByRole('region', { name: 'Bảng hàng hóa có thể cuộn' });
    const bounds = await scroller.boundingBox();
    const panel = await nextDetails.boundingBox();
    if (!bounds || !panel) throw new Error('Expected the scroll region and details to be visible.');
    expect(panel.width).toBeLessThanOrEqual(bounds.width);
    expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(width);
  }
  await next.press('Enter');
  await expect(nextDetails).toBeHidden();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  expect(apiCalls).toBe(0);
});

test('filters products by stock and search and opens the ledger by keyboard', async ({ page }) => {
  await mockFlatProductCatalog(page, () => [stocked, empty]);
  await page.route('**/api/v1/products/*/stock-ledger', route => route.fulfill({ json: [] }));
  await openProducts(page);

  await expect(page.getByRole('heading', { name: 'Hàng hóa', exact: true })).toBeVisible();
  const stock = page.getByRole('combobox', { name: 'Tồn kho' });
  await stock.selectOption('out');
  await expect(stock).toHaveValue('out');
  await expect(page).toHaveURL(/stock=out/);
  await expect(page.getByRole('row', { name: /SON-001/ })).toHaveCount(0);
  await expect(page.getByRole('row', { name: /SRM-002/ })).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  await search.fill('SON-001');
  await expect(stock).toHaveValue('out');
  await expect(page.getByText('Không có hàng hóa phù hợp.')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(page).toHaveURL(/\/products$/);
  const row = page.getByRole('row', { name: /SON-001/ });
  await expect(row.getByRole('cell', { name: '1.240 Thỏi', exact: true })).toBeVisible();
  const summary = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Tổng tồn kho', exact: true }) });
  await expect(summary.getByRole('cell', { name: '1.240 Thỏi' })).toBeVisible();
  await expect(page.getByText('Tổng theo bộ lọc', { exact: true })).toHaveCount(0);

  const ledgerButton = row.getByRole('button', { name: /Xem thẻ kho/ });
  await ledgerButton.focus();
  await page.keyboard.press('Enter');
  const ledger = page.getByRole('dialog', { name: 'Thẻ kho' });
  await expect(ledger.getByText('Chưa có biến động.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ledger).toHaveCount(0);
  await expect(ledgerButton).toBeFocused();
});

test('keeps product form values after an API error and refreshes the list after retry', async ({ page }) => {
  const items: Product[] = [stocked];
  await mockCatalogSettings(page);
  await mockFlatProductCatalog(page, () => items);
  let attempts = 0;
  await page.route('**/api/v1/units', route => route.fulfill({ json: [{ ...baseUnit, skuCount: 1 }] }));
  await page.route(/\/api\/v1\/products(?:\?.*)?$/, async route => {
    if (route.request().method() === 'POST') {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({ status: 409, json: { detail: 'Mã SKU đã được sử dụng.' } });
        return;
      }
      const input = route.request().postDataJSON() as components['schemas']['ProductInput'];
      expect(input.baseUnitId).toBe(baseUnit.id);
      expect(input).toMatchObject({ minStock: 2, maxStock: 20 });
      const product = { ...empty, sku: input.sku, name: input.name, baseUnit, minStock: 2, maxStock: 20 };
      items.push(product);
      await route.fulfill({ status: 201, json: product });
      return;
    }
    await route.fulfill({ json: items });
  });
  await openProducts(page);
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  const sku = dialog.getByLabel('Mã SKU');
  await sku.fill('SON-001');
  await dialog.getByLabel('Tên hàng').fill('Kem dưỡng ẩm');
  await expect(dialog.getByRole('button', { name: 'Lưu hàng hóa' })).toBeDisabled();
  await dialog.getByLabel('Đơn vị cơ bản').selectOption(baseUnit.id);
  await expect(dialog.getByRole('button', { name: 'Lưu hàng hóa' })).toBeDisabled();
  await dialog.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(catalogCategory.id);
  const minStock = dialog.getByLabel('Định mức tồn ít nhất', { exact: true });
  const maxStock = dialog.getByLabel('Định mức tồn nhiều nhất', { exact: true });
  await expect(minStock).toHaveValue('5');
  await expect(maxStock).toHaveValue('999999999');
  await minStock.fill('2');
  await maxStock.fill('20');
  await dialog.getByRole('button', { name: 'Lưu hàng hóa' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Mã SKU đã được sử dụng.');
  await expect(dialog.getByLabel('Tên hàng')).toHaveValue('Kem dưỡng ẩm');
  await expect(minStock).toHaveValue('2');
  await expect(maxStock).toHaveValue('20');
  await sku.fill('KEM-003');
  await dialog.getByRole('button', { name: 'Lưu hàng hóa' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('row', { name: /KEM-003/ })).toBeVisible();
});

test('keeps the read-only catalog usable at narrow and desktop widths', async ({ page }) => {
  await mockFlatProductCatalog(page, () => [stocked, empty]);
  await openProducts(page, 'READER');
  await expect(page.getByRole('button', { name: 'Tạo hàng hóa' })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Thẻ kho' })).toHaveCount(0);

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('row', { name: /SRM-002/ })).toBeVisible();
    const filters = page.getByRole('complementary', { name: 'Bộ lọc' });
    const filterToggle = page.getByRole('button', { name: 'Bộ lọc', exact: true });
    if (width < 1200) {
      await expect(filters).toBeHidden();
      await filterToggle.press('Enter');
      await expect(filters).toBeVisible();
      await expect(filterToggle).toHaveAttribute('aria-expanded', 'true');
      await filterToggle.press('Enter');
      await expect(filters).toBeHidden();
    } else {
      await expect(filterToggle).toBeHidden();
      const table = page.getByRole('region', { name: 'Danh sách hàng hóa', exact: true });
      const side = await filters.boundingBox();
      const results = await table.boundingBox();
      if (!side || !results) throw new Error('Expected desktop filters and results to be visible.');
      expect(side.x + side.width).toBeLessThan(results.x);
      const search = await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).boundingBox();
      if (!search) throw new Error('Expected the search toolbar to be visible.');
      expect(Math.abs(search.x - results.x)).toBeLessThan(1);
      expect(search.y + search.height).toBeLessThan(results.y);
    }
    const dimensions = await page.locator('html').evaluate(element => ({
      content: element.scrollWidth,
      viewport: element.clientWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  }
});

test('reveals the desktop filter toggle on hover and restores the panel without clearing filters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockFlatProductCatalog(page, () => [stocked, empty]);
  await openProducts(page, 'READER');

  const filters = page.getByRole('complementary', { name: 'Bộ lọc' });
  const results = page.getByRole('region', { name: 'Danh sách hàng hóa', exact: true });
  const hide = page.getByRole('button', { name: 'Ẩn bộ lọc', exact: true });
  await expect(hide).toHaveCSS('opacity', '0');
  await hide.focus();
  await expect(hide).toHaveCSS('opacity', '1');
  await page.getByRole('searchbox').focus();
  await expect(hide).toHaveCSS('opacity', '0');
  await filters.hover();
  await expect(hide).toHaveCSS('opacity', '1');
  const originalWidth = await results.evaluate(element => element.getBoundingClientRect().width);
  await filters.getByRole('combobox', { name: 'Tồn kho' }).selectOption('out');
  await hide.click();

  const show = page.getByRole('button', { name: 'Hiện bộ lọc', exact: true });
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(show).toHaveCSS('opacity', '1');
  await expect(filters).toBeHidden();
  expect(await results.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(originalWidth);
  await expect(page.getByRole('row', { name: /SRM-002/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /SON-001/ })).toHaveCount(0);

  await show.click();
  await expect(filters).toBeVisible();
  await expect(filters.getByRole('combobox', { name: 'Tồn kho' })).toHaveValue('out');
});

test('keeps the products page fixed while the list scrolls and resets list scroll on paging', async ({ page }) => {
  await page.route('**/api/**', route => route.abort());
  await page.goto('http://127.0.0.1:5176/products');
  const heading = page.getByRole('heading', { name: 'Hàng hóa', exact: true });
  const scroller = page.getByRole('region', { name: 'Bảng hàng hóa có thể cuộn' });
  const column = scroller.getByRole('columnheader', { name: 'Tên hàng' });
  const pager = page.getByRole('navigation', { name: 'Phân trang hàng hóa' });
  await expect(pager).toContainText('1 – 15 trong 31 hàng hóa');

  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 620 });
    const headingTop = (await heading.boundingBox())?.y;
    const headerTop = (await column.boundingBox())?.y;
    const footerTop = (await pager.boundingBox())?.y;
    await expect(pager).toBeInViewport();
    await scroller.hover();
    await page.mouse.wheel(0, 420);
    await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    expect((await heading.boundingBox())?.y).toBe(headingTop);
    expect((await column.boundingBox())?.y).toBe(headerTop);
    expect((await pager.boundingBox())?.y).toBe(footerTop);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(620);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await pager.getByRole('button', { name: 'Trang sau' }).click();
    await expect(pager).toContainText('16 – 30 trong 31 hàng hóa');
    await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBe(0);
    await pager.getByRole('button', { name: 'Trang đầu' }).click();
    await expect(pager).toContainText('1 – 15 trong 31 hàng hóa');
  }

  const tableBounds = await scroller.boundingBox();
  const filterToggle = page.getByRole('button', { name: 'Bộ lọc', exact: true });
  const filters = page.getByRole('complementary', { name: 'Bộ lọc' });
  await filterToggle.click();
  await expect(filters).toBeInViewport();
  expect(await scroller.boundingBox()).toEqual(tableBounds);
  expect(await filters.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await filterToggle.click();
  await expect(filters).toBeHidden();
});

test('navigates and resizes product pages from the URL and resets the page after filtering', async ({ page }) => {
  const items: Product[] = Array.from({ length: 41 }, (_, index) => ({
    id: String(index + 1), sku: `MYA-${String(index + 1).padStart(2, '0')}`,
    name: `Mặt hàng ${index + 1}`, onHand: 4, baseUnit,
  }));
  await mockFlatProductCatalog(page, () => items);
  await openProducts(page, 'READER');
  const pager = page.getByRole('navigation', { name: 'Phân trang hàng hóa' });
  const first = pager.getByRole('button', { name: 'Trang đầu' });
  const last = pager.getByRole('button', { name: 'Trang cuối' });
  const previous = pager.getByRole('button', { name: 'Trang trước' });
  const next = pager.getByRole('button', { name: 'Trang sau' });
  const pageNumber = pager.getByRole('textbox', { name: 'Số trang' });
  const size = pager.getByRole('combobox', { name: 'Hiển thị số dòng mỗi trang' });
  await expect(size).toHaveValue('20');
  await expect(pager).toContainText('1 – 20 trong 41 hàng hóa · 41 SKU');
  await expect(first).toBeDisabled();
  await expect(previous).toBeDisabled();
  await last.click();
  await expect(pager).toContainText('41 – 41 trong 41 hàng hóa');
  await expect(next).toBeDisabled();
  await expect(last).toBeDisabled();
  await previous.click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('row', { name: /MYA-21/ })).toBeVisible();
  await page.reload();
  await expect(pageNumber).toHaveValue('2');
  await pageNumber.fill('999');
  await pageNumber.press('Enter');
  await expect(pageNumber).toHaveValue('3');
  await size.selectOption('10');
  await expect(page).toHaveURL(/pageSize=10/);
  await expect(pager).toContainText('1 – 10 trong 41 hàng hóa');
  await page.reload();
  await expect(size).toHaveValue('10');
  await next.click();
  await expect(pageNumber).toHaveValue('2');
  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  await search.fill('MYA-01');
  await expect(page.getByRole('row', { name: /MYA-01/ })).toBeVisible();
  await expect(page).not.toHaveURL(/page=/);
  await expect(size).toHaveValue('10');
  await search.fill('không tìm thấy');
  await expect(pager).toContainText('0 hàng hóa');
  await expect(next).toBeDisabled();
});

test('keeps filtered stock totals across pages and updates group prices only when enabled', async ({ page }) => {
  let selectedColumns: string[] = ['sku', 'name', 'stock'];
  const group = {
    id: 'dd04b134-cb18-4e1d-94ee-eed286b6d2cb', name: 'Son Mya', isGroup: true,
    skus: [
      { id: '27a876e8-3b23-4b9a-8e98-4223459841a1', sku: 'SON-A', name: 'Son đỏ', onHand: 0, baseUnit, salePrice: 0, barcode: '001230', minStock: 0, maxStock: 0 },
      { id: '9b1ac47d-7d2b-480f-bbd7-206b9d797ed7', sku: 'SON-B', name: 'Son hồng', onHand: 20, baseUnit, salePrice: 120000 },
    ],
    priceSummary: { min: 0, max: 120000, unpricedSkuCount: 0 },
  };
  const otherGroups = Array.from({ length: 10 }, (_, index) => ({
    id: 'summary-' + index, name: 'Hàng thêm ' + index, isGroup: false,
    skus: [{
      id: 'summary-' + index, sku: 'ADD-' + index, name: 'Hàng thêm ' + index,
      onHand: index === 9 ? 10 : 1, baseUnit: index === 0 ? null : baseUnit,
    }],
  }));
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id: 'stock-summary-user', ...catalogSession('READER'), displayName: 'Nhân viên kho' } }));
  await page.route('**/api/v1/product-list-columns', route => {
    if (route.request().method() === 'PUT') selectedColumns = (route.request().postDataJSON() as { columns: string[] }).columns;
    return route.fulfill({ json: { columns: selectedColumns } });
  });
  await page.route('**/api/v1/product-catalog?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const outOfStock = query.get('stock') === 'out';
    const currentPage = Number(query.get('page') ?? 1);
    const matchedGroup = { ...group, skus: group.skus.slice(0, 1), priceSummary: { min: 0, max: 0, unpricedSkuCount: 0 } };
    const matches = outOfStock ? [matchedGroup] : [group, ...otherGroups];
    return route.fulfill({ json: {
      items: matches.slice((currentPage - 1) * 10, currentPage * 10),
      page: currentPage, pageSize: 10, totalGroups: matches.length, totalSkus: outOfStock ? 1 : 12,
      stockSummary: {
        byUnit: [{ id: baseUnit.id, name: baseUnit.name, onHand: outOfStock ? '0' : '38' }],
        unassignedSkuCount: outOfStock ? 0 : 1,
      },
    } });
  });
  await page.goto('/products?pageSize=10');
  await expect(page.getByText('Tổng tồn của tất cả SKU khớp bộ lọc.')).toBeVisible();
  const summary = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Tổng tồn kho', exact: true }) });
  await expect(summary).toContainText('38 Thỏi');
  await expect(summary).toContainText('1 SKU chưa gán đơn vị');
  await expect(page.getByRole('row', { name: /Son Mya/ })).not.toContainText('Giá bán:');
  const pager = page.getByRole('navigation', { name: 'Phân trang hàng hóa' });
  await pager.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByRole('cell', { name: 'ADD-9', exact: true })).toBeVisible();
  await expect(summary).toContainText('38 Thỏi');
  await pager.getByRole('button', { name: 'Trang trước' }).click();

  await page.getByRole('button', { name: 'Hiển thị cột' }).click();
  const columnsDialog = page.getByRole('dialog', { name: 'Hiển thị cột' });
  for (const label of ['Giá bán', 'Mã vạch', 'Định mức tồn ít nhất', 'Định mức tồn nhiều nhất']) {
    await columnsDialog.getByRole('checkbox', { name: label }).check();
  }
  await columnsDialog.getByRole('button', { name: 'Lưu cấu hình' }).click();
  const groupRow = page.getByRole('row', { name: /Son Mya/ });
  await expect(groupRow).toContainText('Giá bán: 0–120.000 ₫');
  await expect(groupRow.getByRole('button', { name: 'Son Mya', exact: true })).toHaveCount(1);
  await groupRow.getByRole('button', { name: 'Son Mya', exact: true }).click();
  const skuRow = page.getByRole('row', { name: /SON-A/ });
  await expect(skuRow).toContainText('001230');
  await expect(skuRow).toContainText('0 ₫');
  await expect(skuRow).toContainText('0');
  const missingThresholdRow = page.getByRole('row', { name: /SON-B/ });
  await expect(missingThresholdRow).toContainText('—');
  await page.getByRole('complementary', { name: 'Bộ lọc' }).getByRole('combobox', { name: 'Tồn kho' }).selectOption('out');
  await expect(page).toHaveURL(/stock=out/);
  await expect(groupRow).toContainText('Giá bán: 0 ₫');
  await expect(summary).toContainText('0 Thỏi');
  await expect(summary).not.toContainText('SKU chưa gán đơn vị');
});
