import {z} from 'zod';
import {administrativeAreaNames} from '../administrative-areas/catalog.js';
import {escapeReceiptText as e,printMoney,printTime,renderA4Html,storeHeaderHtml,type PrintLogo} from './receipt-pdf.js';
import {vietQrDataUrl,vietQrPayload} from './vietqr.js';

export const printKinds=['POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','DELIVERY_SALES_RETURN','BOOKING','SHIPMENT','STOCKTAKE','CASH_RECEIPT','CASH_PAYMENT'] as const;
export type PrintKind=typeof printKinds[number];
export type PrintFormat='A4'|'K80';
const text=z.string().max(10_000);
const money=z.string().regex(/^-?\d+(?:\.\d{1,6})?$/u);
const nullableText=text.nullable().optional();
const optionalMoney=money.optional();
const brand=z.object({name:text,phone:text.nullable(),addressLine:text.nullable(),provinceCode:text.nullable(),
  wardCode:text.nullable(),logoAssetId:z.uuid().nullable()});
export const printSnapshotSchema=z.object({schemaVersion:z.literal(1),code:text,at:z.iso.datetime({offset:true}),sourceVersion:z.number().int().positive().optional(),capturedAt:z.iso.datetime({offset:true}).optional(),
  actor:text,warehouse:nullableText,party:z.object({name:nullableText,phone:nullableText,address:nullableText}).nullable(),note:text,brand:brand.nullable(),
  lines:z.array(z.object({sku:text,name:text,unit:text,quantity:money,unitPrice:optionalMoney,discount:optionalMoney,
    amount:optionalMoney,before:optionalMoney,delta:optionalMoney,note:text.optional()})).max(5000),
  totals:z.array(z.object({label:text,amount:money})).max(20),
  bank:z.object({bankCode:text,account:text,holder:text,amount:money}).nullable(),
});
const titles:Record<PrintKind,string>={POS_INVOICE:'Hóa đơn bán hàng',DELIVERY_INVOICE:'Hóa đơn bán hàng giao',
  SALES_RETURN:'Phiếu trả hàng bán',DELIVERY_SALES_RETURN:'Phiếu trả hàng giao',BOOKING:'Phiếu đặt hàng',SHIPMENT:'Vận đơn giao hàng',STOCKTAKE:'Phiếu kiểm kho',
  CASH_RECEIPT:'Phiếu thu',CASH_PAYMENT:'Phiếu chi'};
const moneyCell=(value:string|undefined)=>value===undefined?'—':e(printMoney(value));
export function renderPrintHtml(kind:PrintKind,format:PrintFormat,value:unknown,logo?:PrintLogo) {
  const doc=printSnapshotSchema.parse(value);
  if(format==='K80'&&!['POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','DELIVERY_SALES_RETURN'].includes(kind))throw Error('Invalid print format');
  const {province,ward}=administrativeAreaNames(doc.brand?.provinceCode??null,doc.brand?.wardCode??null);
  const shop=doc.brand?{name:doc.brand.name,phone:doc.brand.phone,
    address:[doc.brand.addressLine,ward,province].filter(Boolean).join(', ')||null,logoAssetId:doc.brand.logoAssetId}:undefined;
  const count=kind==='STOCKTAKE';
  const qr=(kind==='POS_INVOICE'||kind==='DELIVERY_INVOICE')&&doc.bank?vietQrPayload(doc.bank,doc.code):null;
  const cols=count?'<th>Tồn trước</th><th>Thực tế</th><th>Chênh</th>':'<th>SL</th><th>Đơn giá</th><th>Giảm giá</th><th>Thành tiền</th>';
  const rows=doc.lines.map((row,index)=>'<tr><td>'+String(index+1)+'</td><td>'+
    (format==='A4'?e(row.sku)+'<br>':'')+e(row.name)+'<br>'+e(row.unit)+(row.note?'<br><small>'+e(row.note)+'</small>':'')+'</td>'+
    (count?'<td>'+e(row.before??'—')+'</td><td>'+e(row.quantity)+'</td><td>'+e(row.delta??'—')+'</td>':
      '<td>'+e(row.quantity)+'</td><td>'+moneyCell(row.unitPrice)+'</td><td>'+moneyCell(row.discount)+'</td><td>'+moneyCell(row.amount)+'</td>')+'</tr>').join('');
  return '<!doctype html><html lang="vi"><meta charset="utf-8"><style>'+
    'body{font:14px Arial,sans-serif;color:#24272b;overflow-wrap:anywhere}p{margin:4px 0}h1{font-size:18px;text-align:center}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{padding:5px;border:1px solid #aaa;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid}'+
    '.store-print-logo{max-height:20mm;max-width:55mm;width:auto;height:auto;object-fit:contain}.summary{break-inside:avoid}.qr{max-width:38mm;display:block;image-rendering:pixelated}.signature{display:flex;justify-content:space-between;margin-top:18mm}'+
    (format==='K80'?'body{font-size:9px}h1{font-size:12px}th,td{padding:2px}.store-print-logo{max-height:14mm;max-width:38mm}':'')+
    '</style>'+storeHeaderHtml(shop,logo)+'<h1>'+e(titles[kind])+'</h1><p>Mã: '+e(doc.code)+' · '+e(printTime(doc.at))+
    '</p><p>Người lập: '+e(doc.actor)+'</p>'+
    (doc.sourceVersion&&doc.capturedAt?'<p>Phiên bản '+String(doc.sourceVersion)+' · Chốt bản in '+e(printTime(doc.capturedAt))+'</p>':'')+
    (doc.warehouse?'<p>Kho: '+e(doc.warehouse)+'</p>':'')+(doc.party?.name?'<p>Đối tác: '+e(doc.party.name)+'</p>':'')+(doc.party?.phone?'<p>Điện thoại: '+e(doc.party.phone)+'</p>':'')+
    (doc.party?.address?'<p>Địa chỉ: '+e(doc.party.address)+'</p>':'')+
    (doc.lines.length?'<table><thead><tr><th>STT</th><th>Hàng hóa</th>'+cols+'</tr></thead><tbody>'+rows+'</tbody></table>':'')+
    '<div class="summary">'+doc.totals.map(t=>'<p>'+e(t.label)+': <strong>'+moneyCell(t.amount)+' ₫</strong></p>').join('')+
    (doc.note?'<p>Ghi chú: '+e(doc.note)+'</p>':'')+
    (qr&&doc.bank?'<img class="qr" alt="Mã VietQR thanh toán" src="'+vietQrDataUrl(qr)+'"><p>Ngân hàng: '+e(doc.bank.bankCode)+
      ' · STK '+e(doc.bank.account)+'</p><p>'+e(doc.bank.holder)+' · Nội dung: '+e(doc.code)+'</p><p>Số phải thu tại thời điểm chốt bản in. Quét QR không xác nhận thanh toán.</p>':'')+
    (kind==='POS_INVOICE'||kind==='DELIVERY_INVOICE'?'<p>Cảm ơn quý khách!</p>':'')+'</div>'+
    (format==='A4'?'<div class="signature"><span>Người lập</span><span>Đối tác / Người nhận</span><span>Người duyệt</span></div>':'')+'</html>';
}
export function renderPrintPdf(kind:PrintKind,format:PrintFormat,value:unknown,logo?:PrintLogo) {
  return renderA4Html(renderPrintHtml(kind,format,value,logo),{paper:format});
}
