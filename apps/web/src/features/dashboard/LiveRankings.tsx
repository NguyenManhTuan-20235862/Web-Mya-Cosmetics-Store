
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {vnd} from './SalesSummary.js';
import {PeriodSelect,type DashboardPeriod} from './LiveRevenue.js';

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
      <PeriodSelect label={customer?'Kỳ xếp hạng khách':'Kỳ xếp hạng SKU'} value={period} onChange={setPeriod} />
      {!customer&&<label className="dashboard-filter"><span className="sr-only">Xếp hạng SKU theo</span>
        <select value={metric} onChange={e=>setMetric(e.target.value==='sku-quantity'?'sku-quantity':'sku-revenue')}>
          <option value="sku-revenue">Theo doanh thu thực thu thuần</option><option value="sku-quantity">Theo số lượng bán thuần</option>
        </select></label>}
    </div>
    <p className="dashboard-note">{customer?'Giá trị mua hàng sau trả theo chứng từ':metric==='sku-revenue'?'Tiền hàng thực thu sau hoàn đã phân bổ theo SKU':'Số lượng bán tại quầy, bàn giao và trả theo chứng từ'} · POS và giao hàng thử · Chỉ hiện giá trị dương</p>
    {result.isPending?<p role="status">Đang tải xếp hạng…</p>:result.isError?<div>
      <p role="alert">{result.error.message}</p>
      <button type="button" className="button secondary" onClick={()=>void result.refetch()}>Thử lại</button>
    </div>:!result.data.available?<p role="status">Chưa đủ nguồn phân bổ doanh thu theo SKU trong kỳ này.</p>:
      result.data.items.length===0?<p>Chưa có dữ liệu trong phạm vi này.</p>:
        <ol className="dashboard-stock-list dashboard-ranked">{result.data.items.map(item=><li key={item.key}>
          <span>{item.name}</span><strong>{kind==='sku-quantity'?new Intl.NumberFormat('vi-VN').format(BigInt(item.value)):vnd(item.value)}</strong>
        </li>)}</ol>}
  </section>;
}

export function LiveRankings({accountId}:{accountId:string}) {
  return <div className="dashboard-grid dashboard-rankings">
    <Ranking accountId={accountId} customer={false} /><Ranking accountId={accountId} customer />
  </div>;
}
