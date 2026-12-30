import {useState,useRef} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {useAssignees} from './shipment-batch.js';
import {ShipmentPopup} from './ShipmentPopup.js';
import type {Detail} from './Shipments.js';

export function ShipmentAssignment({shipment:s,close}:{shipment:Detail;close:()=>void}) {
  const [q,search]=useState(''),[chosen,choose]=useState(s.assigneeId??'');
  const queryClient=useQueryClient();
  const pending=useRef<{requestId:string;assigneeId:string|null}|undefined>(undefined);
  const options=useAssignees(q,true);
  const save=useMutation({mutationFn:async()=>{
    const assigneeId=chosen||null;
    if(!pending.current||pending.current.assigneeId!==assigneeId)pending.current={requestId:crypto.randomUUID(),assigneeId};
    const response=await api.POST('/api/v1/shipments/{id}/assignment',{params:{path:{id:s.id}},
      body:{...pending.current,expectedVersion:s.version}});
    if(!response.data)throw new Error(response.error?.detail??'Không lưu được phân công.');
    return response.data;
  },onSuccess:async()=>{
    await Promise.all([queryClient.invalidateQueries({queryKey:['shipments']}),queryClient.invalidateQueries({queryKey:['shipment',s.id]})]);
    close();
  }});
  return <ShipmentPopup title={'Người giao '+s.code} close={close}>
    <form className="shipment-popup-body" onSubmit={event=>{event.preventDefault();save.mutate();}}>
      <label className="field">Tìm nhân viên<input value={q} maxLength={100} onChange={e=>search(e.target.value)} disabled={save.isPending}/></label>
      {options.error&&<p role="alert">{options.error.message}</p>}
      <label className="field">Người giao nội bộ<select value={chosen} disabled={options.isPending||options.isError||save.isPending}
        onChange={e=>choose(e.target.value)}>
        <option value="">Chưa phân công</option>
        {chosen&&!options.data?.items.some(e=>e.id===chosen)&&<option value={chosen} disabled>{chosen===s.assigneeId?s.assigneeName:'Nhân viên đã chọn'}</option>}
        {options.data?.items.map(e=><option key={e.id} value={e.id}>{e.code?e.code+' · ':''}{e.name}</option>)}
      </select></label>
      {options.data?.truncated&&<p className="work-hint">Hiển thị 100 nhân viên đầu tiên. Tìm theo tên hoặc mã để thu hẹp.</p>}
      <div className="dialog-foot">{save.error&&<p role="alert">{save.error.message}</p>}
        <button type="button" className="button secondary" onClick={close}>Bỏ qua</button>
        <button type="submit" className="button" disabled={save.isPending||options.isPending||options.isError||
          (chosen||null)===s.assigneeId||!!chosen&&!options.data?.items.some(e=>e.id===chosen)}>{save.isPending?'Đang lưu…':'Lưu'}</button></div>
    </form>
  </ShipmentPopup>;
}
