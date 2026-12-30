import {useState} from 'react';
import {api} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import { askConfirm } from '../../app/confirm.js';

const photo='/api/v1/customers/{id}/photo';
/** Báo lỗi nếu tệp không dùng được làm ảnh khách. */
export function photoIssue(file:File){
  if(file.size>2*1024*1024)return 'Ảnh không được vượt quá 2 MB.';
  return ['image/jpeg','image/png','image/webp'].includes(file.type)?'':'Chỉ nhận JPG, PNG, WebP.';
}
/** Tải ảnh mới lên, hoặc gỡ ảnh khi không có tệp. */
export async function saveCustomerPhoto(id:string,version:number,file?:File){
  const params={path:{id},query:{expectedVersion:version}};
  const result=file?await api.PUT(photo,{params,body:'',bodySerializer:()=>file,headers:{'content-type':file.type}}):
    await api.DELETE(photo,{params});
  if(result.response.status===403)window.dispatchEvent(new Event('mya:permission-denied'));
  if(!result.data)throw new Error(result.error?.detail??'Không cập nhật được ảnh.');
}
export const customerPhotoUrl=(id:string,version:number)=>'/api/v1/customers/'+id+'/photo?v='+version;

export function CustomerPhoto({id,name,version,hasPhoto,canEdit,updated}:{
  id:string;name:string;version:number;hasPhoto:boolean;canEdit:boolean;updated:()=>void;
}){
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  async function update(file?:File){
    if(pending)return;
    const wrong=file&&photoIssue(file);
    if(wrong){setError(wrong);return;}
    setError('');setPending(true);
    try{await saveCustomerPhoto(id,version,file);updated();}
    catch(issue){setError(issue instanceof Error?issue.message:'Không cập nhật được ảnh.');}
    finally{setPending(false);}
  }
  return <div className="customer-photo">
    <span className="customer-avatar">{hasPhoto?<img alt={'Ảnh '+name} src={customerPhotoUrl(id,version)}/>:<ListToolbarIcon name="user"/>}</span>
    {canEdit&&<div className="customer-photo-actions">
      <label className="text-link">{hasPhoto?'Đổi ảnh':'Thêm ảnh'}<input type="file" className="sr-only" aria-label="Ảnh khách hàng" title="JPG, PNG hoặc WebP, tối đa 2 MB" accept="image/jpeg,image/png,image/webp" disabled={pending}
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void update(file);}}/></label>
      {hasPhoto&&<button className="text-link" type="button" disabled={pending} onClick={()=>void askConfirm({title:'Gỡ ảnh khách hàng?',action:'Gỡ ảnh',danger:true}).then(ok=>{if(ok)void update();})}>Gỡ ảnh</button>}</div>}
    {error&&<p role="alert" className="status-error">{error}</p>}
  </div>;
}
