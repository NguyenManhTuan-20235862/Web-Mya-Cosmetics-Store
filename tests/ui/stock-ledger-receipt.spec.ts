import { expect, test } from '@playwright/test';

test('inline stock ledger opens a read-only receipt and tracks PDF pending to ready', async ({ page }) => {
  const productId = 'b0b834c5-ff6c-4681-8a3b-fd037f65d371';
  const receiptId = '44e2058f-b87e-46d4-b506-cd3990f28608';
  const stocktakeId = '44e2058f-b87e-46d4-b506-cd3990f28609';
  let rejectExport = true;
  const formats: string[] = [];
  await page.route(`**/api/v1/products/${productId}/stock-ledger/export`, async route => {
    const format = route.request().postDataJSON().format;
    formats.push(format);
    if (rejectExport) {
      rejectExport = false;
      return route.fulfill({ status: 403, json: { detail: 'Không còn quyền xem Thẻ kho.' } });
    }
    return route.fulfill({
      body: format === 'csv' ? 'Chứng từ,Thay đổi\r\nPN-2026-001,12\r\n' : 'xlsx fixture',
      headers: { 'Content-Disposition': 'attachment; filename="TheKho_ChiTiet_20261216-0800.' + format + '"' },
    });
  });
  let detailReads = 0;
  let documentStatus: 'PENDING' | 'READY' = 'PENDING';
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'ledger-ui-user', role: 'ADMIN', displayName: 'Nhân viên kiểm thử' },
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
    unitCost: '123456789012.123456', avgCostAfter: '0.000000',
  }, {
    id: 'movement-stocktake', delta: 1, before: 12, after: 13, occurredAt: '2026-12-12T10:00:00+07:00', kind: 'STOCKTAKE',
    stocktake: { id: stocktakeId, code: 'PK-2026-001' },
  }, {
    id: 'movement-return', delta: 1, before: 11, after: 12, occurredAt: '2026-12-12T11:00:00+07:00', kind: 'SALES_RETURN',
    pos: { kind: 'RETURN', code: 'TH000002', originalCode: 'HD000003', sku: 'SON-001', unit: 'thỏi',
      quantity: 1, unitPriceVnd: '15000', voucherCode: 'PC000004' },
  }, {
    id: 'movement-opening', delta: -2, before: 0, after: -2, occurredAt: '2026-12-10T10:00:00+07:00', kind: 'OPENING',
    unitCost: null, avgCostAfter: null,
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
  await expect(details.getByRole('columnheader', { name: 'Đơn giá vốn' })).toBeVisible();
  await expect(details.getByText('123.456.789.012,123456 ₫', { exact: true })).toBeVisible();
  await expect(details.getByText('0 ₫', { exact: true })).toBeVisible();
  const opening = details.getByRole('row').filter({ hasText: 'Tồn đầu kỳ' });
  await expect(details.getByRole('link', { name: 'PK-2026-001', exact: true }))
    .toHaveAttribute('href', '/inventory/stocktakes?draft=' + stocktakeId);
  await expect(opening).toBeVisible();
  await expect(opening.getByRole('button')).toHaveCount(0);
  await expect(opening.getByRole('link')).toHaveCount(0);
  const returnSource = details.getByRole('button', { name: 'TH000002', exact: true });
  await returnSource.click();
  const returnDetail = page.getByRole('dialog', { name: 'Chi tiết trả hàng tại quầy' });
  await expect(returnDetail.getByText('HD000003', { exact: true })).toBeVisible();
  await expect(returnDetail.getByText('PC000004', { exact: true })).toBeVisible();
  await expect(returnDetail.getByText('1 thỏi', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(returnSource).toBeFocused();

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

  const exporter = page.getByRole('dialog', { name: 'Xuất Thẻ kho' });
  await details.getByRole('button', { name: 'Xuất file' }).click();
  await expect(exporter.getByText(/SON-001/)).toBeVisible();
  await exporter.getByRole('combobox', { name: 'Định dạng' }).selectOption('csv');
  await exporter.getByRole('button', { name: 'Tải xuống' }).click();
  await expect(exporter.getByRole('alert')).toHaveText('Không còn quyền xem Thẻ kho.');
  const csv = page.waitForEvent('download');
  await exporter.getByRole('button', { name: 'Tải xuống' }).click();
  expect((await csv).suggestedFilename()).toBe('TheKho_ChiTiet_20261216-0800.csv');
  await expect(exporter).toHaveCount(0);

  await page.getByRole('button', { name: 'Xem thẻ kho SON-001' }).click();
  const ledgerDialog = page.getByRole('dialog', { name: 'Thẻ kho', exact: true });
  await ledgerDialog.getByRole('button', { name: 'Xuất file' }).click();
  await expect(exporter.getByRole('combobox', { name: 'Định dạng' })).toHaveValue('xlsx');
  const xlsx = page.waitForEvent('download');
  await exporter.getByRole('button', { name: 'Tải xuống' }).click();
  expect((await xlsx).suggestedFilename()).toBe('TheKho_ChiTiet_20261216-0800.xlsx');
  await expect(ledgerDialog.getByRole('button', { name: 'Xuất file' })).toBeFocused();
  expect(formats).toEqual(['csv', 'csv', 'xlsx']);
});
