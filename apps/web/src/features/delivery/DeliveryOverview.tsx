import {useId} from 'react';
import {Link,useNavigate} from 'react-router';
import {api} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {DeliveryChart} from './DeliveryChart.js';
import {day,money,whole,DeliveryPeriodFilter,DeliveryRefresh,useDeliveryOverview,useDeliveryRange} from './DeliveryPeriodFilter.js';
import {labels,stateColor,stateOrder,type ShipmentState} from './shipment-states.js';
import './delivery.css';

export const deliveryOverviewPath='/orders/delivery';
export const deliveryDetailsPath='/orders/delivery/details';
const alerts=[['failed','error','Đơn hàng giao thất bại'],['returnPending','warning','Đơn hàng chờ hoặc đang chuyển hoàn'],['late','info','Đơn quá thời gian dự kiến giao']] as const;

export function DeliveryOverview() {
  const {range,change,search}=useDeliveryRange(),navigate=useNavigate(),label=useId();
  const {query:q,data}=useDeliveryOverview(range);
  const detailLink=(state?:ShipmentState)=>deliveryDetailsPath+search(state&&{state});
  return <div className="work-page">
    <header className="work-bar">
      <Link className="delivery-back" to="/orders/shipments" aria-label="Về Vận đơn" title="Về Vận đơn"><ListToolbarIcon name="chevronLeft"/></Link>
      <h1>Quản lý giao hàng</h1>
      <div className="work-bar-actions">
        <DeliveryRefresh asOf={data?.asOf} busy={q.isFetching} onRefresh={()=>void q.refetch()}/>
        <TableExport title="Xuất thống kê giao hàng" description="Xuất số liệu theo trạng thái trong thời gian đang chọn." prefix="TongQuanGiaoHang" success="Đã tạo tệp thống kê giao hàng."
          disabled={q.isFetching||q.isError||!q.data?.rows.length}
          request={format=>api.POST('/api/v1/delivery/overview/export',{parseAs:'blob',body:{format,scope:'filtered',filters:{from:range.from,to:range.to}}})}/>
      </div>
    </header>
    <div className="work-body delivery-body">
      <aside className="work-filter" aria-label="Bộ lọc giao hàng"><div className="work-filter-group">
        <span id={label} className="delivery-filter-label">Thời gian tạo đơn</span>
        <DeliveryPeriodFilter labelledBy={label} value={range} onChange={value=>change(value)}/></div></aside>
      <div className="delivery-board" tabIndex={0} role="region" aria-label="Số liệu giao hàng">
        {q.error&&<WorkRetry onRetry={()=>void q.refetch()}>{q.error.message}{data?' · Đang hiển thị số liệu từ '+day(data.from)+' đến '+day(data.to)+'.':''}</WorkRetry>}
        {!data&&!q.error&&<p className="work-state" role="status">Đang tải số liệu…</p>}
        {data&&<>
          <section className="delivery-panel" aria-label="Đơn hàng cần xử lý">
            <header><h2>Đơn hàng cần xử lý</h2><span className="work-hint">Tính mọi vận đơn chưa xử lý xong, không theo thời gian tạo.</span></header>
            <ul className="delivery-alerts">{alerts.map(([alert,tone,name])=><li key={alert} data-tone={tone}>
              <strong>{data.alerts[alert].toLocaleString('vi-VN')}</strong><span>{name}</span>
              {data.alerts[alert]>0&&<Link className="text-link" aria-label={'Xem đơn: '+name} to={'/orders/shipments?'+new URLSearchParams({alert,alertAsOf:data.asOf})}>Xem đơn <ListToolbarIcon name="chevronRight"/></Link>}
            </li>)}</ul>
          </section>
          <section className="delivery-panel" aria-label="Số liệu tổng hợp">
            <header><h2>Số liệu tổng hợp</h2><span className="work-hint">Tiền thu hộ và phí giao hàng không tính vận đơn đã hủy.</span></header>
            <dl className="delivery-figures">
              <div><dt>Số lượng đơn hàng</dt><dd>{whole(data.totals?.count)}</dd></div>
              <div><dt>Tổng tiền thu hộ</dt><dd>{money(data.totals?.codVnd)}</dd></div>
              <div><dt>Tổng phí giao hàng</dt><dd>{money(data.totals?.shippingVnd)}</dd></div>
            </dl>
          </section>
          <div className="delivery-split">
            <DeliveryChart overview={data} detailLink={detailLink}/>
            <section className="delivery-panel delivery-states" aria-label="Thống kê đơn giao và thu chi">
              <header><h2>Thống kê đơn giao và thu chi</h2><Link className="text-link" to={detailLink()}>Xem chi tiết</Link></header>
              <table className="work-table" data-cards=""><thead><tr>
                <th scope="col">Trạng thái</th><th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">Thu hộ (COD)</th><th scope="col" className="numeric">COD đã thu</th><th scope="col" className="numeric">Phí giao hàng</th>
              </tr><tr className="work-total"><td>Tổng</td><td className="numeric" data-label="Số lượng">{whole(data.totals?.count)}</td>
                <td className="numeric" data-label="Thu hộ (COD)">{money(data.totals?.codVnd)}</td><td className="numeric" data-label="COD đã thu">{money(data.totals?.codReceivedVnd)}</td><td className="numeric" data-label="Phí giao hàng">{money(data.totals?.shippingVnd)}</td></tr></thead>
              <tbody>{stateOrder.map(state=>{const r=data.rows.find(x=>x.state===state);return <tr key={state} className="delivery-row" data-zero={!r||undefined} onClick={e=>{if(!(e.target as Element).closest('a'))void navigate(detailLink(state));}}>
                <td><i className="delivery-swatch" style={{background:stateColor[state]}} aria-hidden="true"/><Link to={detailLink(state)}>{labels[state]}</Link></td>
                <td className="numeric" data-label="Số lượng">{(r?.count??0).toLocaleString('vi-VN')}</td><td className="numeric" data-label="Thu hộ (COD)">{formatVnd(r?.codVnd??'0')}</td>
                <td className="numeric" data-label="COD đã thu">{money(r?.codReceivedVnd)}</td><td className="numeric" data-label="Phí giao hàng">{formatVnd(r?.shippingVnd??'0')}</td>
              </tr>;})}</tbody></table>
            </section>
          </div>
        </>}
      </div>
    </div>
  </div>;
}
