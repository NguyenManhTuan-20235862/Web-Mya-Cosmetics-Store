
import {useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {vnd} from './SalesSummary.js';
import {niceStep,shortVnd} from './chart-scale.js';
import {PeriodSelect,type DashboardPeriod} from './LiveRevenue.js';

function RankedItem({name,value,short,share}:{name:string;value:string;short:string;share:number}) {
  const [open,setOpen]=useState(false),id=useId();
  return <li className="dashboard-ranked-item" onPointerEnter={e=>{if(e.pointerType!=='touch')setOpen(true);}}
    onPointerLeave={e=>{if(e.pointerType!=='touch'&&!e.currentTarget.contains(document.activeElement))setOpen(false);}}>
    <button type="button" className="dashboard-rank-trigger" aria-describedby={open?id:undefined}
      onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)} onClick={()=>setOpen(true)}
      onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false);}}}>
      <span className="dashboard-rank-name">{name}</span>
      <span className="dashboard-rank-bar"><i style={{inlineSize:share*100+'%'}} /><strong aria-hidden="true">{short}</strong></span>
      <span className="sr-only"> {value}</span>
    </button>
    {open&&<span id={id} role="tooltip" className="dashboard-rank-tooltip">{name} · {value}</span>}
  </li>;
}

function RankChart({items,money}:{items:{key:string;name:string;value:string}[];money:boolean}) {
  const count=(value:bigint)=>new Intl.NumberFormat('vi-VN').format(value);
  const largest=items.reduce((m,item)=>Math.max(m,Number(item.value)),0);
  const step=niceStep(largest,4),steps=Math.max(1,Math.ceil(largest/step));
  const marks=Array.from({length:steps+1},(_,i)=>({at:i/steps,value:BigInt(i*step)}));
  return <div className="dashboard-rank-chart">
    <div className="dashboard-rank-guides" aria-hidden="true">{marks.map(m=><i key={m.at} style={{insetInlineStart:m.at*100+'%'}} />)}</div>
    <ol>{items.map(item=>{
      const value=BigInt(item.value);
      return <RankedItem key={item.key} name={item.name} value={money?vnd(item.value):count(value)}
        short={money?shortVnd(value):count(value)} share={Math.max(0,Number(value))/(steps*step)} />;
    })}</ol>
    <div className="dashboard-rank-axis" aria-hidden="true">{marks.map(m=><span key={m.at} style={{insetInlineStart:m.at*100+'%'}}>{money?shortVnd(m.value):count(m.value)}</span>)}</div>
  </div>;
}

function Ranking({accountId,customer}:{accountId:string;customer:boolean}) {
  const [period,setPeriod]=useState<DashboardPeriod>('THIS_MONTH');
  const [metric,setMetric]=useState<'sku-revenue'|'sku-quantity'>('sku-revenue');
  const kind=customer?'customers':metric;
  const id=customer?'live-top-customers':'live-top-products';
  const result=useQuery({queryKey:['dashboard','ranking',accountId,kind,period],refetchInterval:60_000,retry:false,
    queryFn:async({signal})=>{
      const {data,error}=await api.GET('/api/v1/dashboard/ranking',{params:{query:{period,kind}},signal});
      if(!data)throw new Error(error?.detail??'Không tải được xếp hạng.');
      return data;
    }});
  return <section className="dashboard-panel" aria-labelledby={id}>
    <div className="dashboard-panel-heading">
      <h2 id={id}>{customer?'Top 10 khách mua nhiều nhất':'Top 10 SKU bán chạy'}</h2>
      <div className="dashboard-panel-filters">{!customer&&<label className="dashboard-filter"><span className="sr-only">Xếp hạng SKU theo</span>
        <select value={metric} onChange={e=>setMetric(e.target.value==='sku-quantity'?'sku-quantity':'sku-revenue')}>
          <option value="sku-revenue">Theo doanh thu</option><option value="sku-quantity">Theo số lượng</option>
        </select></label>}
      <PeriodSelect label={customer?'Kỳ xếp hạng khách':'Kỳ xếp hạng SKU'} value={period} onChange={setPeriod} /></div>
    </div>
    <p className="dashboard-note">{customer?'Giá trị hàng đã mua, trừ hàng trả':metric==='sku-revenue'?'Tiền hàng đã thu, trừ tiền hoàn':'Số lượng bán và giao, trừ hàng trả'}</p>
    {result.isPending?<p role="status">Đang tải xếp hạng…</p>:result.isError?<div>
      <p role="alert">{result.error.message}</p>
      <button type="button" className="button secondary" onClick={()=>void result.refetch()}>Thử lại</button>
    </div>:!result.data.available?<p role="status">Chưa đủ nguồn phân bổ doanh thu theo SKU trong kỳ này.</p>:
      result.data.items.length===0?<p>Chưa có dữ liệu trong phạm vi này.</p>:
        <RankChart key={kind+period} items={result.data.items} money={kind!=='sku-quantity'} />}
  </section>;
}

export function LiveRankings({accountId}:{accountId:string}) {
  return <div className="dashboard-grid dashboard-rankings">
    <Ranking accountId={accountId} customer={false} /><Ranking accountId={accountId} customer />
  </div>;
}
