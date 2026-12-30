import {useState} from 'react';
import {Link} from 'react-router';
import type {components} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {dayLabel,reportAmount,reportValue,shortLabel} from './report-format.js';

type Page=components['schemas']['ReportSamplePage'];
type Filters=components['schemas']['ReportSampleInput'];
type Row=Page['rows'][number];
const stamp=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const stampText=(at:string)=>{const part=Object.fromEntries(stamp.formatToParts(new Date(at)).map(p=>[p.type,p.value]));return `${part.day}/${part.month}/${part.year} ${part.hour}:${part.minute}`;};
const vnDay=(at:string)=>new Date(Date.parse(at)+7*3_600_000).toISOString().slice(0,10);

/** Tên hai cột đầu và cột thời điểm theo từng báo cáo; null là mọi dòng cùng một thời điểm nên ghi một lần ở đầu. */
function rowHeads({report,groupBy}:Filters):{code:string;label:string;at:string|null}{
  const stock=report==='GOODS_STOCK_VALUE'||report==='GOODS_STOCK_MOVEMENT';
  if(report==='ENGINE_SAMPLE')return {code:'Mã',label:'Diễn giải',at:'Thời gian'};
  if(report==='GOODS_STOCK_DETAIL')return {code:'Mã chứng từ',label:'Hàng hóa',at:'Thời gian'};
  if((report==='GOODS_SALES'||report==='GOODS_PROFIT')&&groupBy==='GROUP')return {code:'Mã',label:'Nhóm hàng',at:'Gần nhất'};
  if(report.startsWith('GOODS_')||report.endsWith('_GOODS')&&report!=='DAILY_GOODS')return {code:'Mã hàng',label:'Tên hàng',at:stock?null:'Gần nhất'};
  if(report.startsWith('CUSTOMER_'))return {code:'Mã khách',label:'Khách hàng',at:'Gần nhất'};
  if(report.startsWith('SUPPLIER_'))return {code:'Mã NCC',label:'Nhà cung cấp',at:'Gần nhất'};
  if(report.startsWith('EMPLOYEE_')||report==='SALES_EMPLOYEES')return {code:'Mã nhân viên',label:'Nhân viên',at:'Gần nhất'};
  return {code:'Mã chứng từ',label:'Loại chứng từ',at:'Thời gian'};
}
const sourceId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
/** Mã trống hiện "—"; chứng từ thiếu mã chỉ hiện đoạn đầu của ID nguồn, ID đủ nằm ở chú thích và tệp xuất. */
const rowCode=(code:string)=>!code?'—':sourceId.test(code)?<span title={code}>Thiếu mã ({code.slice(0,8)})</span>:code;
/** Ghi chú làm đổi cách đọc số: luôn hiện. Các ghi chú còn lại là cách tính, để gập. */
const isWarning=(note:string)=>note.includes('đơn giao chưa lấy hàng')||note.includes('do tài khoản này');
export const amountLabel=(data:Page)=>data.projection?.amountLabel??(data.filters.report==='DAILY_CASH'?'Thu chi ngoài quỹ (VND)':data.filters.report==='ENGINE_SAMPLE'?'Giá trị mẫu':'Doanh thu (VND)');

export function periodText({from,to,fromTime,untilTime}:Filters){
  const days=from===to?'Ngày '+dayLabel(from):'Từ ngày '+dayLabel(from)+' đến ngày '+dayLabel(to);
  return days+(fromTime?', '+fromTime+' đến trước '+untilTime:'');
}

const cashLine=/^Thu (-?\d+) ₫ · Chi (-?\d+) ₫ · Chênh lệch ngoài quỹ -?\d+ ₫ · Chuyển nội bộ (-?\d+) ₫ · Biến động quỹ (-?\d+) ₫$/u;
/** Tổng kết thu chi theo từng quỹ. Câu máy chủ trả khác dạng quen thuộc thì trả undefined để hiện nguyên văn. */
function cashSummary(data:Page){
  if(data.filters.report!=='DAILY_CASH')return undefined;
  const rows=(data.projection?.stats??[]).map(x=>{const m=cashLine.exec(x.value);return m&&{label:x.label,cells:m.slice(1,5)};});
  return rows.length&&rows.every(x=>x!==null)?rows:undefined;
}

export function ReportSheet({data,title,applied,sourceLink,finding}:{data:Page;title:string;applied:readonly (readonly [string,string])[];sourceLink:(row:Row)=>string|undefined;finding:boolean}) {
  const [closed,setClosed]=useState<ReadonlySet<string>>(new Set());
  const heads=rowHeads(data.filters),money=data.projection?.money!==false,columns=data.projection?.columns??[];
  const warnings=data.projection?.notes.filter(isWarning)??[],method=data.projection?.notes.filter(note=>!isWarning(note))??[];
  const cutoff=heads.at===null?data.rows[0]?.at:undefined,lead=heads.at?3:2;
  const cash=cashSummary(data),stats=cash?[]:data.projection?.stats??[];
  const totals=new Map(stats.map(x=>[x.label,x.value]));
  const inTable=new Set([...(money?[amountLabel(data)]:[]),...columns.map(c=>c.label)]);
  const extra=stats.filter(x=>!inTable.has(x.label));
  // Báo cáo theo chứng từ nhiều ngày: mỗi ngày một dòng cộng cả ngày, kể cả khi chứng từ nằm sang trang sau.
  const perDay=new Map(data.series.map(p=>[p.day,p.amountVnd]));
  const byDay=money&&heads.at==='Thời gian'&&data.series.length>0&&data.filters.from!==data.filters.to&&!finding;
  const groups=byDay?[...new Set(data.rows.map(r=>vnDay(r.at)))].map(day=>({day,rows:data.rows.filter(r=>vnDay(r.at)===day)})):[{day:'',rows:data.rows}];
  const toggle=(day:string)=>setClosed(old=>{const next=new Set(old);if(!next.delete(day))next.add(day);return next;});
  const line=(row:Row)=>{
    const to=sourceLink(row);
    return <tr key={row.id}><th scope="row" className="work-code">{to?<Link className="report-link" to={to}>{rowCode(row.code)}</Link>:rowCode(row.code)}</th>
      {heads.at&&<td className="work-code" data-label={heads.at}>{stampText(row.at)}</td>}
      <td className="work-text" data-label={heads.label}>{row.label}</td>
      {money&&<td className="numeric" data-label={shortLabel(amountLabel(data))}>{reportAmount(row.amountVnd)}</td>}
      {columns.map((col,i)=><td key={col.label} className={col.money||col.numeric?'numeric':(row.values?.[i]?.length??0)>18?'report-long':'report-short'} data-label={shortLabel(col.label)}>
        {col.money?reportAmount(row.values?.[i]??null):col.numeric?reportValue(col.label,row.values?.[i]??null):row.values?.[i]??'N/A'}</td>)}</tr>;
  };
  return <article className="report-sheet" aria-label={title}>
    <p className="report-made">Ngày lập: {stampText(data.asOf)}</p>
    <header>
      <h2>{title}</h2>
      <p>{periodText(data.filters)}</p>
      <p>Cửa hàng: {data.storeName}</p>
      {data.filters.expectedFrom&&<p>Dự kiến giao: {dayLabel(data.filters.expectedFrom)} đến {dayLabel(data.filters.expectedTo??data.filters.expectedFrom)}</p>}
      {data.filters.sku&&<p>Hàng hóa: {data.filters.sku}</p>}
      {applied.map(([name,value])=><p key={name}>{name}: {value}</p>)}
      {cutoff&&<p>Tồn tính đến {stampText(cutoff)}</p>}
    </header>
    {warnings.map(note=><p className="report-warning" key={note}>{note}</p>)}
    {cash&&<section aria-label="Tổng kết thu chi"><h3>Tổng kết thu chi</h3>
      <table className="work-table report-table" data-cards="">
        <thead><tr><th scope="col">Quỹ</th>{['Thu','Chi','Chuyển nội bộ','Biến động quỹ'].map(x=><th key={x} scope="col" className="numeric">{x}</th>)}</tr>
          <tr className="work-total"><td>Tổng</td>{cash[0]!.cells.map((v,i)=><td key={i} className="numeric" data-label={['Thu','Chi','Chuyển nội bộ','Biến động quỹ'][i]}>{reportAmount(v)}</td>)}</tr></thead>
        <tbody>{cash.slice(1).map(x=><tr key={x.label}><th scope="row" className="work-text">{x.label}</th>{x.cells.map((v,i)=><td key={i} className="numeric" data-label={['Thu','Chi','Chuyển nội bộ','Biến động quỹ'][i]}>{reportAmount(v)}</td>)}</tr>)}</tbody>
      </table><h3>Chi tiết phiếu</h3></section>}
    <table className="work-table report-table" data-cards="">
      <caption className="sr-only">{title}</caption>
      <thead><tr><th scope="col">{heads.code}</th>{heads.at&&<th scope="col">{heads.at}</th>}<th scope="col">{heads.label}</th>
        {money&&<th scope="col" className="numeric">{shortLabel(amountLabel(data))}</th>}
        {columns.map(col=><th key={col.label} scope="col" className={col.money||col.numeric?'numeric':undefined}>{shortLabel(col.label)}</th>)}</tr>
        {data.count>0&&<tr className="work-total"><td colSpan={lead}>{finding?'Tổng cả báo cáo':'Tổng'}: {data.count.toLocaleString('vi-VN')} dòng</td>
          {money&&<td className="numeric" data-label={shortLabel(amountLabel(data))}>{reportAmount(data.totalVnd)}</td>}
          {columns.map(col=>{const value=totals.get(col.label);return <td key={col.label} className="numeric" data-label={shortLabel(col.label)}>{value===undefined?null:reportValue(col.label,value)}</td>;})}</tr>}</thead>
      {groups.map(({day,rows})=><tbody key={day}>
        {day&&<tr className="report-day"><th scope="rowgroup" colSpan={lead}><button type="button" aria-expanded={!closed.has(day)} onClick={()=>toggle(day)}>
          <ListToolbarIcon name={closed.has(day)?'chevronRight':'chevron'}/>{dayLabel(day)}</button></th>
          <td className="numeric" data-label={shortLabel(amountLabel(data))+' cả ngày'}>{reportAmount(perDay.get(day)??null)}</td>{columns.length>0&&<td colSpan={columns.length}/>}</tr>}
        {!closed.has(day)&&rows.map(line)}
      </tbody>)}
    </table>
    {!data.rows.length&&<p className="work-state" role="status">{data.count?'Không có dòng khớp nội dung tìm.':'Không có dữ liệu trong kỳ.'}</p>}
    {extra.length>0&&<dl className="work-facts report-extra" aria-label="Số liệu tổng hợp">{extra.map(x=><div key={x.label}><dt>{shortLabel(x.label)}</dt><dd>{reportValue(x.label,x.value)}</dd></div>)}</dl>}
    {method.length>0&&<details className="work-fold"><summary>Cách tính</summary><div>{method.map(note=><p className="work-hint" key={note}>{note}</p>)}</div></details>}
  </article>;
}
