import {useState,type FormEvent} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {api,type components} from '@mya/api-client';
import {employeeData} from './EmployeeDirectory.js';

type Row=components['schemas']['EmployeeDetail'];
const blank={displayName:'',code:'',phone:'',email:'',birthDate:'',gender:'',address:'',notes:''};
export function EmployeeEditor({row,close,saved}:{row:Row|null;close:()=>void;saved:(row:Row)=>void}) {
  const [form,setForm]=useState(()=>row?{displayName:row.displayName,code:row.code??'',phone:row.phone??'',email:row.email??'',
    birthDate:row.birthDate??'',gender:row.gender??'',address:row.address??'',notes:row.notes??''}:blank);
  const [requestId]=useState(()=>crypto.randomUUID());
  const [uncertain,setUncertain]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const change=(key:keyof typeof blank,value:string)=>setForm(old=>({...old,[key]:value}));
  async function submit(e:FormEvent) {
    e.preventDefault();
    const displayName=form.displayName.trim();
    const data={displayName,phone:form.phone.trim()||null,email:form.email.trim()||null,birthDate:form.birthDate||null,
      gender:form.gender as 'MALE'|'FEMALE'|'OTHER'||null,address:form.address.trim()||null,notes:form.notes.trim()||null};
    if(!displayName){setError('Vui lòng nhập họ tên.');return;}
    if(row?.code&&!form.code.trim()){setError('Không được xóa mã đã cấp.');return;}
    setPending(true);setError('');
    try {
      const code=form.code.trim();
      const out=row?await api.PATCH('/api/v1/employees/{id}',{params:{path:{id:row.id}},body:{...data,expectedVersion:row.version,...(code?{code}:{})}}):
        await api.POST('/api/v1/employees',{body:{...data,requestId,...(code?{code}:{})}});
      setUncertain(false);
      saved(employeeData(out,'Không lưu được hồ sơ.'));
    }catch(error){
      if(error instanceof TypeError){setUncertain(true);setError('Chưa biết hồ sơ đã lưu hay chưa. Gửi lại nội dung cũ hoặc tải lại danh sách.');}
      else setError(error instanceof Error?error.message:'Không lưu được hồ sơ.');
    }finally{setPending(false);}
  }
  function cancel() {
    if(pending)return;
    const initial=row?{displayName:row.displayName,code:row.code??'',phone:row.phone??'',email:row.email??'',
      birthDate:row.birthDate??'',gender:row.gender??'',address:row.address??'',notes:row.notes??''}:blank;
    if(JSON.stringify(initial)!==JSON.stringify(form)&&!window.confirm('Bỏ thay đổi chưa lưu?'))return;
    close();
  }
  return <Dialog.Root open onOpenChange={open=>{if(!open)cancel();}}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content">
      <Dialog.Title>{row?'Sửa hồ sơ':'Thêm nhân viên'}</Dialog.Title>
      <Dialog.Description>Chỉnh hồ sơ làm việc, không thay đổi quyền đăng nhập.</Dialog.Description>
      <form className="work-form employee-form" onSubmit={submit}>
      <fieldset disabled={pending||uncertain} className="work-fields">
        <label className="field">Họ tên<input autoFocus value={form.displayName} onChange={e=>change('displayName',e.target.value)} required maxLength={100} /></label>
        <label className="field">Mã nhân viên<input value={form.code} onChange={e=>change('code',e.target.value)} placeholder="Để trống để tự sinh mã" maxLength={64} /></label>
        <label className="field">Điện thoại<input type="tel" value={form.phone} onChange={e=>change('phone',e.target.value)} maxLength={20} /></label>
        <label className="field">Email<input type="email" value={form.email} onChange={e=>change('email',e.target.value)} maxLength={254} /></label>
        <label className="field">Ngày sinh<input type="date" value={form.birthDate} onChange={e=>change('birthDate',e.target.value)} /></label>
        <label className="field">Giới tính<select value={form.gender} onChange={e=>change('gender',e.target.value)}><option value="">Chưa có</option>
          <option value="FEMALE">Nữ</option><option value="MALE">Nam</option><option value="OTHER">Khác</option></select></label>
        <label className="field work-wide">Địa chỉ<textarea value={form.address} onChange={e=>change('address',e.target.value)} maxLength={500} /></label>
        <label className="field work-wide">Ghi chú<textarea value={form.notes} onChange={e=>change('notes',e.target.value)} maxLength={1000} /></label>
      </fieldset>
      {error&&<p role="alert" className="status-error">{error}</p>}
      <div className="dialog-foot"><button type="button" className="button secondary" disabled={pending} onClick={cancel}>Bỏ qua</button>
        <button type="submit" className="button" disabled={pending}>{uncertain?'Gửi lại':'Lưu hồ sơ'}</button></div></form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

const avatar='/api/v1/employees/{id}/avatar';
export function EmployeeAvatar({row,updated}:{row:Row;updated:()=>void}) {
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  async function update(file?:File) {
    if(pending)return;
    if(file&&file.size>2*1024*1024){setError('Ảnh không được vượt quá 2 MB.');return;}
    if(file&&!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Chỉ nhận JPG, PNG, WebP.');return;}
    const params={path:{id:row.id},query:{expectedVersion:row.version}};
    setError('');setPending(true);
    try{
      const out=file?await api.PUT(avatar,{params,body:'',bodySerializer:()=>file,headers:{'content-type':file.type}}):
        await api.DELETE(avatar,{params});
      employeeData(out,'Không cập nhật được ảnh.');
      updated();
    }catch(error){setError(error instanceof Error?error.message:'Không cập nhật được ảnh.');}
    finally{setPending(false);}
  }
  return <div className="employee-actions">
    {row.hasAvatar?<img width={64} height={64} alt={'Ảnh '+row.displayName} src={'/api/v1/employees/'+row.id+'/avatar?v='+row.version} />:null}
    <label className="button secondary file-button">{row.hasAvatar?'Đổi ảnh':'Thêm ảnh'}<input type="file" className="sr-only" aria-label="Ảnh nhân viên" accept="image/jpeg,image/png,image/webp" disabled={pending}
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void update(file);}} /></label>
    {row.hasAvatar&&<button className="button secondary" type="button" disabled={pending} onClick={()=>{if(window.confirm('Gỡ ảnh nhân viên?'))void update();}}>Gỡ ảnh</button>}
    <small>JPG, PNG hoặc WebP, tối đa 2 MB</small>
    {error&&<p role="alert" className="status-error">{error}</p>}
  </div>;
}
