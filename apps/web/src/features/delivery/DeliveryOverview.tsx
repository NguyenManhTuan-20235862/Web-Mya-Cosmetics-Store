import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
import {DeliveryChart} from './DeliveryChart.js';
import {labels} from './shipment-states.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import './delivery.css';
export const deliveryOverviewPath='/orders/delivery';
/** Ngày trong kỳ là chuỗi năm-tháng-ngày theo giờ Việt Nam; đổi cách viết, không đổi múi giờ. */
const day=(value:string)=>value.split('-').reverse().join('/');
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
        <TableExport title="Xuất thống kê giao hàng" description="Xuất số liệu theo trạng thái trong kỳ đang chọn." prefix="TongQuanGiaoHang" success="Đã tạo tệp thống kê giao hàng."
          disabled={q.isFetching||q.isError||!q.data?.rows.length}
          request={format=>api.POST('/api/v1/delivery/overview/export',{parseAs:'blob',body:{format,scope:'filtered',filters:{...(from&&{from}),...(to&&{to})}}})}/>
        <button type="button" className="button secondary" onClick={()=>void q.refetch()} disabled={q.isFetching}><ListToolbarIcon name="refresh"/> Làm mới</button>
        <Link className="button" to="/orders/shipments"><ListToolbarIcon name="parcel"/> Mở Vận đơn</Link>
      </div>
    </header>
    <div className="work-body"><section className="work-frame" aria-label="Thống kê giao hàng">
      {q.isPending?<p className="work-state" role="status">Đang tải…</p>:q.error?<WorkRetry onRetry={()=>void q.refetch()}>{q.error.message}</WorkRetry>:<>
        <dl className="work-strip">
          <div data-tone={q.data.alerts.failed>0?'error':undefined}><dt>Giao thất bại chưa xử lý</dt><dd>{q.data.alerts.failed}</dd></div>
          <div data-tone={q.data.alerts.returnPending>0?'warning':undefined}><dt>Đang chờ/chuyển hoàn</dt><dd>{q.data.alerts.returnPending}</dd></div>
          <div data-tone={q.data.alerts.late>0?'error':undefined}><dt>Quá hạn</dt><dd>{q.data.alerts.late}</dd></div>
        </dl>
        <div className="work-scroll delivery-overview" tabIndex={0} role="region" aria-label="Số liệu giao hàng">
          <p className="work-hint">Vận đơn tạo từ {day(q.data.from)} đến {day(q.data.to)}, cập nhật lúc {clock.format(new Date(q.data.asOf))}. Ba số cảnh báo ở trên tính mọi vận đơn chưa xử lý, không theo kỳ.</p>
          <DeliveryChart overview={q.data}/>
          <section className="work-section"><h2>Số liệu theo trạng thái</h2>
          {!q.data.rows.length?<p>Không có vận đơn trong kỳ.</p>:<div className="work-inset" tabIndex={0} role="region" aria-label="Bảng theo trạng thái"><table className="work-table" data-cards=""><thead><tr>
            <th scope="col">Trạng thái</th><th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">COD dự kiến</th><th scope="col" className="numeric">Phí giao</th>
          </tr>{q.data.totals&&<tr className="work-total"><td>Tổng trong kỳ</td><td className="numeric" data-label="Số lượng">{q.data.totals.count}</td>
            <td className="numeric" data-label="COD dự kiến">{formatVnd(q.data.totals.codVnd)}</td><td className="numeric" data-label="Phí giao">{formatVnd(q.data.totals.shippingVnd)}</td></tr>}</thead><tbody>{q.data.rows.map(r=><tr key={r.state}>
            <td><Link className="text-link" to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:q.data.from,to:q.data.to})}>{labels[r.state]}</Link></td>
            <td className="numeric" data-label="Số lượng">{r.count}</td><td className="numeric" data-label="COD dự kiến">{formatVnd(r.codVnd)}</td><td className="numeric" data-label="Phí giao">{formatVnd(r.shippingVnd)}</td>
          </tr>)}</tbody></table></div>}</section>
        </div>
      </>}
    </section></div>
  </div>;
}
