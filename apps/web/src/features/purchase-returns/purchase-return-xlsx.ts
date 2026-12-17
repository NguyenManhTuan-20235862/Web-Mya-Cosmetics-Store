// First-party template reader. It never executes workbook formulas or writes data.
export type PurchaseReturnImportLine = { receiptLineId: string; quantity: number; note: string };
type ImportResult = { lines: PurchaseReturnImportLine[]; errors: string[] };
import { readSingleSheetXlsx, TemplateError } from '../common-files/first-party-xlsx.js';

const headers = ['ID dòng nhập gốc', 'Số lượng trả', 'Ghi chú'] as const;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/iu;
const invalidSheet = () => { throw new TemplateError('Bảng tính không đúng mẫu Trả hàng nhập.'); };

export function validatePurchaseReturnImport(lines: readonly PurchaseReturnImportLine[],
  source: readonly { id: string; remainingQuantity: number }[], existingIds: readonly string[] = []) {
  const allowedSource = new Map(source.map(line => [line.id.toLowerCase(), line.remainingQuantity]));
  const used = new Set(existingIds.map(id => id.toLowerCase()));
  const errors: string[] = [];
  for (const [index, line] of lines.entries()) {
    const label = 'Dòng nhập ' + (index + 1) + ': ';
    const key = line.receiptLineId.toLowerCase();
    const remaining = allowedSource.get(key);
    if (used.has(key)) errors.push(label + 'Dòng gốc bị trùng hoặc đã có trong phiếu.');
    else if (remaining === undefined || remaining < 1) errors.push(label + 'Dòng này không còn đủ điều kiện trong phiếu nhập gốc đã chọn.');
    else if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > remaining) {
      errors.push(label + 'Số lượng trả vượt số lượng còn được trả.');
    }
    used.add(key);
  }
  return errors;
}

export async function readPurchaseReturnXlsx(file: File): Promise<ImportResult> {
  try {
    const [header, ...rows] = await readSingleSheetXlsx(file, { sheetName: 'Trả hàng nhập', columns: 3, quantityColumn: 1 });
    if (header?.number !== 1 || headers.some((value, index) => header.values[index]?.normalize('NFC') !== value)) invalidSheet();
    const lines: PurchaseReturnImportLine[] = [];
    const errors: string[] = [];
    const visited = new Set<string>();
    for (const { number, values } of rows) {
      const receiptLineId = values[0]!.trim().toLowerCase();
      const rawQuantity = values[1]!.trim();
      const note = values[2]!.trim();
      if (!rawQuantity && !note) continue;
      const quantity = Number(rawQuantity);
      const label = 'Dòng ' + number + ': ';
      if (!uuid.test(receiptLineId)) { errors.push(label + 'ID dòng nhập gốc không hợp lệ.'); continue; }
      if (visited.has(receiptLineId)) { errors.push(label + 'ID dòng nhập gốc bị trùng.'); continue; }
      visited.add(receiptLineId);
      if (!/^\d+$/u.test(rawQuantity) || !Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
        errors.push(label + 'Số lượng trả phải là số nguyên từ 1 đến 1.000.000.'); continue;
      }
      if (note.length > 500 || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(note.replace(/[\r\n\t]/gu, ''))) {
        errors.push(label + 'Ghi chú không hợp lệ hoặc dài quá 500 ký tự.'); continue;
      }
      lines.push({ receiptLineId, quantity, note });
    }
    if (!lines.length && !errors.length) errors.push('Tệp không có dòng nào đã điền số lượng trả.');
    return { lines: errors.length ? [] : lines, errors };
  } catch (error) {
    return { lines: [], errors: [error instanceof TemplateError ? error.message : 'Không đọc được tệp XLSX. Hãy tải lại mẫu rồi thử lại.'] };
  }
}
