import '../attributes/goods-settings.css';
import './audit-history.css';
import {useState,Fragment} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {SettingsSidebar} from '../attributes/SettingsSidebar.js';
import {CheckList} from '../../app/CheckList.js';
import {ListPagination} from '../../app/ListPagination.js';
import {actionLabel,featureLabel,fieldLabel,valueText} from './audit-labels.js';
export const auditHistoryPath='/settings/audit';
const labels={actor:'Nhân viên',feature:'Tính năng',time:'Thời gian',detail:'Chi tiết',action:'Thao tác',ip:'Địa chỉ IP'} as const;
type Column=keyof typeof labels;
const defaults:Column[]=['actor','feature','time','detail'];
const date=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const vnToday=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const shift=(d:string,days:number)=>new Date(Date.parse(d+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const initial=()=>({q:'',from:vnToday(),to:vnToday(),actor:[] as string[],feature:[] as string[],action:[] as string[]});
const isRecord=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value);
function changes(row:Record<string,unknown>){
 const {before,after,...rest}=row,shown:[string,string][]=[];
 if(isRecord(before)||isRecord(after)){
  const old=isRecord(before)?before:{},next=isRecord(after)?after:{};
  for(const key of new Set([...Object.keys(old),...Object.keys(next)]))shown.push([fieldLabel(key),valueText(old[key],key)+' → '+valueText(next[key],key)]);
 }else if('before' in row||'after' in row)shown.push(['Nội dung',valueText(before,'before')+' → '+valueText(after,'after')]);
 for(const [key,value] of Object.entries(rest))shown.push([fieldLabel(key),valueText(value,key)]);
 return shown;
}
function detail(value:unknown){
 const groups=(Array.isArray(value)?value:[value]).map(item=>changes(isRecord(item)?item:{value:item})).filter(rows=>rows.length);
 if(!groups.length)return <p>Không có nội dung chi tiết.</p>;
 return <>{groups.map((rows,i)=><dl key={i} style={{overflowWrap:'anywhere'}}>{rows.map(([label,text],n)=><Fragment key={n}><dt>{label}</dt><dd>{text}</dd></Fragment>)}</dl>)}</>;
}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu;
/** Mã hoặc tên đọc được của bản ghi; UUID chỉ hiện khi mở chi tiết để đối chiếu. */
function reference(row:{entityId:string;details:unknown}){
 const found=(Array.isArray(row.details)?row.details:[row.details]).filter(isRecord).flatMap(d=>[d,d.after,d.before].filter(isRecord));
 for(const key of ['code','sku','receiptCode','invoiceCode','name','displayName'])for(const item of found){const text=item[key];if(typeof text==='string'&&text&&!uuid.test(text)&&!text.includes('[Ẩn]'))return text;}
 return uuid.test(row.entityId)?'':row.entityId;
}
export function AuditHistory({accountId}:{accountId:string}){
 const cache=useQueryClient(),[draft,setDraft]=useState(initial),[filter,setFilter]=useState(initial),[page,setPage]=useState(1),
 [size,setSize]=useState<10|20|50|100>(20),[opened,open]=useState<string>(),[filtersOpen,setFiltersOpen]=useState(false),[preset,setPreset]=useState('today');
 const prefs=useQuery({queryKey:['audit-columns',accountId],queryFn:async()=>{const r=await api.GET('/api/v1/settings/audit/columns');if(!r.data)throw Error(r.error?.detail??'Không tải được cột.');return r.data;}});
 const save=useMutation({mutationFn:async(columns:Column[])=>{const r=await api.PATCH('/api/v1/settings/audit/columns',{body:{columns}});if(!r.data)throw Error(r.error?.detail??'Không lưu được cột.');return r.data;},onSuccess:r=>cache.setQueryData(['audit-columns',accountId],r)});
 const columns=prefs.data?.columns??defaults;
 const result=useQuery({queryKey:['audit-history',accountId,filter,page,size],retry:false,queryFn:async({signal})=>{
   const query={page,pageSize:size,...(filter.q&&{q:filter.q}),...(filter.from&&{from:filter.from}),...(filter.to&&{to:filter.to}),...(filter.actor.length&&{actor:filter.actor}),...(filter.feature.length&&{feature:filter.feature}),...(filter.action.length&&{action:filter.action})};
   const r=await api.GET('/api/v1/settings/audit',{signal,params:{query}});if(!r.data)throw Error(r.error?.detail??'Không tải được lịch sử.');return r.data;
 }});
 // Giữ danh mục lọc của lần tải gần nhất để ô chọn không trống khi đang tải trang mới.
 const [choices,setChoices]=useState(result.data);
 if(result.data&&result.data!==choices)setChoices(result.data);
 function pickPreset(next:string){setPreset(next);const today=vnToday(),first=today.slice(0,7)+'-01',prev=shift(first,-1);
  const bounds=next==='today'?[today,today]:next==='yesterday'?[shift(today,-1),shift(today,-1)]:next==='week'?[shift(today,-6),today]:next==='month'?[first,today]:next==='previous'?[prev.slice(0,7)+'-01',prev]:next==='all'?['','']:[draft.from,draft.to];
  setDraft({...draft,from:bounds[0]!,to:bounds[1]!});
 }
 function apply(next:typeof draft){setFilter(next);setPage(1);open(undefined);}
 return <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập dữ liệu"/><article className="audit-history" aria-labelledby="audit-title">
 <header className="page-heading"><p>Thiết lập / Dữ liệu</p><h1 id="audit-title">Lịch sử thao tác</h1></header>
 <p className="work-hint">Nhật ký chỉ để xem, dữ liệu nhạy cảm đã được ẩn. Thao tác cũ chưa lưu tên người làm thì ghi tên hiện tại của tài khoản.</p>
 <div className="audit-tools"><button className="button secondary" type="button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>{filtersOpen?'Đóng':'Lọc'}</button>
 <button className="button secondary" type="button" onClick={()=>void result.refetch()}>Tải lại</button>
 <details className="audit-columns"><summary className="button secondary">Tùy chỉnh cột</summary>{(Object.keys(labels) as Column[]).map(key=><label key={key} className="work-choice"><input type="checkbox" checked={columns.includes(key)} disabled={prefs.isPending||save.isPending||(columns.includes(key)&&columns.length===1)} onChange={()=>save.mutate(columns.includes(key)?columns.filter(x=>x!==key):[...columns,key])}/>{labels[key]}</label>)}{save.error&&<p role="alert">{save.error.message}</p>}</details></div>
 {filtersOpen&&<form className="work-form audit-filters" onSubmit={e=>{e.preventDefault();apply(draft);}}>
 <label className="field">Tìm kiếm<input value={draft.q} maxLength={100} onChange={e=>setDraft({...draft,q:e.target.value})}/></label>
 <label className="field">Thời gian<select value={preset} onChange={e=>pickPreset(e.target.value)}><option value="today">Hôm nay</option><option value="yesterday">Hôm qua</option><option value="week">7 ngày qua</option><option value="month">Tháng này</option><option value="previous">Tháng trước</option><option value="all">Toàn thời gian</option><option value="custom">Tùy chỉnh</option></select></label>
 {preset==='custom'&&<><label className="field">Từ ngày<input type="date" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label><label className="field">Đến ngày<input type="date" value={draft.to} min={draft.from||undefined} onChange={e=>setDraft({...draft,to:e.target.value})}/></label></>}
 <CheckList label="Nhân viên" value={draft.actor} onChange={actor=>setDraft({...draft,actor})} options={(choices?.actors??[]).map(a=>({id:a.id,label:a.name+(a.active?'':' (Đã ngừng)')}))}/>
 <CheckList label="Tính năng" value={draft.feature} onChange={feature=>setDraft({...draft,feature})} options={[...new Set(choices?.actions.map(a=>a.feature))].map(f=>({id:f,label:featureLabel(f)}))}/>
 <CheckList label="Thao tác" value={draft.action} onChange={action=>setDraft({...draft,action})} options={(choices?.actions??[]).map(a=>({id:a.action,label:actionLabel(a.action)}))}/>
 <div className="work-filter-actions"><button className="button" disabled={!!draft.from&&!!draft.to&&draft.from>draft.to}>Áp dụng</button><button className="button secondary" type="button" onClick={()=>{const fresh=initial();setDraft(fresh);setPreset('today');apply(fresh);}}>Đặt lại</button></div></form>}
 {result.isPending&&<p role="status">Đang tải lịch sử.</p>}{result.error&&<p role="alert">{result.error.message}</p>}
 {result.data&&<>
 <div className="work-inset" role="region" aria-label="Bảng lịch sử thao tác" tabIndex={0}><table className="work-table" data-cards><thead><tr>{columns.map(c=><th key={c}>{labels[c]}</th>)}</tr></thead><tbody>{result.data.items.map(r=>{
 const cells:Record<Column,string>={actor:r.actor+(r.actorSnapshot?'':' (Tên hiện tại)'),feature:featureLabel(r.feature),time:date.format(new Date(r.at)),detail:[!columns.includes('action')&&actionLabel(r.action),reference(r)].filter(Boolean).join(' · ')||'—',action:actionLabel(r.action),ip:r.ipAddress??'Chưa ghi nhận'};
 return <Fragment key={r.id}><tr data-open={opened===r.id||undefined}>{columns.map((c,i)=><td key={c} data-label={i===0?undefined:labels[c]}>{i===0?<button className="work-row-button" type="button" aria-expanded={opened===r.id} onClick={()=>open(opened===r.id?undefined:r.id)}>{cells[c]}</button>:cells[c]}</td>)}</tr>{opened===r.id&&<tr><td colSpan={columns.length} className="work-detail-cell"><div className="work-detail"><h2>{actionLabel(r.action)}</h2>{detail(r.details)}<p className="work-hint">Mã bản ghi: {r.entityId}</p></div></td></tr>}</Fragment>;})}</tbody></table></div>
 {!result.data.items.length&&<p>Không có thao tác khớp bộ lọc.</p>}<ListPagination label="Phân trang lịch sử thao tác" itemLabel="thao tác" page={page} pageSize={size} pageSizes={[10,20,50,100]} total={result.data.total}
   pageCount={Math.max(1,Math.ceil(result.data.total/size))} onPage={next=>{setPage(next);open(undefined);}} onPageSize={next=>{setSize(next as typeof size);setPage(1);open(undefined);}}/></>}
 </article></div>;
}
