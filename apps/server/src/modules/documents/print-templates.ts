import {renderPrintHtml,type PrintFormat,type PrintKind} from './print-pdf.js';
import {renderReceiptHtml,renderA4Html} from './receipt-pdf.js';
import {renderPurchaseReturnHtml} from './purchase-return-pdf.js';

// Fixed synthetic preview: never reads customer, warehouse, bank or document data.
export const printTemplates=[
  {kind:'POS_INVOICE',label:'Hóa đơn bán hàng',formats:['A4','K80']},
  {kind:'SALES_RETURN',label:'Phiếu trả hàng bán',formats:['A4','K80']},
  {kind:'BOOKING',label:'Phiếu đặt hàng',formats:['A4']},
  {kind:'SHIPMENT',label:'Vận đơn giao hàng',formats:['A4']},
  {kind:'RECEIPT',label:'Phiếu nhập kho',formats:['A4']},
  {kind:'PURCHASE_RETURN',label:'Phiếu trả hàng nhập',formats:['A4']},
  {kind:'STOCKTAKE',label:'Phiếu kiểm kho',formats:['A4']},
  {kind:'CASH_RECEIPT',label:'Phiếu thu',formats:['A4']},
  {kind:'CASH_PAYMENT',label:'Phiếu chi',formats:['A4']},
] as const;
export type TemplateKind=(typeof printTemplates)[number]['kind'];
const date='2026-12-01T09:00:00+07:00';
const genericBrand={name:'Mya Cosmetics Store (mẫu)',phone:null,address:null,logoAssetId:null};
 // Same captions as capture_print_snapshot (088 and later migrations); only fixed demonstration amounts.
const sampleTotals:Record<Exclude<TemplateKind,'RECEIPT'|'PURCHASE_RETURN'>,Array<[string,string]>>={
  POS_INVOICE:[['Tiền hàng trước giảm','200000'],['Giảm giá','0'],['Tổng hóa đơn','200000'],['Đã thu','100000'],
    ['Giá trị trả hàng','0'],['Cấn công nợ','0'],['Đã hoàn tiền','0'],['Còn phải thu','100000']],
  SALES_RETURN:[['Tổng trả hàng','200000'],['Cấn công nợ','0'],['Phải hoàn tiền','200000'],['Đã hoàn tiền','100000'],['Còn phải hoàn','100000']],
  BOOKING:[['Tiền hàng trước giảm','200000'],['Giảm giá','0'],['Tổng phiếu đặt','200000'],['Đã nhận cọc ròng','100000'],
    ['Cọc đã áp dụng','0'],['Còn phải trả theo phiếu đặt','100000']],
  SHIPMENT:[['Tiền hàng trước giảm','200000'],['Giảm giá','0'],['Tổng tiền hàng','200000'],['Phí giao hàng','20000'],
    ['Tổng hóa đơn','220000'],['Cọc ban đầu','0'],['Đã áp dụng cọc','0'],['Đã thu trước','0'],['Hoàn thu trước khi hủy','0'],
    ['Đã xác nhận COD','0'],['Giảm COD do chuyển hoàn cũ','0'],['Giá trị trả hàng','0'],['Cấn công nợ COD','0'],
    ['Đã hoàn tiền','0'],['Còn phải hoàn','0'],['Còn phải thu (COD)','220000'],['Nợ hãng còn phải thu','0']],
  STOCKTAKE:[],
  CASH_RECEIPT:[['Số tiền','200000']],
  CASH_PAYMENT:[['Số tiền','200000']],
};
export function templateHtml(kind:TemplateKind,format:PrintFormat){
  const template=printTemplates.find(t=>t.kind===kind);
  if(!template||!(template.formats as readonly string[]).includes(format))throw Error('Unsupported template format');
  const line={sku:'MAU-001',name:'Sản phẩm minh họa',unit:'Chai',quantity:'2',unitPrice:'100000',discount:'0',amount:'200000',before:'3',delta:'-1'};
  let html:string;
  if(kind==='RECEIPT')html=renderReceiptHtml({templateVersion:'receipt-v1',storeBrand:genericBrand,code:'MAU-NHAP',supplier:'Nhà cung cấp mẫu',note:'Dữ liệu minh họa',completedAt:'2026-12-01T02:00:00Z',totalMinor:'200000',lines:[{sku:line.sku,name:line.name,quantity:2,unitPriceMinor:'100000',lineTotalMinor:'200000',unitName:'Chai'}]});
  else if(kind==='PURCHASE_RETURN')html=renderPurchaseReturnHtml({templateVersion:'purchase-return-v1',storeBrand:genericBrand,code:'MAU-TRA-NHAP',receiptCode:'MAU-NHAP',supplier:'Nhà cung cấp mẫu',note:'Dữ liệu minh họa',completedAt:'2026-12-01T02:00:00Z',totalMinor:'200000',lines:[{sku:line.sku,name:line.name,quantity:2,unitName:'Chai',netMinor:'200000'}]},true);
  else html=renderPrintHtml(kind as PrintKind,format,{schemaVersion:1,code:'MAU-'+kind,at:date,actor:'Nhân viên mẫu',warehouse:'Kho mẫu',party:kind==='STOCKTAKE'?null:{name:kind==='CASH_PAYMENT'||kind==='SHIPMENT'?'Người nhận mẫu':kind==='CASH_RECEIPT'?'Người nộp mẫu':'Khách hàng mẫu'},note:'Dữ liệu minh họa; không có giao dịch.'+(kind==='CASH_RECEIPT'||kind==='CASH_PAYMENT'?' · Quỹ: Quỹ mẫu':''),brand:{name:genericBrand.name,phone:null,addressLine:null,provinceCode:null,wardCode:null,logoAssetId:null},lines:kind==='CASH_RECEIPT'||kind==='CASH_PAYMENT'?[]:[line],totals:sampleTotals[kind].map(([label,amount])=>({label,amount})),bank:null});
  return html.replace('</style>','</style><p style="text-align:center;border:2px solid #333;padding:5px;font-weight:bold">Bản in thử — Không phải chứng từ</p>');
}
export function renderTemplatePdf(kind:TemplateKind,format:PrintFormat){return renderA4Html(templateHtml(kind,format),{paper:format});}