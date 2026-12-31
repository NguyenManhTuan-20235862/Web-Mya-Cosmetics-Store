import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
import {ExplainDialog} from './Explain.js';
const fmt=new Intl.NumberFormat('vi-VN');
/** Giá vốn bình quân có phần lẻ; tổng giá trị tồn hiện tròn đến đồng. */
const vnd=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
const valueVnd=(v:string|null)=>v===null?'—':vnd.format(v as `${number}`)+' ₫';
export function StockCounts({accountId,includeInactive}:{accountId:string;includeInactive:boolean}){
 const q=useQuery({queryKey:['dashboard','stock-count',accountId,includeInactive],refetchInterval:60_000,retry:false,queryFn:async({signal})=>{
 const r=await api.GET('/api/v1/dashboard/inventory',{signal});if(!r.data)throw Error(r.error?.detail??'Không tải tồn kho.');return r.data;}});
 const d=q.data,scope=includeInactive?'&businessStatus=all':'';
 return <section aria-labelledby="dashboard-stock-counts"><div className="dashboard-title-row"><h2 id="dashboard-stock-counts" className="dashboard-section-title">Tổng quan tồn kho</h2>
      <ExplainDialog about="tồn kho">Số lượng quy về đơn vị cơ bản; SKU tồn âm bị trừ khỏi tổng. SKU sắp hết hàng là SKU đang kinh doanh, còn hàng nhưng không vượt định mức tồn ít nhất. Số liệu tính trên những SKU bạn có quyền xem.</ExplainDialog></div>
 {q.isPending?<p role="status">Đang tải tồn kho…</p>:q.error?<dl className="dashboard-metrics"><div className="dashboard-metric"><dt>Tồn kho</dt><dd><p role="alert">{q.error.message}</p><button type="button" className="button secondary" onClick={()=>void q.refetch()}>Thử lại</button></dd></div></dl>:d&&
 <dl className="dashboard-metrics dashboard-live-metrics">
 <div className="dashboard-metric"><dt><Link to={'/products'+(includeInactive?'?businessStatus=all':'')}>Tổng lượng tồn</Link></dt><dd>{fmt.format(BigInt(d.quantity))}</dd></div>
 <div className="dashboard-metric"><dt><Link to={'/products?stock=in'+scope}>SKU còn hàng</Link></dt><dd>{d.inStock}</dd></div>
 <div className="dashboard-metric"><dt><Link to="/products?stock=low-stock">SKU sắp hết hàng</Link></dt><dd data-tone={d.lowStock>0?'warning':undefined}>{d.lowStock}</dd></div>
 <div className="dashboard-metric"><dt><Link to={'/products?stock=range&stockFrom=0&stockTo=0'+scope}>SKU hết hàng</Link></dt><dd data-tone={d.zeroStock>0?'error':undefined}>{d.zeroStock}</dd></div>
 {d.canSeeValue&&<div className="dashboard-metric"><dt>Giá trị tồn kho</dt><dd>{valueVnd(d.valueVnd)}</dd>{d.valueVnd===null&&<dd className="dashboard-metric-note">Có SKU chưa có giá vốn</dd>}</div>}
 <div className="dashboard-metric"><dt><Link to={'/products?stock=range&stockTo=-1'+scope}>SKU tồn âm</Link></dt><dd data-tone={d.negative>0?'error':undefined}>{d.negative}</dd></div>
 </dl>}</section>;
}
