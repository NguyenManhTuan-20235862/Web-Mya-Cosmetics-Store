import {SellerSelect} from './SellerSelect.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {Fragment,useId,useState} from 'react';
import {Link,useSearchParams} from 'react-router';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {SalesRefund} from './SalesRefund.js';
import {SalesReturnSource} from './SalesReturnSource.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {SalesLines} from './SalesLines.js';

export const salesReturnsPath='/orders/sales-returns';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const money=(value:string|null)=>value===null?'Chưa đối chiếu':formatVnd(value);
const fields=[['invoiceCode','Mã hóa đơn'],['product','Mã / tên hàng'],
  ['customer','Mã / tên khách'],['from','Từ ngày'],['to','Đến ngày']] as const;
function initial() {
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).toISOString().slice(0,10);
  return {sellerId:'',code:'',invoiceCode:'',product:'',customer:'',from:today.slice(0,7)+'-01',to:end};
}
const sizes=[10,20,50,100] as const;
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
    const r=await api.GET('/api/v1/sales-returns',{signal,params:{query:{sourceKind:'POS',...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),page,pageSize}}});
    if(!r.data) throw new Error(r.response.status===403?'Bạn không có quyền xem phiếu trả.':r.error?.detail??'Không tải được danh sách.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['sales-return',id],enabled:!!id,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/{id}',{signal,params:{path:{id:id!},query:{sourceKind:'POS'}}});
    if(!r.data) throw new Error(r.response.status===403?'Bạn không có quyền xem phiếu trả.':r.error?.detail??'Không tải được chi tiết.');
    return r.data;
  }});
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const base=initial();
  const used=[...fields.map(([key])=>key),'sellerId' as const].filter(key=>filters[key]!==''&&filters[key]!==base[key]).length;
  const items=list.data&&!list.error?list.data.items:[];
  function apply(){setFilters(draft);go(1);}
  const view=<section className="work-detail" aria-label="Chi tiết phiếu trả">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>}
    {detail.data&&!detail.error&&<>
      <div className="work-detail-head"><h2>Phiếu trả {detail.data.code}</h2><span className="work-badge" data-tone="success">Đã nhận hàng</span></div>
      <div className="work-tabs">
        <button type="button" aria-pressed={tab==='info'} onClick={()=>setTab('info')}>Thông tin</button>
        <button type="button" aria-pressed={tab==='money'} onClick={()=>setTab('money')}>Lịch sử thanh toán</button>
      </div>
      {tab==='money'&&detail.data.hasPosting&&<SalesRefund key={id} id={detail.data.id} />}
      {tab==='info'?<>
        <dl className="work-facts">
          <div><dt>Hóa đơn</dt><dd>{detail.data.invoiceCode}</dd></div>
          <div><dt>Ngày trả</dt><dd>{stamp.format(new Date(detail.data.completedAt))}</dd></div>
          <div><dt>Người bán</dt><dd>{detail.data.sellerName??'Chưa ghi nhận'}</dd></div>
          <div><dt>Lý do</dt><dd>{detail.data.reason}</dd></div>
        </dl>
        <SalesLines lines={detail.data.lines}/>
        <PrintSnapshotLinks kind="SALES_RETURN" id={detail.data.id} formats={['A4','K80']} />
      </>:detail.data.payments.length?<div className="work-inset" tabIndex={0} role="region" aria-label="Phiếu chi hoàn tiền"><table className="work-table">
        <thead><tr><th scope="col">Phiếu chi</th><th scope="col">Thời gian</th><th scope="col">Hình thức</th><th scope="col" className="numeric">Số tiền</th></tr></thead>
        <tbody>{detail.data.payments.map(p=><tr key={p.id}><td className="work-code">{p.code}</td><td className="work-code">{stamp.format(new Date(p.postedAt))}</td>
          <td>{p.method==='CASH'?'Tiền mặt':'Chuyển khoản'}</td><td className="numeric">{formatVnd(p.amountVnd)}</td></tr>)}</tbody></table></div>:
        <p className="work-hint">Không có phiếu chi đối chiếu.</p>}
    </>}
  </section>;
  return <div className="work-page">
    <header className="work-bar"><h1>Trả hàng bán</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Mã phiếu trả" placeholder="Tìm theo mã phiếu trả" value={draft.code} onChange={code=>setDraft({...draft,code})} onSearch={apply}/>
      <div className="work-bar-actions"><Link className="button secondary" to="/orders/invoices">Danh sách hóa đơn</Link></div>
    </header>
    <div className="work-external"><SalesReturnSource /></div>
    {id&&!list.isPending&&!items.some(x=>x.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc phiếu trả">
        <form className="work-form" onSubmit={e=>{e.preventDefault();apply();}}>
          {fields.map(([key,label])=><label className="field" key={key}>{label}<input type={key==='from'||key==='to'?'date':'text'}
            maxLength={100} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
          <SellerSelect filter value={draft.sellerId} change={sellerId=>setDraft({...draft,sellerId})}/>
          <p className="work-hint">Chỉ hiển thị phiếu trả theo hóa đơn tại quầy.</p>
          <div className="work-filter-actions"><button className="button" type="submit">Tìm kiếm</button>
            <button className="button secondary" type="button" onClick={()=>{const v={...initial(),from:'',to:''};setDraft(v);setFilters(v);go(1);}}>Xóa bộ lọc</button></div>
        </form>
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu trả">
        {list.isPending?<p className="work-state" role="status">Đang tải phiếu trả…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu trả"><table className="work-table">
            <thead><tr>{['Mã phiếu trả','Hóa đơn','Ngày trả','Khách hàng','Người bán'].map(h=><th scope="col" key={h}>{h}</th>)}
              <th scope="col" className="numeric">Giá trị trả</th><th scope="col" className="numeric">Đã hoàn</th></tr></thead>
            <tbody>{items.map(x=><Fragment key={x.id}><tr data-open={id===x.id||undefined}>
              <td className="work-code"><button type="button" className="work-row-button" aria-expanded={id===x.id}
                onClick={()=>{select(id===x.id?undefined:x.id);setTab('info');}}>{x.code}</button></td><td className="work-code">{x.invoiceCode}</td>
              <td className="work-code">{stamp.format(new Date(x.completedAt))}</td><td className="work-text">{[x.customerCode,x.customerName].filter(Boolean).join(' · ')||'Không có hồ sơ'}</td>
              <td>{x.sellerName??'Chưa ghi nhận'}</td><td className="numeric">{money(x.returnValueVnd)}</td><td className="numeric">{money(x.paidRefundVnd)}</td></tr>
              {id===x.id&&<tr><td colSpan={7} className="work-detail-cell">{view}</td></tr>}</Fragment>)}</tbody></table>
            {!items.length&&<p className="work-state">Không có phiếu trả khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang phiếu trả" itemLabel="phiếu trả" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={go} onPageSize={size=>{setPageSize(size as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}
