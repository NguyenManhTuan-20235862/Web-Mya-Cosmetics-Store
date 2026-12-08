import { chromium } from 'playwright';
import { z } from 'zod';

const money = z.string().regex(/^\d+$/);
const snapshotSchema = z.object({
  templateVersion: z.literal('receipt-v1'),
  code: z.string(), supplier: z.string(), note: z.string(), completedAt: z.iso.datetime(),
  totalMinor: money,
  lines: z.array(z.object({ sku: z.string(), name: z.string(), quantity: z.number().int().positive(), unitPriceMinor: money, lineTotalMinor: money })),
});

const htmlEscape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const format = (s: string) => new Intl.NumberFormat('vi-VN').format(BigInt(s));

export function renderReceiptHtml(value: unknown) {
  const doc = snapshotSchema.parse(value);
  const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(doc.completedAt));
  const rows = doc.lines.map(line => `<tr><td>${htmlEscape(line.sku)}</td><td>${htmlEscape(line.name)}</td>
    <td>${line.quantity}</td><td>${format(line.unitPriceMinor)}</td><td>${format(line.lineTotalMinor)}</td></tr>`).join('');
  return `<!doctype html><html lang="vi"><meta charset="utf-8">
    <style>body{font:14px 'Noto Sans',Arial,sans-serif;color:#20252a}
    table{border-collapse:collapse;width:100%;margin:16px 0}td,th{padding:8px;border:1px solid #ddd}
    th{background:#f4f4f4;text-align:left}h1{margin-bottom:0}thead{display:table-header-group}tr{break-inside:avoid}</style>
    <p>Mya Cosmetics Store</p><h1>Phiếu nhập kho</h1>
    <p>Mã phiếu: ${htmlEscape(doc.code)} · ${htmlEscape(date)}</p>
    <p>Nhà cung cấp: ${htmlEscape(doc.supplier)}</p>
    <table><thead><tr><th>SKU</th><th>Hàng hóa</th><th>SL</th><th>Đơn giá (₫)</th><th>Thành tiền (₫)</th></tr></thead><tbody>${rows}</tbody></table>
    <p><strong>Tổng tiền: ${format(doc.totalMinor)} ₫</strong></p><p>Ghi chú: ${htmlEscape(doc.note)}</p></html>`;
}
export async function renderReceiptPdf(snapshot: unknown) {
  const html = renderReceiptHtml(snapshot);
  const browser = await chromium.launch({ headless: true, timeout: 15_000 });
  try {
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    await page.setContent(html, { waitUntil: 'load' });
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_resolve, reject) => {
        deadline = setTimeout(() => reject(new Error('PDF render deadline exceeded')), 12_000);
      });
      return await Promise.race([page.pdf({ format: 'A4', printBackground: true,
        margin: { top: '16mm', bottom: '16mm', left: '15mm', right: '15mm' } }), timeout]);
    } finally {
      clearTimeout(deadline);
    }
  } finally {
    await browser.close();
  }
}
