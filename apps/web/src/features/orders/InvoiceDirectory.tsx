import {SellerSelect,SellerEdit} from './SellerSelect.js';
import {Link,useSearchParams} from 'react-router';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';

export const invoiceWorkspacePath='/orders/invoices';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
function initial() {
  const d=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(d.slice(0,4)),Number(d.slice(5,7)),0)).toISOString().slice(0,10);
  return {sellerId:'',code:'',bookingCode:'',product:'',customer:'',from:d.slice(0,7)+'-01',to:end};
}
const fields=[['code','Mã hóa đơn'],['bookingCode','Mã phiếu đặt'],['product','Mã / tên hàng'],['customer','Mã / tên khách'],
  ['from','Từ ngày'],['to','Đến ngày']] as const;
export function InvoiceDirectory({canSettings=false,canSell=true,canDelivery=true,canPrint=true,canReadBookingLink=true}:{canSettings?:boolean;canSell?:boolean;canDelivery?:boolean;canPrint?:boolean;canReadBookingLink?:boolean}) {
  const [params]=useSearchParams();
  const [filters,update]=useState(()=>{
    const code=params.get('code')?.slice(0,100);
    return code?{...initial(),code,from:'',to:''}:initial();
  });
  const [page,setPage]=useState(1);
  const [pageSize,setSize]=useState<10|20|50|100>(20);
  const [id,select]=useState<string|undefined>(params.get('id')??undefined);
  const list=useQuery({queryKey:['invoices',filters,page,pageSize],queryFn:async ({signal})=>{
    const {from,to,sellerId,...terms}=filters;
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),page,pageSize}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được hóa đơn.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['invoice',id],enabled:!!id,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id:id!}}});
    if(!r.data) throw new Error(r.error?.detail??'Không đọc được hóa đơn.');
    return r.data;
  }});
  function go(p:number){setPage(p);select(undefined);}
  return <main className="card"><h1>Hóa đơn</h1>{canSettings&&<p><Link to="/settings/orders">Thiết lập Đơn hàng</Link></p>}{canSell&&<Link to="/orders/pos">Bán hàng POS</Link>}{canDelivery&&<> {' · '}<Link to="/orders/shipments">Hóa đơn giao hàng / Vận đơn</Link></>}<p>Dữ liệu bán tại quầy trên môi trường thử.</p>
    <div className="form-fields">{fields.filter(([key])=>canReadBookingLink||key!=='bookingCode').map(([key,label])=><label key={key} className="field">{label}<input value={filters[key]}
      type={key==='from'||key==='to'?'date':'text'} maxLength={100}
      onChange={e=>{update({...filters,[key]:e.target.value});go(1);}}/></label>)}
      <SellerSelect filter value={filters.sellerId} change={sellerId=>{update({...filters,sellerId});go(1);}}/>
      <label className="field">Dòng mỗi trang<select value={pageSize} onChange={e=>{setSize(Number(e.target.value) as typeof pageSize);go(1);}}>
        {[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></label></div>
    {list.isPending&&<p role="status">Đang tải hóa đơn…</p>}{list.error&&<p role="alert">{list.error.message}</p>}
    {list.data&&!list.error&&<><p>{list.data.total?list.data.total+' hóa đơn.':'Không có hóa đơn khớp bộ lọc.'}</p>
      <div style={{overflowX:'auto'}}><table><thead><tr><th scope="col">Mã</th><th scope="col">Ghi nhận</th>
        <th scope="col">Khách</th><th scope="col">Người bán</th><th scope="col">Tổng tiền</th></tr></thead><tbody>{list.data.items.map(x=><tr key={x.id}>
        <td><button type="button" className="button secondary" aria-expanded={id===x.id} onClick={()=>select(id===x.id?undefined:x.id)}>{x.code}</button></td>
        <td>{stamp.format(new Date(x.completedAt))}</td><td>{x.customerName??'Không có hồ sơ'}</td><td>{x.sellerName??'Chưa ghi nhận'}</td><td>{formatVnd(x.totalVnd)}</td></tr>)}</tbody></table></div>
      <button className="button secondary" disabled={page===1} onClick={()=>go(page-1)}>Trang trước</button>{' '}
      <button className="button secondary" disabled={page*pageSize>=list.data.total} onClick={()=>go(page+1)}>Trang sau</button>
      <p>Trang {page}</p></>}
    {id&&<section aria-label="Chi tiết hóa đơn">{detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
      {detail.error&&<p role="alert">{detail.error.message}</p>}
      {detail.data&&!detail.error&&<><h2>Hóa đơn {detail.data.code}</h2><p>Hoàn thành · {stamp.format(new Date(detail.data.completedAt))}</p>
      <SellerEdit key={detail.data.id+detail.data.sellerId} kind="invoice" id={detail.data.id} current={detail.data} allowed={canSettings}/>
      <p>{detail.data.customerCode} {detail.data.customerName??'Không có hồ sơ khách'}</p>
      {detail.data.bookingCode&&<p>Phiếu đặt {detail.data.bookingCode}</p>}
      <ul>{detail.data.lines.map(l=><li key={l.id}>{l.sku} · {l.name} · {l.quantity} {l.unitName} × {formatVnd(l.unitPriceVnd)} {l.netVnd!==undefined&&<> · {formatVnd(l.netVnd)}</>}</li>)}</ul>
      <strong>Tổng tiền: {formatVnd(detail.data.totalVnd)}</strong>
      {detail.data.receivableVnd&&<p>Còn phải thu theo hóa đơn: {formatVnd(detail.data.receivableVnd)}</p>}
      {canPrint&&<p><Link to={invoiceWorkspacePath+'/'+id+'/print/k80'}>In K80</Link>{' · '}<Link to={invoiceWorkspacePath+'/'+id+'/print/a4'}>In A4</Link></p>}</>}
    </section>}
  </main>;
}
