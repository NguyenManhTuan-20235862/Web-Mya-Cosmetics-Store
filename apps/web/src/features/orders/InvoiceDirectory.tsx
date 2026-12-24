import {SalesLines} from './SalesLines.js';
import {SellerSelect,SellerEdit} from './SellerSelect.js';
import {Link,useSearchParams} from 'react-router';
import {Fragment,useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';

export const invoiceWorkspacePath='/orders/invoices';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
function initial() {
  const d=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(d.slice(0,4)),Number(d.slice(5,7)),0)).toISOString().slice(0,10);
  return {sellerId:'',code:'',bookingCode:'',product:'',customer:'',from:d.slice(0,7)+'-01',to:end};
}
const fields=[['bookingCode','Mã phiếu đặt'],['product','Mã / tên hàng'],['customer','Mã / tên khách'],
  ['from','Từ ngày'],['to','Đến ngày']] as const;
const sizes=[10,20,50,100] as const;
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
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{sourceKind:'POS',...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),page,pageSize}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được hóa đơn.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['invoice',id],enabled:!!id,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id:id!},query:{sourceKind:'POS'}}});
    if(!r.data) throw new Error(r.error?.detail??'Không đọc được hóa đơn.');
    return r.data;
  }});
  function go(p:number){setPage(p);select(undefined);}
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const base=initial();
  const used=[...fields.map(([key])=>key),'sellerId' as const].filter(key=>filters[key]!==base[key]).length;
  const items=list.data&&!list.error?list.data.items:[];
  function change(next:Partial<typeof filters>){update({...filters,...next});go(1);}
  const view=<section className="work-detail" aria-label="Chi tiết hóa đơn">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<p role="alert">{detail.error.message}</p>}
    {detail.data&&!detail.error&&<>
      <div className="work-detail-head"><h2>Hóa đơn {detail.data.code}</h2><span className="work-badge" data-tone="success">Hoàn thành</span></div>
      <dl className="work-facts">
        <div><dt>Ghi nhận</dt><dd>{stamp.format(new Date(detail.data.completedAt))}</dd></div>
        <div><dt>Khách hàng</dt><dd>{detail.data.customerCode} {detail.data.customerName??'Không có hồ sơ khách'}</dd></div>
        {detail.data.bookingCode&&<div><dt>Phiếu đặt</dt><dd>{detail.data.bookingCode}</dd></div>}
      </dl>
      <SellerEdit key={detail.data.id+detail.data.sellerId} kind="invoice" id={detail.data.id} current={detail.data} allowed={canSettings}/>
      <SalesLines lines={detail.data.lines}/>
      <dl className="work-totals"><div><dt>Tổng tiền</dt><dd>{formatVnd(detail.data.totalVnd)}</dd></div>
        {detail.data.receivableVnd&&<div><dt>Còn phải thu theo hóa đơn</dt><dd>{formatVnd(detail.data.receivableVnd)}</dd></div>}</dl>
      {canPrint&&<div className="work-detail-actions">
        <Link className="button secondary" to={invoiceWorkspacePath+'/'+id+'/print/k80'}><ListToolbarIcon name="print"/> In K80</Link>
        <Link className="button secondary" to={invoiceWorkspacePath+'/'+id+'/print/a4'}><ListToolbarIcon name="print"/> In A4</Link></div>}
    </>}
  </section>;
  return <div className="work-page">
    <header className="work-bar"><h1>Hóa đơn</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Mã hóa đơn" placeholder="Tìm theo mã hóa đơn" value={filters.code} onChange={code=>change({code})} onSearch={()=>{}}/>
      <div className="work-bar-actions">
        {canSettings&&<Link className="button secondary list-toolbar-icon-button" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings"/></Link>}
        {canDelivery&&<Link className="button secondary" to="/orders/shipments">Hóa đơn giao hàng / Vận đơn</Link>}
        {canSell&&<Link className="button" to="/orders/pos"><ListToolbarIcon name="cart"/> Bán hàng POS</Link>}
      </div>
    </header>
    {id&&!list.isPending&&!items.some(x=>x.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc hóa đơn">
        {fields.filter(([key])=>canReadBookingLink||key!=='bookingCode').map(([key,label])=><label key={key} className="field">{label}<input value={filters[key]}
          type={key==='from'||key==='to'?'date':'text'} maxLength={100} onChange={e=>change({[key]:e.target.value})}/></label>)}
        <SellerSelect filter value={filters.sellerId} change={sellerId=>change({sellerId})}/>
        {used>0&&<button type="button" className="text-link" onClick={()=>change({...base,code:filters.code})}>Xóa bộ lọc</button>}
        <p className="work-hint">Chỉ gồm hóa đơn bán tại quầy.</p>
      </aside>
      <section className="work-frame" aria-label="Danh sách hóa đơn">
        {list.isPending?<p className="work-state" role="status">Đang tải hóa đơn…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng hóa đơn"><table className="work-table">
            <thead><tr><th scope="col">Mã</th><th scope="col">Ghi nhận</th><th scope="col">Khách</th><th scope="col">Người bán</th>
              <th scope="col" className="numeric">Tổng tiền</th></tr></thead>
            <tbody>{items.map(x=><Fragment key={x.id}><tr data-open={id===x.id||undefined}>
              <td className="work-code"><button type="button" className="work-row-button" aria-expanded={id===x.id} onClick={()=>select(id===x.id?undefined:x.id)}>{x.code}</button></td>
              <td className="work-code">{stamp.format(new Date(x.completedAt))}</td><td className="work-text">{x.customerName??'Không có hồ sơ'}</td>
              <td>{x.sellerName??'Chưa ghi nhận'}</td><td className="numeric">{formatVnd(x.totalVnd)}</td></tr>
              {id===x.id&&<tr><td colSpan={5} className="work-detail-cell">{view}</td></tr>}</Fragment>)}</tbody></table>
            {!items.length&&<p className="work-state">Không có hóa đơn khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang hóa đơn" itemLabel="hóa đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={go} onPageSize={size=>{setSize(size as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}
