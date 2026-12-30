import {useState,type FormEvent} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {Link} from 'react-router';
import {useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {employeeData} from './EmployeeDirectory.js';
import {usersSettingsPath} from '../users/UserSettings.js';
import {usernameRule} from '../users/StaffAction.js';
import {returnFocus} from '../../app/return-focus.js';

type Row=components['schemas']['EmployeeDetail'];
export function EmployeeLogin({row,accountId}:{row:Row;accountId:string}) {
  const cache=useQueryClient();
  const [mode,setMode]=useState<'create'|'reset'|null>(null);
  const [pending,setPending]=useState(false);
  const [issue,setIssue]=useState('');
  const [notice,setNotice]=useState('');
  const [visible,setVisible]=useState(false);
  const [uncertain,setUncertain]=useState(false);
  const account=row.account;
  function refresh() {
    void cache.invalidateQueries({queryKey:['employees',accountId]});
    void cache.invalidateQueries({queryKey:['user-directory',accountId]});
  }
  function open(next:'create'|'reset') {
    setIssue('');setNotice('');setUncertain(false);setVisible(false);setMode(next);
  }
  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!mode||pending||uncertain)return;
    const fields=new FormData(e.currentTarget);
    const password=String(fields.get('password')??'');
    if(password!==fields.get('confirmation')){setIssue('Hai mật khẩu không khớp.');return;}
    setPending(true);setIssue('');
    try{
      const result=mode==='create'?await api.POST('/api/v1/users',{body:{employeeId:row.id,username:String(fields.get('username')??''),password}}):
        await api.POST('/api/v1/users/{id}/reset-password',{params:{path:{id:account?.id??''}},body:{password}});
      employeeData(result,'Không cập nhật được tài khoản.');
      setMode(null);setNotice(mode==='create'?'Đã cấp tài khoản Staff.':'Đã đặt lại mật khẩu và thu hồi phiên.');
    }catch(error){
      if(error instanceof TypeError){setUncertain(true);setIssue('Chưa rõ kết quả. Đóng hộp thoại và tải lại hồ sơ trước khi thử lại.');}
      else setIssue(error instanceof Error?error.message:'Không cập nhật được tài khoản.');
    }finally{setPending(false);refresh();}
  }
  const admin=account?.role==='ADMIN';
  const canCreate=!account&&row.status==='ACTIVE';
  const canReset=!admin&&!!account&&row.status==='ACTIVE'&&(account.active||account.resetPending);
  return <div className="supplier-profile">
    {account?<dl className="supplier-fields customer-fields">
      <div><dt>Tên đăng nhập</dt><dd data-empty={!account.username||undefined}>{account.username||'Chưa có'}</dd></div>
      <div><dt>Vai trò</dt><dd>{admin?'Admin':'Staff'}</dd></div>
      <div><dt>Đăng nhập</dt><dd><span className="work-badge" data-tone={account.active?'success':undefined}>{account.active?'Được phép':'Đang khóa'}</span></dd></div>
    </dl>:<p className="supplier-empty">{canCreate?'Nhân viên chưa có tài khoản đăng nhập.':'Không có tài khoản. Kích hoạt lại hồ sơ trước khi cấp.'}</p>}
    {account?.resetPending&&<p role="status">Đăng nhập bị chặn, cần hoàn tất đặt lại mật khẩu.</p>}
    {notice&&<p role="status">{notice}</p>}
    {!admin&&(account||canCreate)&&<div className="supplier-foot">
      {canCreate&&<button type="button" className="button" onClick={()=>open('create')}><ListToolbarIcon name="plus" /> Cấp tài khoản</button>}
      {account&&<Link className="button" to={usersSettingsPath+'?account='+account.id}><ListToolbarIcon name="user" /> Quản lý tài khoản và quyền</Link>}
      {canReset&&<button type="button" className="button secondary" onClick={()=>open('reset')}><ListToolbarIcon name="lock" /> Đặt lại mật khẩu</button>}
    </div>}
    {mode&&<Dialog.Root open onOpenChange={next=>{if(!next&&!pending)setMode(null);}}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content {...returnFocus} className="dialog-content supplier-editor employee-login">
        <Dialog.Title>{mode==='create'?'Cấp tài khoản Staff':'Đặt lại mật khẩu'}</Dialog.Title>
        <Dialog.Description>{row.displayName} · Nhân viên phải đổi mật khẩu ở lần đăng nhập kế tiếp.</Dialog.Description>
        <form className="customer-form" onSubmit={save}>
          {mode==='create'&&<label className="field">Tên đăng nhập<input name="username" autoComplete="off" required maxLength={64}
            pattern="[A-Za-z0-9._\-]{3,64}" title={usernameRule} aria-describedby="employee-username-rule" disabled={pending||uncertain} /></label>}
          {mode==='create'&&<p className="work-hint" id="employee-username-rule">{usernameRule}.</p>}
          <label className="field">Mật khẩu tạm<input name="password" aria-describedby="employee-password-rule" type={visible?'text':'password'} required minLength={15} maxLength={128}
            autoComplete="new-password" disabled={pending||uncertain} /></label>
          <p className="work-hint" id="employee-password-rule">Mật khẩu dài từ 15 đến 128 ký tự.</p>
          <label className="field">Nhập lại mật khẩu<input name="confirmation" type={visible?'text':'password'} required minLength={15} maxLength={128}
            autoComplete="new-password" disabled={pending||uncertain} /></label>
          <div><button className="button secondary" type="button" onClick={()=>setVisible(!visible)}>{visible?'Ẩn':'Hiện'} mật khẩu</button></div>
          {issue&&<p role="alert" className="status-error">{issue}</p>}
          <div className="dialog-foot"><Dialog.Close asChild><button className="button secondary" type="button" disabled={pending}>Bỏ qua</button></Dialog.Close>
            <button className="button" type="submit" disabled={pending||uncertain}>Xác nhận</button></div>
        </form>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>}
  </div>;
}
