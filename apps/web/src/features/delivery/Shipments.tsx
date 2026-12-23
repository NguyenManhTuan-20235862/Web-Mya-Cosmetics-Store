import {SellerSelect,SellerEdit} from '../orders/SellerSelect.js';
import {CarrierShortfall} from './CarrierShortfall.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {DeliveryFinancialReturns} from './DeliveryFinancialReturns.js';
import {Link,useSearchParams} from 'react-router';
import {ShipmentReturn} from './ShipmentReturn.js';
import {ShipmentAssignment} from './ShipmentAssignment.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {ShipmentActions} from './ShipmentActions.js';
import {Fragment,useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import './delivery.css';

export const shipmentsPath='/orders/shipments';
export type Detail=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json'];
type State=Detail['state'];
export const labels:Record<State,string>={PENDING:'Chờ xử lý',PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',
  PICKED_UP:'Đã lấy hàng',IN_TRANSIT:'Đang giao hàng',DELIVERY_RETRY:'Chờ giao lại',DELIVERED:'Giao thành công',
  RETURN_PENDING:'Chờ chuyển hoàn',RETURNING:'Đang chuyển hoàn',RETURN_RETRY:'Chờ chuyển hoàn lại',
  RETURNED:'Đã chuyển hoàn',CANCELLED:'Đã hủy'};
function tone(state:State) {
  if(state==='PENDING'||state==='CANCELLED')return undefined;
  if(state==='DELIVERED')return 'success';
  return ['PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY','RETURNED'].includes(state)?'error':'info';
}
const sizes=[10,20,50,100] as const;
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
export function Shipments() {
  const [params]=useSearchParams();
  const selected=params.get('state') as State|null;
  const [q,search]=useState(params.get('q')??''),[state,filter]=useState<State|''>(selected&&Object.hasOwn(labels,selected)?selected:''),
    [from,setFrom]=useState(params.get('from')??''),[to,setTo]=useState(params.get('to')??'');
  const [page,setPage]=useState(1),[pageSize,size]=useState<10|20|50|100>(20),[id,open]=useState<string|undefined>(params.get('id')??undefined);
  const [sellerId,setSellerId]=useState('');
  const [checked,setChecked]=useState<string[]>([]);
  function go(n:number,reset=false){setPage(n);open(undefined);if(reset)setChecked([]);}
  const filters={q,...(sellerId&&{sellerId}),...(state&&{state}),...(from&&{from}),...(to&&{to})};
  const list=useQuery({queryKey:['shipments',q,state,from,to,sellerId,page,pageSize],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments',{signal,params:{query:{...filters,page,pageSize}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được vận đơn.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['shipment',id],enabled:!!id,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments/{id}',{signal,params:{path:{id:id!}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được chi tiết.');
    return r.data;
  }});
  const panel=useId();
  const [filtersOpen,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=[state,from,to,sellerId].filter(Boolean).length;
  const items=list.data&&!list.error?list.data.items:[];
  const view=<section className="work-detail" aria-label="Chi tiết vận đơn">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<p role="alert">{detail.error.message}</p>}
    {detail.data&&!detail.error&&<ShipmentDetail shipment={detail.data}/>}
  </section>;
  return <div className="work-page">
    <header className="work-bar"><h1>Vận đơn</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={()=>setOpen(!filtersOpen)}/>
      <WorkSearch label="Mã vận đơn / hóa đơn" placeholder="Tìm theo mã vận đơn, hóa đơn" value={q} onChange={value=>{search(value);go(1,true);}} onSearch={()=>{}}/>
      <div className="work-bar-actions">
        <Link className="button secondary list-toolbar-icon-button" to="/settings/delivery" aria-label="Thiết lập Giao hàng" title="Thiết lập Giao hàng"><ListToolbarIcon name="settings"/></Link>
        <Link className="button secondary" to="/orders/delivery">Quản lý giao hàng</Link>
        <Link className="button secondary" to="/orders/delivery/cod">Xác nhận COD</Link>
        <TableExport title="Xuất danh sách vận đơn" description={checked.length?'Xuất '+checked.length+' vận đơn đã chọn.':'Xuất tất cả vận đơn theo bộ lọc, tối đa 50.000 dòng.'}
          prefix="VanDon" success="Đã tạo tệp vận đơn." disabled={list.isPending||list.isError||!list.data?.total}
          request={format=>api.POST('/api/v1/shipments/export',{parseAs:'blob',body:checked.length
            ?{format,scope:'selected',ids:checked}:{format,scope:'filtered',filters}})}/>
        <Link className="button" to="/orders/pos?mode=delivery"><ListToolbarIcon name="cart"/> Bán giao hàng</Link>
      </div>
    </header>
    {id&&!list.isPending&&!items.some(r=>r.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc vận đơn">
        <label className="field">Trạng thái<select value={state} onChange={e=>{filter(e.target.value as State|'');go(1,true);}}>
          <option value="">Tất cả</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="field">Từ ngày<input type="date" value={from} onChange={e=>{setFrom(e.target.value);go(1,true);}}/></label>
        <label className="field">Đến ngày<input type="date" value={to} onChange={e=>{setTo(e.target.value);go(1,true);}}/></label>
        <SellerSelect filter value={sellerId} change={value=>{setSellerId(value);go(1,true);}}/>
        {used>0&&<button type="button" className="text-link" onClick={()=>{filter('');setFrom('');setTo('');setSellerId('');go(1,true);}}>Xóa bộ lọc</button>}
        <p className="work-hint">Dữ liệu môi trường thử.</p>
      </aside>
      <section className="work-frame" aria-label="Danh sách vận đơn">
        {checked.length>0&&<div className="work-notice" data-tone="selected"><span>Đã chọn {checked.length} vận đơn</span>
          <button type="button" className="button secondary" onClick={()=>setChecked([])}>Bỏ chọn ({checked.length})</button></div>}
        {list.isPending?<p className="work-state" role="status">Đang tải vận đơn…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng vận đơn"><table className="work-table">
            <thead><tr><th scope="col" className="work-check"><span className="sr-only">Chọn</span></th><th scope="col">Mã vận đơn</th><th scope="col">Hóa đơn</th>
              <th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th><th scope="col">Người bán</th><th scope="col">Người giao</th></tr></thead>
            <tbody>{items.map(r=><Fragment key={r.id}><tr data-open={id===r.id||undefined}>
              <td className="work-check"><input type="checkbox" aria-label={'Chọn '+r.code} checked={checked.includes(r.id)} disabled={!checked.includes(r.id)&&checked.length>=5000} onChange={e=>setChecked(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id))}/></td>
              <td className="work-code"><button className="work-row-button" type="button" aria-expanded={id===r.id} onClick={()=>open(id===r.id?undefined:r.id)}>{r.code}</button></td>
              <td className="work-code">{r.invoiceCode}</td><td><span className="work-badge" data-tone={tone(r.state)}>{labels[r.state]}</span></td>
              <td className="work-code">{clock.format(new Date(r.createdAt))}</td><td>{r.sellerName??'Chưa ghi nhận'}</td><td>{r.assigneeName??'—'}</td></tr>
              {id===r.id&&<tr><td colSpan={7} className="work-detail-cell">{view}</td></tr>}</Fragment>)}</tbody></table>
            {!items.length&&<p className="work-state">Không có vận đơn khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang vận đơn" itemLabel="vận đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={n=>go(n)} onPageSize={n=>{size(n as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}
function ShipmentDetail({shipment:s}:{shipment:Detail}) {
  return <><div className="work-detail-head"><h2>{s.code} · {labels[s.state]}</h2></div>
    <dl className="work-facts">
      <div><dt>Hóa đơn</dt><dd>{s.invoiceCode}</dd></div>
      <div><dt>Khách hàng</dt><dd>{s.customerName}</dd></div>
      <div><dt>Người nhận</dt><dd>{s.recipient} · {s.phone}</dd></div>
      <div className="delivery-address"><dt>Địa chỉ giao</dt><dd>{s.address}</dd></div>
      {s.expectedAt&&<div><dt>Dự kiến giao</dt><dd>{clock.format(new Date(s.expectedAt))}</dd></div>}
    </dl>
    <SellerEdit key={s.invoiceId+s.sellerId} kind="delivery" id={s.invoiceId} current={s} allowed={s.cancellable}/>
    <div className="work-inset" tabIndex={0} role="region" aria-label="Dòng hàng"><table className="work-table">
      <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Số lượng</th></tr></thead>
      <tbody>{s.lines.map(l=><tr key={l.id}><td className="work-code">{l.sku}</td><td className="work-text">{l.name}</td><td>{l.unitName}</td><td className="numeric">{l.quantity}</td></tr>)}</tbody>
    </table></div>
    <div className="delivery-money"><p>Phí giao hàng {formatVnd(s.shippingVnd)} · COD dự kiến {formatVnd(s.codVnd)}</p>
      <p>COD đã xác nhận {formatVnd(s.codReceivedVnd)} · {s.state==='RETURNED'?'Phần COD chưa điều chỉnh':'Còn phải thu theo vận đơn'} {formatVnd(s.codRemainingVnd)}</p></div>
    <div className="delivery-steps">
      <ShipmentActions key={s.id+':'+s.version} shipment={s}/>
      <ShipmentAssignment key={s.id+':assignment:'+s.version} shipment={s}/>
    </div>
    {s.state==='DELIVERED'&&<CarrierShortfall key={s.id+':carrier'} shipment={s}/>}
    <ShipmentReturn key={s.id+':return:'+s.version} shipment={s}/>
    {!!s.returnItems.length&&<section className="work-section"><h3>Thực nhận chuyển hoàn</h3><ul className="delivery-log">{s.returnItems.map(r=><li key={r.lineId}>
      {s.lines.find(l=>l.id===r.lineId)?.sku} · Nhận tốt {r.good}{r.gap?' · Chênh lệch '+r.gap+': '+r.reason:''}
    </li>)}</ul></section>}
    {(s.state==='DELIVERED'||s.state==='RETURNED')&&<DeliveryFinancialReturns key={s.id} id={s.id}/>}
    <div className="delivery-steps">
      <section className="work-section"><h3>Lịch sử</h3><ol className="delivery-log">{s.events.map(e=><li key={e.at+e.toState}><time>{clock.format(new Date(e.at))}</time> · {labels[e.toState]}{e.reason?' · '+e.reason:''}</li>)}</ol></section>
      {!!s.assignmentHistory.length&&<section className="work-section"><h3>Lịch sử phân công</h3><ol className="delivery-log">{s.assignmentHistory.map(a=><li key={a.version}><time>{clock.format(new Date(a.at))}</time> · {a.assigneeName??'Bỏ phân công'}</li>)}</ol></section>}
    </div>
    <PrintSnapshotLinks kind="SHIPMENT" id={s.id} revision={s.version} label="Bản in vận đơn" />
    <PrintSnapshotLinks kind="DELIVERY_INVOICE" id={s.invoiceId} formats={['A4','K80']} revision={s.version} label="Bản in hóa đơn giao hàng" />
  </>;
}
