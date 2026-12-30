import {useRef,useState} from 'react';
import {ConfirmDialog} from './ConfirmDialog.js';
import {SettingsCard,SettingsRow} from '../attributes/SettingsRows.js';
import {reauthenticate} from './reauth.js';
import {useQuery,useQueryClient} from '@tanstack/react-query';
type Setting={enabled:boolean;version:number};
const path='/api/v1/settings/export-security';
async function read(signal:AbortSignal):Promise<Setting>{
 const res=await fetch(path,{credentials:'same-origin',signal});
 if(!res.ok)throw Error((await res.json().catch(()=>null))?.detail??'Không đọc được thiết lập xuất file.');
 return res.json();
}
export function ExportSecuritySettings(){
 const cache=useQueryClient(),query=useQuery({queryKey:['export-security-settings'],queryFn:({signal})=>read(signal),retry:false});
 const [asking,setAsking]=useState(false),toggleButton=useRef<HTMLButtonElement|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function toggle(enabled:boolean){
  if(!query.data||busy)return;setBusy(true);setError('');setNotice('');
  try{
   const input=JSON.stringify({enabled,expectedVersion:query.data.version});
   const grant=await reauthenticate('security:export');
   const res=await fetch(path,{method:'PATCH',credentials:'same-origin',headers:{'content-type':'application/json','x-mya-reauth':grant},body:input});
   const body=await res.json().catch(()=>null);
   if(!res.ok)throw Error(body?.detail??'Không lưu được thiết lập xuất file.');
   cache.setQueryData(['export-security-settings'],body);setNotice('Đã lưu thiết lập.');
  }catch(e){setError(e instanceof Error?e.message:'Mất kết nối; giữ nguyên thiết lập.');}
  finally{setBusy(false);}
 }
 const on=!!query.data?.enabled;
 return <SettingsCard id="xuat-file" titleId="export-security-title" title="Nhập lại mật khẩu khi xuất file"
  end={query.data&&<span className="work-badge" data-tone={on?'info':undefined}>{on?'Đang bật':'Đang tắt'}</span>}>
  <SettingsRow name="Hỏi mật khẩu mỗi lần xuất dữ liệu" note="Nhập sai 5 lần thì tạm khóa xuất file 15 phút. In và tải mẫu nhập trống không bị ảnh hưởng.">
   {query.isPending&&<span role="status">Đang tải thiết lập…</span>}
   {query.data&&<button ref={toggleButton} type="button" className="button secondary" disabled={busy} onClick={()=>setAsking(true)}>{on?'Tắt nhập lại mật khẩu':'Bật nhập lại mật khẩu'}</button>}
  </SettingsRow>
  {query.isError&&<div className="settings-card-body"><div className="security-alert"><p role="alert">{query.error.message}</p><button type="button" className="button secondary" onClick={()=>void query.refetch()}>Thử lại</button></div></div>}
  {error&&<p role="alert" className="status-error settings-card-body">{error}</p>}
  {notice&&<p role="status" className="settings-card-body">{notice}</p>}
  <ConfirmDialog open={asking} title={on?'Tắt nhập lại mật khẩu khi xuất file?':'Bật nhập lại mật khẩu khi xuất file?'} confirm={on?'Tắt':'Bật'} danger={on}
   returnTo={toggleButton} onConfirm={()=>void toggle(!on)} onClose={()=>setAsking(false)}>{on?'Ai có quyền xuất file sẽ xuất được ngay, không cần nhập mật khẩu.':'Mọi người, kể cả Admin, phải nhập mật khẩu mỗi lần xuất dữ liệu.'} Bạn cần nhập lại mật khẩu để tiếp tục.</ConfirmDialog>
 </SettingsCard>;
}
