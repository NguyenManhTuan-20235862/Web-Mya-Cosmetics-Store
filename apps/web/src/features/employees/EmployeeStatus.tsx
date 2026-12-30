import {useState,type ReactNode} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {employeeData} from './EmployeeDirectory.js';
import { askConfirm } from '../../app/confirm.js';

type Row=components['schemas']['EmployeeDetail'];
type Command=components['schemas']['EmployeeStatusInput'];
export function EmployeeStatus({row,accountId,children}:{row:Row;accountId:string;children:ReactNode}) {
  const cache=useQueryClient();
  const [command,setCommand]=useState<Command|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if(row.account?.role==='ADMIN')return <div className="supplier-foot">{children}</div>;
  const pendingAccount=row.account?.disablePending ? row.account : null;
  const status=row.status==='ACTIVE'?'INACTIVE':'ACTIVE';
  async function retryDisable() {
    if(busy||!pendingAccount)return;
    setBusy(true);setError('');
    try {
      const result=await api.POST('/api/v1/users/{id}/status',{
        params:{path:{id:pendingAccount.id}},body:{active:false,retryDisableOnly:true},
      });
      employeeData(result,'Không đồng bộ được khóa đăng nhập.');
      setCommand(null);
    }catch(error){
      setError(error instanceof Error?error.message:'Không đồng bộ được khóa đăng nhập.');
    }finally{
      await Promise.all([cache.invalidateQueries({queryKey:['employees',accountId]}),
        cache.invalidateQueries({queryKey:['user-directory',accountId]})]);
      setBusy(false);
    }
  }
  async function save() {
    if(busy||pendingAccount)return;
    if(!command&&!await askConfirm(status==='ACTIVE'
      ?{title:'Kích hoạt lại hồ sơ?',message:'Tài khoản vẫn khóa cho tới khi được rà quyền và mở riêng.',action:'Kích hoạt lại'}
      :{title:'Ngừng hoạt động nhân viên này?',message:'Phiên đăng nhập sẽ bị thu hồi, chứng từ cũ vẫn giữ nguyên.',action:'Ngừng hoạt động',danger:true}))return;
    const body=command??{status,expectedVersion:row.version,requestId:crypto.randomUUID()};
    setBusy(true);setError('');
    try {
      const result=await api.POST('/api/v1/employees/{id}/status',{params:{path:{id:row.id}},body});
      setCommand(result.response.status===503?body:null);
      if(result.response.status===503)void cache.invalidateQueries({queryKey:['employees',accountId]});
      employeeData(result,'Không cập nhật được trạng thái.');
      void cache.invalidateQueries({queryKey:['employees',accountId]});
      void cache.invalidateQueries({queryKey:['user-directory',accountId]});
    }catch(error){
      if(error instanceof TypeError) {
        setCommand(body);setError('Chưa rõ kết quả. Thử lại cùng yêu cầu.');
      }else setError(error instanceof Error?error.message:'Không cập nhật được trạng thái.');
    }finally{setBusy(false);}
  }
  return <>
    {error&&<p role="alert" className="status-error">{error}</p>}
    <div className="supplier-foot">{children}
      {pendingAccount
        ? <button type="button" className="button secondary" disabled={busy} onClick={()=>void retryDisable()}>
            <ListToolbarIcon name="refresh" /> Thử lại đồng bộ khóa đăng nhập
          </button>
        : <button type="button" className="button secondary" disabled={busy} onClick={()=>void save()}>
            <ListToolbarIcon name={status==='ACTIVE'?'check':'lock'} /> {command?'Kiểm tra lại yêu cầu':status==='ACTIVE'?'Kích hoạt lại':'Ngừng hoạt động'}
          </button>}
    </div>
  </>;
}
