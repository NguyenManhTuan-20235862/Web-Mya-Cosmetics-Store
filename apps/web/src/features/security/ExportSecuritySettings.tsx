import {useState} from 'react';
import {reauthenticate} from './reauth.js';
import {useQuery,useQueryClient} from '@tanstack/react-query';
type Setting={enabled:boolean;version:number};
const path='/api/v1/settings/export-security';
async function read(signal?:AbortSignal):Promise<Setting>{
 const res=await fetch(path,{credentials:'same-origin',signal});
 if(!res.ok)throw Error((await res.json().catch(()=>null))?.detail??'Không đọc được thiết lập xuất file.');
 return res.json();
}
export function ExportSecuritySettings(){
 const cache=useQueryClient(),query=useQuery({queryKey:['export-security-settings'],queryFn:({signal})=>read(signal),retry:false});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function toggle(enabled:boolean){
  if(!query.data||busy)return;setBusy(true);setError('');setNotice('');
  try{
   const input=JSON.stringify({enabled,expectedVersion:query.data.version});
   const save=(grant?:string)=>fetch(path,{method:'PATCH',credentials:'same-origin',headers:{'content-type':'application/json',...(grant?{'x-mya-reauth':grant}:{})},body:input});
   let res=await save();let body=await res.json().catch(()=>null);
   if(res.status===428&&body?.code==='REAUTH_REQUIRED'&&!enabled){
    res=await save(await reauthenticate('security:export'));body=await res.json().catch(()=>null);
   }
   if(!res.ok)throw Error(body?.detail??'Không lưu được thiết lập xuất file.');
   cache.setQueryData(['export-security-settings'],body);setNotice('Đã lưu thiết lập.');
  }catch(e){setError(e instanceof Error?e.message:'Mất kết nối; giữ nguyên thiết lập.');}
  finally{setBusy(false);}
 }
 return <section aria-labelledby="export-security-title">
  <h2 id="export-security-title">Xác thực khi xuất file</h2>
  <p className="settings-note">Khi bật, mỗi lần xuất dữ liệu cần xác thực lại tại trang đăng nhập hệ thống. In và tải mẫu nhập trống không bị ảnh hưởng. Nhập sai mật khẩu 5 lần khóa xuất trong 15 phút.</p>
  {query.isPending&&<p role="status">Đang tải thiết lập.</p>}
  {query.isError&&<p role="alert">{query.error.message}{' '}<button type="button" className="button secondary" onClick={()=>void query.refetch()}>Thử lại</button></p>}
  {query.data&&<label><input type="checkbox" checked={query.data.enabled} disabled={busy} onChange={e=>void toggle(e.target.checked)}/> Yêu cầu xác thực lại khi xuất dữ liệu</label>}
  {notice&&<p role="status">{notice}</p>}
  {error&&<p role="alert" className="status-error">{error}</p>}
 </section>;
}

