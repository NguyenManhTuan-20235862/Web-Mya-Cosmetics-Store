import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
export const deliverySettingsPath='/settings/delivery';
export const settingsKey=['delivery-settings'];
export async function fetchDeliverySettings(signal:AbortSignal) {
  const r=await api.GET('/api/v1/settings/delivery',{signal});
  if(!r.data)throw new Error(r.error?.detail??'Không đọc được thiết lập giao hàng.');
  return r.data;
}
export function DeliverySettings() {
  const cache=useQueryClient();
  const query=useQuery({queryKey:settingsKey,queryFn:({signal})=>fetchDeliverySettings(signal)});
  const [edit,setEdit]=useState<{version:number;defaultDelivery:boolean}>();
  const [pending,wait]=useState(false),[error,show]=useState(''),[notice,tell]=useState('');
  async function save() {
    if(!edit||pending)return;
    wait(true);show('');tell('');
    try{
      const r=await api.POST('/api/v1/settings/delivery',{body:{defaultDelivery:edit.defaultDelivery,expectedVersion:edit.version}});
      if(!r.data){if(r.response.status===409){setEdit(undefined);await query.refetch();}throw new Error(r.error?.detail??'Không lưu được thiết lập.');}
      cache.setQueryData(settingsKey,r.data);setEdit(undefined);tell('Đã lưu thiết lập.');
    }catch(e){show(e instanceof Error? e.message:'Không lưu được thiết lập.');}
    finally{wait(false);}
  }
  return <section className="card"><h1>Thiết lập Giao hàng</h1><Link to="/orders/shipments">Vận đơn</Link>
    <p>Giao hàng luôn bật trong môi trường thử. Thay đổi chỉ áp dụng khi mở giỏ bán hàng mới.</p>
    {query.isPending&&<p role="status">Đang tải…</p>}{query.error&&<p role="alert">{query.error.message}</p>}
    {query.data&&!query.error&&<><label><input type="checkbox" checked={edit?.defaultDelivery??query.data.defaultDelivery} disabled={pending}
      onChange={e=>setEdit({version:edit?.version??query.data.version,defaultDelivery:e.target.checked})}/> Mặc định chọn Bán giao hàng</label>{' '}
      <button type="button" className="button" disabled={pending||!edit} onClick={()=>void save()}>Lưu thiết lập</button></>}
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <p>Chuyển hoàn luôn yêu cầu xác nhận hàng thực nhận. Không kết nối hãng vận chuyển.</p>
  </section>;
}
