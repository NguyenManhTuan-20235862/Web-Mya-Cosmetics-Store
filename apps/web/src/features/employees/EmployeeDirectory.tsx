import { Fragment,useState,type FormEvent } from 'react';
import {useSearchParams} from 'react-router';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { api,type components,type paths } from '@mya/api-client';
import {EmployeeStatus} from './EmployeeStatus.js';
import {EmployeeLogin} from './EmployeeLogin.js';
import {EmployeeAvatar,EmployeeEditor} from './EmployeeEditor.js';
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
    case 'username': return row.account?.username??(row.account?'Chưa có':'Không có tài khoản');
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
function ErrorState({error,retry}:{error:Error;retry:()=>void}) {
  return <div><p role="alert" className="status-error">{error.message}</p>
    <button type="button" className="button secondary" onClick={retry}>Thử lại</button></div>;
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
  function find(event:FormEvent) {event.preventDefault();filter({q:search.trim()});}
  function page(value:number) {setSelected(null);setQuery(old=>({...old,page:value}));}
  async function saveColumns(next:Key[]) {
    setError('');setWorking(true);
    try {
      const value=employeeData(await api.PUT('/api/v1/employee-list-columns',{body:{columns:next}}),'Không lưu được cấu hình cột.');
      cache.setQueryData(['employees',accountId,'columns'],value);
    }catch(e){setError(e instanceof Error?e.message:'Không lưu được cấu hình cột.');}
    finally {setWorking(false);}
  }
  return <section className="customers-page employee-directory">
    <header className="customers-header"><div><h1>Nhân viên</h1><p>Hồ sơ làm việc và tài khoản đăng nhập.</p></div>
      <button type="button" className="button" onClick={()=>setEditor(null)}>Thêm nhân viên</button></header>
    {linked&&<div className="card employee-card"><button type="button" className="button secondary" onClick={()=>setParams(old=>{old.delete('id');return old;})}>Đóng hồ sơ</button><Detail key={linked} id={linked} accountId={accountId} edit={setEditor}/></div>}
    <div className="card employee-card">
      <form className="employee-filters" onSubmit={find}>
        <label>Tìm nhân viên<input type="search" maxLength={100} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Mã, tên, điện thoại, tên đăng nhập" /></label>
        <label>Trạng thái<select value={query.status} onChange={e=>filter({status:e.target.value as NonNullable<ListQuery['status']>})}>
          <option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option><option value="all">Tất cả</option>
        </select></label>
        <label>Vai trò<select value={query.role??''} onChange={e=>{
          const role=e.target.value as NonNullable<ListQuery['role']>|'';
          if(role) filter({role});
          else {setQuery(old=>{const next={...old,page:1};delete next.role;return next;});setSelected(null);}
        }}>
          <option value="">Tất cả</option><option value="ADMIN">Admin</option><option value="STAFF">Staff</option><option value="none">Không có tài khoản</option>
        </select></label>
        <button type="submit" className="button">Tìm kiếm</button>
        <button type="button" className="button secondary" aria-expanded={configuring} onClick={()=>setConfiguring(!configuring)}>Cấu hình cột</button>
      </form>
      {configuring&&<fieldset className="employee-columns" disabled={working||preference.isPending}>
        <legend>Cột hiển thị</legend>
        {preference.isError&&<ErrorState error={preference.error} retry={()=>void preference.refetch()} />}
        {keys.map(key=><label key={key}><input type="checkbox" checked={columns.includes(key)}
          disabled={columns.length===1&&columns.includes(key)}
          onChange={()=>void saveColumns(columns.includes(key)?columns.filter(item=>item!==key):[...columns,key])} />{labels[key]}</label>)}
        <button className="button secondary" type="button" onClick={()=>void saveColumns([])}>Khôi phục mặc định</button>
      </fieldset>}
      {error&&<p role="alert" className="status-error">{error}</p>}
      {list.isPending?<p role="status">Đang tải danh sách…</p>:list.isError?<ErrorState error={list.error} retry={()=>void list.refetch()} />:
        <><div className="employee-table" tabIndex={0} role="region" aria-label="Bảng Nhân viên">
          <table aria-label="Danh sách nhân viên"><thead><tr>{columns.map(key=><th key={key} scope="col">{labels[key]}</th>)}</tr></thead>
            <tbody>{list.data.items.map(row=><Fragment key={row.id}><tr>{columns.map((key,index)=><td key={key}>
              {index===0?<button type="button" className="employee-text-button" aria-expanded={selected===row.id}
                aria-label={'Xem hồ sơ '+row.displayName+(row.code?' '+row.code:'')}
                onClick={()=>setSelected(selected===row.id?null:row.id)}>{cell(row,key)}</button>:cell(row,key)}</td>)}</tr>
              {selected===row.id&&<tr><td colSpan={columns.length}><Detail key={row.id} id={row.id} accountId={accountId} edit={setEditor} /></td></tr>}
            </Fragment>)}</tbody></table></div>
          {!list.data.items.length&&<p role="status">Không có nhân viên khớp bộ lọc.</p>}
          <div className="employee-pages"><span>{list.data.total} nhân viên</span>
            <label>Số dòng<select value={query.pageSize} onChange={e=>filter({pageSize:Number(e.target.value) as NonNullable<ListQuery['pageSize']>})}>
              {[10,20,50,100].map(size=><option key={size}>{size}</option>)}</select></label>
            <button type="button" className="button secondary" disabled={list.data.page<=1} onClick={()=>page(list.data.page-1)}>Trang trước</button>
            <span>Trang {list.data.page}</span>
            <button type="button" className="button secondary" disabled={!list.data.hasMore||list.data.page>=10000} onClick={()=>page(list.data.page+1)}>Trang sau</button>
          </div></>}
    </div>
    {editor!==undefined&&<EmployeeEditor row={editor} close={()=>setEditor(undefined)} saved={()=>{setEditor(undefined);void cache.invalidateQueries({queryKey:['employees',accountId]});}} />}
  </section>;
}

function Detail({id,accountId,edit}:{id:string;accountId:string;edit:(row:Record)=>void}) {
  const cache=useQueryClient();
  const detail=useQuery({queryKey:['employees',accountId,'detail',id],retry:false,gcTime:0,
    queryFn:async({signal})=>employeeData(await api.GET('/api/v1/employees/{id}',{params:{path:{id}},signal}),'Không tải được hồ sơ nhân viên.')});
  if(detail.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  if(detail.isError) return <ErrorState error={detail.error} retry={()=>void detail.refetch()} />;
  const row:Record=detail.data;
  return <section aria-label={'Hồ sơ '+row.displayName}>
    <h2>{row.displayName}</h2>
    <div className="employee-actions"><button type="button" className="button secondary" onClick={()=>edit(row)}>Sửa hồ sơ</button></div>
    <EmployeeStatus row={row} accountId={accountId} />
    <EmployeeLogin row={row} accountId={accountId} />
    <EmployeeAvatar row={row} updated={()=>void cache.invalidateQueries({queryKey:['employees',accountId]})} />
    <dl className="customers-profile">{keys.map(key=><div key={key}><dt>{labels[key]}</dt><dd>{cell(row,key)}</dd></div>)}
      <div><dt>Đăng nhập</dt><dd>{row.account?(row.account.active?'Được phép':'Đang khóa'):'Không có tài khoản'}</dd></div>
    </dl>
  </section>;
}
