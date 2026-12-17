import { expect, test, type Page } from '@playwright/test';
import { renderTableExport, type ExportCell } from '../../apps/server/src/modules/common-export/table-export.js';

async function read(page: Page, rows: ExportCell[][], headers = ['SKU','Số thực tế']) {
  const workbook = await renderTableExport('xlsx', headers, rows, 'Kiểm kho', {textColumns:[0]});
  return page.evaluate(async input => {
    const at = '/src/features/stocktake/stocktake-xlsx.ts';
    const { readStocktakeXlsx } = await import(at);
    return readStocktakeXlsx(new File([Uint8Array.from(atob(input), char => char.charCodeAt(0))], 'KiemKho_Mau.xlsx'));
  }, workbook.body.toString('base64'));
}
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/');
});
test('keeps literal zero, blank count and leading-zero SKU distinct', async ({ page }) => {
  const result = await read(page, [['000001',0],['my-a',null],[null,null]]);
  expect(result).toEqual({ errors: [], lines: [{ sku: '000001', actual: 0 }, { sku: 'MY-A', actual: null }] });
});
test('rejects duplicate SKU, noninteger, negative and Excel-formatted numeric SKU; all or nothing', async ({ page }) => {
  for (const rows of [
    [['A',1],['a',0]], [['A',1],['B',-1]], [['A',1],['B','3.1']], [['A',1],[124,0]],
    [['A',1],[null,0]], [['A',1],['B',new Date('2026-12-17T12:00:00Z')]],
  ] as ExportCell[][][]) {
    const result = await read(page, rows);
    expect(result.lines).toEqual([]);
    expect(result.errors).toHaveLength(1);
  }
  const wrongHeader = await read(page, [['A',1]], ['Mã hàng','Số thực tế']);
  expect(wrongHeader.lines).toEqual([]);
  expect(wrongHeader.errors).toHaveLength(1);
});
