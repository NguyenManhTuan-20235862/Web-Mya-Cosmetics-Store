import {useState} from 'react';
import {Link} from 'react-router';
import type {paths} from '@mya/api-client';
import {labels,type ShipmentState} from './shipment-states.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Overview=paths['/api/v1/delivery/overview']['get']['responses'][200]['content']['application/json'];
type Metric='count'|'codVnd'|'shippingVnd';
const shade=(token:string,percent:number)=>`color-mix(in srgb, var(--mya-color-${token}) ${percent}%, var(--mya-color-surface))`;
/** Màu theo nghĩa: xám chờ hoặc hủy, xanh dương đang đi, xanh lá đã giao, cam phải làm lại, đỏ chuyển hoàn. */
const stateColor:Record<ShipmentState,string>={PENDING:shade('text-muted',70),PICKING:shade('primary',35),PICKED_UP:shade('primary',60),IN_TRANSIT:shade('primary',100),
  DELIVERED:shade('posted-text',85),PICKUP_RETRY:shade('stock-low',60),DELIVERY_RETRY:shade('stock-low',100),
  RETURN_PENDING:shade('error-text',45),RETURNING:shade('error-text',65),RETURN_RETRY:shade('error-text',80),RETURNED:shade('error-text',100),CANCELLED:shade('text-muted',35)};
export function DeliveryChart({overview}:{overview:Overview}) {
  const [metric,setMetric]=useState<Metric>('count');
  const rows=overview.rows.map(r=>({...r,value:BigInt(r[metric])}));
  const sum=rows.reduce((n,r)=>n+r.value,0n);
  let cumulative=0n;
  const slices=rows.map(r=>{
    const start=sum?Number(cumulative*10000n/sum)/100:0;
    cumulative+=r.value;
    const end=sum?Number(cumulative*10000n/sum)/100:0;
    const pct=sum?Number((r.value*1000n+sum/2n)/sum)/10:0;
    return {...r,start,end,pct};
  });
  const widest=Math.max(0,...slices.map(r=>r.pct));
  const format=(n:bigint)=>metric==='count'?n.toLocaleString('vi-VN'):formatVnd(n.toString());
  return <section className="work-section delivery-chart" aria-label="Biểu đồ trạng thái vận đơn">
    <h2>Biểu đồ trạng thái</h2>
    <label className="field">Tiêu chí<select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
      <option value="count">Số lượng</option><option value="codVnd">COD dự kiến</option><option value="shippingVnd">Phí giao</option>
    </select></label>
    <div className="delivery-chart-body">
      <div className="delivery-ring">
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-label="Phân bổ theo trạng thái">
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--mya-color-border)" strokeWidth="17"/>
          {slices.filter(r=>r.end>r.start).map(r=><Link key={r.state} tabIndex={-1}
            to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:overview.from,to:overview.to})}>
            <title>{labels[r.state]+' · '+format(r.value)+' · '+r.pct.toLocaleString('vi-VN')+'%'}</title>
            <circle cx="50" cy="50" r="40" fill="none" stroke={stateColor[r.state]} strokeWidth="17" pathLength="100"
              strokeDasharray={Math.max(r.end-r.start-(slices.length>1?0.5:0),0.3)+' 100'} strokeDashoffset={-r.start} transform="rotate(-90 50 50)"/>
          </Link>)}
        </svg>
        <div className="delivery-ring-total" aria-hidden="true">{format(sum)}</div>
      </div>
      <ul className="delivery-legend" aria-label={'Tổng '+format(sum)}>
        {slices.map(r=><li key={r.state}><Link to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:overview.from,to:overview.to})}
            title={labels[r.state]+' · '+format(r.value)+(sum?' · '+r.pct.toLocaleString('vi-VN')+'%':'')}>
            <span>{labels[r.state]}</span> <strong>{format(r.value)}</strong> {!!sum&&<small>{r.pct.toLocaleString('vi-VN')+'%'}</small>}
            <i aria-hidden="true" style={{inlineSize:(widest?r.pct/widest*100:0)+'%',background:stateColor[r.state]}}/>
          </Link></li>)}
      </ul>
    </div>
    {!sum&&<p>Không có giá trị trong kỳ cho tiêu chí này.</p>}
  </section>;
}
