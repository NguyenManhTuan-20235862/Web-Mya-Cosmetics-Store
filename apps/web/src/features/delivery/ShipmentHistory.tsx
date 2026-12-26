import type {paths} from '@mya/api-client';
import {labels} from './shipment-states.js';

type Events=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json']['events'];
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

/** The shipment and delivery invoice reuse one read-only event stream. */
export function ShipmentHistory({events}:{events:Events}){
  return events.length?<ol className="delivery-log">{events.map((e,index)=><li key={index}>
    <time dateTime={e.at}>{stamp.format(new Date(e.at))}</time> · {e.actorName??'Chưa ghi nhận'} · {e.fromState===null?'Khởi tạo':e.fromState?labels[e.fromState]:'Chưa ghi nhận'} → {labels[e.toState]} · {e.reason??'Không có lý do'}
  </li>)}</ol>:<p className="work-hint">Chưa có lịch sử.</p>;
}
