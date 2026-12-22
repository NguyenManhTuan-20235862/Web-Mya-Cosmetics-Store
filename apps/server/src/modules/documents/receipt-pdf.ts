import { chromium } from 'playwright';
import { receiptSnapshotSchema } from '../receiving/receipt-snapshot.js';

import type { storeBrandSchema } from '../store-profile/store-brand.js';
import type { z } from 'zod';

export type PrintLogo = { bytes: Buffer; type: 'image/jpeg' | 'image/png' | 'image/webp' };
export const escapeReceiptText = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const vnd = new Intl.NumberFormat('vi-VN');
export const printMoney = (s: string) => {
  const [whole, fraction] = s.split('.');
  const decimals = fraction?.replace(/0+$/u, '');
  return vnd.format(BigInt(whole!)) + (decimals ? ',' + decimals : '');
};

export const printTime = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));

export function storeHeaderHtml(brand: z.infer<typeof storeBrandSchema> | undefined, logo?: PrintLogo) {
  if (!brand) return '<p>Mya Cosmetics Store</p>';
  if (brand.logoAssetId !== null && !logo) throw new Error('Pinned store logo is not available');
  const e = escapeReceiptText;
  const image = brand.logoAssetId && logo
    ? '<img class="store-print-logo" alt="Logo cửa hàng" src="data:' + logo.type + ';base64,' + logo.bytes.toString('base64') + '">' : '';
  return image + '<p><strong>' + e(brand.name) + '</strong></p>' +
    (brand.address ? '<p>' + e(brand.address) + '</p>' : '') + (brand.phone ? '<p>' + e(brand.phone) + '</p>' : '');
}

export function renderReceiptHtml(value: unknown, logo?: PrintLogo) {
  const doc = receiptSnapshotSchema.parse(value);
  const date = printTime(doc.completedAt);
  const rows = doc.lines.map(line => `<tr><td>${escapeReceiptText(line.sku)}</td><td>${escapeReceiptText(line.name)}</td>
    <td>${line.quantity}${line.unitName ? ' ' + escapeReceiptText(line.unitName) : ''}</td><td>${printMoney(line.unitPriceMinor)}</td><td>${printMoney(line.lineTotalMinor)}</td></tr>`).join('');
  return `<!doctype html><html lang="vi"><meta charset="utf-8">
    <style>body{font:14px 'Noto Sans',Arial,sans-serif;color:#20252a}
    table{border-collapse:collapse;width:100%;margin:16px 0}td,th{padding:8px;border:1px solid #ddd}
    th{background:#f4f4f4;text-align:left}h1{margin-bottom:0}thead{display:table-header-group}tr{break-inside:avoid}
    .store-print-logo{display:block;max-height:20mm;max-width:55mm;width:auto;height:auto;object-fit:contain}</style>
    ${storeHeaderHtml(doc.storeBrand, logo)}<h1>Phiếu nhập kho</h1>
    <p>Mã phiếu: ${escapeReceiptText(doc.code)} · ${escapeReceiptText(date)}</p>
    <p>Nhà cung cấp: ${escapeReceiptText(doc.supplier)}</p>
    <table><thead><tr><th>SKU</th><th>Hàng hóa</th><th>SL</th><th>Đơn giá (₫)</th><th>Thành tiền (₫)</th></tr></thead><tbody>${rows}</tbody></table>
    ${doc.merchandiseMinor !== undefined ? '<p>Tiền hàng sau giảm dòng: ' + printMoney(doc.merchandiseMinor) +
      ' ₫ · Giảm toàn phiếu: ' + printMoney(doc.discountMinor ?? '0') + ' ₫</p>' : ''}
    ${doc.paidMinor !== undefined ? '<p>Đã trả: ' + printMoney(doc.paidMinor) + ' ₫</p>' : ''}
    <p><strong>Tổng tiền: ${printMoney(doc.totalMinor)} ₫</strong></p><p>Ghi chú: ${escapeReceiptText(doc.note)}</p></html>`;
}
export function renderReceiptPdf(snapshot: unknown, logo?: PrintLogo) {
  return renderA4Html(renderReceiptHtml(snapshot, logo));
}

export async function renderA4Html(html: string, options: {landscape?:boolean;pageNumbers?:boolean;paper?:'A4'|'K80'} = {}) {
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
      const thermal=options.paper==='K80';
      return await Promise.race([page.pdf({ ...(thermal?{width:'80mm',height:'200mm'}:{format:'A4'}), printBackground: true, landscape:options.landscape??false,
        ...(options.pageNumbers?{displayHeaderFooter:true,headerTemplate:'<span></span>',
          footerTemplate:'<div style="font:10px sans-serif;width:100%;text-align:center">Trang <span class="pageNumber"></span> / <span class="totalPages"></span></div>'}:{}),
        margin: thermal?{top:'3mm',bottom:'3mm',left:'3mm',right:'3mm'}:{top:'16mm',bottom:'16mm',left:'15mm',right:'15mm'} }), timeout]);
    } finally {
      clearTimeout(deadline);
    }
  } finally {
    await browser.close();
  }
}
