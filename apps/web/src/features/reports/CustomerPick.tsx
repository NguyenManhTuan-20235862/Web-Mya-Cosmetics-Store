import {useId,useState} from 'react';
import {FilterPopover} from '../../app/FilterPopover.js';
import {matchesReportOption,type SearchableOption} from '../../shared/report-option-search.js';

const shownMax=50;
/** Chọn một khách; chữ gõ chỉ thu hẹp danh sách, chưa chọn thì báo cáo vẫn tính tất cả khách. */
export function CustomerPick({options,value,walkIn,placeholder,onChange}:{options:readonly SearchableOption[];value:string;walkIn:boolean;placeholder:string;onChange:(id:string)=>void}) {
  const label=useId();
  const [query,setQuery]=useState('');
  const all=[{id:'',label:'Tất cả khách hàng'},...(walkIn?[{id:'walk-in',label:'Khách lẻ'}]:[]),...options];
  const matches=all.filter(o=>matchesReportOption(o,query)),chosen=value?all.find(o=>o.id===value)?.label??'Khách đã chọn':undefined;
  return <div className="report-customer"><span id={label}>Khách hàng</span>
    <FilterPopover label="Khách hàng" labelledBy={label} value={chosen} placeholder={placeholder} onOpen={()=>setQuery('')}>{close=><div className="catalog-panel">
      <input type="search" data-autofocus aria-label="Tìm khách hàng" placeholder={placeholder} value={query} maxLength={100} onChange={e=>setQuery(e.target.value)}/>
      <div className="catalog-choices report-customer-list" role="group" aria-label="Khách hàng">
        {!matches.length&&<span>Không có khách khớp.</span>}
        {matches.slice(0,shownMax).map(o=><button key={o.id} type="button" aria-pressed={o.id===value} onClick={()=>{close();onChange(o.id);}}>{o.label}</button>)}
        {matches.length>shownMax&&<span className="work-hint">Còn {matches.length-shownMax} khách. Gõ thêm để thu hẹp.</span>}
      </div>
    </div>}</FilterPopover></div>;
}
