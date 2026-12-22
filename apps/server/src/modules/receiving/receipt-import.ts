import { type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { renderTableExport } from '../common-export/table-export.js';
import { priceWorkspaceReceipt } from './receipt-workspace-money.js';

const codePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}(?::[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?$/iu;
const amount = z.string().regex(/^\d{1,12}(?:\.\d{1,6})?$/u);
const row = z.strictObject({
  row: z.number().int().min(2).max(101),
  code: z.string().trim().regex(codePattern),
  quantity: z.number().int().min(1).max(1_000_000),
  unitPriceMinor: amount.nullable(),
  discountType: z.enum(['AMOUNT', 'PERCENT']),
  discountValue: amount,
  note: z.string().trim().max(500).refine(value => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value.replace(/[\r\n\t]/gu, ''))),
});
export const receiptImportInput = z.strictObject({ lines: z.array(row).min(1).max(100) });
export const receiptImportHeaders = ['Mã đơn vị hàng', 'Số lượng', 'Đơn giá', 'Loại giảm giá', 'Giá trị giảm giá', 'Ghi chú'];
export const receiptImportTemplate = () => renderTableExport('xlsx', receiptImportHeaders, [], 'Nhập hàng', { textColumns: [0, 2, 3, 4, 5] });

export async function previewReceiptImport(db: Kysely<Schema>, input: z.infer<typeof receiptImportInput>) {
  const codes = input.lines.map(line => {
    const [sku, unit] = line.code.split(':');
    return { sku: sku!.toUpperCase(), unit: unit?.toLowerCase() };
  });
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const skus = Array.from(new Set(codes.map(code => code.sku)));
    const products = await trx.selectFrom('products').select(['id', 'sku', 'name', 'base_unit_id'])
      .where('sku', 'in', skus).where('active', '=', true).execute();
    const ids = products.map(product => product.id);
    const units = ids.length ? await trx.selectFrom('product_units as pu').innerJoin('units as u', 'u.id', 'pu.unit_id')
      .select(['pu.product_id', 'pu.unit_id', 'pu.factor', 'u.name']).where('pu.product_id', 'in', ids)
      .where('pu.active', '=', true).execute() : [];
    const found = new Map(products.map(product => [product.sku, product]));
    const errors: string[] = [];
    const seen = new Set<string>();
    const totals = new Map<string, number>();
    const items = input.lines.flatMap((line, index) => {
      const { sku, unit } = codes[index]!;
      const label = 'Dòng ' + line.row + ': ';
      const product = found.get(sku);
      if (!product) { errors.push(label + 'Không tìm thấy SKU đang kinh doanh ' + sku + '.'); return []; }
      const unitId = unit ?? product.base_unit_id;
      const matched = unitId ? units.find(candidate => candidate.product_id === product.id && candidate.unit_id === unitId) : undefined;
      if (unitId && !matched) { errors.push(label + 'Đơn vị không thuộc SKU hoặc đã ngừng dùng.'); return []; }
      const key = product.id + ':' + (unitId ?? 'base');
      if (seen.has(key)) { errors.push(label + 'Mã đơn vị hàng bị trùng trong tệp.'); return []; }
      seen.add(key);
      const factor = matched?.factor ?? 1;
      const total = (totals.get(product.id) ?? 0) + factor * line.quantity;
      if (total > 2147483647) { errors.push(label + 'Tổng số lượng quy đổi của SKU vượt giới hạn.'); return []; }
      totals.set(product.id, total);
      try {
        if (line.discountType === 'PERCENT' && Number(line.discountValue) > 100) {
          throw new Problem(422, 'RECEIPT_DISCOUNT_RANGE', 'Giảm giá phần trăm không vượt quá 100%.');
        }
        if (line.unitPriceMinor !== null) priceWorkspaceReceipt([{
          id: String(line.row), productId: product.id, quantity: line.quantity, factor, price: line.unitPriceMinor,
          discount: { type: line.discountType, value: line.discountValue },
        }], { type: 'AMOUNT', value: '0' });
      } catch (error) {
        if (!(error instanceof Problem)) throw error;
        errors.push(label + error.message); return [];
      }
      return [{ ...line, productId: product.id, sku: product.sku, name: product.name,
        unitId, unitName: matched?.name ?? null, factor, isBase: unitId === product.base_unit_id }];
    });
    return { items: errors.length ? [] : items, errors };
  });
}
