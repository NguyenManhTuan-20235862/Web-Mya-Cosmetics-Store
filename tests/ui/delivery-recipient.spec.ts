import { expect, test, type Page } from '@playwright/test';
import { addItem } from './pos-cart.js';

const at = '2026-12-20T03:00:00Z';
const uuid = (n: number) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const address = (n: number, extra: object = {}) => ({ id: uuid(n), purpose: 'SHIPPING', label: 'Nhà', recipient: 'Cô Nhận ' + n, phone: '090000000' + n,
  addressLine: n + ' Đường Mẫu', provinceCode: '01', wardCode: '00004', province: 'Tỉnh Mẫu', ward: 'Phường Mẫu', active: true, isDefault: false, createdAt: at, ...extra });
const text = (n: number) => n + ' Đường Mẫu, Phường Mẫu, Tỉnh Mẫu';
type Customer = { name: string; phone: string | null; addresses: object[] };

const people: Record<string, Customer> = {
  KH1: { name: 'An', phone: '0911111111', addresses: [address(1, { isDefault: true }), address(2, { label: 'Cơ quan' }), address(3, { active: false }), address(4, { purpose: 'PROFILE' })] },
  KH2: { name: 'Bình', phone: '0922222222', addresses: [address(5), address(6)] },
  KH3: { name: 'Chi', phone: '0933333333', addresses: [] },
  KH4: { name: 'Dung', phone: null, addresses: [address(7, { isDefault: true, recipient: 'N'.repeat(130), addressLine: 'Đ'.repeat(420) })] },
};
const customerId = (code: string) => uuid(100 + Number(code.slice(2)));

async function base(page: Page, permissions?: string[]) {
  const reply = (path: string, json: object) => page.route(path==='bookings'?/\/api\/v1\/bookings(?:\?.*)?$/u:'**/api/v1/' + path, r => r.fulfill({ json }));
  const sent: Record<string, unknown>[] = [], calls: string[] = [];
  page.on('request', r => calls.push(new URL(r.url()).pathname));
  await page.route('**/api/v1/**', r => r.fulfill({ status: 503, json: { detail: 'Không có dữ liệu mẫu' } }));
  await reply('session', { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], id: 'user', displayName: 'Người thử', permissions: permissions ?? [],
    ...(permissions ? { role: 'STAFF' } : { role: 'ADMIN', cashbookWorkspace: true }) });
  for (const [code, person] of Object.entries(people)) {
    await reply('customers/' + customerId(code), { id: customerId(code), code, name: person.name, primaryPhone: person.phone, active: true, version: 1, createdAt: at, creatorName: 'A' });
    await reply('customers/' + customerId(code) + '/addresses', { version: 1, items: person.addresses });
  }
  await page.route('**/api/v1/delivery-invoices', r => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: { id: uuid(90), code: 'VD000001', invoiceId: uuid(91), invoiceCode: 'HD000001' } }); });
  return { reply, sent, calls };
}

async function counter(page: Page, permissions?: string[]) {
  const context = await base(page, permissions);
  await context.reply('settings/delivery', { defaultDelivery: true, version: 1 });
  await context.reply('pos/options', { warehouses: [{ id: uuid(80), name: 'Kho' }], priceLists: [], banks: [] });
  await context.reply('pos/items*', { items: [{ productId: uuid(81), unitId: uuid(82), sku: 'M1', name: 'Son', unitName: 'hộp', factor: 1, onHand: 12, unitPriceVnd: '10000' }] });
  await context.reply('pos/customers*', { items: Object.entries(people).map(([code, p]) => ({ id: customerId(code), code, name: p.name })) });
  await page.goto('/orders/pos?mode=delivery');
  await page.getByLabel('Hàng hóa (F3)').fill('Son');
  await page.getByRole('button', { name: /^M1/ }).click();
  const pick = async (code: string) => {
    await page.getByLabel('Khách hàng (F4)').fill(code);
    await page.getByRole('button', { name: new RegExp('^' + code) }).click();
  };
  return { ...context, pick };
}

const fields = async (page: Page, recipient: string, phone: string, addressText: string) => {
  await expect(page.getByLabel('Người nhận')).toHaveValue(recipient);
  await expect(page.getByLabel('Điện thoại nhận')).toHaveValue(phone);
  await expect(page.getByLabel('Địa chỉ giao')).toHaveValue(addressText);
};
const consent = (page: Page) => page.getByLabel(/Xác nhận lập hóa đơn/);
const submit = (page: Page) => page.getByRole('button', { name: 'Lập hóa đơn giao hàng', exact: true });

test('Chọn khách thì điền địa chỉ mặc định, đổi địa chỉ được và gửi kèm mã khu vực', async ({ page }) => {
  const { pick, sent } = await counter(page);
  await pick('KH1');
  await fields(page, 'Cô Nhận 1', '0900000001', text(1));
  const saved = page.getByLabel('Địa chỉ đã lưu');
  await expect(saved.locator('option')).toHaveCount(3);
  await consent(page).check();
  await saved.selectOption(uuid(2));
  await fields(page, 'Cô Nhận 2', '0900000002', text(2));
  await expect(consent(page)).not.toBeChecked();
  await consent(page).check();
  await submit(page).click();
  await expect(page.getByText(/VD000001/)).toBeVisible();
  expect(sent[0]).toMatchObject({ customerId: customerId('KH1'), recipient: 'Cô Nhận 2', phone: '0900000002', address: text(2), provinceCode: '01', wardCode: '00004' });
  await fields(page, '', '', '');
});

test('Sửa ô địa chỉ thì bỏ mã khu vực; sửa tên hoặc số thì vẫn giữ', async ({ page }) => {
  const { pick, sent, calls } = await counter(page);
  await pick('KH1');
  await page.getByLabel('Người nhận').fill('Chị Lan');
  await fields(page, 'Chị Lan', '0900000001', text(1));
  await consent(page).check();
  await submit(page).click();
  await expect(page.getByText(/VD000001/)).toBeVisible();
  expect(sent[0]).toMatchObject({ recipient: 'Chị Lan', provinceCode: '01', wardCode: '00004' });
  await addItem(page, 'Son', /^M1/);
  await pick('KH1');
  await fields(page, 'Cô Nhận 1', '0900000001', text(1));
  await page.getByLabel('Địa chỉ giao').fill('99 Đường Khác');
  await consent(page).check();
  await submit(page).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({ address: '99 Đường Khác' });
  expect(sent[1]).not.toHaveProperty('provinceCode');
  expect(sent[1]).not.toHaveProperty('wardCode');
  expect(calls.filter(path => path.endsWith('/addresses')).length).toBeGreaterThan(0);
});

test('Đổi khách thay cả ba ô, bỏ chọn khách thì xóa, không giữ phần gõ tay', async ({ page }) => {
  const { pick } = await counter(page);
  await pick('KH1');
  await page.getByLabel('Người nhận').fill('Tên gõ tay');
  await consent(page).check();
  await page.getByRole('button', { name: 'Bỏ chọn khách' }).click();
  await pick('KH2');
  await fields(page, 'Bình', '0922222222', '');
  await expect(consent(page)).not.toBeChecked();
  const saved = page.getByLabel('Địa chỉ đã lưu');
  await expect(saved).toHaveValue('');
  await saved.selectOption(uuid(6));
  await fields(page, 'Cô Nhận 6', '0900000006', text(6));
  await page.getByRole('button', { name: 'Bỏ chọn khách' }).click();
  await pick('KH3');
  await fields(page, 'Chi', '0933333333', '');
  await expect(saved).toHaveCount(0);
  await page.getByLabel('Địa chỉ giao').fill('Gõ tay');
  await page.getByRole('button', { name: 'Bỏ chọn khách' }).click();
  await fields(page, '', '', '');
});

test('Tên và địa chỉ dài hơn mức cho phép thì báo rút gọn, không tự cắt', async ({ page }) => {
  const { pick, sent } = await counter(page);
  await pick('KH4');
  const whole = 'Đ'.repeat(420) + ', Phường Mẫu, Tỉnh Mẫu';
  await expect(page.getByLabel('Địa chỉ giao')).toHaveValue(whole);
  await expect(page.getByText('Dài 130/120 ký tự, hãy rút gọn.')).toBeVisible();
  await expect(page.getByText('Dài ' + whole.length + '/400 ký tự, hãy rút gọn.')).toBeVisible();
  await consent(page).check();
  await expect(submit(page)).toBeDisabled();
  await page.getByLabel(/^Người nhận/).fill('Tên ngắn');
  await page.getByLabel(/^Địa chỉ giao/).fill('Địa chỉ ngắn');
  await consent(page).check();
  await submit(page).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).not.toHaveProperty('provinceCode');
});

test('Không tải được địa chỉ thì vẫn nhập tay; tải lại không đè phần đã gõ', async ({ page }) => {
  const { pick, reply } = await counter(page);
  await page.route('**/api/v1/customers/' + customerId('KH1') + '/addresses', r => r.fulfill({ status: 503, json: { detail: 'x' } }));
  await pick('KH1');
  await expect(page.getByText(/Không tải được địa chỉ đã lưu của khách/)).toBeVisible();
  await page.getByLabel('Người nhận').fill('Gõ tay');
  await reply('customers/' + customerId('KH1') + '/addresses', { version: 1, items: people.KH1!.addresses });
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByLabel('Địa chỉ đã lưu')).toHaveValue('');
  await expect(page.getByLabel('Người nhận')).toHaveValue('Gõ tay');
  await expect(page.getByLabel('Địa chỉ giao')).toHaveValue('');
});

test('Staff không có quyền xem liên hệ: chỉ điền tên, không đọc địa chỉ khách', async ({ page }) => {
  const { pick, calls } = await counter(page, ['product.view', 'product.saleprice.view', 'finance.revenue.view', 'customer.view', 'invoice.view', 'invoice.create', 'shipment.view', 'shipment.create']);
  await pick('KH1');
  await fields(page, 'An', '', '');
  await expect(page.getByLabel('Địa chỉ đã lưu')).toHaveCount(0);
  expect(calls.filter(path => path.includes('/customers/' + customerId('KH1')))).toEqual([]);
});

async function booking(page: Page, shippingAddress?: object) {
  const context = await base(page);
  await context.reply('bookings', { cashWarehouses: [{ id: uuid(80), name: 'Kho mẫu' }], items: [{ id: uuid(70), code: 'DH000001', originOrderCode: null, status: 'OPEN', version: 3,
    customer: { id: customerId('KH1'), code: 'KH1', name: 'An', primaryPhone: '0911111111', ...(shippingAddress && { shippingAddress }) }, canConvert: false, canConvertDelivery: true, hasDeposit: false,
    lines: [{ productId: uuid(81), unitId: uuid(82), sku: 'M1', name: 'Son', unit: 'Hộp', quantity: 1, quantityBase: 1, unitPriceVnd: '30000', netVnd: '30000' }] }] });
  await context.reply('settings/delivery', { defaultDelivery: false, version: 1 });
  await context.reply('pos/options', { warehouses: [{ id: uuid(80), name: 'Kho' }], priceLists: [], banks: [] });
  await context.reply('bookings/' + uuid(70) + '/deposits', { version: 3, canPost: false, availableVnd: '0', receipts: [], funds: [] });
  await page.goto('/orders/pos?booking=' + uuid(70));
  return context;
}
const onBooking = { id: uuid(2), label: 'Cơ quan', recipient: 'Người trên phiếu', phone: '0944444444', addressLine: '2 Đường Mẫu', ward: 'Phường Mẫu', province: 'Tỉnh Mẫu' };

test('Từ phiếu đặt: lấy đúng địa chỉ trên phiếu, không lấy địa chỉ mặc định', async ({ page }) => {
  const { sent } = await booking(page, onBooking);
  await expect(page.getByLabel('Người nhận')).toBeEnabled();
  await fields(page, 'Người trên phiếu', '0944444444', text(2));
  await consent(page).check();
  await submit(page).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ bookingId: uuid(70), recipient: 'Người trên phiếu', address: text(2), provinceCode: '01', wardCode: '00004' });
});

test('Từ phiếu đặt: địa chỉ trong hồ sơ đã đổi thì giữ địa chỉ trên phiếu và không gửi mã khu vực', async ({ page }) => {
  const { sent } = await booking(page, { ...onBooking, addressLine: 'Địa chỉ lúc đặt' });
  await expect(page.getByLabel('Người nhận')).toBeEnabled();
  await fields(page, 'Người trên phiếu', '0944444444', 'Địa chỉ lúc đặt, Phường Mẫu, Tỉnh Mẫu');
  await consent(page).check();
  await submit(page).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).not.toHaveProperty('provinceCode');
});

test('Từ phiếu đặt chưa chọn địa chỉ: điền tên và số của khách, để người lập tự chọn địa chỉ', async ({ page }) => {
  await booking(page);
  await fields(page, 'An', '0911111111', '');
  await page.getByLabel('Địa chỉ đã lưu').selectOption(uuid(1));
  await fields(page, 'Cô Nhận 1', '0900000001', text(1));
});
