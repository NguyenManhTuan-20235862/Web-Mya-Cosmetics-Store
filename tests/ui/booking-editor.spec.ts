import { expect, test, type Page } from '@playwright/test';

const productId = 'c238489b-8088-4fd7-b7ae-5fb168c71de7';
const id = 'd238489b-8088-4fd7-b7ae-5fb168c71de7';

async function edit(page: Page, firstResponse: 'conflict' | 'unavailable') {
  let version = 1;
  let quantity = 1;
  let note = '';
  const requests: { requestId: string; expectedVersion: number; lines: { quantity: number }[]; note: string }[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: {
    id: 'maker', displayName: 'Admin', role: 'ADMIN', cashbookWorkspace: true, permissions: ['booking.view', 'booking.edit'],
  } }));
  await page.route('**/api/v1/bookings', route => route.fulfill({ json: { items: [{
    id, code: 'DH000123', status: 'DRAFT', note, customer: null, version, canEdit: true,
    lines: [{ productId, sku: 'M1', name: 'Son', quantity, unit: 'thỏi', unitPriceVnd: '10000' }],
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
  await page.getByRole('button', { name: 'Sửa phiếu', exact: true }).click();
  return { requests, amount: page.getByLabel('Số lượng sửa M1'), memo: page.getByLabel('Ghi chú sửa'),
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
  await expect(page.getByText('Gói riêng')).toBeVisible();
  expect(requests[0]).toEqual({ expectedVersion: 1, requestId: expect.any(String), note: 'Gói riêng', lines: [{ productId, quantity: 2 }] });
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
  expect(requests[1]).toMatchObject({ expectedVersion: 2, note: 'Đã đối chiếu', lines: [{ productId, quantity: 3 }] });
  expect(requests[1]?.requestId).not.toBe(requests[0]?.requestId);
});
