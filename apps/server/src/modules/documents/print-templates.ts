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
export function templateHtml(kind:TemplateKind,format:PrintFormat){
  const template=printTemplates.find(t=>t.kind===kind);
  if(!template||!(template.formats as readonly string[]).includes(format))throw Error('Unsupported template format');
  const line={sku:'MAU-001',name:'Sản phẩm minh họa',unit:'Chai',quantity:'2',unitPrice:'100000',discount:'0',amount:'200000',before:'3',delta:'-1'};
  let html:string;
  if(kind==='RECEIPT')html=renderReceiptHtml({templateVersion:'receipt-v1',storeBrand:genericBrand,code:'MAU-NHAP',supplier:'Nhà cung cấp mẫu',note:'Dữ liệu minh họa',completedAt:'2026-12-01T02:00:00Z',totalMinor:'200000',lines:[{sku:line.sku,name:line.name,quantity:2,unitPriceMinor:'100000',lineTotalMinor:'200000',unitName:'Chai'}]});
  else if(kind==='PURCHASE_RETURN')html=renderPurchaseReturnHtml({templateVersion:'purchase-return-v1',storeBrand:genericBrand,code:'MAU-TRA-NHAP',receiptCode:'MAU-NHAP',supplier:'Nhà cung cấp mẫu',note:'Dữ liệu minh họa',completedAt:'2026-12-01T02:00:00Z',totalMinor:'200000',lines:[{sku:line.sku,name:line.name,quantity:2,unitName:'Chai',netMinor:'200000'}]},true);
  else html=renderPrintHtml(kind as PrintKind,format,{schemaVersion:1,code:'MAU-'+kind,at:date,actor:'Nhân viên mẫu',warehouse:'Kho mẫu',party:{name:kind==='CASH_PAYMENT'?'Người nhận mẫu':'Khách hàng mẫu'},note:'Dữ liệu minh họa; không có giao dịch.',brand:{name:genericBrand.name,phone:null,addressLine:null,provinceCode:null,wardCode:null,logoAssetId:null},lines:kind==='CASH_RECEIPT'||kind==='CASH_PAYMENT'?[]:[line],totals:kind==='STOCKTAKE'?[]:[{label:'Tổng tiền hàng',amount:'200000'},{label:'Đã trả',amount:'100000'},{label:'Còn phải trả',amount:'100000'}],bank:null});
  return html.replace('</style>','</style><p style="text-align:center;border:2px solid #333;padding:5px;font-weight:bold">Bản in thử — Không phải chứng từ</p>');
}
export function renderTemplatePdf(kind:TemplateKind,format:PrintFormat){return renderA4Html(templateHtml(kind,format),{paper:format});}