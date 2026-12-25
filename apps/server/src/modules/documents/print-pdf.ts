import {z} from 'zod';
import {administrativeAreaNames} from '../administrative-areas/catalog.js';
import {escapeReceiptText as e,printMoney,printSignature,printStyle,printTime,printTotals,renderA4Html,storeHeaderHtml,type PrintLogo} from './receipt-pdf.js';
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
const partyLabel=(kind:PrintKind)=>kind==='CASH_RECEIPT'?'Người nộp':kind==='CASH_PAYMENT'||kind==='SHIPMENT'?'Người nhận':'Khách hàng';
const signatures=(kind:PrintKind)=>kind==='STOCKTAKE'?['Người lập','Người duyệt']:['Người lập',kind==='DELIVERY_INVOICE'?'Người nhận':partyLabel(kind),'Người duyệt'];
const moneyCell=(value:string|undefined)=>value===undefined?'—':e(printMoney(value));
export function renderPrintHtml(kind:PrintKind,format:PrintFormat,value:unknown,logo?:PrintLogo) {
  const doc=printSnapshotSchema.parse(value);
  if(format==='K80'&&!['POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','DELIVERY_SALES_RETURN'].includes(kind))throw Error('Invalid print format');
  const {province,ward}=administrativeAreaNames(doc.brand?.provinceCode??null,doc.brand?.wardCode??null);
  const shop=doc.brand?{name:doc.brand.name,phone:doc.brand.phone,
    address:[doc.brand.addressLine,ward,province].filter(Boolean).join(', ')||null,logoAssetId:doc.brand.logoAssetId}:undefined;
  const count=kind==='STOCKTAKE';
  const qr=(kind==='POS_INVOICE'||kind==='DELIVERY_INVOICE')&&doc.bank?vietQrPayload(doc.bank,doc.code):null;
  const k80=format==='K80';
  const cells=(row:typeof doc.lines[number])=>(count?[e(row.before??'—'),e(row.quantity),e(row.delta??'—')]:
    [e(row.quantity),moneyCell(row.unitPrice),moneyCell(row.discount),moneyCell(row.amount)]).map(value=>'<td class="num">'+value+'</td>').join('');
  const heads=(count?['Tồn trước','Thực tế','Chênh']:['SL','Đơn giá',k80?'Giảm':'Giảm giá','Thành tiền']).map(name=>'<th class="num">'+name+'</th>').join('');
  // Giấy 80 mm không đủ chỗ cho một hàng bảy cột: tên hàng nằm trên, các số nằm ngay dưới.
  const rows=doc.lines.map((row,index)=>k80
    ?'<tbody class="item"><tr><td colspan="4">'+String(index+1)+'. '+e(row.name)+' ('+e(row.unit)+')'+(row.note?'<br><small>'+e(row.note)+'</small>':'')+'</td></tr><tr>'+cells(row)+'</tr></tbody>'
    :'<tr><td class="num">'+String(index+1)+'</td><td>'+e(row.name)+'<br><small>'+e(row.sku)+(row.note?' · '+e(row.note):'')+'</small></td><td>'+e(row.unit)+'</td>'+cells(row)+'</tr>').join('');
  const table=!rows?'':k80?'<table><thead><tr>'+heads+'</tr></thead>'+rows+'</table>'
    :'<table><thead><tr><th class="num">STT</th><th>Hàng hóa</th><th>ĐVT</th>'+heads+'</tr></thead><tbody>'+rows+'</tbody></table>';
  return '<!doctype html><html lang="vi"><meta charset="utf-8"><style>'+printStyle+
    '.qr{width:38mm;display:block;image-rendering:pixelated}'+
    (k80?'body{font-size:12px;line-height:1.35}h1{font-size:15px;margin-top:8px}h1+p{margin-bottom:6px}table{margin:8px 0}th,td{padding:2px 0 2px 4px;border:0}th:first-child,td:first-child{padding-left:0}'+
      'th{background:none}thead{border-bottom:1px solid #20252a}.item{break-inside:avoid;border-bottom:1px dashed #8a929b}.totals{width:100%;min-width:0;margin-bottom:8px}.totals :is(th,td){padding:1px 0}'+
      '.qr{margin:6px auto}.store-print-logo{max-height:12mm;max-width:38mm}':'')+
    '</style>'+storeHeaderHtml(shop,logo)+'<h1>'+e(titles[kind])+'</h1><p>Mã: '+e(doc.code)+' · '+e(printTime(doc.at))+
    '</p><p>Người lập: '+e(doc.actor)+'</p>'+
    // Phiên bản chỉ cần cho phiếu nội bộ; phiếu đưa khách không in.
    (count&&doc.sourceVersion&&doc.capturedAt?'<p>Phiên bản '+String(doc.sourceVersion)+' · Chốt bản in '+e(printTime(doc.capturedAt))+'</p>':'')+
    (doc.warehouse?'<p>Kho: '+e(doc.warehouse)+'</p>':'')+(doc.party?.name?'<p>'+partyLabel(kind)+': '+e(doc.party.name)+'</p>':'')+(doc.party?.phone?'<p>Điện thoại: '+e(doc.party.phone)+'</p>':'')+
    (doc.party?.address?'<p>Địa chỉ: '+e(doc.party.address)+'</p>':'')+
    table+'<div class="summary">'+printTotals(doc.totals.map(total=>({label:total.label,value:moneyCell(total.amount)})))+
    (doc.note?'<p>Ghi chú: '+e(doc.note)+'</p>':'')+
    (qr&&doc.bank?'<img class="qr" alt="Mã VietQR thanh toán" src="'+vietQrDataUrl(qr)+'"><p>Ngân hàng: '+e(doc.bank.bankCode)+
      ' · STK '+e(doc.bank.account)+'</p><p>'+e(doc.bank.holder)+' · Nội dung: '+e(doc.code)+'</p><p>Số tiền trong mã: '+moneyCell(doc.bank.amount)+
      ' ₫, tính lúc tạo bản in. Cửa hàng xác nhận khi đã nhận được tiền.</p>':'')+
    (kind==='POS_INVOICE'||kind==='DELIVERY_INVOICE'?'<p>Cảm ơn quý khách!</p>':'')+'</div>'+
    (k80?'':printSignature(signatures(kind)))+'</html>';
}
export function renderPrintPdf(kind:PrintKind,format:PrintFormat,value:unknown,logo?:PrintLogo) {
  return renderA4Html(renderPrintHtml(kind,format,value,logo),{paper:format});
}
