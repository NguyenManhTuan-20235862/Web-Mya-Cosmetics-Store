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

// Kiểu chung của mọi phiếu in. Ô số không được ngắt giữa chừng; chỉ ô chữ mới xuống dòng.
export const printStyle = "body{font:13px/1.45 'Noto Sans',Arial,sans-serif;color:#20252a;margin:0}p{margin:3px 0;overflow-wrap:anywhere}" +
  'h1{font-size:20px;line-height:1.3;text-align:center;margin:16px 0 2px}h1+p{text-align:center;margin-bottom:12px}' +
  'table{border-collapse:collapse;width:100%;margin:14px 0}th,td{padding:6px 8px;border:1px solid #c8ccd1;text-align:left;vertical-align:top;overflow-wrap:anywhere}' +
  'th{background:#f1f3f5;overflow-wrap:normal}th.num,td.num{text-align:right;white-space:nowrap;overflow-wrap:normal;font-variant-numeric:tabular-nums}' +
  'thead{display:table-header-group}tr,.summary{break-inside:avoid}small{color:#59616a}' +
  '.totals{width:auto;min-width:46%;margin:0 0 12px auto}.totals :is(th,td){padding:3px 8px;border:0;background:none;font-weight:400}.totals td.num,.totals tr.main th{font-weight:700}' +
  '.signature{display:flex;margin-top:28px;break-inside:avoid;text-align:center}.signature span{flex:1;font-weight:700}.signature small{display:block;font-weight:400}.signature span{min-height:26mm}' +
  '.store-print-logo{display:block;max-height:20mm;max-width:55mm;width:auto;height:auto;object-fit:contain}';

export const printTotals = (rows: { label: string; value: string; main?: boolean }[]) => rows.length
  ? '<table class="totals"><tbody>' + rows.map(row => '<tr' + (row.main ? ' class="main"' : '') + '><th>' + escapeReceiptText(row.label) +
    '</th><td class="num">' + row.value + ' ₫</td></tr>').join('') + '</tbody></table>' : '';
export const printSignature = (names: string[]) => '<div class="signature">' + names.map(name =>
  '<span>' + escapeReceiptText(name) + '<small>(Ký, ghi rõ họ tên)</small></span>').join('') + '</div>';

export function renderReceiptHtml(value: unknown, logo?: PrintLogo) {
  const doc = receiptSnapshotSchema.parse(value);
  const date = printTime(doc.completedAt);
  const rows = doc.lines.map((line, index) => `<tr><td class="num">${index + 1}</td><td>${escapeReceiptText(line.name)}<br><small>${escapeReceiptText(line.sku)}</small></td>
    <td class="num">${line.quantity}${line.unitName ? ' ' + escapeReceiptText(line.unitName) : ''}</td><td class="num">${printMoney(line.unitPriceMinor)}</td><td class="num">${printMoney(line.lineTotalMinor)}</td></tr>`).join('');
  return `<!doctype html><html lang="vi"><meta charset="utf-8">
    <style>${printStyle}</style>
    ${storeHeaderHtml(doc.storeBrand, logo)}<h1>Phiếu nhập kho</h1>
    <p>Mã: ${escapeReceiptText(doc.code)} · ${escapeReceiptText(date)}</p>
    <p>Nhà cung cấp: ${escapeReceiptText(doc.supplier)}</p>
    <table><thead><tr><th class="num">STT</th><th>Hàng hóa</th><th class="num">SL</th><th class="num">Đơn giá (₫)</th><th class="num">Thành tiền (₫)</th></tr></thead><tbody>${rows}</tbody></table>
    ${printTotals([
      ...(doc.merchandiseMinor !== undefined ? [{ label: 'Tiền hàng sau giảm dòng', value: printMoney(doc.merchandiseMinor) },
        { label: 'Giảm toàn phiếu', value: printMoney(doc.discountMinor ?? '0') }] : []),
      { label: 'Tổng tiền', value: printMoney(doc.totalMinor), main: true },
      ...(doc.paidMinor !== undefined ? [{ label: 'Đã trả', value: printMoney(doc.paidMinor) }] : []),
    ])}
    ${doc.note ? '<p>Ghi chú: ' + escapeReceiptText(doc.note) + '</p>' : ''}${printSignature(['Người lập', 'Nhà cung cấp', 'Người duyệt'])}</html>`;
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
