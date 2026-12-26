import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link,useSearchParams} from 'react-router';
import {api,type paths} from '@mya/api-client';
import {DeliveryChart} from './DeliveryChart.js';
import {labels,alertLabels} from './shipment-states.js';
import {periods,deliveryPeriod,type DeliveryPeriod} from './delivery-period.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import './delivery.css';
export const deliveryOverviewPath='/orders/delivery';
/** Ngày trong kỳ là chuỗi năm-tháng-ngày theo giờ Việt Nam; đổi cách viết, không đổi múi giờ. */
const day=(value:string)=>value.split('-').reverse().join('/');
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
type Overview=paths['/api/v1/delivery/overview']['get']['responses'][200]['content']['application/json'];
const received=(value:string|null|undefined)=>value==null?'Chưa có dữ liệu':formatVnd(value);
export function DeliveryOverview() {
  const [params,setParams]=useSearchParams();
  const selected=params.get('period') as DeliveryPeriod|null;
  const period=selected&&Object.hasOwn(periods,selected)?selected:params.has('from')||params.has('to')?'CUSTOM':'LAST_7';
  // Kỳ nhanh luôn tính lại theo hôm nay: link lưu từ hôm trước không được hiện số ngày cũ dưới tên "Hôm nay".
  const preset=deliveryPeriod(period==='CUSTOM'?'LAST_7':period);
  const from=period==='CUSTOM'?params.get('from')??preset.from:preset.from,to=period==='CUSTOM'?params.get('to')??preset.to:preset.to;
  const [last,setLast]=useState<Overview>();
  // Keep the period on the overview history entry when drilling into a shipment and returning.
  function choose(value:DeliveryPeriod){
    if(value==='CUSTOM')custom({from,to});
    else setParams(new URLSearchParams({period:value}),{replace:true});
  }
  function custom(dates:{from:string;to:string}){setParams(new URLSearchParams({period:'CUSTOM',...dates}),{replace:true});}
  const q=useQuery({queryKey:['delivery-overview',from,to],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/overview',{signal,params:{query:{...(from&&{from}),...(to&&{to})}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được thống kê.');
    return r.data;
  }});
  if(q.data&&q.data!==last)setLast(q.data);
  const data=q.data??last;
  return <div className="work-page">
    <header className="work-bar"><h1>Quản lý giao hàng</h1>
      <label className="field delivery-period">Kỳ nhanh<select value={period} onChange={e=>choose(e.target.value as DeliveryPeriod)}>{Object.entries(periods).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>
      <label className="field delivery-period">Từ ngày<input type="date" value={from} onChange={e=>custom({from:e.target.value,to})}/></label>
      <label className="field delivery-period">Đến ngày<input type="date" value={to} onChange={e=>custom({from,to:e.target.value})}/></label>
      <div className="work-bar-actions">
        <TableExport title="Xuất thống kê giao hàng" description="Xuất số liệu theo trạng thái trong kỳ đang chọn." prefix="TongQuanGiaoHang" success="Đã tạo tệp thống kê giao hàng."
          disabled={q.isFetching||q.isError||!q.data?.rows.length}
          request={format=>api.POST('/api/v1/delivery/overview/export',{parseAs:'blob',body:{format,scope:'filtered',filters:{...(from&&{from}),...(to&&{to})}}})}/>
        <button type="button" className="button secondary" onClick={()=>void q.refetch()} disabled={q.isFetching}><ListToolbarIcon name="refresh"/> Làm mới</button>
        <Link className="button" to="/orders/shipments"><ListToolbarIcon name="parcel"/> Mở Vận đơn</Link>
      </div>
    </header>
    <div className="work-body"><section className="work-frame" aria-label="Thống kê giao hàng">
      {q.isFetching&&<p className="work-state" role="status">Đang tải…</p>}
      {q.error&&<WorkRetry onRetry={()=>void q.refetch()}>{q.error.message}{data?' · Đang hiển thị số liệu lần tải thành công gần nhất.':''}</WorkRetry>}
      {data&&<>
        <dl className="work-strip delivery-alerts">
          {(Object.keys(alertLabels) as (keyof typeof alertLabels)[]).map(alert=><div key={alert} data-tone={data.alerts[alert]>0?(alert==='returnPending'?'warning':'error'):undefined}>
            <dt><Link to={'/orders/shipments?'+new URLSearchParams({alert,alertAsOf:data.asOf})}>{alertLabels[alert]}<span className="sr-only"> {data.alerts[alert]}</span></Link></dt><dd>{data.alerts[alert]}</dd></div>)}
        </dl>
        <div className="work-scroll delivery-overview" tabIndex={0} role="region" aria-label="Số liệu giao hàng">
          <p className="work-hint">Vận đơn tạo từ {day(data.from)} đến {day(data.to)}, cập nhật lúc {clock.format(new Date(data.asOf))}. Ba số cảnh báo ở trên tính mọi vận đơn chưa xử lý, không theo kỳ.</p>
          <DeliveryChart overview={data}/>
          <section className="work-section"><h2>Số liệu theo trạng thái</h2>
          {!data.rows.length?<p>Không có vận đơn trong kỳ.</p>:<div className="work-inset" tabIndex={0} role="region" aria-label="Bảng theo trạng thái"><table className="work-table" data-cards=""><thead><tr>
            <th scope="col">Trạng thái</th><th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">COD dự kiến</th><th scope="col" className="numeric">Phí giao</th><th scope="col" className="numeric">Thu thực tế</th>
          </tr>{data.totals&&<tr className="work-total"><td>Tổng trong kỳ</td><td className="numeric" data-label="Số lượng">{data.totals.count}</td>
            <td className="numeric" data-label="COD dự kiến">{formatVnd(data.totals.codVnd)}</td><td className="numeric" data-label="Phí giao">{formatVnd(data.totals.shippingVnd)}</td><td className="numeric" data-label="Thu thực tế">{received(data.totals.codReceivedVnd)}</td></tr>}</thead><tbody>{data.rows.map(r=><tr key={r.state}>
            <td><Link className="text-link" to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:data.from,to:data.to})}>{labels[r.state]}</Link></td>
            <td className="numeric" data-label="Số lượng">{r.count}</td><td className="numeric" data-label="COD dự kiến">{formatVnd(r.codVnd)}</td><td className="numeric" data-label="Phí giao">{formatVnd(r.shippingVnd)}</td><td className="numeric" data-label="Thu thực tế">{received(r.codReceivedVnd)}</td>
          </tr>)}</tbody></table></div>}</section>
        </div>
      </>}
    </section></div>
  </div>;
}
