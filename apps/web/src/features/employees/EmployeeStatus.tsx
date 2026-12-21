import {useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {employeeData} from './EmployeeDirectory.js';

type Row=components['schemas']['EmployeeDetail'];
type Command=components['schemas']['EmployeeStatusInput'];
export function EmployeeStatus({row,accountId}:{row:Row;accountId:string}) {
  const cache=useQueryClient();
  const [command,setCommand]=useState<Command|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if(row.account?.role==='ADMIN')return null;
  const retry=!!command||!!row.account?.disablePending;
  const status=row.status==='ACTIVE'||row.account?.disablePending?'INACTIVE':'ACTIVE';
  async function save() {
    if(busy||(!command&&!retry&&!window.confirm(status==='ACTIVE'?
      'Kích hoạt lại hồ sơ? Tài khoản vẫn khóa cho tới khi được rà quyền và mở riêng.':
      'Ngừng hoạt động? Phiên đăng nhập sẽ bị thu hồi, chứng từ cũ vẫn giữ nguyên.')))return;
    const body=command??{status,expectedVersion:row.version,requestId:crypto.randomUUID()};
    setBusy(true);setError('');
    try {
      const result=await api.POST('/api/v1/employees/{id}/status',{params:{path:{id:row.id}},body});
      setCommand(result.response.status===503?body:null);
      employeeData(result,'Không cập nhật được trạng thái.');
      void cache.invalidateQueries({queryKey:['employees',accountId]});
      void cache.invalidateQueries({queryKey:['user-directory',accountId]});
    }catch(error){
      if(error instanceof TypeError) {
        setCommand(body);setError('Chưa rõ kết quả. Thử lại cùng yêu cầu.');
      }else setError(error instanceof Error?error.message:'Không cập nhật được trạng thái.');
    }finally{setBusy(false);}
  }
  return <div className="employee-actions">
    <button type="button" className="button secondary" disabled={busy} onClick={()=>void save()}>
      {retry?'Thử lại đồng bộ':status==='ACTIVE'?'Kích hoạt lại':'Ngừng hoạt động'}
    </button>
    {error&&<p role="alert" className="status-error">{error}</p>}
  </div>;
}
