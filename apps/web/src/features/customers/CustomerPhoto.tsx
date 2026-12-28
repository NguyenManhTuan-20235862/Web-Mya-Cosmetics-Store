import {useState} from 'react';
import {api} from '@mya/api-client';

const photo='/api/v1/customers/{id}/photo';
export function CustomerPhoto({id,name,version,hasPhoto,canEdit,updated}:{
  id:string;name:string;version:number;hasPhoto:boolean;canEdit:boolean;updated:()=>void;
}){
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  async function update(file?:File){
    if(pending)return;
    if(file&&file.size>2*1024*1024){setError('Ảnh không được vượt quá 2 MB.');return;}
    if(file&&!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Chỉ nhận JPG, PNG, WebP.');return;}
    const params={path:{id},query:{expectedVersion:version}};
    setError('');setPending(true);
    try{
      const result=file?await api.PUT(photo,{params,body:'',bodySerializer:()=>file,headers:{'content-type':file.type}}):
        await api.DELETE(photo,{params});
      if(result.response.status===403)window.dispatchEvent(new Event('mya:permission-denied'));
      if(!result.data)throw new Error(result.error?.detail??'Không cập nhật được ảnh.');
      updated();
    }catch(issue){setError(issue instanceof Error?issue.message:'Không cập nhật được ảnh.');}
    finally{setPending(false);}
  }
  return <>
    {hasPhoto&&<img className="customers-photo" width={56} height={56} alt={'Ảnh '+name} src={'/api/v1/customers/'+id+'/photo?v='+version} />}
    {canEdit&&<div className="customers-photo-actions"><span className="work-hint">JPG, PNG hoặc WebP, tối đa 2 MB</span>
      <label className="button secondary file-button">{hasPhoto?'Đổi ảnh':'Thêm ảnh'}<input type="file" className="sr-only" aria-label="Ảnh khách hàng" accept="image/jpeg,image/png,image/webp" disabled={pending}
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void update(file);}}/></label>
      {hasPhoto&&<button className="button secondary" type="button" disabled={pending} onClick={()=>{if(window.confirm('Gỡ ảnh khách hàng?'))void update();}}>Gỡ ảnh</button>}</div>}
    {error&&<p role="alert" className="status-error">{error}</p>}
  </>;
}
