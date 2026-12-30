import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('HH25 updates shared fields together and keeps the siblings’ private prices and barcodes', async ({ page, baseURL }) => {
  const tag = randomUUID().slice(0, 8);
  const origin = new URL(baseURL!).origin;
  if (process.env.MYA_HH25_E2E_SESSION) {
    expect(origin).toBe('http://localhost:5177');
    await page.context().addCookies([{ name: 'mya_session', value: process.env.MYA_HH25_E2E_SESSION, url: origin }]);
    await page.goto('/');
  } else {
    await page.goto('/');
    await page.getByRole('link', { name: 'Đăng nhập' }).click();
    await page.locator('#username').fill('admin');
    await page.locator('#password').fill('MyaLocalTest123!');
    await page.locator('#kc-login').click();
  }
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
  const headers = { origin };
  const seed = async (path: string, name: string) => {
    const result = await page.request.post(path, { headers, data: { name } });
    expect(result.status()).toBe(201);
    return (await result.json()).id as string;
  };
  const baseUnitId = await seed('/api/v1/units', 'Thỏi ' + tag);
  const categoryId = await seed('/api/v1/catalog-settings/categories', 'Nhóm ' + tag);
  const brandId = await seed('/api/v1/catalog-settings/brands', 'Hãng ' + tag);
  const attributeId = await seed('/api/v1/product-attributes', 'Màu ' + tag);
  const name = 'Son HH25 ' + tag;
  const firstSku = 'HH25-A-' + tag.toUpperCase();
  const secondSku = 'HH25-B-' + tag.toUpperCase();
  const created = await page.request.post('/api/v1/product-groups', { headers, data: {
    name, categoryId, attributes: [{ attributeId, values: ['Đỏ','Hồng'] }], variants: [
      { sku: firstSku, values:['Đỏ'], baseUnitId, salePriceVnd:250000, barcode:'a'+tag },
      { sku: secondSku, values:['Hồng'], baseUnitId, salePriceVnd:300000, barcode:'b'+tag },
    ],
  } });
  expect(created.status()).toBe(201);
  // HH25 tests shared editing, not the transition from the unfiltered list.
  // Open the filtered catalog directly so the group starts expanded with its actual result.
  await page.goto('/products?' + new URLSearchParams({ q: name }));
  const toggle = page.getByRole('button', { name, exact: true });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: name + ' — Đỏ', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết ' + firstSku });
  await detail.getByRole('button', { name: 'Thao tác khác', exact: true }).click();
  await detail.getByRole('button', { name: 'Sửa thông tin chung' }).click();
  const form = page.getByRole('dialog', { name: 'Sửa thông tin chung' });
  const newName = name + ' mới';
  await form.getByLabel('Tên cơ sở').fill(newName);
  await form.getByRole('combobox', { name: 'Thương hiệu', exact: true }).selectOption(brandId);
  await form.getByLabel('Ghi chú đặt hàng').fill('Ghi chú đã xác nhận');
  await form.getByRole('checkbox', { name: 'Áp dụng cho cả nhóm', exact: true }).check();
  await form.getByRole('button', { name: 'Xem trước', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Xác nhận áp dụng thông tin chung' });
  await expect(preview.getByRole('list', { name:'SKU sẽ áp dụng' })).toContainText(secondSku);
  const patch = page.waitForResponse(r => r.url().endsWith('/shared-edit') && r.request().method()==='PATCH');
  await preview.getByRole('button', { name:'Áp dụng cho 2 SKU', exact:true }).click();
  expect((await patch).status()).toBe(200);
  await expect(preview).toHaveCount(0);
  const lookup = await page.request.get('/api/v1/product-catalog', { params: { q: newName } });
  const rows = (await lookup.json()).items[0].skus as { id:string; sku:string; name:string; salePrice:number; barcode:string; brand:string }[];
  expect(rows).toEqual(expect.arrayContaining([
    expect.objectContaining({ sku:firstSku,name:newName+' — Đỏ',salePrice:250000,barcode:'a'+tag,brand:'Hãng '+tag }),
    expect.objectContaining({ sku:secondSku,name:newName+' — Hồng',salePrice:300000,barcode:'b'+tag,brand:'Hãng '+tag }),
  ]));
  for(const row of rows) expect((await (await page.request.get('/api/v1/products/'+row.id+'/notes')).json()).orderNote).toBe('Ghi chú đã xác nhận');
});
