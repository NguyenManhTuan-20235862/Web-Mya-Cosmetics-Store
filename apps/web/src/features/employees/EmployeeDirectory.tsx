import { Fragment,useId,useState } from 'react';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {useSearchParams} from 'react-router';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { api,type components,type paths } from '@mya/api-client';
import {EmployeeStatus} from './EmployeeStatus.js';
import {EmployeeLogin} from './EmployeeLogin.js';
import {EmployeeAvatar,EmployeeEditor} from './EmployeeEditor.js';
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
  const [configuring,setConfiguring]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const preference=useQuery({queryKey:['employees',accountId,'columns'],retry:false,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employee-list-columns',{signal}),'Không tải được cấu hình cột.')});
  const columns=keys.filter(key=>(preference.data?.columns??defaults).includes(key));
  const list=useQuery({queryKey:['employees',accountId,'list',query,columns],retry:false,gcTime:0,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employees',{params:{query:{...query,columns}},signal}),'Không tải được danh sách nhân viên.')});
  function filter(update:ListQuery) {setQuery(old=>({...old,...update,page:1}));setSelected(null);}
  const panel=useId();
  const [filtersOpen,setFiltersOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=[query.status!=='active',query.role].filter(Boolean).length;
  function page(value:number) {setSelected(null);setQuery(old=>({...old,page:value}));}
  async function saveColumns(next:Key[]) {
    setError('');setWorking(true);
    try {
      const value=employeeData(await api.PUT('/api/v1/employee-list-columns',{body:{columns:next}}),'Không lưu được cấu hình cột.');
      cache.setQueryData(['employees',accountId,'columns'],value);
    }catch(e){setError(e instanceof Error?e.message:'Không lưu được cấu hình cột.');}
    finally {setWorking(false);}
  }
  return <div className="work-page">
    <header className="work-bar"><h1>Nhân viên</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={()=>setFiltersOpen(!filtersOpen)} />
      <WorkSearch label="Tìm nhân viên" placeholder="Mã, tên, điện thoại, tên đăng nhập" value={search} onChange={setSearch} onSearch={()=>filter({q:search.trim()})} />
      <div className="work-bar-actions">
        <button type="button" className="button secondary" aria-expanded={configuring} onClick={()=>setConfiguring(!configuring)}><ListToolbarIcon name="columns" /> Cấu hình cột</button>
        <button type="button" className="button" onClick={()=>setEditor(null)}><ListToolbarIcon name="plus" /> Thêm nhân viên</button>
      </div>
    </header>
    {linked&&<div className="work-external"><button type="button" className="button secondary" onClick={()=>setParams(old=>{old.delete('id');return old;})}><ListToolbarIcon name="close" /> Đóng hồ sơ</button><Detail key={linked} id={linked} accountId={accountId} edit={setEditor}/></div>}
    {configuring&&<div className="work-external work-form"><fieldset disabled={working||preference.isPending}>
      <legend>Cột hiển thị</legend>
      {preference.isError&&<WorkRetry onRetry={()=>void preference.refetch()}>{preference.error.message}</WorkRetry>}
      <div className="employee-columns">{keys.map(key=><label className="work-choice" key={key}><input type="checkbox" checked={columns.includes(key)}
        disabled={columns.length===1&&columns.includes(key)}
        onChange={()=>void saveColumns(columns.includes(key)?columns.filter(item=>item!==key):[...columns,key])} />{labels[key]}</label>)}</div>
      <div><button className="button secondary" type="button" onClick={()=>void saveColumns([])}>Khôi phục mặc định</button></div>
    </fieldset></div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc nhân viên">
        <label className="field">Trạng thái<select value={query.status} onChange={e=>filter({status:e.target.value as NonNullable<ListQuery['status']>})}>
          <option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option><option value="all">Tất cả</option>
        </select></label>
        <label className="field">Vai trò<select value={query.role??''} onChange={e=>{
          const role=e.target.value as NonNullable<ListQuery['role']>|'';
          if(role) filter({role});
          else {setQuery(old=>{const next={...old,page:1};delete next.role;return next;});setSelected(null);}
        }}>
          <option value="">Tất cả</option><option value="ADMIN">Admin</option><option value="STAFF">Staff</option><option value="none">Không có tài khoản</option>
        </select></label>
      </aside>
      <section className="work-frame" aria-label="Kết quả nhân viên">
        {error&&<p role="alert" className="work-notice" data-tone="error">{error}</p>}
        {list.isPending?<p className="work-state" role="status">Đang tải danh sách…</p>:list.isError?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:
          <><div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng Nhân viên">
            <table className="work-table" data-cards="" aria-label="Danh sách nhân viên"><thead><tr>{columns.map(key=><th key={key} scope="col">{labels[key]}</th>)}</tr></thead>
              <tbody>{list.data.items.map(row=><Fragment key={row.id}><tr data-open={selected===row.id||undefined}>{columns.map((key,index)=><td key={key} className={(plain.includes(key)?'work-code':'work-text')+(index>0&&key==='displayName'?' work-lead':'')} data-label={index===0?undefined:labels[key]}>
                {index===0?<button type="button" className="work-row-button" aria-expanded={selected===row.id}
                  aria-label={'Xem hồ sơ '+row.displayName+(row.code?' '+row.code:'')}
                  onClick={()=>setSelected(selected===row.id?null:row.id)}>{cell(row,key)}</button>:
                  key==='status'?<StatusBadge active={row.status==='ACTIVE'}>{cell(row,key)}</StatusBadge>:cell(row,key)}</td>)}</tr>
                {selected===row.id&&<tr><td colSpan={columns.length} className="work-detail-cell"><Detail key={row.id} id={row.id} accountId={accountId} edit={setEditor} /></td></tr>}
              </Fragment>)}</tbody></table>
            {!list.data.items.length&&<p className="work-state" role="status">Không có nhân viên khớp bộ lọc.</p>}</div>
            <ListPagination label="Phân trang nhân viên" itemLabel="nhân viên" page={list.data.page} pageSize={list.data.pageSize} pageSizes={[10,20,50,100]} total={list.data.total}
              pageCount={Math.min(10000,Math.max(1,Math.ceil(list.data.total/list.data.pageSize)))} onPage={page} onPageSize={size=>filter({pageSize:size as NonNullable<ListQuery['pageSize']>})} />
          </>}
      </section>
    </div>
    {editor!==undefined&&<EmployeeEditor row={editor} close={()=>setEditor(undefined)} saved={()=>{setEditor(undefined);void cache.invalidateQueries({queryKey:['employees',accountId]});}} />}
  </div>;
}

function Detail({id,accountId,edit}:{id:string;accountId:string;edit:(row:Record)=>void}) {
  const cache=useQueryClient();
  const detail=useQuery({queryKey:['employees',accountId,'detail',id],retry:false,gcTime:0,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employees/{id}',{params:{path:{id}},signal}),'Không tải được hồ sơ nhân viên.')});
  if(detail.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  if(detail.isError) return <WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>;
  const row:Record=detail.data;
  return <section className="work-detail" aria-label={'Hồ sơ '+row.displayName}>
    <div className="work-detail-head"><h2>{row.displayName}</h2><StatusBadge active={row.status==='ACTIVE'}>{cell(row,'status')}</StatusBadge></div>
    <dl className="work-facts">{keys.filter(key=>key!=='displayName'&&key!=='status').map(key=><div key={key}><dt>{labels[key]}</dt><dd>{cell(row,key)}</dd></div>)}
      <div><dt>Đăng nhập</dt><dd>{row.account?(row.account.active?'Được phép':'Đang khóa'):'—'}</dd></div>
    </dl>
    <EmployeeAvatar row={row} updated={()=>void cache.invalidateQueries({queryKey:['employees',accountId]})} />
    <div className="work-detail-actions">
      <button type="button" className="button secondary" onClick={()=>edit(row)}><ListToolbarIcon name="pencil" /> Sửa hồ sơ</button>
      <EmployeeLogin row={row} accountId={accountId} />
      <EmployeeStatus row={row} accountId={accountId} />
    </div>
  </section>;
}
