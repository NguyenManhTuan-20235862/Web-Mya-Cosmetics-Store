import { inflateRawSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { renderTableExport, type ExportCell } from '../../apps/server/src/modules/common-export/table-export.js';
import { zipParts } from '../../apps/server/src/modules/common-export/zip-parts.js';

const headers = ['ID dòng nhập gốc', 'Số lượng trả', 'Ghi chú'];
const id = '01234567-89ab-4cde-8123-456789abcdef';
const other = '01234567-89ab-4cde-8123-abcdef123456';
const sheetPath = 'xl/worksheets/sheet1.xml';
const workbook = async (rows: ExportCell[][], columns = headers) =>
  (await renderTableExport('xlsx', columns, rows, 'Trả hàng nhập')).body;

function parts(zip: Buffer) {
  const files: Array<[string,string]> = [];
  let cursor = 0;
  while (zip.readUInt32LE(cursor) === 0x04034b50) {
    const start = cursor + 30 + zip.readUInt16LE(cursor + 26) + zip.readUInt16LE(cursor + 28);
    const end = start + zip.readUInt32LE(cursor + 18);
    files.push([zip.subarray(cursor + 30, cursor + 30 + zip.readUInt16LE(cursor + 26)).toString('ascii'),
      inflateRawSync(zip.subarray(start, end)).toString('utf8')]);
    cursor = end;
  }
  return files;
}
async function read(page: Page, zip: Buffer, name = 'TraHangNhap_Mau.xlsx') {
  return page.evaluate(async ({ input, filename }) => {
    const at = '/src/features/purchase-returns/purchase-return-xlsx.ts';
    const { readPurchaseReturnXlsx } = await import(at);
    return readPurchaseReturnXlsx(new File([Uint8Array.from(atob(input), char => char.charCodeAt(0))], filename));
  }, { input: zip.toString('base64'), filename: name });
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/');
});

test('reads a completed first-party XLSX, skips unused template rows, and safely validates source matches', async ({ page }) => {
  const output = await read(page, await workbook([[id, 3, 'Vỏ bị móp'], [other, null, null]]));
  expect(output).toEqual({ lines: [{ receiptLineId: id, quantity: 3, note: 'Vỏ bị móp' }], errors: [] });
  const mismatch = await page.evaluate(async ({ lines, source }) => {
    const at = '/src/features/purchase-returns/purchase-return-xlsx.ts';
    const { validatePurchaseReturnImport } = await import(at);
    return { limited: validatePurchaseReturnImport(lines, source), duplicate: validatePurchaseReturnImport(lines, source, [lines[0].receiptLineId]) };
  }, { lines: output.lines, source: [{ id, remainingQuantity: 2 }] });
  expect(mismatch.limited[0]).toContain('vượt');
  expect(mismatch.duplicate[0]).toContain('trùng');
  expect((await read(page, await workbook([[id, null, null]]))).errors[0]).toContain('không có dòng');
});

test('rejects duplicate, explicit zero and note without quantity without returning partial rows', async ({ page }) => {
  for (const [rows, error] of [
    [[[id, 3, 'ok'], [id, 1, 'trùng']], 'bị trùng'],
    [[[id, 3, 'ok'], [other, 0, '']], 'số nguyên'],
    [[[id, 3, 'ok'], [other, null, 'Chỉ có ghi chú']], 'số nguyên'],
    [[[id, 3, 'ok'], [other, new Date('2026-12-17T05:02:00Z'), '']], 'số nguyên'],
  ] as [ExportCell[][], string][]) {
    const output = await read(page, await workbook(rows));
    expect(output.lines).toEqual([]);
    expect(output.errors.some((message: string) => message.includes(error))).toBe(true);
  }
  const wrongHeader = await read(page, await workbook([[id, 3, '']], ['SKU', ...headers.slice(1)]));
  expect(wrongHeader.lines).toEqual([]);
  expect(wrongHeader.errors).toHaveLength(1);
});

test('rejects formula, DTD and unknown macro part without returning rows', async ({ page }) => {
  const original = await workbook([[id, 1, '']]);
  const sheet = (edit: (xml: string) => string) => zipParts(parts(original).map(([key, xml]) => [key, key === sheetPath ? edit(xml) : xml] as const));
  const formula = await sheet(xml => xml.replace('<v>1</v>', '<f>1+0</f><v>1</v>'));
  const dtd = await sheet(xml => xml.replace('?>', '?><!DOCTYPE worksheet>'));
  const macro = await zipParts([...parts(original), ['xl/vbaProject.bin', 'inert test data']]);
  for (const zip of [formula, dtd, macro]) {
    const output = await read(page, zip);
    expect(output.lines).toEqual([]);
    expect(output.errors).toHaveLength(1);
  }
});

test('accepts shared strings and rejects corrupted or oversized archives', async ({ page }) => {
  const original = await workbook([[id, 1, '']]);
  const excelParts = parts(original).map(([key, xml]) => [key, key === sheetPath
    ? xml.replace(/<c r="A2" t="inlineStr">.*?<\/c>/u, '<c r="A2" t="s"><v>0</v></c>')
    : xml] as const);
  const withStrings = await zipParts([...excelParts, ['xl/sharedStrings.xml',
    '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>' + id + '</t></si></sst>']]);
  expect(await read(page, withStrings)).toEqual({ lines: [{ receiptLineId: id, quantity: 1, note: '' }], errors: [] });
  const broken = Buffer.from(original);
  broken[40] = (broken[40] ?? 0) ^ 0xff;
  const largeXml = await zipParts(parts(original).map(([key, xml]) => [key, key === sheetPath ? xml + ' '.repeat(600_000) : xml] as const));
  // Lie about the uncompressed size in both ZIP headers; streaming still stops at the declared bound.
  const underreported = Buffer.from(original);
  const central = underreported.readUInt32LE(underreported.length - 22 + 16);
  underreported.writeUInt32LE(1, 22);
  underreported.writeUInt32LE(1, central + 24);
  const bounded = await read(page, underreported);
  expect(bounded.errors[0]).toContain('giải nén');
  expect(bounded.lines).toEqual([]);
  for (const zip of [broken, largeXml, Buffer.alloc(1024 * 1024 + 1)]) {
    const output = await read(page, zip);
    expect(output.lines).toEqual([]);
    expect(output.errors).toHaveLength(1);
  }
});
