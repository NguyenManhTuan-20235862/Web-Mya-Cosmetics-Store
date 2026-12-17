import { readSingleSheetXlsx, TemplateError } from '../common-files/first-party-xlsx.js';

export type StocktakeImportLine = { sku: string; actual: number | null };
const headers = ['SKU', 'Số thực tế'] as const;

export async function readStocktakeXlsx(file: File): Promise<{ lines: StocktakeImportLine[]; errors: string[] }> {
  try {
    const [header, ...rows] = await readSingleSheetXlsx(file, { sheetName: 'Kiểm kho', columns: 2, quantityColumn: 1 });
    if (header?.number !== 1 || headers.some((cell, i) => header.values[i]?.normalize('NFC') !== cell)) {
      throw new TemplateError('Bảng tính không đúng mẫu Kiểm kho.');
    }
    const seen = new Set<string>();
    const lines: StocktakeImportLine[] = [];
    const errors: string[] = [];
    for (const { number, values, types } of rows) {
      const rawSku = values[0]!.trim();
      const counted = values[1]!.trim();
      const label = 'Dòng ' + number + ': ';
      if (!rawSku && !counted) continue;
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(rawSku)) {
        errors.push(label + 'SKU không hợp lệ.'); continue;
      }
      if (types[0] === 'n') {
        errors.push(label + 'SKU phải ở định dạng văn bản để giữ số 0 đầu.'); continue;
      }
      const sku = rawSku.toUpperCase();
      if (seen.has(sku)) { errors.push(label + 'SKU bị trùng.'); continue; }
      seen.add(sku);
      const actual = counted === '' ? null : Number(counted);
      if (actual !== null && (!/^\d+$/u.test(counted) || !Number.isInteger(actual) || actual < 0 || actual > 2147483647)) {
        errors.push(label + 'Số thực tế phải là số nguyên từ 0 đến 2.147.483.647 hoặc để trống.'); continue;
      }
      lines.push({ sku, actual });
    }
    if (!lines.length && !errors.length) errors.push('Tệp không có dòng SKU nào.');
    return { lines: errors.length ? [] : lines, errors };
  } catch (error) {
    return { lines: [], errors: [error instanceof TemplateError ? error.message : 'Không đọc được tệp XLSX. Hãy tải lại mẫu rồi thử lại.'] };
  }
}
