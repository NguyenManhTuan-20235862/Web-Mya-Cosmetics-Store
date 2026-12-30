import {formatVnd} from '../cashbook/cashbook-request.js';
import {useId,useRef,useState,type ReactNode} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {refreshShipments} from './shipment-batch.js';
import {labels,needsReason} from './shipment-states.js';
import {ShipmentPopup} from './ShipmentPopup.js';
import type {Detail} from './Shipments.js';
type Choice=Detail['state']|'cancel'|'';
/** Đổi trạng thái giao, hoặc hủy vận đơn cùng hóa đơn khi `cancel`. */
export function ShipmentActions({shipment:s,cancel=false,title=cancel?'Hủy vận đơn':'Cập nhật trạng thái giao hàng',submitLabel=cancel?'Hủy vận đơn':'Lưu trạng thái',ready=true,children,close,done=close}:{
  shipment:Detail;cancel?:boolean;title?:string;submitLabel?:string;/** Chưa đủ dữ liệu cho bước sau thì chưa cho gửi. */ready?:boolean;children?:ReactNode;close:()=>void;done?:()=>void}) {
  const cache=useQueryClient();
  const [picked,choose]=useState<Choice>(cancel?'cancel':s.allowed.length===1?s.allowed[0]!:''),[reason,setReason]=useState(''),[confirmed,confirm]=useState(false),[refunded,setRefunded]=useState(false);
  const [pending,wait]=useState(false),[error,report]=useState('');
  const saved=useRef<{key:string;signature:string}>(null);
  const requestInFlight=useRef(false);
  // Vận đơn vừa bị người khác đổi thì lựa chọn cũ có thể không còn hợp lệ.
  const choice:Choice=picked==='cancel'?s.cancellable?picked:'':picked&&s.allowed.includes(picked)?picked:'';
  const needsRefund=choice==='cancel'&&BigInt(s.prepaidVnd??'0')>0n;
  const required=choice==='cancel'||needsReason(choice),reasonId=useId();
  const valid=ready&&(!needsRefund||refunded)&&!!choice&&confirmed&&(!required||!!reason.trim());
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
        if(r.error?.code==='SHIPMENT_CHANGED'){confirm(false);await cache.invalidateQueries({queryKey:['shipment',s.id]});}
        throw new Error(r.error?.detail??'Chưa rõ kết quả. Hãy gửi lại đúng nội dung.');
      }
      await refreshShipments(cache);
      done();
    }catch(e){report(e instanceof Error&&!(e instanceof TypeError)?e.message:'Chưa rõ kết quả. Hãy gửi lại đúng nội dung.');}
    finally{requestInFlight.current=false;wait(false);}
  }
  return <ShipmentPopup title={title} close={()=>{if(!pending)close();}}>
    <form className="shipment-popup-body" onSubmit={e=>{e.preventDefault();void submit();}}>
      {children}
      {!cancel&&<label className="field">Chuyển từ {labels[s.state]} sang<select value={choice} disabled={pending} onChange={e=>{choose(e.target.value as Choice);confirm(false);}}>
        <option value="">Chọn trạng thái</option>{s.allowed.map(key=><option key={key} value={key}>{labels[key]}</option>)}</select></label>}
      <div className="field"><label htmlFor={reasonId}>Lý do</label><input id={reasonId} aria-describedby={reasonId+'-hint'} required={required} value={reason} maxLength={500} disabled={pending} onChange={e=>{setReason(e.target.value);confirm(false);setRefunded(false);}}/>
        <small className="work-hint" id={reasonId+'-hint'}>{!choice?'Bắt buộc khi giao lại hoặc chuyển hoàn.':required?'Bắt buộc.':'Không bắt buộc.'}</small></div>
      {choice==='PICKED_UP'&&<p>Chỉ xác nhận khi đã bàn giao hàng thực tế. Thao tác sẽ xuất kho.</p>}
      {choice==='cancel'&&!children&&<p>Hóa đơn {s.invoiceCode} bị hủy cùng vận đơn. Lịch sử vẫn giữ, không nhập hay xuất kho.</p>}
      {needsRefund&&<section className="work-form"><p>Cần hoàn tiền đã nhận: {formatVnd(s.prepaidVnd!)}</p><ul>{s.payments?.map(p=><li key={p.id}>{p.receiptCode} - {p.accountName}: {formatVnd(p.amountVnd)}</li>)}</ul>
        <label className="work-choice"><input type="checkbox" disabled={pending} checked={refunded} onChange={e=>{setRefunded(e.target.checked);confirm(false);}}/> Xác nhận đã thực hoàn đúng số tiền về quỹ gốc</label></section>}
      <label className="work-choice"><input type="checkbox" disabled={pending} checked={confirmed} onChange={e=>confirm(e.target.checked)}/> {cancel?'Xác nhận hủy':'Xác nhận cập nhật'}</label>
      <div className="dialog-foot">{error&&<p role="alert">{error}</p>}
        <button type="button" className="button secondary" disabled={pending} onClick={close}>Bỏ qua</button>
        <button className={cancel&&!children?'button danger':'button'} type="submit" disabled={!valid||pending}>{pending?'Đang lưu…':submitLabel}</button></div>
    </form>
  </ShipmentPopup>;
}
