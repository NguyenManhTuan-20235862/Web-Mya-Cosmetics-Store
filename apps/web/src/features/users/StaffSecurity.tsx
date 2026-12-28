import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {reauthenticate} from '../security/reauth.js';

function failure(error:unknown){return error instanceof Error?error.message:'Không hoàn thành được thao tác bảo mật.';}
export function StaffSecurityPolicy(){
  const policy=useQuery({queryKey:['staff-mfa-policy'],retry:false,gcTime:0,queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/security/staff-mfa',{signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được thiết lập MFA.');
    return result.data;
  }});
  const [busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[notice,setNotice]=useState('');
  async function save(required:boolean){
    if(busy||!policy.data)return;
    if(!window.confirm(required?'Bắt buộc Staff đăng ký OTP và mã khôi phục, đồng thời thu hồi tất cả phiên Staff?':'Tắt yêu cầu bắt buộc cho Staff? OTP đã đăng ký vẫn được Keycloak bảo vệ.'))return;
    setBusy(true);setIssue('');setNotice('');
    try{
      const token=await reauthenticate('security:mfa');
      const result=await api.PUT('/api/v1/security/staff-mfa',{headers:{'x-mya-reauth':token},body:{required,expectedVersion:policy.data.version}});
      if(!result.data)throw new Error(result.error?.detail??'Không lưu được MFA.');
      setNotice('Đã đồng bộ thiết lập và thu hồi phiên Staff.');
    }catch(error){setIssue(failure(error));}
    finally{await policy.refetch();setBusy(false);}
  }
  return <section aria-label="Xác thực hai lớp Staff" className="work-detail">
    <h2>Xác thực hai lớp Staff</h2>
    <p>Keycloak quản lý OTP và mã khôi phục dùng một lần. Trước khi bật, Admin phải đăng ký OTP và lưu mã khôi phục ở nơi an toàn.</p>
    <a href="/auth/account" className="text-link" target="_blank" rel="noreferrer">Quản lý OTP và mã khôi phục tại Keycloak</a>
    {policy.isPending&&<p role="status">Đang tải thiết lập…</p>}
    {policy.isError&&<p role="alert">{failure(policy.error)} <button type="button" className="button secondary" onClick={()=>void policy.refetch()}>Thử lại</button></p>}
    {policy.data&&<>
      <p>Trạng thái: <strong>{policy.data.required?'Bắt buộc':'Không bắt buộc'}</strong></p>
      {policy.data.syncPending?<><p role="alert">Chưa đồng bộ Keycloak; đăng nhập Staff bị chặn. Cần thử lại.</p>
        <button type="button" className="button" disabled={busy} onClick={()=>void save(policy.data!.required)}>Thử lại đồng bộ MFA</button></>:
        <button type="button" className="button secondary" disabled={busy} onClick={()=>void save(!policy.data!.required)}>{policy.data.required?'Tắt bắt buộc MFA cho Staff':'Bật bắt buộc MFA cho Staff'}</button>}
    </>}
    <p className="user-hint">Remember Me của Keycloak là phiên SSO tối đa 30 ngày nếu người vận hành bật. Không bỏ qua OTP sau đăng xuất.</p>
    {issue&&<p role="alert" className="status-error">{issue}</p>}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
export function StaffSecurityActions({id}:{id:string}){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[notice,setNotice]=useState('');
  const status=useQuery({queryKey:['staff-security',id],enabled:open,retry:false,gcTime:0,queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/users/{id}/security',{params:{path:{id}},signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được trạng thái OTP.');
    return result.data;
  }});
  async function run(reset:boolean){
    if(busy)return;
    if(!window.confirm(reset?'Đặt lại OTP và mã khôi phục của Staff, đồng thời thu hồi toàn bộ phiên?':'Buộc Staff đăng xuất mọi nơi?'))return;
    setBusy(true);setIssue('');setNotice('');
    try{
      const token=await reauthenticate((reset?'security:mfa-reset:':'security:logout:')+id);
      const options={params:{path:{id}},headers:{'x-mya-reauth':token}};
      const result=reset?await api.POST('/api/v1/users/{id}/reset-mfa',options):await api.POST('/api/v1/users/{id}/logout-everywhere',options);
      if(!result.data)throw new Error(result.error?.detail??'Không đồng bộ được tài khoản.');
      setNotice(reset?'Đã đặt lại OTP; Staff cần đăng ký lại.':'Đã thu hồi toàn bộ phiên Store và Keycloak.');
    }catch(error){setIssue(failure(error));}
    finally{if(open)await status.refetch();setBusy(false);}
  }
  return <div className="work-detail" aria-label="Bảo mật tài khoản Staff">
    <button type="button" className="button secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>Trạng thái OTP và phiên</button>
    {open&&<>
      {status.isPending&&<p role="status">Đang tải trạng thái…</p>}
      {status.isError&&<p role="alert">{failure(status.error)} <button type="button" className="button secondary" onClick={()=>void status.refetch()}>Thử lại</button></p>}
      {status.data&&<><p>OTP: {status.data.otp?'Đã đăng ký':'Chưa đăng ký'} · Mã khôi phục: {status.data.recovery?'Đã đăng ký':'Chưa đăng ký'}</p>
        {status.data.syncPending&&<p role="alert">Đang chờ đồng bộ {status.data.syncPending==='MFA_RESET'?'đặt lại OTP':'đăng xuất'}; hãy thử lại.</p>}</>}
      <div className="actions">
        <button className="button secondary" type="button" disabled={busy||status.data?.syncPending==='LOGOUT'} onClick={()=>void run(true)}>Đặt lại hai lớp</button>
        <button className="button secondary" type="button" disabled={busy||status.data?.syncPending==='MFA_RESET'} onClick={()=>void run(false)}>Đăng xuất mọi nơi</button>
      </div>
      {issue&&<p role="alert" className="status-error">{issue}</p>}{notice&&<p role="status">{notice}</p>}
    </>}
  </div>;
}
