import { Fragment,useEffect,useId,useState,type KeyboardEvent } from 'react';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {rowClick} from '../../app/row-click.js';
import {WorkColumns} from '../../app/WorkColumns.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {Link,useSearchParams} from 'react-router';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { api,type components,type paths } from '@mya/api-client';
import {EmployeeStatus} from './EmployeeStatus.js';
import {EmployeeLogin} from './EmployeeLogin.js';
import {EmployeeAvatar,EmployeeEditor} from './EmployeeEditor.js';
import {usersSettingsPath} from '../users/UserSettings.js';
import '../suppliers/suppliers.css';
import '../customers/customers.css';
import './employee-directory.css';

type ListQuery=NonNullable<paths['/api/v1/employees']['get']['parameters']['query']>;
type Record=components['schemas']['EmployeeDetail'];
type Row=components['schemas']['EmployeeDirectoryPage']['items'][number];
type Key=components['schemas']['EmployeeColumns']['columns'][number];
const labels={code:'Mã nhân viên',displayName:'Họ tên',phone:'Điện thoại',username:'Tên đăng nhập',role:'Vai trò',
  status:'Trạng thái',email:'Email',gender:'Giới tính',birthDate:'Ngày sinh',address:'Địa chỉ',createdAt:'Ngày tạo',
  creatorName:'Người tạo',notes:'Ghi chú'} satisfies {[K in Key]:string};
const keys=Object.keys(labels) as Key[];
const defaults:Key[]=keys.slice(0,6);
const date=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
function cell(row:Row,key:Key) {
  switch(key) {
    case 'status': return row.status==='ACTIVE'?'Đang hoạt động':'Ngừng hoạt động';
    case 'role': return row.account?.role==='STAFF'?'Staff':row.account?.role==='ADMIN'?'Admin':'Không có tài khoản';
    case 'username': return row.account?.username??(row.account?'Chưa có':'—');
    case 'createdAt': return row.createdAt?date.format(new Date(row.createdAt)):'Chưa có';
    case 'birthDate': return row.birthDate?row.birthDate.split('-').reverse().join('/'):'Chưa có';
    case 'gender': return row.gender==='FEMALE'?'Nữ':row.gender==='MALE'?'Nam':row.gender==='OTHER'?'Khác':'Chưa có';
    default: return row[key]??'Chưa có';
  }
}

export function employeeData<T>(out:{data?:T|undefined;response:Response;error?:{detail?:string}|undefined},fallback:string) {
  if(out.response.status===403||out.response.status===401) window.dispatchEvent(new Event('mya:permission-denied'));
  if(out.data===undefined) throw new Error(out.error?.detail??fallback);
  return out.data;
}
const statuses=[['active','Đang hoạt động'],['inactive','Ngừng hoạt động'],['all','Tất cả']] as const;
const roles=[['','Tất cả'],['ADMIN','Admin'],['STAFF','Staff'],['none','Không có tài khoản']] as const;
const plain:readonly Key[]=['code','phone','birthDate','createdAt'];
function StatusBadge({active,children}:{active:boolean;children:string}) {
  return <span className="work-badge" data-tone={active?'success':undefined}>{children}</span>;
}

export function EmployeeDirectory({accountId}:{accountId:string}) {
  const cache=useQueryClient();
  const [params,setParams]=useSearchParams();
  const linked=params.get('id');
  const [editor,setEditor]=useState<Record|null|undefined>(undefined);
  const [search,setSearch]=useState('');
  const [query,setQuery]=useState<ListQuery>({status:'active',page:1,pageSize:20});
  const [selected,setSelected]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  // Hồ sơ mở từ liên kết hiện ngay trong bảng nếu có dòng, ngoài bảng nếu không.
  const open=selected??linked;
  function show(id:string|null) {
    setSelected(id);
    if(linked)setParams(old=>{old.delete('id');return old;},{replace:true});
  }
  const preference=useQuery({queryKey:['employees',accountId,'columns'],retry:false,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employee-list-columns',{signal}),'Không tải được cấu hình cột.')});
  const columns=keys.filter(key=>(preference.data?.columns??defaults).includes(key));
  const list=useQuery({queryKey:['employees',accountId,'list',query,columns],retry:false,gcTime:0,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employees',{params:{query:{...query,columns}},signal}),'Không tải được danh sách nhân viên.')});
  function filter(update:ListQuery) {setQuery(old=>({...old,...update,page:1}));show(null);}
  function filterRole(role:NonNullable<ListQuery['role']>|'') {
    if(role) filter({role});
    else {setQuery(old=>{const next={...old,page:1};delete next.role;return next;});show(null);}
  }
  useEffect(()=>{
    const timer=window.setTimeout(()=>{if(search.trim()!==(query.q??'')){setQuery(old=>({...old,q:search.trim(),page:1}));setSelected(null);}},250);
    return ()=>window.clearTimeout(timer);
  },[search,query.q]);
  const panel=useId();
  const [filtersOpen,setFiltersOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=[query.status!=='active',query.role].filter(Boolean).length;
  function page(value:number) {show(null);setQuery(old=>({...old,page:value}));}
  async function saveColumns(next:Key[]|null) {
    const value=employeeData(await api.PUT('/api/v1/employee-list-columns',{body:{columns:next??[]}}),'Không lưu được cấu hình cột.');
    cache.setQueryData(['employees',accountId,'columns'],value);
  }
  const rows=list.isError?[]:list.data?.items??[];
  const view=(id:string)=><Detail key={id} id={id} accountId={accountId} edit={row=>{setNotice('');setEditor(row);}} />;
  return <div className="work-page filter-page receipt-directory employee-page">
    <header className="work-bar"><h1>Nhân viên</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={()=>setFiltersOpen(!filtersOpen)} />
      <WorkSearch label="Tìm nhân viên" placeholder="Theo mã, tên, điện thoại, tên đăng nhập" value={search} onChange={setSearch} onSearch={()=>filter({q:search.trim()})} />
      <div className="work-bar-actions">
        <button type="button" className="button secondary work-create" onClick={()=>{setNotice('');setEditor(null);}}><ListToolbarIcon name="plus" /> Nhân viên</button>
        {preference.isError?<button type="button" className="button secondary" onClick={()=>void preference.refetch()}>Tải lại cấu hình cột</button>
          :preference.data&&<WorkColumns title="Cấu hình cột nhân viên" labels={labels} available={keys} columns={columns} ordered={false} onSave={saveColumns}/>}
        <Link to={usersSettingsPath} className="button secondary list-toolbar-icon-button" aria-label="Quản lý người dùng" title="Quản lý người dùng"><ListToolbarIcon name="settings" /></Link>
      </div>
    </header>
    {open&&!list.isPending&&!rows.some(row=>row.id===open)&&<div className="work-external"><button type="button" className="text-link" onClick={()=>show(null)}>Đóng hồ sơ</button>{view(open)}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc nhân viên">
        <fieldset><legend>Vai trò</legend><div className="filter-pills">{roles.map(([value,name])=>
          <button key={value} type="button" className="filter-pill" aria-pressed={(query.role??'')===value} onClick={()=>filterRole(value)}>{name}</button>)}</div></fieldset>
        <fieldset><legend>Trạng thái</legend><div className="filter-pills">{statuses.map(([value,name])=>
          <button key={value} type="button" className="filter-pill" aria-pressed={query.status===value} onClick={()=>filter({status:value})}>{name}</button>)}</div></fieldset>
        {used>0&&<button type="button" className="button secondary" onClick={()=>{filterRole('');filter({status:'active'});}}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen?'Ẩn bộ lọc':'Hiện bộ lọc'} title={filtersOpen?'Ẩn bộ lọc':'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={panel} data-active={!filtersOpen&&used>0||undefined}
        onClick={()=>setFiltersOpen(value=>!value)}><ListToolbarIcon name={filtersOpen?'chevronLeft':'chevronRight'} /></button>
      <section className="work-frame" aria-label="Danh sách nhân viên" aria-busy={list.isPending}>
        {notice&&<p role="status" className="work-notice" data-tone="success">{notice}</p>}
        {list.isPending?<p className="work-state" role="status">Đang tải danh sách…</p>:list.isError?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:
          <><div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng nhân viên">
            <table className="work-table" data-cards=""><thead><tr>{columns.map(key=><th key={key} scope="col" className={plain.includes(key)?'work-code':'work-text'}>{labels[key]}</th>)}</tr></thead>
              <tbody>{rows.map(row=>{
                const toggle=()=>show(open===row.id?null:row.id);
                return <Fragment key={row.id}><tr data-open={open===row.id||undefined} data-row="" onClick={rowClick(toggle)}>{columns.map((key,index)=>{
                  const kind=plain.includes(key)?'work-code':'work-text';
                  return index===0?<th key={key} scope="row" className={kind}><button type="button" className="work-row-button" aria-expanded={open===row.id}
                    aria-label={'Xem hồ sơ '+row.displayName+(row.code?' '+row.code:'')} onClick={toggle}>{cell(row,key)}</button></th>:
                    <td key={key} className={kind+(key==='displayName'?' work-lead':'')} data-label={labels[key]}>
                      {key==='status'?<StatusBadge active={row.status==='ACTIVE'}>{cell(row,key)}</StatusBadge>:cell(row,key)}</td>;
                })}</tr>
                {open===row.id&&<tr><td colSpan={columns.length} className="work-detail-cell">{view(row.id)}</td></tr>}
              </Fragment>;})}</tbody></table>
            {!rows.length&&<div className="work-state"><p>Không có nhân viên phù hợp.</p>
              {query.status!=='all'&&<button type="button" className="button secondary" onClick={()=>filter({status:'all'})}>Tìm cả nhân viên ngừng hoạt động</button>}</div>}</div>
            <ListPagination label="Phân trang nhân viên" itemLabel="nhân viên" page={list.data.page} pageSize={list.data.pageSize} pageSizes={[10,20,50,100]} total={list.data.total}
              pageCount={Math.min(10000,Math.max(1,Math.ceil(list.data.total/list.data.pageSize)))} onPage={page} onPageSize={size=>filter({pageSize:size as NonNullable<ListQuery['pageSize']>})} />
          </>}
      </section>
    </div>
    {editor!==undefined&&<EmployeeEditor row={editor} close={()=>setEditor(undefined)} saved={row=>{
      setNotice(editor?'Đã cập nhật hồ sơ nhân viên.':'Đã thêm nhân viên. Mở tab Tài khoản đăng nhập nếu cần cấp tài khoản.');
      setEditor(undefined);show(row.id);void cache.invalidateQueries({queryKey:['employees',accountId]});}} />}
  </div>;
}

function Detail({id,accountId,edit}:{id:string;accountId:string;edit:(row:Record)=>void}) {
  const cache=useQueryClient();
  const base=useId();
  const [tab,setTab]=useState('info');
  const detail=useQuery({queryKey:['employees',accountId,'detail',id],retry:false,gcTime:0,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employees/{id}',{params:{path:{id}},signal}),'Không tải được hồ sơ nhân viên.')});
  if(detail.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  if(detail.isError) return <WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>;
  const row:Record=detail.data;
  const tabs=[['info','Thông tin'],['account','Tài khoản đăng nhập']] as const;
  function move(event:KeyboardEvent) {
    const next=event.key==='Home'?'info':event.key==='End'?'account':event.key==='ArrowLeft'||event.key==='ArrowRight'?(tab==='info'?'account':'info'):undefined;
    if(!next)return;
    event.preventDefault();setTab(next);document.getElementById(base+next)?.focus();
  }
  const panel=(key:string)=>({role:'tabpanel',id:base+key+'-panel','aria-labelledby':base+key,hidden:tab!==key,tabIndex:0});
  const fields:[label:string,value:string|null,wide?:boolean][]=[['Điện thoại',row.phone],['Email',row.email],['Giới tính',row.gender?cell(row,'gender'):null],
    ['Ngày sinh',row.birthDate?cell(row,'birthDate'):null],['Địa chỉ',row.address,true]];
  return <section className="supplier-detail" aria-label={'Hồ sơ '+row.displayName}>
    <div role="tablist" className="supplier-tabs" aria-label="Hồ sơ nhân viên">{tabs.map(([key,label])=>
      <button key={key} type="button" role="tab" id={base+key} aria-controls={base+key+'-panel'} aria-selected={tab===key} tabIndex={tab===key?0:-1}
        onClick={()=>setTab(key)} onKeyDown={move}>{label}</button>)}</div>
    <div {...panel('info')}><div className="supplier-profile">
      <div className="customer-head">
        <EmployeeAvatar row={row} updated={()=>void cache.invalidateQueries({queryKey:['employees',accountId]})} />
        <div className="customer-head-text">
          <div className="supplier-title"><h3>{row.displayName}</h3>{row.code&&<span>{row.code}</span>}<StatusBadge active={row.status==='ACTIVE'}>{cell(row,'status')}</StatusBadge></div>
          <dl className="supplier-meta"><div><dt>Người tạo:</dt><dd>{row.creatorName||'Chưa có'}</dd></div><div><dt>Ngày tạo:</dt><dd>{cell(row,'createdAt')}</dd></div></dl>
        </div>
      </div>
      <dl className="supplier-fields customer-fields">{fields.map(([label,value,wide])=>
        <div key={label} className={wide?'work-wide':undefined}><dt>{label}</dt><dd data-empty={!value||undefined}>{value||'Chưa có'}</dd></div>)}</dl>
      <p className="supplier-note" data-empty={!row.notes||undefined}><ListToolbarIcon name="note" /><span>{row.notes||'Chưa có ghi chú'}</span></p>
      <EmployeeStatus row={row} accountId={accountId}>
        <button type="button" className="button" onClick={()=>edit(row)}><ListToolbarIcon name="pencil" /> Chỉnh sửa</button>
      </EmployeeStatus>
    </div></div>
    <div {...panel('account')}><EmployeeLogin row={row} accountId={accountId} /></div>
  </section>;
}
