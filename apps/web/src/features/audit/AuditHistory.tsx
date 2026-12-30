import {WorkColumns} from '../../app/WorkColumns.js';
import '../attributes/goods-settings.css';
import '../../app/filter-box.css';
import '../users/user-settings.css';
import './audit-history.css';
import {useEffect,useId,useState,Fragment} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {SettingsSidebar} from '../attributes/SettingsSidebar.js';
import {CheckList} from '../../app/CheckList.js';
import {FilterDate} from '../../app/FilterDate.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {rowClick} from '../../app/row-click.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {periodGroups,periodRange,type ReportPeriod} from '../reports/report-periods.js';
import {ListPagination} from '../../app/ListPagination.js';
import {actionLabel,featureLabel,fieldLabel,valueText} from './audit-labels.js';
import { dateTimeSecondsVn } from '../../shared/date-time.js';
export const auditHistoryPath='/settings/audit';
const labels={actor:'Nhân viên',feature:'Tính năng',time:'Thời gian',detail:'Chi tiết',action:'Thao tác',ip:'Địa chỉ IP'} as const;
type Column=keyof typeof labels;
const defaults:Column[]=['actor','feature','time','detail'];
const date=dateTimeSecondsVn;
const initial=()=>({q:'',period:'today' as ReportPeriod|'',...periodRange('today'),actor:[] as string[],feature:[] as string[],action:[] as string[]});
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
 const cache=useQueryClient(),[search,setSearch]=useState(''),[filter,setFilter]=useState(initial),[page,setPage]=useState(1),panel=useId(),
 [size,setSize]=useState<10|20|50|100>(20),[opened,open]=useState<string>(),[filtersOpen,setFiltersOpen]=useState(()=>window.matchMedia('(width >= 48rem)').matches);
 const used=[filter.period!=='today',filter.actor.length,filter.feature.length,filter.action.length].filter(Boolean).length;
 const prefs=useQuery({queryKey:['audit-columns',accountId],queryFn:async()=>{const r=await api.GET('/api/v1/settings/audit/columns');if(!r.data)throw Error(r.error?.detail??'Không tải được cột.');return r.data;}});
 const saveColumns=async(next:Column[]|null)=>{const r=await api.PATCH('/api/v1/settings/audit/columns',{body:{columns:next??defaults}});if(!r.data)throw Error(r.error?.detail??'Không lưu được cột.');cache.setQueryData(['audit-columns',accountId],r.data);};
 const columns=prefs.data?.columns??defaults;
 const result=useQuery({queryKey:['audit-history',accountId,filter,page,size],retry:false,queryFn:async({signal})=>{
   const query={page,pageSize:size,...(filter.q&&{q:filter.q}),...(filter.from&&{from:filter.from}),...(filter.to&&{to:filter.to}),...(filter.actor.length&&{actor:filter.actor}),...(filter.feature.length&&{feature:filter.feature}),...(filter.action.length&&{action:filter.action})};
   const r=await api.GET('/api/v1/settings/audit',{signal,params:{query}});if(!r.data)throw Error(r.error?.detail??'Không tải được lịch sử.');return r.data;
 }});
 // Giữ danh mục lọc của lần tải gần nhất để ô chọn không trống khi đang tải trang mới.
 const [choices,setChoices]=useState(result.data);
 if(result.data&&result.data!==choices)setChoices(result.data);
 function change(next:Partial<typeof filter>){setFilter(old=>({...old,...next}));setPage(1);open(undefined);}
 useEffect(()=>{
  const timer=window.setTimeout(()=>{if(search.trim()!==filter.q){setFilter(old=>({...old,q:search.trim()}));setPage(1);open(undefined);}},250);
  return ()=>window.clearTimeout(timer);
 },[search,filter.q]);
 return <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập dữ liệu"/><article className="audit-history filter-page" aria-labelledby="audit-title">
 <header className="page-heading"><h1 id="audit-title">Lịch sử thao tác</h1></header>
 <p className="work-hint">Nhật ký chỉ để xem, dữ liệu nhạy cảm đã được ẩn. Thao tác cũ chưa lưu tên người làm thì ghi tên hiện tại của tài khoản.</p>
 <div className="work-bar"><WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={()=>setFiltersOpen(!filtersOpen)}/>
  <WorkSearch label="Tìm thao tác" placeholder="Theo nhân viên, thao tác, mã bản ghi" value={search} onChange={setSearch} onSearch={()=>change({q:search.trim()})}/>
  <div className="work-bar-actions"><button className="button secondary list-toolbar-icon-button" type="button" aria-label="Tải lại" title="Tải lại" disabled={result.isFetching} onClick={()=>void result.refetch()}><ListToolbarIcon name="refresh"/></button>
  {prefs.data&&<WorkColumns title="Cấu hình cột lịch sử thao tác" labels={labels} available={Object.keys(labels) as Column[]} columns={columns} onSave={saveColumns}/>}</div></div>
 <div className="settings-filters audit-filters" id={panel} role="group" aria-label="Bộ lọc lịch sử thao tác" hidden={!filtersOpen}>
  <FilterDate label="Thời gian" groups={periodGroups} preset={filter.period} from={filter.from} to={filter.to} isValid={(from,to)=>(!!from||!!to)&&(!from||!to||from<=to)}
   onPreset={key=>change(key?{period:key as ReportPeriod,...periodRange(key as Exclude<ReportPeriod,'custom'>)}:{period:'',from:'',to:''})} onRange={(from,to)=>change({period:'custom',from,to})}/>
  <CheckList label="Nhân viên" value={filter.actor} onChange={actor=>change({actor})} options={(choices?.actors??[]).map(a=>({id:a.id,label:a.name+(a.active?'':' (Đã ngừng)')}))}/>
  <CheckList label="Tính năng" value={filter.feature} onChange={feature=>change({feature})} options={[...new Set(choices?.actions.map(a=>a.feature))].map(f=>({id:f,label:featureLabel(f)}))}/>
  <CheckList label="Thao tác" value={filter.action} onChange={action=>change({action})} options={(choices?.actions??[]).map(a=>({id:a.action,label:actionLabel(a.action)}))}/>
  {used>0&&<button type="button" className="text-link" onClick={()=>change({...initial(),q:filter.q})}>Xóa bộ lọc</button>}
 </div>
 {result.isPending&&<p role="status">Đang tải lịch sử.</p>}{result.error&&<WorkRetry onRetry={()=>void result.refetch()}>{result.error.message}</WorkRetry>}
 {result.data&&<>
 <div className="work-inset" role="region" aria-label="Bảng lịch sử thao tác" tabIndex={0}><table className="work-table" data-cards><thead><tr>{columns.map(c=><th key={c}>{labels[c]}</th>)}</tr></thead><tbody>{result.data.items.map(r=>{
 const cells:Record<Column,string>={actor:r.actor+(r.actorSnapshot?'':' (Tên hiện tại)'),feature:featureLabel(r.feature),time:date.format(new Date(r.at)),detail:[!columns.includes('action')&&actionLabel(r.action),reference(r)].filter(Boolean).join(' · ')||'—',action:actionLabel(r.action),ip:r.ipAddress??'—'};
 return <Fragment key={r.id}><tr data-open={opened===r.id||undefined} data-row="" onClick={rowClick(()=>open(opened===r.id?undefined:r.id))}>{columns.map((c,i)=><td key={c} data-label={i===0?undefined:labels[c]}>{i===0?<button className="work-row-button" type="button" aria-expanded={opened===r.id} onClick={()=>open(opened===r.id?undefined:r.id)}>{cells[c]}</button>:cells[c]}</td>)}</tr>{opened===r.id&&<tr><td colSpan={columns.length} className="work-detail-cell"><div className="work-detail"><h2>{actionLabel(r.action)}</h2>{detail(r.details)}<p className="work-hint">Mã bản ghi: {r.entityId}</p></div></td></tr>}</Fragment>;})}</tbody></table></div>
 {!result.data.items.length&&<p>Không có thao tác khớp bộ lọc.</p>}<ListPagination label="Phân trang lịch sử thao tác" itemLabel="thao tác" page={page} pageSize={size} pageSizes={[10,20,50,100]} total={result.data.total}
   pageCount={Math.max(1,Math.ceil(result.data.total/size))} onPage={next=>{setPage(next);open(undefined);}} onPageSize={next=>{setSize(next as typeof size);setPage(1);open(undefined);}}/></>}
 </article></div>;
}
