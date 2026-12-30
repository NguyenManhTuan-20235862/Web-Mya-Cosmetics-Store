import {useState} from 'react';
import {Link} from 'react-router';
import {formatVnd} from '../cashbook/cashbook-request.js';
import type {Overview} from './DeliveryPeriodFilter.js';
import {labels,stateColor,stateOrder,type ShipmentState} from './shipment-states.js';

const metrics={count:'Số lượng đơn',codVnd:'Thu hộ (COD)',shippingVnd:'Phí giao hàng'} as const;
type Metric=keyof typeof metrics;
export function DeliveryChart({overview,detailLink}:{overview:Overview;detailLink:(state:ShipmentState)=>string}) {
  const [metric,setMetric]=useState<Metric>('count');
  const rows=stateOrder.map(state=>({state,value:BigInt(overview.rows.find(r=>r.state===state)?.[metric]??0)}));
  const sum=rows.reduce((n,r)=>n+r.value,0n);
  let cumulative=0n;
  const slices=rows.map(r=>{
    const start=sum?Number(cumulative*10000n/sum)/100:0;
    cumulative+=r.value;
    const end=sum?Number(cumulative*10000n/sum)/100:0;
    return {...r,start,end,percent:sum?(Number((r.value*1000n+sum/2n)/sum)/10).toLocaleString('vi-VN')+'%':''};
  });
  const drawn=slices.filter(r=>r.end>r.start);
  const format=(n:bigint)=>metric==='count'?n.toLocaleString('vi-VN'):formatVnd(n.toString());
  return <section className="delivery-panel delivery-chart" aria-label="Tỉ lệ theo trạng thái">
    <header><h2>Tỉ lệ theo trạng thái</h2>
      <select aria-label="Tiêu chí biểu đồ" value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
        {Object.entries(metrics).map(([value,name])=><option key={value} value={value}>{name}</option>)}
      </select></header>
    <div className="delivery-ring">
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <circle cx="50" cy="50" r="45" fill="none" stroke="var(--mya-color-border)" strokeWidth="7"/>
        {drawn.map(r=><Link key={r.state} tabIndex={-1} to={detailLink(r.state)}>
          <title>{labels[r.state]+': '+format(r.value)+' ('+r.percent+')'}</title>
          <circle cx="50" cy="50" r="45" fill="none" stroke={stateColor[r.state]} strokeWidth="7" pathLength="100"
            strokeDasharray={Math.max(r.end-r.start-(drawn.length>1?0.5:0),0.3)+' 100'} strokeDashoffset={-r.start} transform="rotate(-90 50 50)"/>
        </Link>)}
      </svg>
      <p className="delivery-ring-total"><span>{metrics[metric]}</span> <strong>{format(sum)}</strong></p>
    </div>
    <ul className="delivery-legend" aria-label="Chú thích biểu đồ">
      {slices.map(r=><li key={r.state}><Link to={detailLink(r.state)}><i className="delivery-swatch" style={{background:stateColor[r.state]}} aria-hidden="true"/>{labels[r.state]}{r.value>0n&&<strong>{r.percent}</strong>}</Link></li>)}
    </ul>
  </section>;
}
