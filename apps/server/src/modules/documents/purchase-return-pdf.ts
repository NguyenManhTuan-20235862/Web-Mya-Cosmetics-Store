import { z } from 'zod';
import { storeBrandSchema } from '../store-profile/store-brand.js';
import { escapeReceiptText, printMoney, printSignature, printStyle, printTime, printTotals, renderA4Html, storeHeaderHtml, type PrintLogo } from './receipt-pdf.js';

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
  const rows = doc.lines.map((line, index) => `<tr><td class="num">${index + 1}</td><td>${e(line.name)}<br><small>${e(line.sku)}</small></td>
    <td class="num">${line.quantity}${line.unitName ? ' ' + e(line.unitName) : ''}</td>${admin ? '<td class="num">' + printMoney(line.netMinor) + '</td>' : ''}</tr>`).join('');
  return `<!doctype html><html lang="vi"><meta charset="utf-8">
    <style>${printStyle}</style>
    ${storeHeaderHtml(doc.storeBrand, logo)}<h1>Phiếu trả hàng nhập</h1>
    <p>Mã: ${e(doc.code)} · ${e(printTime(doc.completedAt))}</p>
    <p>Phiếu nhập gốc: ${e(doc.receiptCode)}</p><p>Nhà cung cấp: ${e(doc.supplier)}</p>
    <table><thead><tr><th class="num">STT</th><th>Hàng hóa</th><th class="num">SL</th>${admin ? '<th class="num">Giá trị trả (₫)</th>' : ''}</tr></thead>
    <tbody>${rows}</tbody></table>
    ${admin ? printTotals([{ label: 'Tổng giá trị trả', value: printMoney(doc.totalMinor), main: true }]) : ''}
    ${doc.note ? '<p>Ghi chú: ' + e(doc.note) + '</p>' : ''}${printSignature(['Người lập', 'Nhà cung cấp', 'Người duyệt'])}</html>`;
}

export function renderPurchaseReturnPdf(snapshot: unknown, admin: boolean, logo?: PrintLogo) {
  return renderA4Html(renderPurchaseReturnHtml(snapshot, admin, logo));
}
