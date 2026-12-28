import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

const list = uiPreviewUrl + '/orders/invoices';

test('opens the sale workspace through Tạo mới and restores the invoice search on return', async ({ page }) => {
  const apiCalls: string[] = [];
  await page.route('**/api/**', route => {
    apiCalls.push(route.request().method());
    return route.abort();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(list + '?q=HD000024');
  await page.getByRole('group', { name: 'Thao tác hóa đơn' }).getByRole('button', { name: 'Tạo mới', exact: true }).click();
  await page.getByRole('link', { name: 'Tạo hóa đơn bán' }).click();
  await expect(page).toHaveURL(list + '/new?q=HD000024');
  await expect(page.getByRole('heading', { name: 'Lập hóa đơn bán' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bán giao hàng' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Thanh toán thử' })).toBeDisabled();

  await page.keyboard.press('F3');
  const product = page.getByRole('searchbox', { name: 'Tìm hàng hóa' });
  await expect(product).toBeFocused();
  await product.fill('sua rua mat');
  await product.press('Enter');
  const quantity = page.getByRole('spinbutton', { name: 'Số lượng MYA-001' });
  await expect(quantity).toHaveValue('1');
  await quantity.fill('2');
  await page.getByRole('button', { name: /^Sửa giảm giá / }).click();
  const discount = page.getByRole('spinbutton', { name: 'Giá trị giảm giá' });
  await discount.fill('18000');
  await discount.press('Enter');
  await expect(page.getByLabel('Khách cần trả')).toContainText('360.000');

  await page.keyboard.press('F4');
  const customer = page.getByRole('searchbox', { name: 'Tìm khách hàng' });
  await expect(customer).toBeFocused();
  await customer.fill('bao linh');
  await customer.press('Enter');
  await expect(page.getByLabel('Tên người nhận')).toHaveValue('Bảo Linh');
  await expect(page.getByLabel('Số tiền thu hộ')).toContainText('360.000');
  await page.getByLabel('Điểm lấy hàng').selectOption({ label: 'Kho Mya · Hà Nội (mẫu)' });
  await page.getByLabel('Địa chỉ chi tiết').fill('Địa chỉ mẫu A');
  await page.getByRole('combobox', { name: 'Khu vực' }).fill('ha noi');
  await page.getByRole('option', { name: 'Thành phố Hà Nội' }).click();
  await page.getByLabel('Phường/Xã').fill('Phường mẫu');
  await expect(page.getByText('Đã nhập địa chỉ lấy và giao hàng.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Tự giao hàng' }).click();
  await expect(page.getByRole('button', { name: 'Tự giao hàng' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Thanh toán thử' }).click();
  const checkout = page.getByRole('dialog', { name: 'Xem trước thanh toán' });
  await expect(checkout).toContainText('Thu hộ (COD)');
  await expect(checkout).toContainText('360.000');
  await page.keyboard.press('Escape');
  await expect(checkout).toBeHidden();

  await page.getByRole('link', { name: 'Về danh sách hóa đơn' }).click();
  await expect(page).toHaveURL(list + '?q=HD000024');
  await expect(page.getByRole('searchbox', { name: 'Tìm hóa đơn' })).toHaveValue('HD000024');
  expect(apiCalls).toEqual([]);
});

test('edits invoice discounts in VND and percent without losing either value', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(list + '/new');
  await page.getByRole('searchbox', { name: 'Tìm hàng hóa' }).fill('MYA-001');
  await page.getByRole('searchbox', { name: 'Tìm hàng hóa' }).press('Enter');
  const quantity = page.getByRole('spinbutton', { name: 'Số lượng MYA-001' });
  await quantity.fill('2');
  const trigger = page.getByRole('button', { name: /^Sửa giảm giá / });
  const popup = page.getByRole('region', { name: 'Chỉnh giảm giá' });
  const value = popup.getByRole('spinbutton', { name: 'Giá trị giảm giá' });
  const due = page.getByLabel('Khách cần trả');
  await expect(popup).toBeHidden();
  await trigger.click();
  await expect(value).toBeFocused();
  expect(await popup.evaluate(element => {
    const { left, right } = element.getBoundingClientRect();
    return left >= 0 && right <= window.innerWidth;
  })).toBe(true);
  await expect(popup.getByRole('button', { name: 'VND', pressed: true })).toBeVisible();
  await value.fill('18000');
  await expect(due).toContainText('360.000');
  await popup.getByRole('button', { name: '%', exact: true }).click();
  await value.fill('12.5');
  await expect(due).toContainText('330.750');
  await value.press('Escape');
  await expect(popup).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveText(/47\.250/);

  await quantity.fill('1');
  await expect(due).toContainText('165.375');
  await trigger.press('Enter');
  await expect(value).toHaveValue('12.5');
  await value.fill('150');
  await expect(value).toHaveValue('100');
  await expect(due).toHaveText(/^(0)\s*₫$/);
  await popup.getByRole('button', { name: 'VND', exact: true }).click();
  await expect(value).toHaveValue('18000');
  await value.fill('999000');
  await expect(due).toHaveText(/^(0)\s*₫$/);
  await value.press('Enter');
  await expect(popup).toBeHidden();
});

test('switches the checkout panel on narrow screens without losing customer or shipping data', async ({ page }) => {
  await page.setViewportSize({ width: 1260, height: 720 });
  await page.goto(list + '/new');
  const customer = page.getByRole('region', { name: 'Khách hàng & giao nhận' });
  const shipping = page.getByRole('region', { name: 'Vận chuyển & thanh toán' });
  const cart = page.getByRole('region', { name: 'Giỏ hàng' });
  const actions = page.getByRole('group', { name: 'Thao tác thanh toán' });
  const openShipping = actions.getByRole('button', { name: 'Giao hàng', exact: true });
  const back = actions.getByRole('button', { name: 'Quay lại', exact: true });
  const checkout = actions.getByRole('button', { name: 'Thanh toán thử' });
  await expect(customer).toBeVisible();
  await expect(shipping).toBeHidden();
  await expect(openShipping).toBeInViewport();
  await expect(checkout).toBeDisabled();

  const product = page.getByRole('searchbox', { name: 'Tìm hàng hóa' });
  await product.fill('MYA-001');
  await product.press('Enter');
  await customer.getByRole('button', { name: 'Người bán Minh Anh' }).click();
  await customer.getByRole('button', { name: 'Thu Hà', exact: true }).click();
  const search = customer.getByRole('searchbox', { name: 'Tìm khách hàng' });
  await search.fill('bao linh');
  await search.press('Enter');
  await customer.getByLabel('Địa chỉ chi tiết').fill('Địa chỉ mẫu A');
  await customer.getByRole('spinbutton', { name: 'Số kiện', exact: true }).fill('3');
  const cod = customer.getByRole('checkbox', { name: 'Thu hộ tiền (COD)' });
  await cod.press('Space');
  await expect(cod).not.toBeChecked();
  await expect(customer.locator('.sale-cod-track')).toHaveCSS('outline-style', 'solid');
  await expect(checkout).toBeEnabled();
  const customerBox = await customer.boundingBox();
  const actionBox = await actions.boundingBox();
  const checkoutBox = await checkout.boundingBox();

  await openShipping.click();
  await expect(customer).toBeHidden();
  await expect(shipping.getByRole('heading')).toBeFocused();
  await expect(cart.getByRole('spinbutton', { name: 'Số lượng MYA-001' })).toHaveValue('1');
  const shippingBox = await shipping.boundingBox();
  const shippingActionBox = await actions.boundingBox();
  const shippingCheckoutBox = await checkout.boundingBox();
  if (!customerBox || !shippingBox || !actionBox || !shippingActionBox || !checkoutBox || !shippingCheckoutBox) {
    throw new Error('Expected both checkout views and the payment action');
  }
  expect([shippingBox.x, shippingBox.y, shippingBox.width]).toEqual([customerBox.x, customerBox.y, customerBox.width]);
  expect(shippingActionBox.y + shippingActionBox.height).toBeCloseTo(actionBox.y + actionBox.height);
  expect([shippingCheckoutBox.x, shippingCheckoutBox.width]).toEqual([checkoutBox.x, checkoutBox.width]);
  await expect(checkout).toBeInViewport();

  await shipping.getByRole('button', { name: 'Tự giao hàng' }).click();
  await shipping.getByLabel('Phương thức thanh toán').selectOption('Chuyển khoản');
  await checkout.click();
  const dialog = page.getByRole('dialog', { name: 'Xem trước thanh toán' });
  await expect(dialog).toContainText('Chuyển khoản');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await back.click();
  await expect(customer.getByRole('heading')).toBeFocused();
  await expect(customer.getByRole('button', { name: 'Người bán Thu Hà' })).toBeVisible();
  await expect(search).toHaveValue('Bảo Linh');
  await expect(customer.getByLabel('Địa chỉ chi tiết')).toHaveValue('Địa chỉ mẫu A');
  await expect(customer.getByRole('spinbutton', { name: 'Số kiện', exact: true })).toHaveValue('3');
  await expect(customer.getByRole('checkbox', { name: 'Thu hộ tiền (COD)' })).not.toBeChecked();
  await expect(checkout).toBeInViewport();

  await openShipping.click();
  await expect(shipping.getByRole('button', { name: 'Tự giao hàng' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('F4');
  await expect(search).toBeFocused();
  await expect(shipping).toBeHidden();

  await openShipping.click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(customer).toBeVisible();
  await expect(shipping).toBeVisible();
  await expect(back).toBeHidden();
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(customer).toBeHidden();
  await expect(shipping).toBeVisible();
  await back.click();
  await expect(customer.getByLabel('Địa chỉ chi tiết')).toHaveValue('Địa chỉ mẫu A');
  await expect(shipping).toBeHidden();
});

test('uses compact underlined delivery fields while keeping their labels and keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 1260, height: 720 });
  await page.goto(list + '/new');
  const customer = page.getByRole('region', { name: 'Khách hàng & giao nhận' });
  const recipient = customer.getByRole('textbox', { name: 'Tên người nhận' });
  const phone = customer.getByRole('textbox', { name: 'Số điện thoại' });
  const pickup = customer.getByRole('combobox', { name: 'Điểm lấy hàng' });
  for (const field of [recipient, phone, pickup]) {
    await expect(field).toHaveCSS('border-top-width', '0px');
    await expect(field).toHaveCSS('border-bottom-width', '1px');
  }
  const recipientLabel = customer.getByText('Tên người nhận', { exact: true });
  await expect(recipientLabel).toHaveCSS('font-size', '14px');
  await pickup.press('Tab');
  await expect(recipient).toBeFocused();
  await expect(recipient).toHaveCSS('outline-style', 'solid');
  await recipient.fill('Khách mẫu');
  await recipient.press('Tab');
  await expect(phone).toBeFocused();
  await expect(recipient).toHaveValue('Khách mẫu');
  await expect(recipientLabel).toHaveCSS('font-size', '12px');
  await recipient.fill('');
  await recipient.press('Tab');
  await expect(recipientLabel).toHaveCSS('font-size', '14px');
});

test('opens a scrollable area list and lays out the address and parcel fields', async ({ page }) => {
  await page.setViewportSize({ width: 1260, height: 720 });
  await page.goto(list + '/new');
  const customer = page.getByRole('region', { name: 'Khách hàng & giao nhận' });
  const area = customer.getByRole('combobox', { name: 'Khu vực' });
  const ward = customer.getByRole('textbox', { name: 'Phường/Xã' });
  await area.click();
  const options = page.getByRole('listbox', { name: 'Khu vực mẫu' });
  await expect(options.getByRole('option', { name: 'Tỉnh Cao Bằng' })).toBeVisible();
  await expect(options.getByRole('option')).toHaveCount(10);
  expect(await options.locator('..').evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await area.fill('da nang');
  await expect(options.getByRole('option')).toHaveCount(1);
  await area.press('ArrowDown');
  await area.press('Enter');
  await expect(area).toHaveValue('Thành phố Đà Nẵng');
  await expect(options).toBeHidden();
  await area.press('Tab');
  await expect(ward).toBeFocused();
  await ward.fill('Phường mẫu');

  const weight = customer.getByRole('spinbutton', { name: 'Khối lượng' });
  const size = customer.getByRole('spinbutton', { name: 'Dài' });
  const [areaBox, wardBox, weightBox, sizeBox] = await Promise.all([
    area.boundingBox(), ward.boundingBox(), weight.boundingBox(), size.boundingBox(),
  ]);
  if (!areaBox || !wardBox || !weightBox || !sizeBox) throw new Error('Expected the address and parcel fields');
  expect(areaBox.x).toBeCloseTo(wardBox.x);
  expect(areaBox.width).toBeCloseTo(wardBox.width);
  expect(wardBox.y).toBeGreaterThan(areaBox.y);
  expect(weightBox.y).toBeCloseTo(sizeBox.y);
  await customer.getByRole('button', { name: 'Người bán Minh Anh' }).focus();
  await page.setViewportSize({ width: 390, height: 900 });
  await area.click();
  await expect(options.getByRole('option', { name: 'Thành phố Đà Nẵng', selected: true })).toBeVisible();
  await area.press('Escape');
  await expect(options).toBeHidden();
  await expect(ward).toHaveValue('Phường mẫu');
});

test('edits parcel details and selects weight and dimension units from compact menus', async ({ page }) => {
  await page.setViewportSize({ width: 1260, height: 720 });
  await page.goto(list + '/new');
  const parcel = page.getByRole('group', { name: 'Thông tin kiện hàng' });
  const count = parcel.getByRole('spinbutton', { name: 'Số kiện' });
  await expect(count).toHaveValue('1');
  await parcel.getByRole('button', { name: 'Sửa số kiện' }).click();
  await expect(count).toBeFocused();
  await count.fill('2');

  const weightUnit = parcel.getByRole('combobox', { name: /^Đơn vị khối lượng / });
  await weightUnit.click();
  const weightOptions = page.getByRole('listbox', { name: 'Đơn vị khối lượng', exact: true });
  const selectedGram = weightOptions.getByRole('option', { name: 'gram', selected: true });
  await expect(selectedGram.locator('svg')).toBeVisible();
  await weightUnit.press('ArrowDown');
  await weightUnit.press('Enter');
  await expect(weightUnit).toHaveText('kg');
  await expect(weightOptions).toBeHidden();
  await expect(weightUnit).toBeFocused();

  const dimensionUnit = parcel.getByRole('combobox', { name: /^Đơn vị kích thước / });
  await dimensionUnit.click();
  await page.getByRole('listbox', { name: 'Đơn vị kích thước', exact: true }).getByRole('option', { name: 'mm' }).click();
  await expect(dimensionUnit).toHaveText('mm');
  const note = parcel.getByRole('textbox', { name: 'Ghi chú cho bưu tá' });
  await note.fill('Đóng gói mẫu');
  await expect(note).toHaveValue('Đóng gói mẫu');
  await expect(weightUnit).toHaveText('kg');
  await expect(dimensionUnit).toHaveText('mm');
  await expect(count).toHaveValue('2');
});

test('hides delivery partners with the double chevron and keeps parcel fields and payment available', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(list + '/new');
  const cart = page.getByRole('region', { name: 'Giỏ hàng' });
  const shipping = page.getByRole('region', { name: 'Vận chuyển & thanh toán' });
  const customer = page.getByRole('region', { name: 'Khách hàng & giao nhận' });
  const actions = page.getByRole('group', { name: 'Thao tác thanh toán' });
  const hide = customer.getByRole('button', { name: 'Ẩn đối tác giao hàng' });
  const show = customer.getByRole('button', { name: 'Hiện đối tác giao hàng' });
  const width = await cart.evaluate(element => element.clientWidth);
  const search = page.getByRole('searchbox', { name: 'Tìm hàng hóa' });
  await search.fill('MYA-001');
  await search.press('Enter');
  await shipping.getByRole('button', { name: 'Tự giao hàng' }).click();
  const weight = customer.getByRole('spinbutton', { name: 'Khối lượng' });
  await weight.fill('650');
  await hide.click();
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(shipping).toBeHidden();
  await expect(weight).toBeVisible();
  await expect(weight).toHaveValue('650');
  await expect(customer.getByRole('spinbutton', { name: 'Dài' })).toHaveValue('10');
  await expect(customer.getByRole('checkbox', { name: 'Thu hộ tiền (COD)' })).toBeChecked();
  expect(await cart.evaluate(element => element.clientWidth)).toBeGreaterThan(width);
  await expect(actions.getByRole('button')).toHaveCount(1);
  await expect(actions.getByText('Tổng thanh toán', { exact: true })).toBeHidden();
  await actions.getByRole('button', { name: 'Thanh toán thử' }).click();
  await expect(page.getByRole('dialog', { name: 'Xem trước thanh toán' })).toContainText('189.000');
  await page.keyboard.press('Escape');

  await show.press('Enter');
  await expect(hide).toHaveAttribute('aria-expanded', 'true');
  await expect(shipping.getByRole('button', { name: 'Tự giao hàng' })).toHaveAttribute('aria-pressed', 'true');
  await expect(weight).toHaveValue('650');
  await page.setViewportSize({ width: 1260, height: 720 });
  const deliveryButton = actions.getByRole('button', { name: 'Giao hàng', exact: true });
  await expect(deliveryButton).toBeVisible();
  await hide.click();
  await expect(actions.getByRole('button')).toHaveCount(1);
  await expect(weight).toBeVisible();
  await show.click();
  await deliveryButton.click();
  await expect(shipping).toBeVisible();
});

test('aligns product search and its results with the cart while keeping the sale title visible', async ({ page }) => {
  await page.goto(list + '/new');
  const title = page.getByRole('heading', { name: 'Lập hóa đơn bán' });
  const search = page.getByRole('searchbox', { name: 'Tìm hàng hóa' });
  const results = page.getByRole('region', { name: 'Kết quả tìm hàng' });
  const cart = page.getByRole('region', { name: 'Giỏ hàng' });
  for (const width of [390, 768, 1260, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(title).toBeInViewport();
    await expect(page.getByText('Mya Cosmetics · Dữ liệu mẫu')).toBeVisible();
    await search.fill('MYA-001');
    await expect(results.getByRole('button', { name: /MYA-001/ })).toBeInViewport();
    const [searchBox, resultsBox, cartBox] = await Promise.all([search.boundingBox(), results.boundingBox(), cart.boundingBox()]);
    if (!searchBox || !resultsBox || !cartBox) throw new Error('Expected visible search, results and cart');
    expect(Math.abs(resultsBox.x - cartBox.x)).toBeLessThan(1);
    expect(Math.abs(resultsBox.width - cartBox.width)).toBeLessThan(1);
    expect(resultsBox.y - (searchBox.y + searchBox.height)).toBeLessThan(8);
    expect(resultsBox.y).toBeGreaterThan(searchBox.y + searchBox.height);
    await results.getByRole('button', { name: /MYA-001/ }).focus();
    await page.keyboard.press('Escape');
    await expect(results).toBeHidden();
    await expect(search).toBeFocused();
  }

  await search.fill('MYA-001');
  await results.getByRole('button', { name: /MYA-001/ }).click();
  await expect(cart.getByRole('spinbutton', { name: 'Số lượng MYA-001' })).toHaveValue('1');
});

test('chooses a seller from the customer panel heading and keeps that choice per draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(list + '/new');
  const panel = page.getByRole('region', { name: 'Khách hàng & giao nhận' });
  const heading = panel.locator('header');
  const menu = panel.getByRole('region', { name: 'Danh sách người bán' });
  const trigger = heading.getByRole('button', { name: /^Người bán / });
  await expect(trigger).toHaveText('Minh Anh');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('button', { name: 'Minh Anh', pressed: true })).toBeVisible();
  expect(await menu.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.left >= 0 && bounds.right <= window.innerWidth;
  })).toBe(true);
  const search = menu.getByRole('searchbox', { name: 'Tìm người bán' });
  await expect(search).toBeFocused();
  await search.fill('khong co ten nay');
  await expect(menu.getByRole('status')).toHaveText('Không tìm thấy người bán');
  await search.fill('thu ha');
  await expect(menu.getByRole('button')).toHaveCount(1);
  await search.press('Enter');
  await expect(trigger).toHaveText('Thu Hà');
  await expect(trigger).toBeFocused();
  await expect(menu).toBeHidden();

  await trigger.press('Enter');
  await expect(menu.getByRole('button', { name: 'Thu Hà', pressed: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await panel.getByRole('searchbox', { name: 'Tìm khách hàng' }).click({ position: { x: 5, y: 10 } });
  await expect(menu).toBeHidden();

  await page.getByRole('button', { name: 'Thêm hóa đơn nháp' }).click();
  await expect(trigger).toHaveText('Minh Anh');
  await page.getByRole('button', { name: 'Hóa đơn 1', exact: true }).click();
  await expect(trigger).toHaveText('Thu Hà');
});

test('keeps draft fields separate, switches sale modes, and fits the three viewports', async ({ page }) => {
  await page.goto(list + '/new');
  await page.getByLabel('Địa chỉ chi tiết').fill('Địa chỉ mẫu A');
  await page.getByRole('button', { name: 'Thêm hóa đơn nháp' }).click();
  await expect(page.getByRole('button', { name: 'Hóa đơn 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Địa chỉ chi tiết')).toHaveValue('');
  await page.getByRole('button', { name: 'Bán thường' }).click();
  await expect(page.getByLabel('Địa chỉ chi tiết')).toBeHidden();
  await expect(page.getByLabel('Người bán')).toBeVisible();
  await page.getByRole('button', { name: 'Bán nhanh' }).click();
  await expect(page.getByLabel('Người bán')).toBeHidden();
  await expect(page.getByLabel('Phương thức thanh toán')).toBeVisible();
  await page.getByRole('button', { name: 'Hóa đơn 1', exact: true }).click();
  await expect(page.getByLabel('Địa chỉ chi tiết')).toHaveValue('Địa chỉ mẫu A');
  await page.getByRole('button', { name: 'Đóng hóa đơn 2' }).click();
  await expect(page.getByRole('button', { name: 'Hóa đơn 2', exact: true })).toBeHidden();

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.getByRole('button', { name: 'Bán giao hàng' })).toBeInViewport();
    await page.getByRole('button', { name: 'Thanh toán thử' }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: 'Thanh toán thử' })).toBeInViewport();
  }
});
