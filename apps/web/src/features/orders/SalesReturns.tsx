import {SellerSelect} from './SellerSelect.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {useState} from 'react';
import {Link,useSearchParams} from 'react-router';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {SalesRefund} from './SalesRefund.js';
import {SalesReturnSource} from './SalesReturnSource.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

export const salesReturnsPath='/orders/sales-returns';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const money=(value:string|null)=>value===null?'Chưa đối chiếu':formatVnd(value);
const fields=[['code','Mã phiếu trả'],['invoiceCode','Mã hóa đơn'],['product','Mã / tên hàng'],
  ['customer','Mã / tên khách'],['from','Từ ngày'],['to','Đến ngày']] as const;
function initial() {
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).toISOString().slice(0,10);
  return {sellerId:'',code:'',invoiceCode:'',product:'',customer:'',from:today.slice(0,7)+'-01',to:end};
}
export function SalesReturns() {
  const [params]=useSearchParams();
  const [draft,setDraft]=useState(()=>{
    const code=params.get('code')?.slice(0,100);
    return code?{...initial(),code,from:'',to:''}:initial();
  });
  const [filters,setFilters]=useState(draft);
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState<10|20|50|100>(20);
  const [id,select]=useState<string|undefined>(params.get('id')??undefined);
  const [tab,setTab]=useState<'info'|'money'>('info');
  function go(n:number){setPage(n);select(undefined);setTab('info');}
  const list=useQuery({queryKey:['sales-returns',filters,page,pageSize],retry:false,queryFn:async ({signal})=>{
    const {from,to,sellerId,...terms}=filters;
    const r=await api.GET('/api/v1/sales-returns',{signal,params:{query:{...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),page,pageSize}}});
    if(!r.data) throw new Error(r.response.status===403?'Bạn không có quyền xem phiếu trả.':r.error?.detail??'Không tải được danh sách.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['sales-return',id],enabled:!!id,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/{id}',{signal,params:{path:{id:id!}}});
    if(!r.data) throw new Error(r.response.status===403?'Bạn không có quyền xem phiếu trả.':r.error?.detail??'Không tải được chi tiết.');
    return r.data;
  }});
  return <main className="card"><h1>Trả hàng bán</h1><p>Môi trường thử. Chỉ hiển thị phiếu trả theo hóa đơn tại quầy.</p>
    <Link to="/orders/invoices">Danh sách hóa đơn</Link>
    <SalesReturnSource />
    <SellerSelect filter value={draft.sellerId} change={sellerId=>setDraft({...draft,sellerId})}/>
    <form onSubmit={e=>{e.preventDefault();setFilters(draft);go(1);}} className="form-fields">
      {fields.map(([key,label])=><label className="field" key={key}>{label}<input type={key==='from'||key==='to'?'date':'text'}
        maxLength={100} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
      <button className="button" type="submit">Tìm kiếm</button>
      <button className="button secondary" type="button" onClick={()=>{const v={...initial(),from:'',to:''};setDraft(v);setFilters(v);go(1);}}>Xóa bộ lọc</button>
    </form>
    <label className="field">Dòng mỗi trang<select value={pageSize} onChange={e=>{setPageSize(Number(e.target.value) as typeof pageSize);go(1);}}>
      {[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
    {list.isPending&&<p role="status">Đang tải phiếu trả…</p>}
    {list.error&&<p role="alert">{list.error.message} <button type="button" className="button secondary" onClick={()=>void list.refetch()}>Thử lại</button></p>}
    {list.data&&!list.error&&<><p>{list.data.total?list.data.total+' phiếu trả.':'Không có phiếu trả khớp bộ lọc.'}</p>
      {list.data.items.length>0&&<div style={{overflowX:'auto'}}><table><thead><tr>{['Mã phiếu trả','Hóa đơn','Ngày trả','Khách hàng','Người bán','Giá trị trả','Đã hoàn'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{list.data.items.map(x=><tr key={x.id}><td><button type="button" className="button secondary" aria-expanded={id===x.id}
          onClick={()=>{select(id===x.id?undefined:x.id);setTab('info');}}>{x.code}</button></td><td>{x.invoiceCode}</td>
          <td>{stamp.format(new Date(x.completedAt))}</td><td>{[x.customerCode,x.customerName].filter(Boolean).join(' · ')||'Không có hồ sơ'}</td>
          <td>{x.sellerName??'Chưa ghi nhận'}</td><td>{money(x.returnValueVnd)}</td><td>{money(x.paidRefundVnd)}</td></tr>)}</tbody></table></div>}
      <p>Trang {page}{' '}<button type="button" className="button secondary" disabled={page===1} onClick={()=>go(page-1)}>Trang trước</button>{' '}
        <button type="button" className="button secondary" disabled={page*pageSize>=list.data.total} onClick={()=>go(page+1)}>Trang sau</button></p></>}
    {id&&<section aria-label="Chi tiết phiếu trả">
      {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
      {detail.error&&<p role="alert">{detail.error.message} <button type="button" className="button secondary" onClick={()=>void detail.refetch()}>Thử lại</button></p>}
      {detail.data&&!detail.error&&<><h2>Phiếu trả {detail.data.code}</h2><p>Người bán: {detail.data.sellerName??'Chưa ghi nhận'}</p><PrintSnapshotLinks kind="SALES_RETURN" id={id} formats={['A4','K80']} />
        <p>Hóa đơn {detail.data.invoiceCode} · Đã nhận hàng · {stamp.format(new Date(detail.data.completedAt))}</p>
        <button type="button" className="button secondary" aria-pressed={tab==='info'} onClick={()=>setTab('info')}>Thông tin</button>{' '}
        <button type="button" className="button secondary" aria-pressed={tab==='money'} onClick={()=>setTab('money')}>Lịch sử thanh toán</button>
        {tab==='money'&&detail.data.hasPosting&&<SalesRefund key={id} id={id} />}
        {tab==='info'?<><p>Lý do: {detail.data.reason}</p><ul>{detail.data.lines.map(l=><li key={l.id}>
          {l.sku} · {l.name} · {l.quantity} {l.unitName} × {formatVnd(l.unitPriceVnd)} {l.netVnd!==undefined&&<> · {formatVnd(l.netVnd)}</>}</li>)}</ul></>:
          detail.data.payments.length?<ul>{detail.data.payments.map(p=><li key={p.id}>{p.code} · {stamp.format(new Date(p.postedAt))} · {p.method==='CASH'?'Tiền mặt':'Chuyển khoản'} · {formatVnd(p.amountVnd)}</li>)}</ul>:
          <p>Không có phiếu chi đối chiếu.</p>}
      </>}
    </section>}
  </main>;
}
