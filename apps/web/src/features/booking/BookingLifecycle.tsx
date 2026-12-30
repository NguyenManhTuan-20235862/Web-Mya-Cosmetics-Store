import {useState,type ReactNode} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {useMutation} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {useCashbookRequest} from '../cashbook/cashbook-request.js';

type Booking=components['schemas']['BookingListItem'];
const localDay=(value:string)=>{const at=Date.parse(value);return Number.isFinite(at)?new Date(at+7*3600_000).toISOString().slice(0,10):'';};
/** Hàng nút của phiếu: `start` bên trái, `children` bên phải cạnh Kết thúc; mở form thì form thay chỗ cả hàng, đóng lại thì về đúng nút vừa bấm. */
export function BookingLifecycle({booking,admin,onChanged,start:left,children}:{start?:ReactNode;booking:Booking;admin:boolean;onChanged:()=>Promise<unknown>;children?:ReactNode}){
 const [mode,setMode]=useState<'finish'|'date'|null>(null),[last,setLast]=useState<typeof mode>(null),[reason,setReason]=useState(''),[day,setDay]=useState(()=>localDay(booking.bookedAt??booking.createdAt)),[confirmed,setConfirmed]=useState(false);
 const request=useCashbookRequest();
 const op=useMutation({mutationFn:async()=>{
  const base={expectedVersion:booking.version!,confirmed:true as const};
  const r=mode==='date'?await api.PATCH('/api/v1/bookings/{id}/booked-date',{params:{path:{id:booking.id}},body:{...base,bookedDate:day,requestId:request.issue({...base,bookingId:booking.id,day})}})
   :await api.POST('/api/v1/bookings/{id}/finish',{params:{path:{id:booking.id}},body:{...base,reason,requestId:request.issue({...base,bookingId:booking.id,reason})}});
  if(!r.data)throw new Error(r.error?.detail??'Không xác nhận được thao tác.');
  return r.data;
 },onSuccess:async()=>{request.finish();setMode(null);setConfirmed(false);setReason('');await onChanged();}});
 function start(next:'finish'|'date'){setMode(next);setLast(next);setConfirmed(false);}
 if(!mode)return <div className="work-detail-actions work-doc-foot">{left}<div className="work-doc-foot-end">{children}
  {!!booking.version&&admin&&<button className="button secondary" type="button" autoFocus={last==='date'} onClick={()=>start('date')}><ListToolbarIcon name="calendar"/> Sửa ngày đặt</button>}
  {!!booking.version&&booking.canFinish&&<button className="button secondary" type="button" autoFocus={last==='finish'} onClick={()=>start('finish')}><ListToolbarIcon name="check"/> Kết thúc</button>}</div></div>;
 return <form className="work-form booking-process" onSubmit={e=>{e.preventDefault();if(confirmed&&!op.isPending)op.mutate();}}>
   {mode==='finish'?<><p>Phiếu kết thúc, không trừ tồn hoặc tự hoàn cọc. Cọc còn lại (nếu có) chờ Admin hoàn.</p><label className="field">Lý do kết thúc<textarea autoFocus required maxLength={500} value={reason} disabled={op.isPending} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label></>:
    <><p>Chỉ sửa ngày đặt, không đổi ngày lập hoặc giao dịch tiền.</p><label className="field booking-warehouse">Ngày đặt mới<input type="date" autoFocus required max={localDay(new Date().toISOString())} value={day} disabled={op.isPending} onChange={e=>{setDay(e.target.value);setConfirmed(false);}}/></label></>}
   <label className="work-choice"><input type="checkbox" checked={confirmed} disabled={op.isPending} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận thao tác</label>
   {op.error&&<p role="alert">{op.error.message}</p>}
   <div className="work-inline"><button className="button" disabled={op.isPending||!confirmed||(mode==='finish'?!reason.trim():!day)}>Lưu {mode==='date'?'ngày đặt':'kết thúc'}</button><button type="button" className="button secondary" disabled={op.isPending} onClick={()=>{setMode(null);op.reset();}}>Quay lại</button></div>
  </form>;
}
export function BookingMerge({rows,ids,onChanged}:{rows:Booking[];ids:ReadonlySet<string>;onChanged:(code:string)=>Promise<unknown>}){
 const [open,setOpen]=useState(false),[primary,setPrimary]=useState(''),[confirmed,setConfirmed]=useState(false);
 const selected=rows.filter(r=>ids.has(r.id)),eligible=selected.length===ids.size&&selected.length>=2&&selected.length<=20&&selected.every(r=>r.canMerge&&r.version);
 const request=useCashbookRequest();
 const merge=useMutation({mutationFn:async()=>{
  const body={primaryId:primary,confirmed:true as const,sources:selected.map(r=>({id:r.id,expectedVersion:r.version!}))};
  const r=await api.POST('/api/v1/bookings/merge',{body:{...body,requestId:request.issue(body)}});
  if(!r.data)throw new Error(r.error?.detail??'Không gộp được phiếu.');return r.data;
 },onSuccess:async data=>{request.finish();setOpen(false);setConfirmed(false);setPrimary('');await onChanged(data.code);}});
 return <Dialog.Root open={open} onOpenChange={next=>{if(merge.isPending)return;if(next){setPrimary(selected[0]?.id??'');setConfirmed(false);}merge.reset();setOpen(next);}}>
  {rows.some(r=>r.canMerge)&&<Dialog.Trigger asChild><button type="button" className="button secondary" disabled={!eligible||merge.isPending}>Gộp đơn</button></Dialog.Trigger>}
  <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content">
  <Dialog.Title>Gộp phiếu đặt</Dialog.Title>
  <Dialog.Description>Giữ nguyên từng dòng, giá và cọc. Phiếu chính cung cấp ngày đặt, người bán và ghi chú. Chỉ gộp được phiếu cùng khách, địa chỉ, quỹ và chưa lập hóa đơn.</Dialog.Description>
  <form className="work-form" aria-label="Gộp phiếu đặt" onSubmit={e=>{e.preventDefault();if(eligible&&confirmed&&primary&&!merge.isPending)merge.mutate();}}>
   <label className="field">Phiếu chính<select value={primary} disabled={merge.isPending} onChange={e=>{setPrimary(e.target.value);setConfirmed(false);}}>{selected.map(r=><option key={r.id} value={r.id}>{r.code}</option>)}</select></label>
   <label className="work-choice"><input type="checkbox" checked={confirmed} disabled={merge.isPending} onChange={e=>setConfirmed(e.target.checked)}/> Xác nhận gộp {selected.length} phiếu</label>
   <div className="dialog-foot">{merge.error&&<p role="alert" className="status-error">{merge.error.message}</p>}
    <Dialog.Close asChild><button className="button secondary" type="button" disabled={merge.isPending}>Bỏ qua</button></Dialog.Close>
    <button className="button" disabled={!eligible||!confirmed||merge.isPending}>{merge.isPending?'Đang gộp…':'Xác nhận gộp'}</button></div>
  </form></Dialog.Content></Dialog.Portal></Dialog.Root>;
}
