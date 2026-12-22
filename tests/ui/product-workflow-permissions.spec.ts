import { expect, test, type Page } from '@playwright/test';

const id = 'b0b834c5-ff6c-4681-8a3b-fd037f65d371';
const sku = 'QA-HH42';

async function fixture(page: Page, ledger: boolean, trial=true) {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {
    id: 'staff-qa', role: 'STAFF', displayName: 'Nhân viên QA',
    stocktakeWorkspace: trial, permissions: ledger ? ['product.view', 'product.ledger.view'] : ['product.view'],
  } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [{ id: 'group-qa', name: sku, isGroup: false,
      skus: [{ id, sku, name: sku, onHand: 2, baseUnit: null }] }],
    page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));
  await page.route('**/api/v1/products/*/images', route => route.fulfill({ json: [] }));
}

test('catalog-only staff cannot open the ledger or request its data', async ({ page }) => {
  await fixture(page, false);
  const reads: string[] = [];
  page.on('request', request => {
    if (/\/stock-(ledger|balance-cost)(\/|$)/u.test(request.url())) reads.push(request.url());
  });
  await page.goto('/products');
  const row = page.getByRole('row').filter({ hasText: sku }).first();
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: 'Xem thẻ kho ' + sku })).toHaveCount(0);
  await row.getByRole('button', { name: sku, exact: true }).click();
  const details = page.getByRole('region', { name: 'Chi tiết ' + sku });
  await expect(details.getByRole('tab', { name: 'Tồn kho' })).toBeVisible();
  await expect(details.getByRole('tab', { name: 'Thẻ kho' })).toHaveCount(0);
  await details.getByRole('tab', { name: 'Tồn kho' }).click();
  await expect(details.getByText('Giá vốn', { exact: true })).toHaveCount(0);
  expect(reads).toEqual([]);
});

test('ledger-only staff can close an empty card and cancel export by keyboard on mobile', async ({ page }) => {
  await fixture(page, true);
  let empty = true;
  let downloads = 0;
  await page.route('**/api/v1/products/' + id + '/stock-ledger', route => route.fulfill({ json: empty ? [] : [{
    id: 'movement-qa', occurredAt: '2026-12-16T02:00:00Z', kind: 'RECEIPT', delta: 2, before: 0, after: 2,
  }] }));
  await page.route('**/api/v1/products/' + id + '/stock-ledger/export', route => {
    downloads++;
    return route.fulfill({ status: 400, json: { detail: 'Unexpected download' } });
  });
  await page.setViewportSize({ width: 420, height: 880 });
  await page.goto('/products');
  const trigger = page.getByRole('button', { name: 'Xem thẻ kho ' + sku });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const ledger = page.getByRole('dialog', { name: 'Thẻ kho', exact: true });
  await expect(ledger.getByText('Chưa có biến động.')).toBeVisible();
  await expect(ledger.getByRole('button', { name: 'Xuất file' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  empty = false;
  await page.reload();
  await trigger.click();
  await expect(ledger.getByRole('row').filter({ hasText: 'Nhập hàng' }).getByRole('button')).toHaveCount(0);
  const exporter = ledger.getByRole('button', { name: 'Xuất file' });
  await exporter.focus();
  await page.keyboard.press('Enter');
  const chooser = page.getByRole('dialog', { name: 'Xuất Thẻ kho' });
  await expect(chooser.getByRole('combobox', { name: 'Định dạng' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(chooser).toHaveCount(0);
  await expect(exporter).toBeFocused();
  await expect(ledger).toBeVisible();
  expect(downloads).toBe(0);
  expect(await page.locator('html').evaluate(el => el.scrollWidth)).toBe(420);
});
test('keeps ledger reads but hides trial export actions when server disables trial goods features', async ({page})=>{
  await fixture(page,true,false);
  await page.route('**/api/v1/products/'+id+'/stock-ledger',r=>r.fulfill({json:[{
    id:'movement-fixture',occurredAt:'2026-12-16T02:00:00Z',kind:'OPENING',delta:2,before:0,after:2,
  }]}));
  await page.goto('/products');
  await expect(page.getByRole('row').filter({hasText:sku}).first()).toBeVisible();
  await expect(page.getByRole('button',{name:'Xuất file',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Xem thẻ kho '+sku}).click();
  const ledger=page.getByRole('dialog',{name:'Thẻ kho',exact:true});
  await expect(ledger.getByText('Tồn đầu kỳ',{exact:true})).toBeVisible();
  await expect(ledger.getByRole('button',{name:'Xuất file'})).toHaveCount(0);
});
