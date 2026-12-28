import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {reauthenticate} from '../security/reauth.js';

function failure(error:unknown){return error instanceof Error?error.message:'Không hoàn thành được thao tác bảo mật.';}
export function StaffSecurityPolicy(){
  const policy=useQuery({queryKey:['staff-mfa-policy'],retry:false,gcTime:0,queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/security/staff-mfa',{signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được thiết lập hai lớp.');
    return result.data;
  }});
  const [busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[notice,setNotice]=useState('');
  async function save(required:boolean){
    if(busy||!policy.data)return;
    if(!window.confirm(required?'Bắt buộc nhân viên đăng nhập bằng mật khẩu và mã trên điện thoại? Mọi nhân viên đang đăng nhập sẽ bị đăng xuất.':'Tắt yêu cầu bắt buộc cho nhân viên? Ai đã đăng ký mã trên điện thoại vẫn tiếp tục dùng mã khi đăng nhập.'))return;
    setBusy(true);setIssue('');setNotice('');
    try{
      const token=await reauthenticate('security:mfa');
      const result=await api.PUT('/api/v1/security/staff-mfa',{headers:{'x-mya-reauth':token},body:{required,expectedVersion:policy.data.version}});
      if(!result.data)throw new Error(result.error?.detail??'Không lưu được thiết lập hai lớp.');
      setNotice('Đã lưu thiết lập và đăng xuất mọi nhân viên.');
    }catch(error){setIssue(failure(error));}
    finally{await policy.refetch();setBusy(false);}
  }
  return <section aria-label="Xác thực hai lớp cho nhân viên" className="work-detail">
    <h2>Xác thực hai lớp cho nhân viên</h2>
    <p>Khi đăng nhập, nhân viên nhập thêm mã 6 số từ ứng dụng trên điện thoại. Trước khi bật, Admin phải đăng ký mã cho chính mình và cất mã khôi phục ở nơi an toàn.</p>
    <a href="/auth/account" className="text-link" target="_blank" rel="noreferrer">Đăng ký mã trên điện thoại và mã khôi phục</a>
    {policy.isPending&&<p role="status">Đang tải thiết lập…</p>}
    {policy.isError&&<p role="alert">{failure(policy.error)} <button type="button" className="button secondary" onClick={()=>void policy.refetch()}>Thử lại</button></p>}
    {policy.data&&<>
      <p>Trạng thái: <strong>{policy.data.required?'Bắt buộc':'Không bắt buộc'}</strong></p>
      {policy.data.syncPending?<><p role="alert">Chưa lưu xong ở máy chủ đăng nhập; nhân viên tạm thời không đăng nhập được. Hãy thử lại.</p>
        <button type="button" className="button" disabled={busy} onClick={()=>void save(policy.data!.required)}>Thử lại</button></>:
        <button type="button" className="button secondary" disabled={busy} onClick={()=>void save(!policy.data!.required)}>{policy.data.required?'Tắt bắt buộc hai lớp':'Bật bắt buộc hai lớp'}</button>}
    </>}
    <p className="user-hint">Sau khi đăng xuất, lần đăng nhập sau vẫn cần nhập mã.</p>
    {issue&&<p role="alert" className="status-error">{issue}</p>}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
export function StaffSecurityActions({id}:{id:string}){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[notice,setNotice]=useState('');
  const status=useQuery({queryKey:['staff-security',id],enabled:open,retry:false,gcTime:0,queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/users/{id}/security',{params:{path:{id}},signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được trạng thái hai lớp.');
    return result.data;
  }});
  async function run(reset:boolean){
    if(busy)return;
    if(!window.confirm(reset?'Xóa mã trên điện thoại và mã khôi phục của nhân viên này, đồng thời đăng xuất khỏi mọi thiết bị?':'Đăng xuất nhân viên này khỏi mọi thiết bị?'))return;
    setBusy(true);setIssue('');setNotice('');
    try{
      const token=await reauthenticate((reset?'security:mfa-reset:':'security:logout:')+id);
      const options={params:{path:{id}},headers:{'x-mya-reauth':token}};
      const result=reset?await api.POST('/api/v1/users/{id}/reset-mfa',options):await api.POST('/api/v1/users/{id}/logout-everywhere',options);
      if(!result.data)throw new Error(result.error?.detail??'Không đồng bộ được tài khoản.');
      setNotice(reset?'Đã đặt lại hai lớp; nhân viên cần đăng ký lại khi đăng nhập.':'Đã đăng xuất nhân viên khỏi mọi thiết bị.');
    }catch(error){setIssue(failure(error));}
    finally{if(open)await status.refetch();setBusy(false);}
  }
  return <div className="work-detail" aria-label="Bảo mật tài khoản nhân viên">
    <button type="button" className="button secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>Hai lớp và đăng xuất từ xa</button>
    {open&&<>
      {status.isPending&&<p role="status">Đang tải trạng thái…</p>}
      {status.isError&&<p role="alert">{failure(status.error)} <button type="button" className="button secondary" onClick={()=>void status.refetch()}>Thử lại</button></p>}
      {status.data&&<><p>Mã trên điện thoại: {status.data.otp?'Đã đăng ký':'Chưa đăng ký'} · Mã khôi phục: {status.data.recovery?'Đã đăng ký':'Chưa đăng ký'}</p>
        {status.data.syncPending&&<p role="alert">Chưa hoàn tất {status.data.syncPending==='MFA_RESET'?'đặt lại hai lớp':'đăng xuất'}; hãy thử lại.</p>}</>}
      <div className="actions">
        <button className="button secondary" type="button" disabled={busy||status.data?.syncPending==='LOGOUT'} onClick={()=>void run(true)}>Đặt lại hai lớp</button>
        <button className="button secondary" type="button" disabled={busy||status.data?.syncPending==='MFA_RESET'} onClick={()=>void run(false)}>Đăng xuất mọi nơi</button>
      </div>
      {issue&&<p role="alert" className="status-error">{issue}</p>}{notice&&<p role="status">{notice}</p>}
    </>}
  </div>;
}
