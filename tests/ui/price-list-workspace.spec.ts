import { expect, test, type Page } from '@playwright/test';

const id = '19bde9c4-3f75-4675-a4c7-ad44c68faeae';
const productId = '39bde9c4-3f75-4675-a4c7-ad44c68faeae';
const unitId = '29bde9c4-3f75-4675-a4c7-ad44c68faeae';

type Row = Record<string, unknown> & { specialPriceVnd?: number | null };
type Reply = { status?: number; detail?: string; items?: Row[]; hasNext?: boolean };
/** Danh sách "Tất cả hàng" đọc từ bảng so sánh, "Đã thuộc bảng" đọc từ từng bảng giá: hai API giả dùng chung một nguồn. */
async function serve(page: Page, read: (query: URLSearchParams, matrix: boolean) => Reply) {
  await page.route('**/api/v1/price-lists/' + id + '/items?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const { status = 200, detail, items = [], hasNext = false } = read(query, false);
    return route.fulfill({ status, json: detail ? { detail } : { page: Number(query.get('page') ?? 1), hasNext, items } });
  });
  await page.route('**/api/v1/price-list-matrix?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const { status = 200, detail, items = [], hasNext = false } = read(query, true);
    const size = Number(query.get('pageSize'));
    return route.fulfill({ status, json: detail ? { detail } : { page: Number(query.get('page')), pageSize: size, total: hasNext ? size + 1 : items.length,
      items: items.map(({ specialPriceVnd, ...row }) => ({ ...row, stock: 0, prices: query.has('listId') ? [{ listId: id, priceVnd: specialPriceVnd ?? null }] : [] })) } });
  });
}
const amountName = (unit: string) => 'Giá riêng A-1 · ' + unit + ' · Ưu đãi';
/** Mở bộ lọc (màn hẹp đang đóng) rồi chọn xem bảng Ưu đãi. */
async function openBook(page: Page) {
  await page.goto('/settings/goods/price-lists');
  const narrow = (page.viewportSize()?.width ?? 1280) < 1200;
  if (narrow) await page.getByRole('button', { name: /^Bộ lọc/u }).click();
  await page.getByRole('button', { name: /^Bảng giá Bảng giá chung/u }).click();
  const books = page.getByRole('dialog', { name: 'Bảng giá', exact: true });
  await books.getByRole('checkbox', { name: /^Ưu đãi/u }).check();
  await books.getByRole('button', { name: 'Áp dụng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ưu đãi', exact: true })).toBeVisible();
  if (narrow) await page.getByRole('button', { name: /^Bộ lọc/u }).click();
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id, displayName: 'Quản trị', role: 'ADMIN', permissions: [] } }));
  await page.route('**/api/v1/price-lists?*', route => route.fulfill({ json: [
    { id, name: 'Ưu đãi', active: true, startsAt: '2020-01-01T00:00:00Z', endsAt: '2090-01-01T00:00:00Z' },
  ] }));
  await page.route('**/api/v1/price-list-matrix/columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'unit'] } }));
  await page.route('**/api/v1/catalog-settings/categories*', route => route.fulfill({ json: [] }));
});

test('adds one member from common price, filters, and saves zero instead of blank', async ({ page }) => {
  let price: number | null = null;
  await serve(page, query => {
    const hasMatch = (!query.get('q') || query.get('q') === 'A-1') && (query.get('membership') !== 'member' || price !== null);
    return { items: hasMatch ? [
      { productId, sku: 'A-1', name: 'Serum', active: true, unitId, unitName: 'Chai', commonPriceVnd: 15000, specialPriceVnd: price },
    ] : [] };
  });
  const sent: unknown[] = [];
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/' + unitId, route => {
    const payload = route.request().postDataJSON();
    sent.push(payload);
    price = payload.action === 'add' ? payload.expectedCommonPriceVnd : payload.priceVnd;
    return route.fulfill({ json: { priceVnd: price } });
  });
  await openBook(page);
  const items = page.getByRole('region', { name: 'Danh sách giá', exact: true });
  await page.getByRole('button', { name: 'Chọn từng mặt hàng' }).click();
  await items.getByRole('button', { name: 'Thêm theo giá chung A-1 · Ưu đãi' }).click();
  const amount = items.getByRole('textbox', { name: amountName('Chai') });
  await expect(amount).toHaveValue('15.000');
  await page.getByLabel('Hàng trong bảng').selectOption('member');
  await page.getByRole('searchbox', { name: 'Tìm mã hoặc tên hàng' }).fill('A-1');
  await page.getByRole('searchbox', { name: 'Tìm mã hoặc tên hàng' }).press('Enter');
  await amount.fill('');
  await expect(items.getByRole('button', { name: 'Lưu giá' })).toBeDisabled();
  await amount.fill('0');
  await items.getByRole('button', { name: 'Lưu giá' }).click();
  await expect(amount).toHaveValue('0');
  expect(sent).toEqual([
    { action: 'add', expectedCommonPriceVnd: 15000 },
    { action: 'edit', expectedPriceVnd: 15000, priceVnd: 0 },
  ]);
});

test('keeps another unit draft through a failed refresh and clears the old success on conflict', async ({ page }) => {
  let price = 15000;
  let failRefresh = false;
  let writes = 0;
  await serve(page, (_, matrix) => {
    if (failRefresh && matrix) {
      failRefresh = false;
      return { status: 503, detail: 'Không tải được bảng.' };
    }
    const row = { productId, sku: 'A-1', name: 'Serum', active: true, unitId, unitName: 'Chai',
      commonPriceVnd: 15000, specialPriceVnd: price };
    return { items: [
      row, { ...row, unitId: '49bde9c4-3f75-4675-a4c7-ad44c68faeae', unitName: 'Hộp', specialPriceVnd: 12000 },
    ] };
  });
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/' + unitId, route => {
    if (++writes === 2) return route.fulfill({ status: 409, json: { detail: 'Giá đã thay đổi.' } });
    price = route.request().postDataJSON().priceVnd;
    failRefresh = true;
    return route.fulfill({ json: { priceVnd: price } });
  });
  // Rời ô thì dòng Hộp tự lưu; lưu lỗi vẫn phải giữ số đang gõ.
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/49bde9c4-3f75-4675-a4c7-ad44c68faeae', route =>
    route.fulfill({ status: 503, json: { detail: 'Chưa lưu được dòng Hộp.' } }));
  await openBook(page);
  const bottle = page.getByLabel(amountName('Chai'));
  const box = page.getByLabel(amountName('Hộp'));
  const retry = page.getByRole('button', { name: 'Tải lại danh sách giá' });
  const success = page.getByText('Đã lưu giá riêng cho A-1. Bảng Ưu đãi.', { exact: true });
  await box.fill('17500');
  await bottle.fill('0');
  await bottle.press('Enter');
  await expect(retry).toBeVisible();
  await expect(success).toBeVisible();
  await expect(box).toHaveValue('17.500');
  await retry.click();
  await expect(bottle).toBeEnabled();
  await expect(bottle).toHaveValue('0');
  await expect(box).toHaveValue('17.500');
  await bottle.fill('9999');
  await bottle.press('Enter');
  await expect(page.getByText('Giá đã thay đổi.')).toBeVisible();
  await expect(success).toHaveCount(0);
  failRefresh = true;
  await page.getByRole('button', { name: 'Tải lại giá' }).click();
  await expect(retry).toBeVisible();
  await expect(bottle).toHaveValue('9.999');
  await expect(box).toHaveValue('17.500');
  expect(writes).toBe(2);
});

test('previews all matching pages, confirms deliberately, and requires a new preview after conflict', async ({ page }) => {
  let price = 15000;
  await serve(page, () => ({ hasNext: true, items: [{ productId, unitId, sku: 'A-1', name: 'Serum', active: true, unitName: 'Chai',
      commonPriceVnd: 15000, specialPriceVnd: price }],
  }));
  const operations: unknown[] = [];
  let applyCount=0;
  const token='a'.repeat(64);
  await page.route('**/api/v1/price-lists/' + id + '/operations/preview',route=>{
    operations.push(route.request().postDataJSON());
    return route.fulfill({json:{count:26,token,rows:[{productId,unitId,sku:'A-1',unitName:'Chai',beforePriceVnd:15000,afterPriceVnd:16500,sourcePrice:'15000',factor:1}]}});
  });
  await page.route('**/api/v1/price-lists/' + id + '/operations/apply',route=>{
    const body=route.request().postDataJSON();
    expect(body).toEqual({operation:operations[operations.length-1],token});
    applyCount++;
    if(applyCount===1)return route.fulfill({status:409,json:{detail:'Giá đã thay đổi. Xem trước lại.'}});
    price=16500;
    return route.fulfill({json:{count:26,changed:26}});
  });
  await openBook(page);
  const find=page.getByRole('searchbox',{name:'Tìm mã hoặc tên hàng'});
  await find.fill('A-1');await find.press('Enter');
  await page.getByLabel(amountName('Chai')).focus();
  await page.getByRole('button',{name:'Công thức'}).click();
  const dialog=page.getByRole('dialog',{name:/^(Đặt giá theo công thức|Xác nhận)$/u});
  await dialog.getByLabel('Giá trị',{exact:true}).fill('10');
  await dialog.getByRole('button',{name:'Phần trăm'}).click();
  await dialog.getByRole('checkbox',{name:/^Áp dụng công thức này cho tất cả hàng khớp “A-1”/u}).check();
  await dialog.getByRole('button',{name:'Xong'}).click();
  await expect(dialog.getByText('26 mặt hàng sẽ được cập nhật.')).toBeVisible();
  expect(operations.at(-1)).toEqual({action:'formula',target:{kind:'all',q:'A-1',membership:'member'},formula:{source:'COMMON',direction:'INCREASE',mode:'PERCENT',value:'10'}});
  expect(applyCount).toBe(0);
  const previews=operations.length;
  await dialog.getByRole('button',{name:'Đồng ý'}).click();
  await expect(dialog.getByRole('alert')).toContainText('Giá đã thay đổi');
  // Lỗi xung đột: tự tính lại giá xem trước rồi mới cho xác nhận lần nữa.
  await expect.poll(()=>operations.length).toBe(previews+1);
  await expect(dialog.getByRole('button',{name:'Đồng ý'})).toBeEnabled();
  await dialog.getByRole('button',{name:'Đồng ý'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel(amountName('Chai'))).toHaveValue('16.500');
  expect(applyCount).toBe(2);
});


test('AC-PRICE-23 shows supported item actions without deferred list administration',async({page})=>{
  await serve(page,()=>({}));
  await openBook(page);
  await expect(page.getByRole('button',{name:'Chọn từng mặt hàng'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Thêm tất cả hàng hóa'})).toBeVisible();
  await expect(page.getByRole('button',{name:/Sửa bảng giá|Xóa bảng giá|Sao chép bảng giá|Ngừng bảng giá/iu})).toHaveCount(0);
});

for (const width of [390, 768, 1440]) test('AC-PRICE-05 tự lưu giá khi rời ô và giữ số đang gõ khi lỗi ở ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const box = '49bde9c4-3f75-4675-a4c7-ad44c68faeae';
  const prices: Record<string, number> = { [unitId]: 15000, [box]: 12000 };
  const sent: { unit: string; expected: number; price: number }[] = [];
  let next: 'ok' | 'offline' | 'conflict' = 'ok';
  await serve(page, () => ({
    items: [[unitId, 'Chai'], [box, 'Hộp']].map(([unit, unitName]) => ({ productId, sku: 'A-1', name: 'Serum', active: true,
      unitId: unit, unitName, commonPriceVnd: 15000, specialPriceVnd: prices[unit!] })) }));
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/*', async route => {
    const unit = new URL(route.request().url()).pathname.split('/').at(-1)!;
    const body = route.request().postDataJSON();
    sent.push({ unit, expected: body.expectedPriceVnd, price: body.priceVnd });
    const mode = next;
    next = 'ok';
    if (mode === 'offline') return route.abort('connectionfailed');
    if (mode === 'conflict') {
      prices[unit] = 20000;
      return route.fulfill({ status: 409, json: { detail: 'Giá đã thay đổi.' } });
    }
    await new Promise(resolve => setTimeout(resolve, 150));
    prices[unit] = body.priceVnd;
    return route.fulfill({ json: { priceVnd: body.priceVnd } });
  });
  await openBook(page);
  const items = page.getByRole('region', { name: 'Danh sách giá', exact: true });
  const bottle = items.getByLabel(amountName('Chai'));
  const carton = items.getByLabel(amountName('Hộp'));
  const saved = items.getByText('Đã lưu giá riêng cho A-1. Bảng Ưu đãi.', { exact: true });

  // Không đổi, giá âm và Esc đều không gửi.
  await bottle.focus();
  await bottle.blur();
  await bottle.fill('-5');
  await bottle.blur();
  await expect(items.getByText('Giá không được âm.')).toBeVisible();
  await expect(bottle).toHaveValue('-5');
  await bottle.press('Escape');
  await expect(bottle).toHaveValue('15.000');
  await bottle.blur();
  expect(sent).toEqual([]);

  // Rời ô lưu giá 0; dòng khác đang gõ không mất số khi danh sách tải lại.
  await bottle.fill('0');
  await carton.click();
  await carton.fill('17500');
  await expect(saved).toBeVisible();
  await expect(carton).toHaveValue('17.500');
  await expect(carton).toBeFocused();
  expect(sent).toEqual([{ unit: unitId, expected: 15000, price: 0 }]);

  // Enter rồi rời ô ngay chỉ gửi một lần.
  await carton.press('Enter');
  await carton.blur();
  await expect(carton).toBeVisible();
  expect(sent).toHaveLength(2);

  // Mất mạng: giữ số, báo lỗi, tải lại rồi mới gửi lại.
  next = 'offline';
  await bottle.fill('9000');
  await bottle.blur();
  await expect(items.getByRole('alert')).toHaveText('Chưa xác nhận được kết quả. Hãy tải lại.');
  await expect(bottle).toHaveValue('9.000');
  await items.getByRole('button', { name: 'Tải lại giá' }).click();
  await expect(items.getByText('Giá đang lưu là 0 ₫.', { exact: false })).toBeVisible();
  await expect(bottle).toHaveValue('9.000');

  // Người khác vừa sửa: giữ số, báo lỗi, không tự ghi đè.
  next = 'conflict';
  await items.getByRole('row').filter({ has: page.getByLabel(amountName('Chai')) }).getByRole('button', { name: 'Lưu giá' }).click();
  await expect(items.getByRole('alert')).toHaveText('Giá đã thay đổi.');
  await expect(bottle).toHaveValue('9.000');
  await items.getByRole('button', { name: 'Tải lại giá' }).click();
  await expect(items.getByText('Giá đang lưu là 20.000 ₫.', { exact: false })).toBeVisible();
  await bottle.focus();
  await bottle.blur();
  expect(sent).toHaveLength(4);
  await bottle.press('Enter');
  await expect.poll(() => sent.at(-1)).toEqual({ unit: unitId, expected: 20000, price: 9000 });
  await expect(bottle).toHaveValue('9.000');
  await expect(items.getByRole('alert')).toHaveCount(0);
  expect(await page.locator('html').evaluate(node => node.scrollWidth)).toBe(width);
});

test('AC-PRICE-05 báo lỗi ở đầu bảng khi dòng đã rời màn hình trước lúc lưu xong', async ({ page }) => {
  await serve(page, query => {
    const second = query.get('page') === '2';
    return { hasNext: !second, items: second ? [] : [
      { productId, sku: 'A-1', name: 'Serum', active: true, unitId, unitName: 'Chai', commonPriceVnd: 15000, specialPriceVnd: 15000 },
    ] };
  });
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/' + unitId, async route => {
    await held;
    await route.fulfill({ status: 409, json: { detail: 'Giá đã thay đổi.' } });
  });
  await openBook(page);
  await page.getByLabel(amountName('Chai')).fill('9000');
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByText('Không tìm thấy hàng phù hợp.')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toContainText('Chưa lưu được giá của A-1. Giá đã thay đổi.');
});
