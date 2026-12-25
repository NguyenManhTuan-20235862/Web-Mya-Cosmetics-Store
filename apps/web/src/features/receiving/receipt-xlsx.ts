import { readSingleSheetXlsx, TemplateError } from '../common-files/first-party-xlsx.js';
import type { Discount } from './receipt-workspace.js';

export type ReceiptImportRow = { row: number; code: string; quantity: number; unitPriceMinor: string | null;
  discountType: Discount; discountValue: string; note: string };
export type ReceiptImportItem = ReceiptImportRow & { productId: string; sku: string; name: string; active: boolean;
  unitId: string | null; unitName: string | null; factor: number; isBase: boolean };
const headers = ['Mã đơn vị hàng', 'Số lượng', 'Đơn giá', 'Loại giảm giá', 'Giá trị giảm giá', 'Ghi chú'];
const unitCode = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}(?::[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?$/iu;
const amount = /^\d{1,12}(?:[.,]\d{1,6})?$/u;
export async function readReceiptXlsx(file: File): Promise<{ lines: ReceiptImportRow[]; errors: string[] }> {
  try {
    const [header, ...rows] = await readSingleSheetXlsx(file, {
      sheetName: 'Nhập hàng', columns: 6, quantityColumn: 1, numericColumns: [2, 4],
    });
    if (header?.number !== 1 || headers.some((value, index) => header.values[index]?.normalize('NFC') !== value)) {
      throw new TemplateError('Bảng tính không đúng mẫu Nhập hàng.');
    }
    const lines: ReceiptImportRow[] = [], errors: string[] = [];
    const seen = new Set<string>();
    for (const { number, values, types } of rows) {
      const [rawCode, quantity, price, kind, discount, note] = values.map(value => value.trim());
      if (values.every(value => !value.trim())) continue;
      const label = 'Dòng ' + number + ': ';
      const code = rawCode!.toUpperCase();
      if (types[0] === 'n' || !unitCode.test(code)) { errors.push(label + 'Mã đơn vị hàng phải là văn bản đúng mẫu.'); continue; }
      if (seen.has(code)) { errors.push(label + 'Mã đơn vị hàng bị trùng trong tệp.'); continue; }
      seen.add(code);
      if (!/^\d{1,7}$/u.test(quantity!) || Number(quantity) < 1 || Number(quantity) > 1_000_000) {
        errors.push(label + 'Số lượng phải là số nguyên từ 1 đến 1.000.000.'); continue;
      }
      const discountType = kind === '%' ? 'PERCENT' : kind === 'VND' || !kind ? 'AMOUNT' : undefined;
      if ((price && !amount.test(price)) || (discount && !amount.test(discount)) || !discountType) {
        errors.push(label + 'Đơn giá, loại hoặc giá trị giảm giá không hợp lệ (VND hoặc %).'); continue;
      }
      if (note!.length > 500 || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(note!.replace(/[\r\n\t]/gu, ''))) {
        errors.push(label + 'Ghi chú không hợp lệ hoặc dài quá 500 ký tự.'); continue;
      }
      lines.push({ row: number, code, quantity: Number(quantity), unitPriceMinor: price ? price.replace(',', '.') : null,
        discountType, discountValue: discount ? discount.replace(',', '.') : '0', note: note! });
    }
    if (!lines.length && !errors.length) errors.push('Tệp không có dòng hàng.');
    return { lines: errors.length ? [] : lines, errors };
  } catch (error) {
    return { lines: [], errors: [error instanceof TemplateError ? error.message : 'Không đọc được tệp XLSX. Hãy tải lại mẫu rồi thử lại.'] };
  }
}
