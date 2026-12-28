import {useState} from 'react';
import {useMutation} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {useCashbookRequest} from '../cashbook/cashbook-request.js';

type Booking=components['schemas']['BookingListItem'];
const localDay=(value:string)=>{const at=Date.parse(value);return Number.isFinite(at)?new Date(at+7*3600_000).toISOString().slice(0,10):'';};
export function BookingLifecycle({booking,admin,onChanged}:{booking:Booking&{version:number};admin:boolean;onChanged:()=>Promise<unknown>}){
 const [mode,setMode]=useState<'finish'|'date'|null>(null),[reason,setReason]=useState(''),[day,setDay]=useState(()=>localDay(booking.bookedAt??booking.createdAt)),[confirmed,setConfirmed]=useState(false);
 const request=useCashbookRequest();
 const op=useMutation({mutationFn:async()=>{
  const base={expectedVersion:booking.version,confirmed:true as const};
  const r=mode==='date'?await api.PATCH('/api/v1/bookings/{id}/booked-date',{params:{path:{id:booking.id}},body:{...base,bookedDate:day,requestId:request.issue({...base,bookingId:booking.id,day})}})
   :await api.POST('/api/v1/bookings/{id}/finish',{params:{path:{id:booking.id}},body:{...base,reason,requestId:request.issue({...base,bookingId:booking.id,reason})}});
  if(!r.data)throw new Error(r.error?.detail??'Không xác nhận được thao tác.');
  return r.data;
 },onSuccess:async()=>{request.finish();setMode(null);setConfirmed(false);setReason('');await onChanged();}});
 return <div className="work-form">
  <div className="work-inline">{booking.canFinish&&<button className="button secondary" type="button" disabled={op.isPending} onClick={()=>{setMode('finish');setConfirmed(false);}}>Kết thúc không giao</button>}
  {admin&&<button className="button secondary" type="button" disabled={op.isPending} onClick={()=>{setMode('date');setConfirmed(false);}}>Sửa ngày đặt</button>}</div>
  {mode&&<form className="work-form" onSubmit={e=>{e.preventDefault();if(confirmed&&!op.isPending)op.mutate();}}>
   {mode==='finish'?<><p>Phiếu kết thúc, không trừ tồn hoặc tự hoàn cọc. Cọc còn lại (nếu có) chờ Admin hoàn.</p><label className="field">Lý do kết thúc<textarea required maxLength={500} value={reason} disabled={op.isPending} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label></>:
    <><p>Chỉ sửa ngày đặt, không đổi ngày lập hoặc giao dịch tiền.</p><label className="field">Ngày đặt mới<input type="date" required max={localDay(new Date().toISOString())} value={day} disabled={op.isPending} onChange={e=>{setDay(e.target.value);setConfirmed(false);}}/></label></>}
   <label className="work-choice"><input type="checkbox" checked={confirmed} disabled={op.isPending} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận thao tác</label>
   {op.error&&<p role="alert">{op.error.message}</p>}
   <div className="work-inline"><button className="button" disabled={op.isPending||!confirmed||(mode==='finish'?!reason.trim():!day)}>Lưu {mode==='date'?'ngày đặt':'kết thúc'}</button><button type="button" className="button secondary" disabled={op.isPending} onClick={()=>{setMode(null);op.reset();}}>Quay lại</button></div>
  </form>}
 </div>;
}
export function BookingMerge({rows,ids,onChanged}:{rows:Booking[];ids:ReadonlySet<string>;onChanged:()=>Promise<unknown>}){
 const [open,setOpen]=useState(false),[primary,setPrimary]=useState(''),[confirmed,setConfirmed]=useState(false);
 const selected=rows.filter(r=>ids.has(r.id)),eligible=selected.length===ids.size&&selected.length>=2&&selected.length<=20&&selected.every(r=>r.canMerge&&r.version);
 const request=useCashbookRequest();
 const merge=useMutation({mutationFn:async()=>{
  const body={primaryId:primary,confirmed:true as const,sources:selected.map(r=>({id:r.id,expectedVersion:r.version!}))};
  const r=await api.POST('/api/v1/bookings/merge',{body:{...body,requestId:request.issue(body)}});
  if(!r.data)throw new Error(r.error?.detail??'Không gộp được phiếu.');return r.data;
 },onSuccess:async()=>{request.finish();setOpen(false);setConfirmed(false);setPrimary('');await onChanged();}});
 return <>{rows.some(r=>r.canMerge)&&<button type="button" className="button secondary" disabled={!eligible||merge.isPending} onClick={()=>{setOpen(!open);setPrimary(selected[0]?.id??'');setConfirmed(false);}}>Gộp phiếu đặt</button>}
  {open&&<form className="work-form" aria-label="Gộp phiếu đặt" onSubmit={e=>{e.preventDefault();if(eligible&&confirmed&&primary&&!merge.isPending)merge.mutate();}}>
   <p>Giữ nguyên từng dòng, giá và cọc. Phiếu chính cung cấp ngày đặt, người bán và ghi chú; chỉ phiếu cùng khách, địa chỉ, quỹ và chưa lập hóa đơn được gộp.</p>
   <label className="field">Phiếu chính<select value={primary} disabled={merge.isPending} onChange={e=>{setPrimary(e.target.value);setConfirmed(false);}}>{selected.map(r=><option key={r.id} value={r.id}>{r.code}</option>)}</select></label>
   <label className="work-choice"><input type="checkbox" checked={confirmed} disabled={merge.isPending} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận gộp {selected.length} phiếu</label>
   {merge.error&&<p role="alert">{merge.error.message}</p>}
   <button className="button" disabled={!eligible||!confirmed||merge.isPending}>Xác nhận gộp</button>
   <button className="button secondary" type="button" disabled={merge.isPending} onClick={()=>{setOpen(false);merge.reset();}}>Quay lại</button>
  </form>}
  {merge.isSuccess&&<p role="status">Đã gộp thành {merge.data.code}</p>}</>;
}
