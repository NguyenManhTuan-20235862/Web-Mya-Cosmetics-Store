
import type {z} from 'zod';
import {renderTableExport} from '../common-export/table-export.js';
import {escapeReceiptText,printMoney,printTime,renderA4Html} from '../documents/receipt-pdf.js';
import {Problem} from '../../platform/problem.js';
import {exportInput,reportMaxRows} from './contract.js';
import type {ReportSnapshot} from './snapshots.js';

const e=escapeReceiptText;
const money=(value:string|null)=>value===null?'N/A':(/^-0*\.0*[1-9]/u.test(value)?'-':'')+printMoney(value)+' ₫';
// Costs, profits and summary values carry their unit in the label; files keep the exact number.
const display=(label:string,value:string|null)=>label.endsWith('(VND)')&&value!=='N/A'?money(value):label.endsWith('(%)')?value?.replace('.',',')??'N/A':value??'N/A';
const timestamp=(value:string)=>new Date(Date.parse(value)+7*3_600_000).toISOString().slice(0,16).replaceAll('-','').replace('T','-').replace(':','');

const reportLabels:Record<ReportSnapshot['filters']['report'],string>={ENGINE_SAMPLE:'Báo cáo thử',DAILY_SALES:'Cuối ngày · Bán hàng',DAILY_GOODS:'Cuối ngày · Hàng hóa',DAILY_CASH:'Cuối ngày · Thu chi',SALES_TIME:'Bán hàng – Thời gian',SALES_GROSS_PROFIT:'Bán hàng – Lợi nhuận gộp',SALES_RETURNS:'Bán hàng – Trả hàng',BOOKING_GOODS:'Đặt hàng · Hàng hóa',CUSTOMER_SALES:'Khách hàng · Bán hàng',CUSTOMER_PROFIT:'Khách hàng · Lợi nhuận',CUSTOMER_DEBT:'Khách hàng · Công nợ',CUSTOMER_GOODS:'Khách hàng · Hàng bán theo khách',SUPPLIER_PURCHASES:'Nhà cung cấp · Nhập hàng',SUPPLIER_DEBT:'Nhà cung cấp · Công nợ',SUPPLIER_GOODS:'Nhà cung cấp · Hàng nhập theo NCC',EMPLOYEE_SALES:'Nhân viên · Bán hàng',EMPLOYEE_PROFIT:'Nhân viên · Lợi nhuận',EMPLOYEE_GOODS:'Nhân viên · Hàng bán theo người bán',GOODS_SALES:'Hàng hóa – Bán hàng',SALES_DISCOUNTS:'Bán hàng · Giảm giá hóa đơn',SALES_EMPLOYEES:'Bán hàng · Nhân viên',GOODS_PROFIT:'Hàng hóa · Lợi nhuận',GOODS_STOCK_VALUE:'Hàng hóa · Giá trị kho',GOODS_STOCK_MOVEMENT:'Hàng hóa · Xuất nhập tồn',GOODS_STOCK_DETAIL:'Hàng hóa · Xuất nhập tồn chi tiết'};
const amountColumn=(s:ReportSnapshot)=>s.projection?.amountLabel??(s.filters.report==='ENGINE_SAMPLE'?'Giá trị mẫu (VND)':s.filters.report==='DAILY_CASH'?'Thu chi ngoài quỹ (VND)':'Doanh thu (VND)');
const saleMethods={POS:'Tại quầy',DELIVERY:'Giao hàng'},paymentMethods={CASH:'Tiền mặt',BANK:'Ngân hàng'};
const groupings={SKU:'SKU / đơn vị bán',PRODUCT:'Hàng hóa',GROUP:'Nhóm hàng'};
function filterDetails({filters:f,filterNames}:ReportSnapshot){
  const names=(ids:(string|undefined)[])=>ids.filter(id=>id!==undefined).map(id=>filterNames?.[id]??'Không rõ tên ('+id.slice(0,8)+')').join(', ');
  return [
    ['Khách hàng',f.customerWalkIn?'Khách lẻ':names([f.customerId])],['Người bán',names(f.sellerIds??[f.sellerId])],['Người lập',names(f.creatorIds??[f.creatorId])],
    ['Phương thức bán',f.saleMethod&&saleMethods[f.saleMethod]],['Phương thức thanh toán',f.paymentMethod&&paymentMethods[f.paymentMethod]],
    ['Nhà cung cấp',names(f.supplierIds??[])],['Trạng thái đặt',f.bookingStatuses?.map(x=>({DRAFT:'Phiếu tạm',OPEN:'Đang mở',COMPLETED:'Đã lập hóa đơn',FINISHED:'Đã kết thúc'})[x]).join(', ')],
    ['Dự kiến giao',f.expectedFrom&&f.expectedTo&&f.expectedFrom+' – '+f.expectedTo],['Nhóm hàng',names(f.categoryIds??[])],['Gộp theo',f.groupBy&&groupings[f.groupBy]],
  ].filter((x):x is [string,string]=>Boolean(x[1]));
}
const valueColumns=(s:ReportSnapshot)=>s.projection?.columns??[];
const hasMoney=(s:ReportSnapshot)=>s.projection?.money!==false;

export function reportHtml(s:ReportSnapshot) {
  const {from,to,fromTime,untilTime}=s.filters;
  const period=from+' – '+to+(fromTime?' · '+fromTime+' đến trước '+untilTime:'');
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><style>
    body{font:12px 'Noto Sans',Arial,sans-serif;color:#24272b}table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #999;padding:5px;text-align:left;overflow-wrap:anywhere}
    thead{display:table-header-group}tr{break-inside:avoid}
    </style><h1>${e(s.storeName)} · ${e(reportLabels[s.filters.report])}</h1><p>${s.coverage==='SYNTHETIC'?'Dữ liệu giả lập':'Chứng từ đã ghi nhận'} · ${e(period)}${s.filters.sku?' · SKU: '+e(s.filters.sku):''} · Lập lúc ${e(printTime(s.asOf))} (giờ VN)</p>
    ${filterDetails(s).map(([k,v])=>'<p>'+e(k)+': '+e(v)+'</p>').join('')}<table><thead><tr><th>Mã</th><th>Diễn giải</th><th>Thời điểm</th>${hasMoney(s)?'<th>'+e(amountColumn(s))+'</th>':''}${valueColumns(s).map(c=>'<th>'+e(c.label)+'</th>').join('')}</tr></thead>
    <tbody>${s.rows.map(row=>'<tr><td>'+e(row.code)+'</td><td>'+e(row.label)+'</td><td>'+e(printTime(row.at))+'</td>'+(hasMoney(s)?'<td>'+e(money(row.amountVnd))+'</td>':'')+
      valueColumns(s).map((c,i)=>'<td>'+e(c.money?money(row.values?.[i]??null):display(c.label,row.values?.[i]??null))+'</td>').join('')+'</tr>').join('')}</tbody></table>
    <p>${s.rows.length} dòng${hasMoney(s)?' · Tổng cả kỳ: <strong>'+e(money(s.totalVnd))+'</strong>':''}</p>
    ${(s.projection?.stats??[]).map(x=>'<p>'+e(x.label)+': '+e(display(x.label,x.value))+'</p>').join('')}
    ${(s.projection?.notes??[]).map(note=>'<p>'+e(note)+'</p>').join('')}</html>`;
}

export async function renderReportOutput(s:ReportSnapshot,{format,orientation}:z.infer<typeof exportInput>){
  if(s.rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc báo cáo.');
  const pdf=format==='pdf'||format==='print';
  const name=(s.coverage==='SYNTHETIC'?'BaoCaoMau_ChiTiet_':(s.filters.report.startsWith('DAILY_')?'BaoCaoCuoiNgay_':'BaoCao_')+s.filters.report+'_')+timestamp(s.asOf)+'.'+(pdf?'pdf':format);
  if(pdf){
    if(s.rows.length>1000)throw new Problem(422,'REPORT_PDF_TOO_LARGE','PDF tối đa 1.000 dòng. Thu hẹp kỳ hoặc tải Excel.');
    return {body:await renderA4Html(reportHtml(s),{landscape:orientation==='landscape',pageNumbers:true}),type:'application/pdf',name};
  }
  const cell=(value:string|null)=>value===null?'N/A':value;
  const extra=valueColumns(s), monetary=hasMoney(s);
  const data=await renderTableExport(format,['Mã','Diễn giải','Thời điểm (giờ VN)',...(monetary?[amountColumn(s)]:[]),...extra.map(c=>c.label)],[
    ...s.rows.map(r=>[r.code,r.label,new Date(r.at),...(monetary?[cell(r.amountVnd)]:[]),
      ...extra.map((col,i)=>(col.money||col.numeric)?cell(r.values?.[i]??null):r.values?.[i]??'N/A')]),
    ['Tổng',s.rows.length+' dòng',null,...(monetary?[cell(s.totalVnd)]:[])],
    ['Cửa hàng',s.storeName],['Báo cáo',reportLabels[s.filters.report]],
    [s.coverage==='SYNTHETIC'?'Dữ liệu giả lập':'Chứng từ đã ghi nhận',s.filters.from+' – '+s.filters.to+(s.filters.fromTime?' · '+s.filters.fromTime+'–'+s.filters.untilTime:''),new Date(s.asOf)],
    ...(s.filters.sku?[['SKU lọc',s.filters.sku]]:[]),...filterDetails(s),
    ...(s.projection?.stats??[]).map(x=>[x.label,x.value]),
    ...(s.projection?.notes??[]).map(note=>['Ghi chú',note]),
  ],'Báo cáo',{numericCsv:true,decimalAmountColumns:[...(monetary?[3]:[]),...extra.flatMap((c,i)=>(c.money||c.numeric)?[3+Number(monetary)+i]:[])]});
  return {...data,name};
}
