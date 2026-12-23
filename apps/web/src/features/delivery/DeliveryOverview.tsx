import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
import {DeliveryChart} from './DeliveryChart.js';
import {labels} from './Shipments.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import './delivery.css';
export const deliveryOverviewPath='/orders/delivery';
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
export function DeliveryOverview() {
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const q=useQuery({queryKey:['delivery-overview',from,to],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/overview',{signal,params:{query:{...(from&&{from}),...(to&&{to})}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được thống kê.');
    return r.data;
  }});
  return <div className="work-page">
    <header className="work-bar"><h1>Quản lý giao hàng</h1>
      <label className="field delivery-period">Từ ngày<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label className="field delivery-period">Đến ngày<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <div className="work-bar-actions">
        <button type="button" className="button secondary" onClick={()=>void q.refetch()} disabled={q.isFetching}><ListToolbarIcon name="refresh"/> Làm mới</button>
        <Link className="button" to="/orders/shipments"><ListToolbarIcon name="parcel"/> Mở Vận đơn</Link>
      </div>
    </header>
    <div className="work-body"><section className="work-frame" aria-label="Thống kê giao hàng">
      {q.isPending?<p className="work-state" role="status">Đang tải…</p>:q.error?<WorkRetry onRetry={()=>void q.refetch()}>{q.error.message}</WorkRetry>:<>
        <dl className="work-strip">
          <div><dt>Giao thất bại chưa xử lý</dt><dd>{q.data.alerts.failed}</dd></div>
          <div><dt>Đang chờ/chuyển hoàn</dt><dd>{q.data.alerts.returnPending}</dd></div>
          <div><dt>Quá hạn</dt><dd>{q.data.alerts.late}</dd></div>
        </dl>
        <div className="work-scroll delivery-overview" tabIndex={0} role="region" aria-label="Số liệu giao hàng">
          <p className="work-hint">Kỳ: {q.data.from} tới {q.data.to} · Cập nhật {clock.format(new Date(q.data.asOf))}. Thống kê theo ngày tạo. Cảnh báo tính trên toàn bộ vận đơn chưa xử lý.</p>
          <DeliveryChart overview={q.data}/>
          <section className="work-section"><h2>Số liệu theo trạng thái</h2>
          {!q.data.rows.length?<p>Không có vận đơn trong kỳ.</p>:<div className="work-inset" tabIndex={0} role="region" aria-label="Bảng theo trạng thái"><table className="work-table"><thead><tr>
            <th scope="col">Trạng thái</th><th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">COD dự kiến</th><th scope="col" className="numeric">Phí giao</th>
          </tr></thead><tbody>{q.data.rows.map(r=><tr key={r.state}>
            <td><Link className="text-link" to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:q.data.from,to:q.data.to})}>{labels[r.state]}</Link></td>
            <td className="numeric">{r.count}</td><td className="numeric">{formatVnd(r.codVnd)}</td><td className="numeric">{formatVnd(r.shippingVnd)}</td>
          </tr>)}</tbody></table></div>}</section>
        </div>
      </>}
    </section></div>
  </div>;
}
