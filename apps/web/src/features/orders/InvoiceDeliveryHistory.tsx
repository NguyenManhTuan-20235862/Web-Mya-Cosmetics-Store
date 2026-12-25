import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@mya/api-client';
import { WorkRetry } from '../../app/WorkSearch.js';
import { labels } from '../delivery/shipment-states.js';

const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

/** Reuse the scope-checked shipment read contract. No delivery actions here. */
export function InvoiceDeliveryHistory({id,code}:{id:string;code:string|null}) {
  const detail=useQuery({queryKey:['invoice-delivery-detail',id],retry:false,gcTime:0,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments/{id}',{signal,params:{path:{id}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được chi tiết giao hàng.');
    return r.data;
  }});
  if(detail.error)return <WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>;
  if(!detail.data)return <p role="status">Đang tải chi tiết giao hàng…</p>;
  const s=detail.data;
  return <div className="delivery-steps">
    <details className="work-fold"><summary>Giao hàng</summary>
      <dl className="work-facts">
        <div><dt>Vận đơn</dt><dd><Link className="text-link" to={'/orders/shipments?id='+encodeURIComponent(id)}>{code??s.code}</Link></dd></div>
        <div><dt>Trạng thái giao</dt><dd>{labels[s.state]}</dd></div>
        <div><dt>Người nhận</dt><dd>{s.recipient} · {s.phone}</dd></div>
        <div><dt>Địa chỉ giao</dt><dd>{s.address}</dd></div>
        <div><dt>Người giao</dt><dd>{s.assigneeName??'—'}</dd></div>
        {s.expectedAt&&<div><dt>Dự kiến giao</dt><dd>{stamp.format(new Date(s.expectedAt))}</dd></div>}
      </dl>
    </details>
    <details className="work-fold"><summary>Lịch sử</summary>
      <ol className="delivery-log">{s.events.map(e=><li key={e.at+e.toState}><time>{stamp.format(new Date(e.at))}</time> · {labels[e.toState]}{e.reason?' · '+e.reason:''}</li>)}</ol>
    </details>
  </div>;
}
