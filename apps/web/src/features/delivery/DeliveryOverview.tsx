import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
import {DeliveryChart} from './DeliveryChart.js';
import {labels} from './Shipments.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
export const deliveryOverviewPath='/orders/delivery';
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
export function DeliveryOverview() {
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const q=useQuery({queryKey:['delivery-overview',from,to],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/overview',{signal,params:{query:{...(from&&{from}),...(to&&{to})}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được thống kê.');
    return r.data;
  }});
  return <section className="card"><h1>Quản lý giao hàng</h1><Link to="/orders/shipments">Mở Vận đơn</Link>
    <p>Thống kê theo ngày tạo. Cảnh báo tính trên toàn bộ vận đơn chưa xử lý.</p>
    <div className="form-fields"><label className="field">Từ ngày<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label className="field">Đến ngày<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <button type="button" className="button secondary" onClick={()=>void q.refetch()} disabled={q.isFetching}>Làm mới</button></div>
    {q.isPending&&<p role="status">Đang tải…</p>}{q.error&&<p role="alert">{q.error.message}</p>}
    {q.data&&!q.error&&<><p>Kỳ: {q.data.from} tới {q.data.to} · Cập nhật {clock.format(new Date(q.data.asOf))}</p>
      <ul><li>Giao thất bại chưa xử lý: {q.data.alerts.failed}</li><li>Đang chờ/chuyển hoàn: {q.data.alerts.returnPending}</li><li>Quá hạn: {q.data.alerts.late}</li></ul>
      <DeliveryChart overview={q.data}/>
      {!q.data.rows.length?<p>Không có vận đơn trong kỳ.</p>:<div style={{overflowX:'auto'}}><table><thead><tr>
        <th scope="col">Trạng thái</th><th scope="col">Số lượng</th><th scope="col">COD dự kiến</th><th scope="col">Phí giao</th>
      </tr></thead><tbody>{q.data.rows.map(r=><tr key={r.state}>
        <td><Link to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:q.data.from,to:q.data.to})}>{labels[r.state]}</Link></td>
        <td>{r.count}</td><td>{formatVnd(r.codVnd)}</td><td>{formatVnd(r.shippingVnd)}</td>
      </tr>)}</tbody></table></div>}
    </>}
  </section>;
}
