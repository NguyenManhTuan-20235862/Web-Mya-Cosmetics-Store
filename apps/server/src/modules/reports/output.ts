
import type {z} from 'zod';
import {renderTableExport} from '../common-export/table-export.js';
import {escapeReceiptText,printMoney,printTime,renderA4Html} from '../documents/receipt-pdf.js';
import {Problem} from '../../platform/problem.js';
import {exportInput,reportMaxRows} from './contract.js';
import type {ReportSnapshot} from './snapshots.js';

const e=escapeReceiptText;
const money=(value:string|null)=>value===null?'N/A':printMoney(value)+' ₫';
const timestamp=(value:string)=>new Date(Date.parse(value)+7*3_600_000).toISOString().slice(0,16).replaceAll('-','').replace('T','-').replace(':','');

export function reportHtml(s:ReportSnapshot) {
  const {from,to,fromTime,untilTime}=s.filters;
  const period=from+' – '+to+(fromTime?' · '+fromTime+' đến trước '+untilTime:'');
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><style>
    body{font:12px 'Noto Sans',Arial,sans-serif;color:#24272b}table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #999;padding:5px;text-align:left;overflow-wrap:anywhere}
    thead{display:table-header-group}tr{break-inside:avoid}
    </style><h1>Mya Cosmetics · Báo cáo thử</h1><p>Dữ liệu giả lập · ${e(period)} · Lập lúc ${e(printTime(s.asOf))} (giờ VN)</p>
    <table><thead><tr><th>Mã</th><th>Diễn giải</th><th>Thời điểm</th><th>Giá trị (VND)</th></tr></thead>
    <tbody>${s.rows.map(row=>'<tr><td>'+e(row.code)+'</td><td>'+e(row.label)+'</td><td>'+e(printTime(row.at))+'</td><td>'+e(money(row.amountVnd))+'</td></tr>').join('')}</tbody></table>
    <p>${s.rows.length} dòng · Tổng cả kỳ: <strong>${e(money(s.totalVnd))}</strong></p></html>`;
}

export async function renderReportOutput(s:ReportSnapshot,{format,orientation}:z.infer<typeof exportInput>){
  if(s.rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc báo cáo.');
  const pdf=format==='pdf'||format==='print';
  const name='BaoCaoMau_ChiTiet_'+timestamp(s.asOf)+'.'+(pdf?'pdf':format);
  if(pdf){
    if(s.rows.length>1000)throw new Problem(422,'REPORT_PDF_TOO_LARGE','PDF tối đa 1.000 dòng. Thu hẹp kỳ hoặc tải Excel.');
    return {body:await renderA4Html(reportHtml(s),{landscape:orientation==='landscape',pageNumbers:true}),type:'application/pdf',name};
  }
  const cell=(value:string|null)=>value===null?'N/A':format==='csv'&&value.replace('-','').length<=15?Number(value):value;
  const data=await renderTableExport(format,['Mã','Diễn giải','Thời điểm (giờ VN)','Giá trị mẫu (VND)'],[
    ...s.rows.map(r=>[r.code,r.label,new Date(r.at),cell(r.amountVnd)]),
    ['Tổng',s.rows.length+' dòng',null,cell(s.totalVnd)],
    ['Dữ liệu giả lập',s.filters.from+' – '+s.filters.to+(s.filters.fromTime?' · '+s.filters.fromTime+'–'+s.filters.untilTime:''),new Date(s.asOf),null],
  ],'Báo cáo thử',{decimalAmountColumns:[3]});
  return {...data,name};
}
