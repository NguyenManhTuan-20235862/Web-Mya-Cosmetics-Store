import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {WorkRetry} from '../../app/WorkSearch.js';
import {CodAccount,CodConfirm,CodTable,CodTotals,useCodSettlement} from './cod-settlement.js';
import {batchLimit,useShipmentBatch} from './shipment-batch.js';
import {ShipmentPopup} from './ShipmentPopup.js';
import type {Detail} from './Shipments.js';
import { askConfirm } from '../../app/confirm.js';

const title='Thanh toán COD';
const payable=(s:Detail)=>s.state==='DELIVERED'&&BigInt(s.codRemainingVnd)>0n;

/** Ghi COD của các vận đơn đã chọn vào Sổ quỹ trong một chứng từ. */
export function ShipmentPayment({ids,close}:{ids:readonly string[];close:()=>void}) {
  const batch=useShipmentBatch(ids);
  if(batch.data)return <PaymentForm shipments={batch.data} close={close}/>;
  return <ShipmentPopup title={title} close={close}>
    {ids.length>batchLimit?<p role="alert">Mỗi lần thanh toán tối đa {batchLimit} vận đơn. Bạn đang chọn {ids.length}.</p>
      :batch.error?<WorkRetry onRetry={()=>void batch.refetch()}>{batch.error.message}</WorkRetry>:<p role="status">Đang tải vận đơn đã chọn…</p>}
    <div className="dialog-foot"><button type="button" className="button secondary" onClick={close}>Đóng</button></div>
  </ShipmentPopup>;
}
function PaymentForm({shipments,close}:{shipments:Detail[];close:()=>void}) {
  const skipped=shipments.filter(s=>!payable(s));
  const cod=useCodSettlement(shipments.filter(payable).map(s=>({fee:'0',net:s.codRemainingVnd,
    shipment:{id:s.id,code:s.code,invoiceCode:s.invoiceCode,version:s.version,remainingVnd:s.codRemainingVnd}})));
  const options=useQuery({queryKey:['delivery-cod',''],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/cod',{signal,params:{query:{q:''}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được tài khoản nhận.');
    return r.data;
  }});
  async function leave() {
    if(cod.pending)return;
    if(!cod.attempt||await askConfirm({title:'Đóng khi chưa rõ kết quả?',message:'Chưa rõ khoản COD này đã ghi hay chưa. Đóng lại rồi kiểm tra trong Sổ quỹ.',action:'Đóng'}))close();
  }
  if(cod.message)return <ShipmentPopup title={title} close={close}><p role="status" className="cod-done">{cod.message}</p>
    <div className="dialog-foot"><button type="button" className="button" onClick={close}>Đóng</button></div></ShipmentPopup>;
  return <ShipmentPopup title={title} size="dialog-table" close={()=>void leave()}>
    <fieldset className="shipment-popup-body" disabled={cod.locked}>
      <div className="work-fields"><CodAccount cod={cod} accounts={options.data?.accounts}/></div>
      {options.error&&<p role="alert">{options.error.message} <button type="button" className="text-link" onClick={()=>void options.refetch()}>Thử lại</button></p>}
      {cod.entries.length?<div className="work-inset" tabIndex={0} role="region" aria-label="Vận đơn thanh toán"><CodTable cod={cod}/></div>
        :<p className="work-hint">Không có vận đơn nào cần thanh toán.</p>}
      {skipped.length>0&&<p className="work-hint">Bỏ qua {skipped.length} vận đơn chưa giao thành công hoặc đã hết COD: {skipped.map(s=>s.code).join(', ')}.</p>}
      <CodTotals cod={cod}/>
      <CodConfirm cod={cod}/>
      <p className="work-hint">Số tiền điền sẵn theo COD còn lại. Sửa theo số đã thực vào quỹ và phí hãng đã trừ.</p>
    </fieldset>
    <div className="dialog-foot">{cod.error&&<p role="alert">{cod.error}</p>}
      <button type="button" className="button secondary" disabled={cod.pending} onClick={()=>void leave()}>Bỏ qua</button>
      <button type="button" className="button" disabled={cod.pending||(!cod.attempt&&!cod.valid)} onClick={()=>void cod.send()}>{cod.attempt?'Kiểm tra lại yêu cầu':cod.pending?'Đang ghi…':'Tạo phiếu thu'}</button></div>
  </ShipmentPopup>;
}
