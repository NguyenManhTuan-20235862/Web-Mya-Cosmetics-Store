import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {labels,type Detail} from './Shipments.js';
type Choice=Detail['state']|'cancel';
export function ShipmentActions({shipment:s}:{shipment:Detail}) {
  const cache=useQueryClient();
  const [choice,choose]=useState<Choice|' ' >(' '),[reason,setReason]=useState(''),[confirmed,confirm]=useState(false);
  const [pending,wait]=useState(false),[error,report]=useState('');
  const saved=useRef<{key:string;signature:string}>(null);
  const requestInFlight=useRef(false);
  const valid=choice!==' '&&confirmed&&(!['cancel','PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY'].includes(choice)||!!reason.trim());
  async function submit() {
    if(requestInFlight.current||!valid)return;
    requestInFlight.current=true;wait(true);report('');
    const signature=JSON.stringify([choice,reason,s.version]);
    const key=saved.current?.signature===signature?saved.current.key:crypto.randomUUID();
    saved.current={key,signature};
    const base={requestId:key,expectedVersion:s.version,confirmed:true as const};
    try{
      const r=choice==='cancel'?await api.POST('/api/v1/delivery-invoices/{id}/cancel',{params:{path:{id:s.invoiceId}},body:{...base,reason}})
        :await api.POST('/api/v1/shipments/{id}/transitions',{params:{path:{id:s.id}},body:{...base,to:choice,...(reason.trim()&&{reason})}});
      if(!r.data) {
        if(r.error?.code==='SHIPMENT_CHANGED')await cache.invalidateQueries({queryKey:['shipment',s.id]});
        throw new Error(r.error?.detail??'Chưa rõ kết quả. Hãy gửi lại đúng nội dung.');
      }
      await Promise.all([cache.invalidateQueries({queryKey:['shipment']}),cache.invalidateQueries({queryKey:['shipments']}),
        cache.invalidateQueries({queryKey:['delivery-overview']})]);
      choose(' ');setReason('');confirm(false);saved.current=null;
    }catch(e){report(e instanceof Error?e.message:'Chưa rõ kết quả. Hãy gửi lại đúng nội dung.');}
    finally{requestInFlight.current=false;wait(false);}
  }
  if(!s.allowed.length&&!s.cancellable)return null;
  return <section aria-label="Cập nhật vận đơn"><h3>Cập nhật vận đơn</h3>
    <label className="field">Hành động<select value={choice} disabled={pending} onChange={e=>{choose(e.target.value as Choice|' ');confirm(false);}}>
      <option value=" ">Chọn hành động</option>{s.allowed.map(key=><option key={key} value={key}>{labels[key]}</option>)}
      {s.cancellable&&<option value="cancel">Hủy hóa đơn và vận đơn</option>}
    </select></label>
    <label className="field">Lý do<input value={reason} maxLength={500} disabled={pending} onChange={e=>{setReason(e.target.value);confirm(false);}}/></label>
    {choice==='PICKED_UP'&&<p>Chỉ xác nhận khi đã bàn giao hàng thực tế. Thao tác sẽ xuất kho.</p>}
    {choice==='cancel'&&<p>Hủy cùng hóa đơn, không xóa lịch sử và không nhập/xuất kho.</p>}
    <label><input type="checkbox" disabled={pending} checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Xác nhận cập nhật</label>{' '}
    <button className="button" type="button" disabled={!valid||pending} onClick={()=>void submit()}>Lưu trạng thái</button>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
