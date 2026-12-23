import {useState} from 'react';
import {Link} from 'react-router';
import type {paths} from '@mya/api-client';
import {labels} from './Shipments.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Overview=paths['/api/v1/delivery/overview']['get']['responses'][200]['content']['application/json'];
type Metric='count'|'codVnd'|'shippingVnd';
const colors=['#64748b','#9333ea','#c084fc','#2563eb','#0284c7','#ca8a04','#15803d','#ea580c','#c2410c','#e11d48','#9f1239','#475569'];
const stateColor=Object.fromEntries(Object.keys(labels).map((state,index)=>[state,colors[index]!]));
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
  const format=(n:bigint)=>metric==='count'?n.toLocaleString('vi-VN'):formatVnd(n.toString());
  return <section aria-label="Biểu đồ trạng thái vận đơn">
    <h2>Biểu đồ trạng thái</h2>
    <label className="field">Tiêu chí<select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
      <option value="count">Số lượng</option><option value="codVnd">COD dự kiến</option><option value="shippingVnd">Phí giao</option>
    </select></label>
    <div style={{display:'flex',gap:'1.5rem',flexWrap:'wrap',alignItems:'center'}}>
      <div style={{position:'relative',width:'12rem',height:'12rem'}}>
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-label="Phân bổ theo trạng thái">
          <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="17"/>
          {slices.filter(r=>r.end>r.start).map(r=><Link key={r.state} tabIndex={-1}
            to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:overview.from,to:overview.to})}>
            <title>{labels[r.state]+' · '+format(r.value)+' · '+r.pct.toLocaleString('vi-VN')+'%'}</title>
            <circle cx="50" cy="50" r="40" fill="none" stroke={stateColor[r.state]} strokeWidth="17" pathLength="100"
              strokeDasharray={(r.end-r.start)+' '+(100-r.end+r.start)} strokeDashoffset={-r.start} transform="rotate(-90 50 50)"/>
          </Link>)}
        </svg>
        <div aria-hidden="true" style={{position:'absolute',inset:'30%',display:'grid',placeItems:'center',textAlign:'center',overflowWrap:'anywhere',pointerEvents:'none'}}>{format(sum)}</div>
      </div>
      <ul aria-label={'Tổng '+format(sum)} style={{listStyle:'none',padding:0}}>
        {slices.map(r=><li key={r.state}><span aria-hidden="true" style={{background:stateColor[r.state],display:'inline-block',width:'0.75rem',height:'0.75rem',marginRight:'0.4rem'}}/>
          <Link to={'/orders/shipments?'+new URLSearchParams({state:r.state,from:overview.from,to:overview.to})}
            title={labels[r.state]+' · '+format(r.value)+(sum?' · '+r.pct.toLocaleString('vi-VN')+'%':'')}>
            {labels[r.state]} · {format(r.value)}{sum?' · '+r.pct.toLocaleString('vi-VN')+'%':''}
          </Link></li>)}
      </ul>
    </div>
    {!sum&&<p>Không có giá trị trong kỳ cho tiêu chí này.</p>}
  </section>;
}
