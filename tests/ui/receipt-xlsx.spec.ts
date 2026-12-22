import { expect, test, type Page } from '@playwright/test';
import { renderTableExport, type ExportCell } from '../../apps/server/src/modules/common-export/table-export.js';

const headers = ['Mã đơn vị hàng', 'Số lượng', 'Đơn giá', 'Loại giảm giá', 'Giá trị giảm giá', 'Ghi chú'];
async function read(page: Page, rows: ExportCell[][]) {
  const workbook = await renderTableExport('xlsx', headers, rows, 'Nhập hàng', { textColumns: [0,2,3,4,5] });
  return page.evaluate(async input => {
    const at = '/src/features/receiving/receipt-xlsx.ts';
    const { readReceiptXlsx } = await import(at);
    return readReceiptXlsx(new File([Uint8Array.from(atob(input), char => char.charCodeAt(0))], 'NhapHang_Mau.xlsx'));
  }, workbook.body.toString('base64'));
}
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/');
});
test('receipt XLSX preserves leading zero, blank price, explicit zero, discount and physical row', async ({ page }) => {
  const result = await read(page, [['00001',2,null,'%',10,null], ['A',1,0,'VND',0,'Hàng tặng']]);
  expect(result).toEqual({ errors: [], lines: [
    { row: 2, code: '00001', quantity: 2, unitPriceMinor: null, discountType: 'PERCENT', discountValue: '10', note: '' },
    { row: 3, code: 'A', quantity: 1, unitPriceMinor: '0', discountType: 'AMOUNT', discountValue: '0', note: 'Hàng tặng' },
  ] });
});
test('receipt XLSX rejects every row when any identifier, quantity, amount or discount type is invalid', async ({ page }) => {
  for (const invalid of [
    ['a',2,0,'VND',0,null], [123,1,0,'VND',0,null], ['B',0,0,'VND',0,null],
    ['B',2,-1,'VND',0,null], ['B',2,0,'USD',0,null], ['B',2,0,'VND','1.1234567',null],
    ['B',2,new Date('2026-12-22T00:00:00Z'),'VND',0,null],
  ] as ExportCell[][]) {
    const result = await read(page, [['A',1,0,'VND',0,null], invalid]);
    expect(result.lines).toEqual([]);
    expect(result.errors).toHaveLength(1);
  }
});
