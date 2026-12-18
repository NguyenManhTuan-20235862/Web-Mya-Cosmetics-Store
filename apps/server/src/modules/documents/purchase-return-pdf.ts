import { z } from 'zod';
import { storeBrandSchema } from '../store-profile/store-brand.js';
import { escapeReceiptText, printMoney, printTime, renderA4Html, storeHeaderHtml, type PrintLogo } from './receipt-pdf.js';

const money = z.string().regex(/^\d+$/u);
export const purchaseReturnPrintSchema = z.object({
  templateVersion: z.literal('purchase-return-v1'), storeBrand: storeBrandSchema,
  code: z.string(), receiptCode: z.string(), supplier: z.string(), note: z.string(), completedAt: z.iso.datetime(),
  totalMinor: money,
  lines: z.array(z.object({ sku: z.string(), name: z.string(), quantity: z.number().int().positive(),
    unitName: z.string().nullable(), netMinor: money })),
});

export function renderPurchaseReturnHtml(value: unknown, admin: boolean, logo?: PrintLogo) {
  const doc = purchaseReturnPrintSchema.parse(value);
  const e = escapeReceiptText;
  const rows = doc.lines.map((line, index) => `<tr><td>${index + 1}</td><td>${e(line.sku)}</td><td>${e(line.name)}</td>
    <td>${e(line.unitName ?? '')}</td><td>${line.quantity}</td>${admin ? '<td>' + printMoney(line.netMinor) + '</td>' : ''}</tr>`).join('');
  return `<!doctype html><html lang="vi"><meta charset="utf-8">
    <style>body{font:14px 'Noto Sans',Arial,sans-serif;color:#20252a}table{border-collapse:collapse;width:100%;margin:16px 0}
    td,th{padding:8px;border:1px solid #ddd;text-align:left}th{background:#f4f4f4}thead{display:table-header-group}
    tr{break-inside:avoid}.store-print-logo{display:block;max-height:20mm;max-width:55mm;width:auto;height:auto;object-fit:contain}</style>
    ${storeHeaderHtml(doc.storeBrand, logo)}<h1>Phiếu trả hàng nhập</h1>
    <p>Mã phiếu: ${e(doc.code)} · ${e(printTime(doc.completedAt))}</p>
    <p>Phiếu nhập gốc: ${e(doc.receiptCode)}</p><p>Nhà cung cấp: ${e(doc.supplier)}</p>
    <table><thead><tr><th>STT</th><th>SKU</th><th>Hàng hóa</th><th>ĐVT</th><th>SL</th>${admin ? '<th>Giá trị trả (₫)</th>' : ''}</tr></thead>
    <tbody>${rows}</tbody></table>
    ${admin ? '<p><strong>Tổng giá trị trả: ' + printMoney(doc.totalMinor) + ' ₫</strong></p>' : ''}
    <p>Ghi chú: ${e(doc.note)}</p></html>`;
}

export function renderPurchaseReturnPdf(snapshot: unknown, admin: boolean, logo?: PrintLogo) {
  return renderA4Html(renderPurchaseReturnHtml(snapshot, admin, logo));
}
