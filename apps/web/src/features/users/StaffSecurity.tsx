import {useEffect,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {ConfirmDialog} from '../security/ConfirmDialog.js';
import {SettingsCard,SettingsRow} from '../attributes/SettingsRows.js';
import {reauthenticate} from '../security/reauth.js';

function failure(error:unknown){return error instanceof Error?error.message:'Không hoàn thành được thao tác bảo mật.';}
export function StaffSecurityPolicy(){
  const policy=useQuery({queryKey:['staff-mfa-policy'],retry:false,gcTime:0,queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/security/staff-mfa',{signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được thiết lập hai lớp.');
    return result.data;
  }});
  const [asking,setAsking]=useState(false),toggleButton=useRef<HTMLButtonElement|null>(null);
  const [busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[notice,setNotice]=useState('');
  async function save(required:boolean){
    if(busy||!policy.data)return;
    setBusy(true);setIssue('');setNotice('');
    try{
      const token=await reauthenticate('security:mfa');
      const result=await api.PUT('/api/v1/security/staff-mfa',{headers:{'x-mya-reauth':token},body:{required,expectedVersion:policy.data.version}});
      if(!result.data)throw new Error(result.error?.detail??'Không lưu được thiết lập hai lớp.');
      setNotice('Đã lưu thiết lập và đăng xuất mọi nhân viên.');
    }catch(error){setIssue(failure(error));}
    finally{await policy.refetch();setBusy(false);}
  }
  const on=!!policy.data?.required,pending=!!policy.data?.syncPending;
  return <SettingsCard id="hai-lop" titleId="staff-mfa-title" title="Xác thực hai lớp cho nhân viên"
    end={policy.data&&<span className="work-badge" data-tone={pending?'warning':on?'info':undefined}>{pending?'Chưa lưu xong':on?'Đang bật':'Đang tắt'}</span>}>
    <SettingsRow name="Bắt buộc nhân viên nhập mã" note="Khi đăng nhập, nhân viên nhập thêm mã 6 số từ ứng dụng trên điện thoại. Đăng xuất rồi đăng nhập lại vẫn cần nhập mã.">
      {policy.isPending&&<span role="status">Đang tải thiết lập…</span>}
      {policy.data&&!pending&&<button ref={toggleButton} type="button" className="button secondary" disabled={busy} onClick={()=>setAsking(true)}>{on?'Tắt bắt buộc hai lớp':'Bật bắt buộc hai lớp'}</button>}
    </SettingsRow>
    <SettingsRow name="Mã của Admin" note="Trước khi bật, Admin phải đăng ký mã cho chính mình và cất mã khôi phục ở nơi an toàn.">
      <a href="/auth/account" className="text-link" target="_blank" rel="noreferrer">Đăng ký mã trên điện thoại và mã khôi phục</a>
    </SettingsRow>
    {policy.isError&&<div className="settings-card-body"><div className="security-alert"><p role="alert">{failure(policy.error)}</p><button type="button" className="button secondary" onClick={()=>void policy.refetch()}>Thử lại</button></div></div>}
    {policy.data&&pending&&<div className="settings-card-body"><div className="security-alert" data-tone="warning"><p role="alert">Chưa lưu xong ở máy chủ đăng nhập; nhân viên tạm thời không đăng nhập được. Hãy thử lại.</p>
      <button type="button" className="button" disabled={busy} onClick={()=>void save(on)}>Thử lại</button></div></div>}
    {issue&&<p role="alert" className="status-error settings-card-body">{issue}</p>}
    {notice&&<p role="status" className="settings-card-body">{notice}</p>}
    <ConfirmDialog open={asking} title={on?'Tắt bắt buộc hai lớp?':'Bật bắt buộc hai lớp?'} confirm={on?'Tắt':'Bật'} danger={on}
      returnTo={toggleButton} onConfirm={()=>void save(!on)} onClose={()=>setAsking(false)}>{on
        ?'Nhân viên không còn phải đăng ký mã. Ai đã đăng ký mã trên điện thoại vẫn tiếp tục dùng mã khi đăng nhập.'
        :'Nhân viên phải đăng nhập bằng mật khẩu và mã trên điện thoại.'} Mọi nhân viên đang đăng nhập sẽ bị đăng xuất. Bạn cần nhập lại mật khẩu để tiếp tục.</ConfirmDialog>
  </SettingsCard>;
}
export function StaffSecurityActions({id}:{id:string}){
  const section=useRef<HTMLElement|null>(null),resetButton=useRef<HTMLButtonElement|null>(null),logoutButton=useRef<HTMLButtonElement|null>(null);
  const [asking,setAsking]=useState<'reset'|'logout'|null>(null);
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[issue,setIssue]=useState(''),[notice,setNotice]=useState('');
  const status=useQuery({queryKey:['staff-security',id],enabled:open,retry:false,gcTime:0,queryFn:async({signal})=>{
    const result=await api.GET('/api/v1/users/{id}/security',{params:{path:{id}},signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được trạng thái hai lớp.');
    return result.data;
  }});
  async function run(reset:boolean){
    if(busy)return;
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
  // Trên điện thoại, phần mở ra nằm dưới hàng nút bám đáy của hộp nên phải cuộn tới.
  const loaded=!status.isPending;
  useEffect(()=>{if(open&&loaded)section.current?.scrollIntoView({block:'end'});},[open,loaded]);
  return <section ref={section} className="security-block security-account" aria-label="Bảo mật tài khoản nhân viên">
    <div className="security-head"><h3>Bảo mật</h3></div>
    <button type="button" className="button secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>Hai lớp và đăng xuất từ xa</button>
    {open&&<>
      {status.isPending&&<p role="status">Đang tải trạng thái…</p>}
      {status.isError&&<div className="security-alert"><p role="alert">{failure(status.error)}</p><button type="button" className="button secondary" onClick={()=>void status.refetch()}>Thử lại</button></div>}
      {status.data&&<dl className="work-facts">
        <div><dt>Mã trên điện thoại</dt><dd>{status.data.otp?'Đã đăng ký':'Chưa đăng ký'}</dd></div>
        <div><dt>Mã khôi phục</dt><dd>{status.data.recovery?'Đã đăng ký':'Chưa đăng ký'}</dd></div>
      </dl>}
      {status.data?.syncPending&&<div className="security-alert" data-tone="warning"><p role="alert">Chưa hoàn tất {status.data.syncPending==='MFA_RESET'?'đặt lại hai lớp':'đăng xuất'}; hãy thử lại.</p></div>}
      {issue&&<p role="alert" className="status-error">{issue}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="actions">
        <button ref={resetButton} className="button secondary" type="button" disabled={busy||status.data?.syncPending==='LOGOUT'} onClick={()=>setAsking('reset')}>Đặt lại hai lớp</button>
        <button ref={logoutButton} className="button secondary" type="button" disabled={busy||status.data?.syncPending==='MFA_RESET'} onClick={()=>setAsking('logout')}>Đăng xuất mọi nơi</button>
      </div>
    </>}
    <ConfirmDialog open={asking==='reset'} title="Đặt lại hai lớp?" confirm="Đặt lại" danger returnTo={resetButton} onConfirm={()=>void run(true)} onClose={()=>setAsking(null)}>
      Xóa mã trên điện thoại và mã khôi phục của nhân viên này, đồng thời đăng xuất khỏi mọi thiết bị. Bạn cần nhập lại mật khẩu để tiếp tục.</ConfirmDialog>
    <ConfirmDialog open={asking==='logout'} title="Đăng xuất mọi nơi?" confirm="Đăng xuất" returnTo={logoutButton} onConfirm={()=>void run(false)} onClose={()=>setAsking(null)}>
      Nhân viên này bị đăng xuất khỏi mọi thiết bị. Bạn cần nhập lại mật khẩu để tiếp tục.</ConfirmDialog>
  </section>;
}
