import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@mya/api-client';
import { WorkRetry } from '../../app/WorkSearch.js';
import { labels } from '../delivery/shipment-states.js';
import { ShipmentHistory } from '../delivery/ShipmentHistory.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';

const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

/** Reuse the scope-checked shipment read contract. No delivery actions here. */
function useShipment(id:string) {
  return useQuery({queryKey:['invoice-delivery-detail',id],retry:false,gcTime:0,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments/{id}',{signal,params:{path:{id}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được chi tiết giao hàng.');
    return r.data;
  }});
}

/** Dải thông tin người nhận trong tab Thông tin, bấm để mở. */
export function InvoiceDelivery({id,code}:{id:string;code:string|null}) {
  const detail=useShipment(id);
  if(detail.error)return <WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>;
  if(!detail.data)return <p role="status">Đang tải chi tiết giao hàng…</p>;
  const s=detail.data;
  return <details className="invoice-delivery"><summary><ListToolbarIcon name="truck"/><span>Giao đến {s.recipient}</span><span className="work-badge">{labels[s.state]}</span><ListToolbarIcon name="chevron"/></summary>
    <dl className="work-facts">
      <div><dt>Vận đơn</dt><dd><Link className="text-link" to={'/orders/shipments?id='+encodeURIComponent(id)}>{code??s.code}</Link></dd></div>
      <div><dt>Người nhận</dt><dd>{s.recipient} · {s.phone}</dd></div>
      <div><dt>Địa chỉ giao</dt><dd>{s.address}</dd></div>
      <div><dt>Người giao</dt><dd>{s.assigneeName??'—'}</dd></div>
      {s.expectedAt&&<div><dt>Dự kiến giao</dt><dd>{stamp.format(new Date(s.expectedAt))}</dd></div>}
    </dl>
  </details>;
}

/** Tab Lịch sử giao hàng: mỗi lần đổi trạng thái vận đơn là một dòng. */
export function InvoiceDeliveryHistory({id}:{id:string}) {
  const detail=useShipment(id);
  if(detail.error)return <WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>;
  if(!detail.data)return <p role="status">Đang tải lịch sử giao hàng…</p>;
  return <ShipmentHistory events={detail.data.events}/>;
}
