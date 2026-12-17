import { catalogSession } from './staff.js';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '@mya/api-client';

const product: components['schemas']['Product'] = {
  id: '75a8b261-944d-4ae3-a655-123456789abc', sku: 'SON-001', name: 'Son dưỡng',
  onHand: 2, baseUnit: null, createdOn: '2026-12-09T17:30:00.000Z',
};
const initialNotes = { description: '<b>Hàng dễ vỡ</b>', orderNote: 'Gọi trước khi giao', invoiceNote: '' };
const catalogUrl = '**/api/v1/product-catalog?*';
const notesUrl = '**/api/v1/products/' + product.id + '/notes';

async function mockCatalog(page: Page, role = 'ADMIN') {
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id: 'ui-notes', ...catalogSession(role), displayName: 'Nhân viên' } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({
    json: { columns: ['sku', 'name', 'stock', 'status', 'createdAt'] },
  }));
  await page.route(catalogUrl, route => route.fulfill({ json: {
    items: [{ id: product.id, name: product.name, isGroup: false, skus: [product] }],
    page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));
}

async function openNotes(page: Page) {
  await page.goto('/products');
  await page.getByRole('button', { name: product.name, exact: true }).click();
  const details = page.getByRole('region', { name: 'Chi tiết ' + product.sku });
  await details.getByRole('tab', { name: 'Mô tả, ghi chú' }).click();
  return details;
}

test('opens the notes section of the edit dialog and preserves its draft after a failed save', async ({ page }) => {
  await mockCatalog(page, 'EDITOR');
  let saved = initialNotes;
  let writes = 0;
  await page.route(notesUrl, route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: saved });
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().postDataJSON()).toEqual({ description: 'Bảo quản cẩn thận' });
    if (++writes === 1) return route.fulfill({ status: 503, json: { detail: 'Thử lại' } });
    saved = { ...saved, description: 'Bảo quản cẩn thận' };
    return route.fulfill({ json: saved });
  });

  const details = await openNotes(page);
  await expect(details.getByText(initialNotes.description, { exact: true })).toBeVisible();
  await expect(details.locator('b')).toHaveCount(0);
  await details.getByRole('button', { name: 'Sửa mô tả, ghi chú', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa hàng hóa', exact: true });
  const description = edit.getByLabel('Mô tả', { exact: true });
  await expect(description).toHaveValue(initialNotes.description);
  await expect(edit.getByLabel('Mã SKU', { exact: true })).toHaveCount(0);
  await description.fill('Bảo quản cẩn thận');
  const save = edit.getByRole('button', { name: 'Lưu ghi chú' });
  await save.click();
  await expect(edit.getByRole('alert')).toHaveText('Thử lại');
  await expect(description).toHaveValue('Bảo quản cẩn thận');
  await save.click();
  await expect(edit).toHaveCount(0);
  await expect(details.getByText('Bảo quản cẩn thận', { exact: true })).toBeVisible();
  await expect(details.getByText(initialNotes.orderNote, { exact: true })).toBeVisible();
});

test('reads notes without offering edit to a read-only user', async ({ page }) => {
  await mockCatalog(page, 'READER');
  await page.route(notesUrl, route => route.fulfill({ json: initialNotes }));
  const details = await openNotes(page);
  await expect(details.getByText(initialNotes.description, { exact: true })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Sửa mô tả, ghi chú' })).toHaveCount(0);
});

test('applies both advanced search fields together and returns to page one', async ({ page }) => {
  await mockCatalog(page);
  await page.goto('/products?page=4');
  await page.getByRole('button', { name: 'Tìm kiếm nâng cao' }).click();
  const form = page.getByRole('form', { name: 'Tìm kiếm nâng cao' });
  await form.getByLabel('Theo mã, tên hàng').fill('SON-001');
  await form.getByLabel('Theo mô tả, ghi chú đặt hàng').fill('dễ vỡ');
  const result = page.waitForRequest(request => {
    const url = new URL(request.url());
    return url.pathname === '/api/v1/product-catalog' && url.searchParams.has('notes');
  });
  await form.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  const params = new URL((await result).url()).searchParams;
  expect(params.get('page')).toBe('1');
  expect(params.get('notes')).toBe('dễ vỡ');
  expect(params.get('codeName')).toBe('SON-001');
  await expect(form).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Tìm kiếm nâng cao' }).click();
  await expect(form.getByLabel('Theo mô tả, ghi chú đặt hàng')).toHaveValue('dễ vỡ');
});

test('uses Vietnam dates in the catalog and applies ranges atomically', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-09T17:30:00.000Z'));
  await mockCatalog(page);
  await page.goto('/products?page=4');
  const dateFilter = page.getByRole('combobox', { name: 'Thời gian tạo' });
  const dateCell = page.locator('time[datetime="' + product.createdOn + '"]');
  await expect(dateCell).toHaveText(new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
    .format(new Date(product.createdOn!)));

  const response = page.waitForRequest(request => {
    const url = new URL(request.url());
    return url.pathname === '/api/v1/product-catalog' && url.searchParams.has('createdFrom');
  });
  await dateFilter.selectOption('last7Days');
  const params = new URL((await response).url()).searchParams;
  expect(params.get('createdFrom')).toBe('2026-12-04');
  expect(params.get('createdTo')).toBe('2026-12-10');
  expect(params.get('page')).toBe('1');

  await dateFilter.selectOption('custom');
  await page.getByLabel('Từ ngày', { exact: true }).fill('2026-12-11');
  await expect(page.getByRole('button', { name: 'Áp dụng ngày tạo' })).toBeDisabled();
  await page.getByLabel('Đến ngày', { exact: true }).fill('2026-12-15');
  await page.getByRole('button', { name: 'Áp dụng ngày tạo' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('createdTo')).toBe('2026-12-15');
  expect(new URL(page.url()).searchParams.get('createdFrom')).toBe('2026-12-11');
});
