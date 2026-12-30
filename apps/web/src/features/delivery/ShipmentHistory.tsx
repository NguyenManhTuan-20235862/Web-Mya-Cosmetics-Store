import type {paths} from '@mya/api-client';
import {labels,shipmentTone} from './shipment-states.js';

type Detail=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json'];
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

/** Lịch sử giao hàng, mới nhất ở trên; dùng chung cho chi tiết vận đơn và hóa đơn. */
export function ShipmentHistory({events}:{events:Detail['events']}) {
  if(!events.length)return <p className="work-hint">Chưa có lịch sử.</p>;
  return <div className="work-inset" tabIndex={0} role="region" aria-label="Lịch sử giao hàng"><table className="work-table" data-cards="">
    <thead><tr><th scope="col">Thời gian</th><th scope="col">Người thực hiện</th><th scope="col">Trạng thái</th><th scope="col">Lý do</th></tr></thead>
    <tbody>{[...events].sort((a,b)=>b.at.localeCompare(a.at)).map((e,index)=><tr key={index}><td className="work-code" data-label="Thời gian">{stamp.format(new Date(e.at))}</td>
      <td data-label="Người thực hiện">{e.actorName??'Chưa ghi nhận'}</td><td data-label="Trạng thái"><span className="work-badge" data-tone={shipmentTone(e.toState)}>{labels[e.toState]}</span></td><td className="work-text" data-label="Lý do">{e.reason??'—'}</td></tr>)}</tbody>
  </table></div>;
}
export function AssignmentHistory({rows}:{rows:Detail['assignmentHistory']}) {
  if(!rows.length)return null;
  return <section className="work-section"><h3>Lịch sử phân công</h3><div className="work-inset"><table className="work-table" data-cards="">
    <thead><tr><th scope="col">Thời gian</th><th scope="col">Người giao</th></tr></thead>
    <tbody>{[...rows].reverse().map(a=><tr key={a.version}><td className="work-code" data-label="Thời gian">{stamp.format(new Date(a.at))}</td><td data-label="Người giao">{a.assigneeName??'Bỏ phân công'}</td></tr>)}</tbody></table></div></section>;
}
