import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '30000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-24T03:00:00Z';
const sku = { id: id(1), sku: 'SP1', name: 'Son thử', onHand: 12, minStock: 5, maxStock: 999999999, salePrice: 185000,
  baseUnit: { id: id(90), name: 'Hộp' }, active: true, starred: false, primaryImageId: null, createdOn: at };
const shipment = { id: id(2), invoiceId: id(3), code: 'VD000001', invoiceCode: 'HD000001', state: 'PENDING', invoiceStatus: 'PROCESSING', createdAt: at, version: 1 };
const detail = { ...shipment, recipient: 'Người thử', phone: '0900000000', address: 'Địa chỉ thử', customerName: 'Khách thử', warehouseId: id(80), expectedAt: null,
  totalVnd: '370000', shippingVnd: '0', codVnd: '370000', codReceivedVnd: '0', codRemainingVnd: '370000', carrierShortfallVnd: '0', cancellable: true, allowed: ['PICKED_UP', 'PICKUP_RETRY'],
  lines: [{ id: id(4), sku: 'SP1', name: 'Son thử', unitName: 'Hộp', quantity: 2, unitPriceVnd: '185000', netVnd: '370000' }], events: [], assignmentHistory: [], returnItems: [], payments: [] };
const admin = { id: id(99), role: 'ADMIN', displayName: 'Quản trị', permissions: [], cashbookWorkspace: true };
const staff = { id: id(98), role: 'STAFF', displayName: 'Nhân viên', permissions: ['product.view', 'product.saleprice.view', 'customer.view', 'invoice.view', 'finance.revenue.view', 'sales_return.view', 'shipment.view', 'shipment.process'], cashbookWorkspace: false };

async function mock(page: Page, extra: Record<string, unknown> = {}) {
  const replies: Record<string, unknown> = {
    session: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], ...admin },
    'product-list-columns': { columns: ['sku', 'name', 'salePrice', 'stock'] },
    'product-catalog': { items: [{ id: sku.id, name: sku.name, isGroup: false, skus: [sku] }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1 },
    units: [{ id: id(90), name: 'Hộp', skuCount: 1 }, { id: id(91), name: 'Thùng', skuCount: 1 }],
    ['products/' + sku.id + '/units']: [{ unitId: id(90), name: 'Hộp', factor: 1, salePriceVnd: 185000, directSale: true, active: true, used: true },
      { unitId: id(91), name: 'Thùng', factor: 24, salePriceVnd: 4200000, directSale: false, active: true, used: false }],
    ['products/' + sku.id + '/images']: [], 'product-suppliers': [],
    'catalog-settings/categories': [], 'catalog-settings/brands': [], 'catalog-settings/locations': [],
    shipments: { items: [shipment], total: 1, page: 1, pageSize: 20 }, ['shipments/' + shipment.id]: detail,
    'sales-returns': { items: [{ id: id(5), code: 'TH000001', invoiceCode: 'HD000001', completedAt: at, returnValueVnd: '1000', paidRefundVnd: '0', sourceKind: 'POS' }], total: 1, page: 1, pageSize: 20 },
    'settings/delivery': { defaultDelivery: false, version: 1 },
    'pos/options': { warehouses: [{ id: id(80), name: 'Kho' }], priceLists: [], banks: [] },
    'pos/items': { items: [], total: 0, page: 1, pageSize: 30 }, sellers: [], ...extra,
  };
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1/', '');
    return route.fulfill(path in replies ? { json: replies[path] }
      : path.startsWith('print-documents/') ? { json: [] } : { status: 404, json: { detail: 'Không có dữ liệu thử.' } });
  });
}

for (const [width, height] of [[1440, 800], [768, 1024], [390, 844]] as const) {
  test(`form tạo hàng ở ${width}px luôn thấy nút lưu, không tràn ngang`, async ({ page }) => {
    await mock(page);
    await page.setViewportSize({ width, height });
    await page.goto('/products');
    await page.getByRole('button', { name: 'Tạo mới', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
    const save = dialog.getByRole('button', { name: 'Lưu hàng hóa' });
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByLabel('Mã SKU', { exact: true })).toBeInViewport({ ratio: 1 });
    await dialog.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await expect(save).toBeInViewport({ ratio: 1 });
    await dialog.getByText('Thêm ảnh', { exact: true }).scrollIntoViewIfNeeded();
    await expect(dialog.getByText('Thêm ảnh', { exact: true })).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
    const box = async (label: string) => (await dialog.getByLabel(label, { exact: true }).boundingBox())!;
    const [code, barcode] = [await box('Mã SKU'), await box('Mã vạch')];
    if (width >= 768) expect(barcode.y).toBeCloseTo(code.y, 0);
    else expect(barcode.y).toBeGreaterThan(code.y + code.height);
    await expect(dialog.getByLabel('Định mức tồn nhiều nhất')).toHaveValue('999.999.999');
  });
}

test('ô sửa thông tin nhiều dòng có viền, đơn vị hiện thành bảng', async ({ page }) => {
  await mock(page, { ['products/' + sku.id + '/notes']: { description: '', orderNote: '', invoiceNote: '' } });
  await page.goto('/products');
  await page.getByRole('button', { name: 'Son thử', exact: true }).click();
  const units = page.getByRole('region', { name: 'Đơn vị của hàng hóa' });
  await expect(units.getByRole('row', { name: /Thùng.*24 Hộp.*Không bán trực tiếp.*4\.200\.000/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Mô tả, ghi chú' }).click();
  await page.getByRole('button', { name: 'Sửa mô tả, ghi chú' }).click();
  await expect(page.getByRole('textbox', { name: 'Mô tả' })).toHaveCSS('border-top-width', '1px');
});

test('vận đơn trên điện thoại hiện đủ số lượng, nhắc bản in một lần và ghi rõ khi nào cần lý do', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/orders/shipments');
  await page.getByRole('button', { name: 'VD000001', exact: true }).click();
  const view = page.getByRole('region', { name: 'Chi tiết vận đơn' });
  const lines = view.getByRole('region', { name: 'Dòng hàng' });
  await expect(lines.getByText('2', { exact: true })).toBeVisible();
  expect(await lines.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
  await expect(view.getByText(/không phải số dư thanh toán hiện tại/)).toHaveCount(1);
  await view.getByRole('button', { name: 'Cập nhật trạng thái' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cập nhật trạng thái giao hàng' });
  const reason = dialog.getByLabel('Lý do', { exact: true }), next = dialog.getByLabel(/^Chuyển từ/);
  await next.selectOption('PICKED_UP');
  await expect(reason).toHaveAccessibleDescription('Không bắt buộc.');
  await next.selectOption('PICKUP_RETRY');
  await expect(reason).toHaveAccessibleDescription('Bắt buộc.');
});

for (const [path, code] of [['/orders/shipments', 'VD000001'], ['/orders/sales-returns', 'TH000001']] as const) {
  test(`${path}: chỉ người xử lý được nhiều dòng mới thấy ô chọn dòng`, async ({ page }) => {
    await mock(page);
    await page.goto(path);
    await expect(page.getByRole('checkbox', { name: 'Chọn ' + code })).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
    await mock(page, { session: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], ...staff, permissions: staff.permissions.filter(right => right !== 'shipment.process') } });
    await page.goto(path);
    await expect(page.getByRole('button', { name: code, exact: true })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Chọn ' + code })).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: 'Chọn cả trang' })).toHaveCount(0);
  });
}

test('bán giao hàng nêu mục còn thiếu, bỏ dần khi nhập', async ({ page }) => {
  await mock(page);
  await page.goto('/orders/pos?mode=delivery');
  const form = page.getByRole('region', { name: 'Hóa đơn giao hàng' });
  const save = form.getByRole('button', { name: 'Lập hóa đơn giao hàng' });
  await expect(save).toBeDisabled();
  await expect(save).toHaveAccessibleDescription(/^Còn thiếu: hàng trong giỏ, khách hàng, .*điện thoại nhận, địa chỉ giao, xác nhận lập hóa đơn\.$/);
  await form.getByLabel('Điện thoại nhận').fill('12');
  await expect(form.getByText(/điện thoại nhận gồm 7 đến 15 chữ số/)).toBeVisible();
  await form.getByLabel('Điện thoại nhận').fill('0900000000');
  await expect(form.getByText(/^Còn thiếu/)).not.toContainText('điện thoại');
});

test('màn gặp lỗi hiện trang tiếng Việt và tải lại được', async ({ page }) => {
  await mock(page, { 'product-suppliers': { items: [] } });
  await page.goto('/products');
  await page.getByRole('button', { name: 'Tạo mới', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Màn này gặp lỗi' })).toBeVisible();
  await page.getByRole('button', { name: 'Tải lại trang' }).click();
  await expect(page.getByRole('heading', { name: 'Hàng hóa', exact: true })).toBeVisible();
});
