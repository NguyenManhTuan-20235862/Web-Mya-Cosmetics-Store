import {useState,Fragment} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {SettingsSidebar} from '../attributes/SettingsSidebar.js';
export const auditHistoryPath='/settings/audit';
const labels={actor:'Nhân viên',feature:'Tính năng',time:'Thời gian',detail:'Chi tiết',action:'Thao tác',ip:'Địa chỉ IP'} as const;
type Column=keyof typeof labels;
const defaults:Column[]=['actor','feature','time','detail'];
const features:Record<string,string>={booking:'Đặt hàng',invoice:'Hóa đơn',delivery:'Giao hàng',product:'Hàng hóa',cashbook:'Sổ quỹ',employee:'Nhân viên',staff:'Tài khoản',receipt:'Nhập hàng',purchase_return:'Trả hàng nhập',stocktake:'Kiểm kho',auth:'Xác thực',report:'Báo cáo',store_profile:'Cửa hàng'};
const date=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const vnToday=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const shift=(d:string,days:number)=>new Date(Date.parse(d+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const initial=()=>({q:'',from:vnToday(),to:vnToday(),actor:[] as string[],feature:[] as string[],action:[] as string[]});
const values=(e:React.ChangeEvent<HTMLSelectElement>)=>Array.from(e.target.selectedOptions,o=>o.value);
const pretty=(value:unknown)=>typeof value==='string'?value:JSON.stringify(value);
function detail(value:unknown){
 const row=typeof value==='object'&&value!==null&&!Array.isArray(value)?value as Record<string,unknown>:{data:value};
 const fields=new Set([...Object.keys(row.before&&typeof row.before==='object'?row.before:{}),...Object.keys(row.after&&typeof row.after==='object'?row.after:{})]);
 if(fields.size){const before=row.before as Record<string,unknown>|undefined,after=row.after as Record<string,unknown>|undefined;
  return <><dl>{[...fields].map(key=><Fragment key={key}><dt>{key}</dt><dd>{pretty(before?.[key])??'—'} → {pretty(after?.[key])??'—'}</dd></Fragment>)}</dl>
  <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(Object.fromEntries(Object.entries(row).filter(([k])=>k!=='before'&&k!=='after')),null,2)}</pre></>;}
 return <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(row,null,2)}</pre>;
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
 function pickPreset(next:string){setPreset(next);const today=vnToday(),first=today.slice(0,7)+'-01',prev=shift(first,-1);
  const bounds=next==='today'?[today,today]:next==='yesterday'?[shift(today,-1),shift(today,-1)]:next==='week'?[shift(today,-6),today]:next==='month'?[first,today]:next==='previous'?[prev.slice(0,7)+'-01',prev]:next==='all'?['','']:[draft.from,draft.to];
  setDraft({...draft,from:bounds[0]!,to:bounds[1]!});
 }
 function apply(next:typeof draft){setFilter(next);setPage(1);open(undefined);}
 return <div className="card"><SettingsSidebar label="Thiết lập dữ liệu"/><section aria-labelledby="audit-title"><h1 id="audit-title">Lịch sử thao tác</h1>
 <p>Nhật ký chỉ đọc. Các trường nhạy cảm được ẩn; lịch sử cũ chưa có tên snapshot dùng tên hiện tại.</p>
 <button className="button secondary" type="button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>{filtersOpen?'Đóng':'Lọc'}</button>{' '}
 <button className="button secondary" onClick={()=>void result.refetch()}>Tải lại</button>
 {filtersOpen&&<form className="form-fields" onSubmit={e=>{e.preventDefault();apply(draft);}}>
 <label className="field">Tìm kiếm<input value={draft.q} maxLength={100} onChange={e=>setDraft({...draft,q:e.target.value})}/></label>
 <label className="field">Thời gian<select value={preset} onChange={e=>pickPreset(e.target.value)}><option value="today">Hôm nay</option><option value="yesterday">Hôm qua</option><option value="week">7 ngày qua</option><option value="month">Tháng này</option><option value="previous">Tháng trước</option><option value="all">Toàn thời gian</option><option value="custom">Tùy chỉnh</option></select></label>
 {preset==='custom'&&<><label className="field">Từ ngày<input type="date" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label><label className="field">Đến ngày<input type="date" value={draft.to} min={draft.from||undefined} onChange={e=>setDraft({...draft,to:e.target.value})}/></label></>}
 <label className="field">Nhân viên<select multiple value={draft.actor} onChange={e=>setDraft({...draft,actor:values(e)})}>{result.data?.actors.map(a=><option key={a.id} value={a.id}>{a.name}{a.active?'':' (Đã ngừng)'}</option>)}</select></label>
 <label className="field">Tính năng<select multiple value={draft.feature} onChange={e=>setDraft({...draft,feature:values(e)})}>{[...new Set(result.data?.actions.map(a=>a.feature))].map(f=><option key={f} value={f}>{features[f]??f}</option>)}</select></label>
 <label className="field">Thao tác<select multiple value={draft.action} onChange={e=>setDraft({...draft,action:values(e)})}>{result.data?.actions.map(a=><option key={a.action} value={a.action}>{a.action}</option>)}</select></label>
 <button className="button" disabled={!!draft.from&&!!draft.to&&draft.from>draft.to}>Áp dụng</button><button className="button secondary" type="button" onClick={()=>{const fresh=initial();setDraft(fresh);setPreset('today');apply(fresh);}}>Đặt lại</button></form>}
 <details><summary>Tùy chỉnh cột</summary>{(Object.keys(labels) as Column[]).map(key=><label key={key}><input type="checkbox" checked={columns.includes(key)} disabled={prefs.isPending||save.isPending||(columns.includes(key)&&columns.length===1)} onChange={()=>save.mutate(columns.includes(key)?columns.filter(x=>x!==key):[...columns,key])}/>{labels[key]}</label>)}{save.error&&<p role="alert">{save.error.message}</p>}</details>
 {result.isPending&&<p role="status">Đang tải lịch sử.</p>}{result.error&&<p role="alert">{result.error.message}</p>}
 {result.data&&<><p>{result.data.total} thao tác.</p><label className="field">Dòng mỗi trang<select value={size} onChange={e=>{setSize(Number(e.target.value) as typeof size);setPage(1);open(undefined);}}>{[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
 <div style={{overflowX:'auto'}}><table><thead><tr>{columns.map(c=><th key={c}>{labels[c]}</th>)}</tr></thead><tbody>{result.data.items.map(r=>{
 const cells:Record<Column,string>={actor:r.actor+(r.actorSnapshot?'':' (Tên hiện tại)'),feature:features[r.feature]??r.feature,time:date.format(new Date(r.at)),detail:r.entityId,action:r.action,ip:'Chưa ghi nhận'};
 return <Fragment key={r.id}><tr>{columns.map((c,i)=><td key={c}>{i===0?<button className="text-link" type="button" aria-expanded={opened===r.id} onClick={()=>open(opened===r.id?undefined:r.id)}>{cells[c]}</button>:cells[c]}</td>)}</tr>{opened===r.id&&<tr><td colSpan={columns.length}><p>{r.action} · {r.entityId}</p>{detail(r.details)}</td></tr>}</Fragment>;})}</tbody></table></div>
 {!result.data.items.length&&<p>Không có thao tác khớp bộ lọc.</p>}<button className="button secondary" disabled={page===1} onClick={()=>{setPage(page-1);open(undefined);}}>Trang trước</button>{' '}<button className="button secondary" disabled={page*size>=result.data.total} onClick={()=>{setPage(page+1);open(undefined);}}>Trang sau</button></>}
 </section></div>;
}
