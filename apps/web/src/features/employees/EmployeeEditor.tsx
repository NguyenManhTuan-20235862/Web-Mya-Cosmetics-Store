import {useEffect,useId,useState,type FormEvent} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {api,type components} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {DiscardNotice,useDraftDismiss} from '../attributes/catalog-form.js';
import {photoIssue} from '../customers/CustomerPhoto.js';
import {employeeData} from './EmployeeDirectory.js';
import { askConfirm } from '../../app/confirm.js';
import { returnFocus } from '../../app/return-focus.js';

type Row=components['schemas']['EmployeeDetail'];
const avatar='/api/v1/employees/{id}/avatar';
const avatarUrl=(row:Row)=>'/api/v1/employees/'+row.id+'/avatar?v='+row.version;
/** Tải ảnh mới lên, hoặc gỡ ảnh khi không có tệp. */
async function saveAvatar(row:Row,file?:File) {
  const params={path:{id:row.id},query:{expectedVersion:row.version}};
  const out=file?await api.PUT(avatar,{params,body:'',bodySerializer:()=>file,headers:{'content-type':file.type}}):
    await api.DELETE(avatar,{params});
  employeeData(out,'Không cập nhật được ảnh.');
}
const blank={displayName:'',code:'',phone:'',email:'',birthDate:'',gender:'',address:'',notes:''};
export function EmployeeEditor({row,close,saved}:{row:Row|null;close:()=>void;saved:(row:Row)=>void}) {
  const [form,setForm]=useState(()=>row?{displayName:row.displayName,code:row.code??'',phone:row.phone??'',email:row.email??'',
    birthDate:row.birthDate??'',gender:row.gender??'',address:row.address??'',notes:row.notes??''}:blank);
  const [requestId]=useState(()=>crypto.randomUUID());
  const [uncertain,setUncertain]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const formId=useId();
  const discard=useDraftDismiss();
  /** Ảnh chọn trong hộp chỉ gửi sau khi lưu hồ sơ: chưa đổi, tệp mới, hoặc gỡ ảnh. */
  const [photo,setPhoto]=useState<{file?:File;url?:string}>();
  const [photoError,setPhotoError]=useState('');
  /** Hồ sơ đã lưu nhưng ảnh chưa lên; gửi lại chỉ gửi ảnh. */
  const [stored,setStored]=useState<Row>();
  useEffect(()=>()=>{if(photo?.url)URL.revokeObjectURL(photo.url);},[photo]);
  function choosePhoto(file?:File) {
    if(!file)return;
    const wrong=photoIssue(file);
    setPhotoError(wrong);
    if(!wrong)setPhoto({file,url:URL.createObjectURL(file)});
  }
  async function finish(profile:Row) {
    if(photo) {
      try{await saveAvatar(profile,photo.file);}
      catch(error){setStored(profile);setError('Đã lưu hồ sơ, chưa cập nhật được ảnh. '+(error instanceof Error?error.message:''));return;}
    }
    saved(profile);
  }
  const change=(key:keyof typeof blank,value:string)=>setForm(old=>({...old,[key]:value}));
  async function submit(e:FormEvent) {
    e.preventDefault();
    if(pending||discard.confirming)return;
    if(stored){setPending(true);setError('');try{await finish(stored);}finally{setPending(false);}return;}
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
      await finish(employeeData(out,'Không lưu được hồ sơ.'));
    }catch(error){
      if(error instanceof TypeError){setUncertain(true);setError('Chưa biết hồ sơ đã lưu hay chưa. Gửi lại nội dung cũ hoặc tải lại danh sách.');}
      else setError(error instanceof Error?error.message:'Không lưu được hồ sơ.');
    }finally{setPending(false);}
  }
  function cancel() {
    if(pending)return;
    if(stored){saved(stored);return;}
    const initial=row?{displayName:row.displayName,code:row.code??'',phone:row.phone??'',email:row.email??'',
      birthDate:row.birthDate??'',gender:row.gender??'',address:row.address??'',notes:row.notes??''}:blank;
    discard.request(!!photo||JSON.stringify(initial)!==JSON.stringify(form),close);
  }
  const image=photo?photo.url:row?.hasAvatar?avatarUrl(row):undefined;
  return <Dialog.Root open onOpenChange={open=>{if(!open)cancel();}}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content {...returnFocus} className="dialog-content supplier-editor customer-editor customer-editor-full" aria-describedby={undefined} onInteractOutside={e=>e.preventDefault()}>
      <Dialog.Title>{row?'Sửa nhân viên':'Tạo nhân viên'}</Dialog.Title>
      <form id={formId} className="customer-form" onSubmit={submit}>
      <fieldset disabled={pending||uncertain||!!stored} className="customer-form-body">
        <div className="customer-form-main">
          <div className="customer-form-grid">
            <label className="field">Họ tên<input data-autofocus value={form.displayName} placeholder="Bắt buộc" onChange={e=>change('displayName',e.target.value)} required maxLength={100} /></label>
            <label className="field">Mã nhân viên<input value={form.code} onChange={e=>change('code',e.target.value)} placeholder="Để trống để tự sinh mã" maxLength={64} /></label>
            <label className="field">Điện thoại<input type="tel" value={form.phone} onChange={e=>change('phone',e.target.value)} maxLength={20} /></label>
            <label className="field">Email<input type="email" placeholder="email@gmail.com" value={form.email} onChange={e=>change('email',e.target.value)} maxLength={254} /></label>
            <label className="field">Ngày sinh<input type="date" value={form.birthDate} onChange={e=>change('birthDate',e.target.value)} /></label>
            <label className="field">Giới tính<select value={form.gender} onChange={e=>change('gender',e.target.value)}><option value="">Chọn giới tính</option>
              <option value="FEMALE">Nữ</option><option value="MALE">Nam</option><option value="OTHER">Khác</option></select></label>
          </div>
          <div className="customer-photo">
            <span className="customer-avatar">{image?<img alt="Ảnh nhân viên" src={image} />:<ListToolbarIcon name="user" />}</span>
            <div className="customer-photo-actions"><label className="text-link">{image?'Đổi ảnh':'Thêm ảnh'}<input type="file" className="sr-only" aria-label="Ảnh nhân viên" accept="image/jpeg,image/png,image/webp"
              onChange={e=>{const file=e.target.files?.[0];e.target.value='';choosePhoto(file);}} /></label>
              {image&&<button type="button" className="text-link" onClick={()=>{setPhotoError('');setPhoto(row?.hasAvatar?{}:undefined);}}>Gỡ ảnh</button>}</div>
            <span className="work-hint">Tối đa 2 MB</span>
            {photoError&&<p role="alert" className="status-error">{photoError}</p>}
          </div>
        </div>
        <label className="field">Địa chỉ<textarea rows={2} value={form.address} placeholder="Nhập địa chỉ" onChange={e=>change('address',e.target.value)} maxLength={500} /></label>
        <label className="field">Ghi chú<textarea rows={3} value={form.notes} placeholder="Nhập ghi chú" onChange={e=>change('notes',e.target.value)} maxLength={1000} /></label>
      </fieldset>
      {error&&<p role="alert" className="status-error">{error}</p>}
      </form>
      {discard.confirming?<DiscardNotice onKeep={discard.keep} onDiscard={close} />:<div className="dialog-foot">
        <button type="button" className="button secondary" disabled={pending} onClick={cancel}>{stored?'Đóng, giữ hồ sơ':'Bỏ qua'}</button>
        <button type="submit" form={formId} className="button" disabled={pending}>{pending?'Đang lưu…':stored?'Tải lại ảnh':uncertain?'Gửi lại':'Lưu'}</button></div>}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function EmployeeAvatar({row,updated}:{row:Row;updated:()=>void}) {
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  async function update(file?:File) {
    if(pending)return;
    const wrong=file&&photoIssue(file);
    if(wrong){setError(wrong);return;}
    setError('');setPending(true);
    try{await saveAvatar(row,file);updated();}
    catch(error){setError(error instanceof Error?error.message:'Không cập nhật được ảnh.');}
    finally{setPending(false);}
  }
  return <div className="customer-photo">
    <span className="customer-avatar">{row.hasAvatar?<img alt={'Ảnh '+row.displayName} src={avatarUrl(row)} />:<ListToolbarIcon name="user" />}</span>
    <div className="customer-photo-actions">
      <label className="text-link">{row.hasAvatar?'Đổi ảnh':'Thêm ảnh'}<input type="file" className="sr-only" aria-label="Ảnh nhân viên" title="JPG, PNG hoặc WebP, tối đa 2 MB" accept="image/jpeg,image/png,image/webp" disabled={pending}
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void update(file);}} /></label>
      {row.hasAvatar&&<button className="text-link" type="button" disabled={pending} onClick={()=>void askConfirm({title:'Gỡ ảnh nhân viên?',action:'Gỡ ảnh',danger:true}).then(ok=>{if(ok)void update();})}>Gỡ ảnh</button>}</div>
    {error&&<p role="alert" className="status-error">{error}</p>}
  </div>;
}
