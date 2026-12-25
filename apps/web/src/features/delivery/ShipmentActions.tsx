import {formatVnd} from '../cashbook/cashbook-request.js';
import {useId,useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {labels} from './shipment-states.js';
import type {Detail} from './Shipments.js';
type Choice=Detail['state']|'cancel';
export function ShipmentActions({shipment:s}:{shipment:Detail}) {
  const cache=useQueryClient();
  const [choice,choose]=useState<Choice|' ' >(' '),[reason,setReason]=useState(''),[confirmed,confirm]=useState(false),[refunded,setRefunded]=useState(false);
  const [pending,wait]=useState(false),[error,report]=useState('');
  const saved=useRef<{key:string;signature:string}>(null);
  const requestInFlight=useRef(false);
  const needsRefund=choice==='cancel'&&BigInt(s.prepaidVnd??'0')>0n;
  const needsReason=['cancel','PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY'].includes(choice),reasonId=useId();
  const valid=(!needsRefund||refunded)&&choice!==' '&&confirmed&&(!needsReason||!!reason.trim());
  async function submit() {
    if(requestInFlight.current||!valid)return;
    requestInFlight.current=true;wait(true);report('');
    const signature=JSON.stringify([choice,reason,s.version,needsRefund&&refunded]);
    const key=saved.current?.signature===signature?saved.current.key:crypto.randomUUID();
    saved.current={key,signature};
    const base={requestId:key,expectedVersion:s.version,confirmed:true as const};
    try{
      const r=choice==='cancel'?await api.POST('/api/v1/delivery-invoices/{id}/cancel',{params:{path:{id:s.invoiceId}},body:{...base,reason,...(needsRefund&&refunded&&{confirmedRefunded:true as const})}})
        :await api.POST('/api/v1/shipments/{id}/transitions',{params:{path:{id:s.id}},body:{...base,to:choice,...(reason.trim()&&{reason})}});
      if(!r.data) {
        if(r.error?.code==='SHIPMENT_CHANGED')await cache.invalidateQueries({queryKey:['shipment',s.id]});
        throw new Error(r.error?.detail??'Chưa rõ kết quả. Hãy gửi lại đúng nội dung.');
      }
      await Promise.all([cache.invalidateQueries({queryKey:['shipment']}),cache.invalidateQueries({queryKey:['shipments']}),
        cache.invalidateQueries({queryKey:['delivery-overview']}),cache.invalidateQueries({queryKey:['cashbook']}),
        cache.invalidateQueries({queryKey:['bookings']}),cache.invalidateQueries({queryKey:['customer-debt']})]);
      choose(' ');setReason('');confirm(false);setRefunded(false);saved.current=null;
    }catch(e){report(e instanceof Error?e.message:'Chưa rõ kết quả. Hãy gửi lại đúng nội dung.');}
    finally{requestInFlight.current=false;wait(false);}
  }
  if(!s.allowed.length&&!s.cancellable)return null;
  return <section className="work-section delivery-step" aria-label="Cập nhật vận đơn"><h3>Cập nhật vận đơn</h3>
    <label className="field">Hành động<select value={choice} disabled={pending} onChange={e=>{choose(e.target.value as Choice|' ');confirm(false);setRefunded(false);}}>
      <option value=" ">Chọn hành động</option>{s.allowed.map(key=><option key={key} value={key}>{labels[key]}</option>)}
      {s.cancellable&&<option value="cancel">Hủy hóa đơn và vận đơn</option>}
    </select></label>
    <div className="field"><label htmlFor={reasonId}>Lý do</label><input id={reasonId} aria-describedby={reasonId+'-hint'} required={needsReason} value={reason} maxLength={500} disabled={pending} onChange={e=>{setReason(e.target.value);confirm(false);setRefunded(false);}}/>
      <small className="work-hint" id={reasonId+'-hint'}>{choice===' '?'Bắt buộc khi hủy, giao lại hoặc chuyển hoàn.':needsReason?'Bắt buộc với hành động này.':'Không bắt buộc với hành động này.'}</small></div>
    {choice==='PICKED_UP'&&<p>Chỉ xác nhận khi đã bàn giao hàng thực tế. Thao tác sẽ xuất kho.</p>}
    {choice==='cancel'&&<p>Hủy cùng hóa đơn, không xóa lịch sử và không nhập/xuất kho.</p>}
    {needsRefund&&<section className="work-form"><p>Cần hoàn tiền đã nhận: {formatVnd(s.prepaidVnd!)}</p><ul>{s.payments?.map(p=><li key={p.id}>{p.receiptCode} - {p.accountName}: {formatVnd(p.amountVnd)}</li>)}</ul>
      <label className="work-choice"><input type="checkbox" disabled={pending} checked={refunded} onChange={e=>{setRefunded(e.target.checked);confirm(false);}}/> Xác nhận đã thực hoàn đúng số tiền về quỹ gốc</label></section>}
    <label className="work-choice"><input type="checkbox" disabled={pending} checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Xác nhận cập nhật</label>
    <button className="button" type="button" disabled={!valid||pending} onClick={()=>void submit()}>Lưu trạng thái</button>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
