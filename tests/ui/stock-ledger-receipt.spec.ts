import { expect, test } from '@playwright/test';

test('inline stock ledger opens a read-only receipt and tracks PDF pending to ready', async ({ page }) => {
  const productId = 'b0b834c5-ff6c-4681-8a3b-fd037f65d371';
  const receiptId = '44e2058f-b87e-46d4-b506-cd3990f28608';
  let detailReads = 0;
  let documentStatus: 'PENDING' | 'READY' = 'PENDING';
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'ledger-ui-user', role: 'ADMIN', displayName: 'Nhân viên kiểm thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({
    json: { columns: ['sku', 'name', 'stock', 'status'] },
  }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [{ id: 'group-1', name: 'Son dưỡng', isGroup: false, skus: [{ id: productId, sku: 'SON-001', name: 'Son dưỡng có màu', onHand: 12, baseUnit: null }] }],
    page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));
  await page.route(`**/api/v1/products/${productId}/stock-ledger`, route => route.fulfill({ json: [{
    id: 'movement-1', delta: 12, before: 0, after: 12, occurredAt: '2026-12-11T10:00:00+07:00', kind: 'RECEIPT',
    receipt: { id: receiptId, code: 'PN-2026-001', supplier: 'Mỹ phẩm Hoa Mai' },
  }] }));
  await page.route(`**/api/v1/purchase-receipts/${receiptId}`, route => {
    detailReads += 1;
    return route.fulfill({ json: {
      id: receiptId, code: 'PN-2026-001', supplier: 'Mỹ phẩm Hoa Mai', note: 'Lô nhập tháng 12',
      completedAt: '2026-12-11T10:00:00+07:00',
      lines: [
        { sku: 'SON-001', name: 'Son dưỡng có màu', quantity: 1, unitPriceMinor: '15000', lineTotalMinor: '15000' },
        { sku: 'SON-002', name: 'Son đỏ', quantity: 1_000_000,
          unitPriceMinor: '999999999999', lineTotalMinor: '999999999999000000' },
      ],
      totalMinor: '999999999999015000',
      documentId: '3b678959-038f-48ac-b43b-0f58dca073e1', documentStatus,
    } });
  });

  await page.goto('/products');
  await page.getByRole('button', { name: 'Son dưỡng có màu', exact: true }).click();
  const details = page.getByRole('region', { name: 'Chi tiết SON-001' });
  await details.getByRole('tab', { name: 'Thẻ kho' }).click();
  await expect(details.getByText('Tối đa 100 giao dịch mới nhất cho SKU này.')).toBeVisible();
  await expect(details.getByRole('columnheader', { name: 'Chứng từ' })).toBeVisible();
  await expect(details.getByRole('columnheader', { name: 'Loại giao dịch' })).toBeVisible();
  await expect(details.getByRole('columnheader', { name: 'Đối tác' })).toBeVisible();
  const trigger = details.getByRole('button', { name: 'PN-2026-001', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Chi tiết phiếu nhập' });
  await expect(dialog.getByRole('status')).toContainText('Đang tạo PDF');
  const line = dialog.getByRole('row').filter({ hasText: 'SON-001' });
  await expect(line.getByRole('cell', { name: '15.000 ₫', exact: true }).first()).toBeVisible();
  await expect(dialog.getByText('999.999.999.999.015.000 ₫', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Ghi chú' })).toHaveValue('Lô nhập tháng 12');
  await expect(dialog.getByRole('button', { name: /Sửa|Lưu|Hoàn thành/ })).toHaveCount(0);
  await expect(dialog.getByRole('link', { name: 'Mở PDF' })).toHaveCount(0);
  const pendingReads = detailReads;
  documentStatus = 'READY';
  await expect(dialog.getByRole('link', { name: 'Mở PDF' })).toBeVisible({ timeout: 6000 });
  await expect(dialog.getByRole('link', { name: 'Mở PDF' })).toHaveAttribute('href', `/api/v1/documents/3b678959-038f-48ac-b43b-0f58dca073e1/pdf`);
  expect(detailReads).toBeGreaterThan(pendingReads);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
