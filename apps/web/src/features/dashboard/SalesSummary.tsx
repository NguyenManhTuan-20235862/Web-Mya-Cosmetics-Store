
import type {ReactNode} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {ExplainDialog} from './Explain.js';
export const vnd=(s:string)=>new Intl.NumberFormat('vi-VN').format(BigInt(s))+' ₫';
/** Mức tăng có dấu +, mức giảm có dấu − và màu cảnh báo. */
function Change({value}:{value:string|null}) {
  if(value===null)return <dd>—</dd>;
  const down=value.startsWith('-'),size=value.replace('-','').replace('.',',')+'%';
  const flat=/^-?0+(?:\.0+)?$/u.test(value);
  return <dd data-tone={down&&!flat?'error':undefined}>{flat?'':down?'−':'+'}{size}</dd>;
}

export function SalesSummary({accountId,between,children}:{accountId:string;between?:ReactNode;children?:ReactNode}) {
  const sales=useQuery({queryKey:['dashboard','sales',accountId],refetchInterval:60_000,retry:false,queryFn:async({signal})=>{
    const {data,response,error}=await api.GET('/api/v1/dashboard/sales',{signal});
    if(response.status===404)return null;
    if(response.status===401||response.status===403)return 'denied' as const;
    if(!data)throw new Error(error?.detail??'Không tải được số bán hàng.');
    return data;
  }});
  const value=sales.data;
  // Keep independent filters mounted during a retry after a transient failure.
  const showPanels=sales.isFetched && value!==null && value!=='denied';
  return <>
  <section aria-labelledby="dashboard-sales">
    <div className="dashboard-title-row"><h2 id="dashboard-sales" className="dashboard-section-title">Kết quả bán hàng hôm nay</h2>
      <ExplainDialog about="kết quả bán hàng">Doanh thu thực thu là tiền hàng đã thu trong ngày, gồm cả tiền khách trả nợ cho hóa đơn cũ. Hóa đơn chưa thu tiền chưa được tính, nên số này có thể khác tổng giá trị hóa đơn bán trong ngày. Hai mức so sánh dùng số sau hoàn tiền.</ExplainDialog></div>
    {sales.isPending?<p role="status">Đang tải kết quả bán hàng…</p>:sales.isError?<div>
      <p role="alert">{sales.error.message}</p>
      <button type="button" className="button secondary" onClick={()=>void sales.refetch()}>Thử lại</button>
    </div>:value==='denied'?<p role="alert">Bạn không có quyền xem dữ liệu bán hàng.</p>:!value?<p role="status">Chưa có dữ liệu tổng hợp bán hàng.</p>:<>
      <dl className="dashboard-metrics dashboard-live-metrics">
        <div className="dashboard-metric dashboard-metric-featured"><dt>Doanh thu thực thu</dt><dd>{vnd(value.receivedVnd)}</dd>
          <dd className="dashboard-metric-note">{value.invoiceCount} hóa đơn có thu, sau hoàn còn {vnd(value.netVnd)}</dd></div>
        <div className="dashboard-metric"><dt>Hoàn tiền và đảo phiếu</dt><dd>{vnd(value.refundedVnd)}</dd></div>
        <div className="dashboard-metric"><dt>So với hôm qua</dt><Change value={value.versusYesterday}/></div>
        <div className="dashboard-metric"><dt>So với cùng kỳ tháng trước</dt><Change value={value.versusPreviousMonth}/></div>
      </dl>
    </>}
  </section>
  {between}
  {showPanels && children}
  </>;
}
