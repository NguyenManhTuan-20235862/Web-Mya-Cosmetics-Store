import {useEffect,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useBlocker} from 'react-router';
import {api} from '@mya/api-client';
import {DiscardNotice} from '../attributes/catalog-form.js';
import {SettingsSidebar} from '../attributes/SettingsSidebar.js';
import { SettingsCard, SettingsRow } from '../attributes/SettingsRows.js';
export const deliverySettingsPath='/settings/delivery';
export const settingsKey=['delivery-settings'];
export async function fetchDeliverySettings(signal:AbortSignal) {
  const r=await api.GET('/api/v1/settings/delivery',{signal});
  if(!r.data)throw new Error(r.error?.detail??'Không đọc được thiết lập giao hàng.');
  return r.data;
}
export function DeliverySettings() {
  const cache=useQueryClient();
  const query=useQuery({queryKey:settingsKey,retry:false,queryFn:({signal})=>fetchDeliverySettings(signal)});
  const [edit,setEdit]=useState<{version:number;defaultDelivery:boolean}>();
  const [pending,wait]=useState(false),[error,show]=useState(''),[notice,tell]=useState('');
  const [discarding,setDiscarding]=useState(false),inFlight=useRef(false);
  const blocker=useBlocker(!!edit||pending);
  const confirming=!!edit&&(discarding||blocker.state==='blocked');
  useEffect(()=>{if(!edit&&!pending&&blocker.state==='blocked')blocker.reset();},[edit,pending,blocker]);
  useEffect(()=>{
    if(!edit&&!pending)return;
    const warn=(e:BeforeUnloadEvent)=>e.preventDefault();
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[edit,pending]);
  function keep(){setDiscarding(false);blocker.reset?.();}
  function discard(){
    if(inFlight.current)return;
    setEdit(undefined);setDiscarding(false);show('');
    if(blocker.state==='blocked')blocker.proceed();
  }
  async function save() {
    if(!edit||inFlight.current||confirming)return;
    inFlight.current=true;wait(true);show('');tell('');
    try{
      const r=await api.POST('/api/v1/settings/delivery',{body:{defaultDelivery:edit.defaultDelivery,expectedVersion:edit.version}});
      if(!r.data){if(r.response.status===409){setEdit(undefined);await query.refetch();}throw new Error(r.error?.detail??'Không lưu được thiết lập.');}
      cache.setQueryData(settingsKey,r.data);setEdit(undefined);tell('Đã lưu thiết lập.');
    }catch(e){setEdit(undefined);show(e instanceof Error? e.message:'Không lưu được thiết lập.');}
    finally{inFlight.current=false;wait(false);}
  }
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" /><article className="settings-cards"><h1 className="sr-only">Thiết lập Giao hàng</h1>
      <SettingsCard titleId="delivery-default" title="Chế độ bán mặc định" note="Giao hàng luôn bật. Thay đổi chỉ áp dụng khi mở giỏ bán hàng mới."
        end={notice&&<p role="status">{notice}</p>}>
        {query.isPending&&<p role="status" className="settings-card-body">Đang tải…</p>}{query.error&&<div className="settings-card-body"><p role="alert">{query.error.message}</p><button type="button" className="button secondary" onClick={()=>void query.refetch()}>Thử lại</button></div>}
        {query.data&&!query.error&&<><SettingsRow name="Mặc định chọn Bán giao hàng" note="Màn Bán hàng mở sẵn ở chế độ Bán giao hàng." field="default-delivery">
          <input id="default-delivery" className="settings-switch" type="checkbox" checked={edit?.defaultDelivery??query.data.defaultDelivery} disabled={pending||confirming}
          onChange={e=>{show('');tell('');setEdit(e.target.checked===query.data.defaultDelivery?undefined:{version:edit?.version??query.data.version,defaultDelivery:e.target.checked});}}/></SettingsRow>
          {!confirming&&<div className="settings-card-foot">
          <button type="button" className="button secondary" disabled={pending||!edit} onClick={()=>setDiscarding(true)}>Bỏ qua</button>
          <button type="button" className="button" disabled={pending||!edit} onClick={()=>void save()}>Lưu thiết lập</button>
          </div>}</>}
        {confirming&&!pending&&<div className="settings-card-body"><DiscardNotice onKeep={keep} onDiscard={discard}/></div>}
        {error&&<p role="alert" className="status-error settings-card-body">{error}</p>}
      </SettingsCard>
      <SettingsCard titleId="delivery-returns" title="Chuyển hoàn">
        <SettingsRow name="Xác nhận hàng chuyển hoàn" note="Luôn yêu cầu xác nhận hàng thực nhận. Không kết nối hãng vận chuyển.">Luôn bật</SettingsRow>
        <SettingsRow name="Vận đơn" note="Theo dõi giao hàng và chuyển hoàn." to="/orders/shipments" />
      </SettingsCard>
    </article>
  </div>;
}
