import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {formatVnd} from '../../shared/vnd-format.js';
import {WorkRetry} from '../../app/WorkSearch.js';

const shown=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const day=(value:string)=>shown.format(new Date(value));
const vnToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short'}).format();
export function CustomerSalesPeriod({id,accountId}:{id:string;accountId:string}){
  const [period,setPeriod]=useState(()=>({from:vnToday(),to:vnToday()}));
  const [draft,setDraft]=useState(period);
  const [error,setError]=useState('');
  const sales=useQuery({queryKey:['customer-sales-period',accountId,id,period],retry:false,gcTime:0,
    queryFn:async({signal})=>{
      const result=await api.GET('/api/v1/customers/{id}/sales-period',{params:{path:{id},query:period},signal});
      if(result.response.status===403)window.dispatchEvent(new Event('mya:permission-denied'));
      if(!result.data)throw new Error(result.error?.detail??'Không tải được doanh số.');
      return result.data;
    }});
  function apply(){
    const days=(Date.parse(draft.to)-Date.parse(draft.from))/86_400_000;
    if(!draft.from||!draft.to||!Number.isFinite(days)||days<0||days>=31){
      setError('Chọn khoảng không quá 31 ngày, ngày đầu không sau ngày cuối.');return;
    }
    if(draft.from>vnToday()){setError('Ngày bắt đầu chưa đến.');return;}
    setError('');setPeriod(draft);
    if(draft.from===period.from&&draft.to===period.to)void sales.refetch();
  }
  return <section aria-label="Doanh số theo kỳ" className="supplier-state">
    <h3>Doanh số theo kỳ</h3>
    <form className="customer-period" onSubmit={e=>{e.preventDefault();apply();}}>
      <div className="customer-debt-filter">
        <label className="field">Từ ngày<input type="date" required value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
        <label className="field">Đến ngày<input type="date" required value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
        <button className="button secondary" type="submit">Xem doanh số</button>
      </div>
    </form>
    {error&&<p role="alert" className="status-error">{error}</p>}
    {sales.isPending&&<p role="status">Đang tải doanh số…</p>}
    {sales.isError&&<WorkRetry onRetry={()=>void sales.refetch()}>{sales.error.message}</WorkRetry>}
    {sales.data&&<><p>Kỳ đang xem: {day(sales.data.from)} – {day(sales.data.to)}</p>
      <dl className="work-facts supplier-debt-facts">
        <div><dt>Tổng bán</dt><dd>{formatVnd(sales.data.grossVnd)}</dd></div>
        <div><dt>Tổng trả</dt><dd>{formatVnd(sales.data.returnedVnd)}</dd></div>
        <div><dt>Doanh số thuần</dt><dd>{formatVnd(sales.data.netVnd)}</dd></div>
      </dl>
      <p className="work-hint">Doanh số tiền hàng theo ngày bán, ngày trả; không phải số tiền thu được hay công nợ hiện tại.</p>
    </>}
  </section>;
}
