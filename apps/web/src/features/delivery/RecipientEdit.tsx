import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {AreaFilter} from '../customers/AreaFilter.js';

const path='/api/v1/sales-documents/{kind}/{id}/metadata' as const;
type Metadata=paths[typeof path]['get']['responses'][200]['content']['application/json'];
type Form={name:string;phone:string;address:string;provinceCode:string;wardCode:string;expectedAt:string};
// Ô ngày giờ luôn theo giờ Việt Nam, không theo múi giờ của máy.
const localTime=(iso:string|null|undefined)=>iso?new Date(new Date(iso).getTime()+7*3600000).toISOString().slice(0,16):'';
const formOf=(m:Metadata):Form=>({name:m.recipient?.name??'',phone:m.recipient?.phone??'',address:m.recipient?.address??'',
  provinceCode:m.recipient?.provinceCode??'',wardCode:m.recipient?.wardCode??'',expectedAt:localTime(m.expectedAt)});
class Changed extends Error {}

/** Sửa người nhận và ngày giao dự kiến khi hàng chưa được lấy. Không đổi hồ sơ khách, dòng hàng hay tiền. */
export function RecipientEdit({id}:{id:string}) {
  const [open,setOpen]=useState(false);
  return <details className="work-fold" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Sửa người nhận</summary>
    {open&&<RecipientForm id={id} close={()=>setOpen(false)}/>}</details>;
}
function RecipientForm({id,close}:{id:string;close:()=>void}) {
  const cache=useQueryClient();
  const key=['shipment-metadata',id];
  const [draft,edit]=useState<Form>();
  const saved=useQuery({queryKey:key,retry:false,gcTime:0,staleTime:Infinity,queryFn:async({signal})=>{
    const r=await api.GET(path,{signal,params:{path:{kind:'SHIPMENT',id}}});
    if(!r.data)throw new Error(r.error?.detail??'Không đọc được thông tin người nhận.');
    return r.data;
  }});
  const base=saved.data&&formOf(saved.data),form=draft??base;
  const recipientChanged=!!form&&!!base&&(['name','phone','address','provinceCode','wardCode'] as const).some(k=>form[k].trim()!==base[k]);
  const timeChanged=!!form&&!!base&&form.expectedAt!==base.expectedAt;
  const phoneOk=!!form&&/^\+?[0-9]{7,15}$/u.test(form.phone.trim()),areaOk=!!form&&!form.provinceCode===!form.wardCode;
  const ready=!!form&&!!form.name.trim()&&!!form.address.trim()&&phoneOk&&areaOk&&(recipientChanged||timeChanged);
  const refresh=()=>Promise.all(['shipment','shipments','invoice','invoices','print-snapshot'].map(name=>cache.invalidateQueries({queryKey:[name]})));
  const save=useMutation({mutationFn:async({form:f,current}:{form:Form;current:Metadata})=>{
    const r=await api.PATCH(path,{params:{path:{kind:'SHIPMENT',id}},body:{expectedVersion:current.version,
      ...(current.shipmentVersion!==undefined&&{expectedShipmentVersion:current.shipmentVersion}),
      ...(recipientChanged&&{recipient:{name:f.name.trim(),phone:f.phone.trim(),address:f.address.trim(),provinceCode:f.provinceCode||null,wardCode:f.wardCode||null}}),
      ...(timeChanged&&{expectedAt:f.expectedAt?f.expectedAt+':00+07:00':null})}});
    if(r.data)return r.data;
    if(r.response.status===409)throw new Changed(r.error?.detail);
    throw new Error(r.error?.detail??'Không lưu được người nhận.');
  },onSuccess:async()=>{await refresh();close();},
  // Giữ nội dung đang nhập, chỉ đọc lại bản đã lưu để người dùng đối chiếu rồi tự lưu lại.
  onError:async(error,{form:f})=>{if(error instanceof Changed){edit(f);await Promise.all([saved.refetch(),refresh()]);}}});
  if(saved.isPending)return <p role="status">Đang tải người nhận…</p>;
  if(!saved.data||!form)return <p role="alert">{saved.error?.message} <button type="button" className="text-link" onClick={()=>void saved.refetch()}>Tải lại</button></p>;
  if(!saved.data.canEditRecipient)return <p role="status">Đơn đã lấy hàng hoặc đã hủy nên không sửa được người nhận.</p>;
  const now=saved.data.recipient,set=(next:Partial<Form>)=>edit({...form,...next});
  return <form className="work-form" onSubmit={e=>{e.preventDefault();if(ready&&!save.isPending)save.mutate({form,current:saved.data});}}>
    {save.error instanceof Changed?<p role="alert">Vận đơn vừa được người khác thay đổi. Bản đang lưu: {now?.name} · {now?.phone} · {now?.address}. Nội dung bạn nhập vẫn còn, kiểm tra rồi lưu lại.</p>
      :save.error&&<p role="alert">{save.error.message}</p>}
    <fieldset disabled={save.isPending}><legend className="sr-only">Thông tin người nhận</legend>
      <div className="work-fields">
        <label className="field">Tên người nhận<input required maxLength={120} value={form.name} onChange={e=>set({name:e.target.value})}/></label>
        <label className="field">Điện thoại nhận<input required inputMode="tel" maxLength={16} value={form.phone} aria-invalid={!phoneOk||undefined} onChange={e=>set({phone:e.target.value})}/>
          {!phoneOk&&<small className="field-error">Nhập 7 đến 15 chữ số.</small>}</label>
        <label className="field work-wide">Địa chỉ nhận<input required maxLength={400} value={form.address} onChange={e=>set({address:e.target.value})}/></label>
        <AreaFilter empty="Chưa chọn" province={form.provinceCode} ward={form.wardCode} onChange={(provinceCode,wardCode)=>set({provinceCode,wardCode})}/>
        <label className="field">Dự kiến giao<input type="datetime-local" aria-label="Dự kiến giao (giờ Việt Nam)" value={form.expectedAt} onChange={e=>set({expectedAt:e.target.value})}/></label>
      </div>
      {!areaOk&&<p className="work-hint">Chọn phường/xã của tỉnh/thành này.</p>}
    </fieldset>
    <p className="work-hint">Chỉ đổi trên vận đơn này, không đổi hồ sơ khách.</p>
    <div className="work-inline"><button type="submit" className="button" disabled={!ready||save.isPending}>{save.isPending?'Đang lưu…':'Lưu người nhận'}</button>
      <button type="button" className="button secondary" disabled={save.isPending} onClick={close}>Bỏ thay đổi</button></div>
  </form>;
}
