import {useQuery} from '@tanstack/react-query';
import {useNavigate} from 'react-router';
import {api} from '@mya/api-client';
import {WorkRetry} from '../../app/WorkSearch.js';
import {ShipmentActions} from './ShipmentActions.js';
import {ShipmentPopup} from './ShipmentPopup.js';
import type {Detail} from './Shipments.js';

const title='Tạo vận đơn khác';
/** Mỗi hóa đơn chỉ có một vận đơn, nên lập lại nghĩa là hủy cặp cũ rồi mở phiếu giao mới có sẵn khách và hàng. */
export function ShipmentReplace({shipment:s,close}:{shipment:Detail;close:()=>void}) {
  const navigate=useNavigate();
  const invoice=useQuery({queryKey:['invoice',s.invoiceId],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id:s.invoiceId}}});
    if(!r.data)throw new Error(r.error?.detail??'Không đọc được hóa đơn.');
    return r.data;
  }});
  const booking=invoice.data?.bookingCode;
  const go=()=>void navigate(booking?'/orders/bookings?q='+encodeURIComponent(booking):'/orders/pos?mode=delivery&copy='+s.invoiceId);
  const next=booking?'Hóa đơn này lập từ phiếu đặt '+booking+'. Phiếu đặt mở lại để bạn lập hóa đơn giao mới.'
    :'Sau đó mở trang Bán hàng với khách và hàng đã chép sẵn. Bạn kiểm tra người nhận rồi lập phiếu mới.';
  const status=invoice.error?<WorkRetry onRetry={()=>void invoice.refetch()}>{invoice.error.message}</WorkRetry>:!invoice.data?<p role="status">Đang đọc hóa đơn…</p>:null;
  if(s.cancellable)return <ShipmentActions shipment={s} cancel title={title} submitLabel="Chắc chắn" ready={!!invoice.data} close={close} done={go}>
    <p>Vận đơn {s.code} và hóa đơn {s.invoiceCode} sẽ bị hủy trước khi tạo vận đơn mới.</p>{status??<p>{next}</p>}</ShipmentActions>;
  return <ShipmentPopup title={title} close={close}>
    <p>Vận đơn {s.code} đã hủy cùng hóa đơn {s.invoiceCode}, nên vận đơn mới đi kèm một hóa đơn mới.</p>{status??<p>{next.replace('Sau đó mở','Mở')}</p>}
    <div className="dialog-foot"><button type="button" className="button secondary" onClick={close}>Bỏ qua</button><button type="button" className="button" disabled={!invoice.data} onClick={go}>Tiếp tục</button></div>
  </ShipmentPopup>;
}
