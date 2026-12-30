import { expect, test, type Page } from '@playwright/test';

const productId = 'c238489b-8088-4fd7-b7ae-5fb168c71de7';
const id = 'd238489b-8088-4fd7-b7ae-5fb168c71de7';
const lineId = 'e238489b-8088-4fd7-b7ae-5fb168c71de7';
const unitId = 'f238489b-8088-4fd7-b7ae-5fb168c71de7';

async function edit(page: Page, firstResponse: 'conflict' | 'unavailable') {
  let version = 1;
  let quantity = 1;
  let note = '';
  const requests: { requestId: string; expectedVersion: number; lines: { quantity: number }[]; note: string }[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake','sales','reports'],
    id: 'maker', displayName: 'Admin', role: 'ADMIN', cashbookWorkspace: true, permissions: ['booking.view', 'booking.edit'],
  } }));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => route.fulfill({ json: { items: [{
    id, code: 'DH000123', status: 'DRAFT', note, customer: null, version, canEdit: true,
    lines: [{ id: lineId, productId, unitId, sku: 'M1', name: 'Son', quantity, quantityBase: quantity, unitFactor: 1, unit: 'thỏi', unitPriceVnd: '10000' }],
  }] } }));
  await page.route('**/api/v1/bookings/' + id, async route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    if (requests.length === 1) {
      if (firstResponse === 'unavailable') return route.fulfill({ status: 503, json: { detail: 'Mất kết nối' } });
      version++; quantity = 3; note = 'Bản mới';
      return route.fulfill({ status: 409, json: { code: 'BOOKING_VERSION_CONFLICT', detail: 'Phiếu đã thay đổi.' } });
    }
    version++; quantity = body.lines[0].quantity; note = body.note;
    return route.fulfill({ json: { id, code: 'DH000123', status: 'DRAFT', version } });
  });
  await page.goto('/orders/bookings');
  await page.getByRole('button', { name: 'DH000123', exact: true }).click();
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  return { requests, amount: page.getByLabel('Số lượng sửa M1'), memo: page.getByRole('form',{name:/^Sửa phiếu/u}).getByLabel('Ghi chú'),
    save: page.getByRole('button', { name: 'Lưu thay đổi' }) };
}

test('Sửa số lượng và ghi chú, gửi lại đúng nội dung nếu chưa xác nhận được kết quả', async ({ page }) => {
  const { requests, amount, memo, save } = await edit(page, 'unavailable');
  for (const value of ['', '0', '1.5', '1000001']) {
    await amount.fill(value);
    await expect(save).toBeDisabled();
  }
  await amount.fill('1000000');
  await expect(save).toBeEnabled();
  await amount.fill('2');
  await memo.fill('Gói riêng');
  await save.click();
  await expect(amount).toBeDisabled();
  await page.getByRole('button', { name: 'Gửi lại cùng nội dung' }).click();
  await expect(page.getByText('Đã lưu DH000123')).toBeVisible();
  await expect(page.getByLabel('Ghi chú phiếu đặt')).toHaveValue('Gói riêng');
  expect(requests[0]).toEqual({ expectedVersion: 1, requestId: expect.any(String), note: 'Gói riêng', lines: [{ productId, lineId, quantity: 2 }] });
  expect(requests).toEqual([requests[0], requests[0]]);
});

test('Xung đột phiên bản cho tải lại và sửa với phiên bản và mã gửi mới', async ({ page }) => {
  const { requests, amount, memo, save } = await edit(page, 'conflict');
  await memo.fill('Bản nháp');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Phiếu đã thay đổi');
  await expect(page.getByRole('button', { name: 'Gửi lại cùng nội dung' })).toHaveCount(0);
  await expect(memo).toHaveValue('Bản nháp');
  await page.getByRole('button', { name: 'Tải lại phiếu' }).click();
  await expect(amount).toHaveValue('3');
  await expect(memo).toHaveValue('Bản mới');
  await memo.fill('Đã đối chiếu');
  await save.click();
  await expect(page.getByText('Đã lưu DH000123')).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({ expectedVersion: 2, note: 'Đã đối chiếu', lines: [{ productId, lineId, quantity: 3 }] });
  expect(requests[1]?.requestId).not.toBe(requests[0]?.requestId);
});

test('Staff edits stored discounts without an Admin settings link',async({page})=>{
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'staff',displayName:'Staff',role:'STAFF',cashbookWorkspace:true,
    permissions:['product.view','product.saleprice.view','booking.view','booking.edit']}}));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/,r=>r.fulfill({json:{items:[{id,code:'DH000123',status:'DRAFT',note:'',customer:null,version:1,canEdit:true,
    documentDiscount:{kind:'AMOUNT',value:'500'},lines:[{id:lineId,productId,unitId,sku:'M1',name:'Son',quantity:1,quantityBase:1,unitFactor:1,unit:'Hộp',unitPriceVnd:'10000',
      discount:{kind:'PERCENT',value:'10'}}]}]}}));
  let request:unknown;
  await page.route('**/api/v1/bookings/'+id,r=>{request=r.request().postDataJSON();return r.fulfill({json:{id,code:'DH000123',status:'DRAFT',version:2}});});
  await page.goto('/orders/bookings');
  await page.getByRole('button',{name:'DH000123',exact:true}).click();
  await expect(page.getByRole('link',{name:'Thiết lập Đơn hàng'})).toHaveCount(0);
  await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();
  await expect(page.getByLabel('Giảm giá dòng sửa M1 - giá trị')).toHaveValue('10');
  await page.getByLabel('Giảm giá dòng sửa M1 - giá trị').fill('20');
  await page.getByLabel('Giảm giá toàn phiếu - giá trị').fill('1000');
  await page.getByRole('button',{name:'Lưu thay đổi'}).click();
  await expect.poll(()=>request).toMatchObject({documentDiscount:{kind:'AMOUNT',value:'1000'},lines:[{productId,lineId,quantity:1,discount:{kind:'PERCENT',value:'20'}}]});
});
