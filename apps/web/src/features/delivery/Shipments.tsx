import {SellerSelect,SellerEdit} from '../orders/SellerSelect.js';
import {CustomerSourceLink,ProductSourceLink} from '../orders/document-links.js';
import {CarrierShortfall} from './CarrierShortfall.js';
import {PrintSnapshotLinks,printSnapshotNote} from '../common-files/PrintSnapshotLinks.js';
import {DeliveryFinancialReturns} from './DeliveryFinancialReturns.js';
import {Link,useLocation,useSearchParams} from 'react-router';
import {isDirectoryLink,vietnamMonth} from '../../shared/directory-defaults.js';
import {RecipientEdit} from './RecipientEdit.js';
import type {ReturnDraft} from '../orders/copy-draft.js';
import {ShipmentReturn} from './ShipmentReturn.js';
import {ShipmentAssignment} from './ShipmentAssignment.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {ShipmentActions} from './ShipmentActions.js';
import {useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {CheckList} from '../../app/CheckList.js';
import {peopleOptions,useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {AreaFilter} from '../customers/AreaFilter.js';
import {documentStatuses} from '../orders/sales-labels.js';
import {labels,alertLabels} from './shipment-states.js';
import {ShipmentHistory} from './ShipmentHistory.js';
import './delivery.css';

export const shipmentsPath='/orders/shipments';
export type Detail=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json'];
type State=Detail['state'];
function tone(state:State) {
  if(state==='PENDING'||state==='CANCELLED')return undefined;
  if(state==='DELIVERED')return 'success';
  return ['PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY','RETURNED'].includes(state)?'error':'info';
}
type Alert=keyof typeof alertLabels;
const sizes=[10,20,50,100] as const;
type Shipment=paths['/api/v1/shipments']['get']['responses'][200]['content']['application/json']['items'][number];
const fallback=['code','invoiceCode','state','createdAt','codVnd','shippingVnd','sellerName','assigneeName'];
const vnd=(value:string|undefined)=>value===undefined?'—':formatVnd(value);
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const defs:WorkColumnMap<Shipment>={
  code:{label:'Mã vận đơn',kind:'code',cell:r=>r.code},
  invoiceCode:{label:'Hóa đơn',kind:'code',cell:r=>r.invoiceCode},
  state:{label:'Trạng thái',cell:r=><span className="work-badge" data-tone={tone(r.state)}>{labels[r.state]}</span>},
  invoiceStatus:{label:'Trạng thái hóa đơn',cell:r=>documentStatuses[r.invoiceStatus]},
  createdAt:{label:'Ngày tạo',kind:'code',cell:r=>clock.format(new Date(r.createdAt))},
  sellerName:{label:'Người bán',kind:'text',cell:r=>r.sellerName??'Chưa ghi nhận'},
  assigneeName:{label:'Người giao',kind:'text',cell:r=>r.assigneeName??'—'},
  creatorName:{label:'Người tạo',kind:'text',cell:r=>r.creatorName??'—'},
  province:{label:'Tỉnh/Thành phố',kind:'text',cell:r=>r.province??'—'},
  ward:{label:'Phường/Xã',kind:'text',cell:r=>r.ward??'—'},
  hasCod:{label:'Thu hộ',cell:r=>r.hasCod===undefined?'—':r.hasCod?'Có COD':'Không COD'},
  priceListName:{label:'Bảng giá',kind:'text',cell:r=>r.priceListName??'Bảng giá chung'},
  totalVnd:{label:'Tổng hóa đơn',kind:'numeric',cell:r=>vnd(r.totalVnd)},
  codVnd:{label:'COD',kind:'numeric',cell:r=>vnd(r.codVnd)},
  shippingVnd:{label:'Phí giao',kind:'numeric',cell:r=>vnd(r.shippingVnd)},
};
export function Shipments({admin=true,canProcess=true,canCreate=true,canReturn=true,canPrint=true,canViewInvoices=false,canViewCustomers=false,canViewProducts=false,canViewInactive=false}:{canViewInvoices?:boolean;canViewCustomers?:boolean;canViewProducts?:boolean;canViewInactive?:boolean;admin?:boolean;canProcess?:boolean;canCreate?:boolean;canReturn?:boolean;canPrint?:boolean}) {
  const [params]=useSearchParams();
  const copied=(useLocation().state as {returnDraft?:ReturnDraft}|null)?.returnDraft;
  const selected=params.get('state') as State|null;
  const alertParam=params.get('alert') as Alert|null;
  const linked=isDirectoryLink(params)||['alert','alertAsOf','customerName','invoiceCode'].some(key=>params.has(key));
  const [alert,setAlert]=useState<Alert|''>(alertParam&&Object.hasOwn(alertLabels,alertParam)?alertParam:'');
  const alertAsOf=alert?params.get('alertAsOf')??'':'';
  const [customerName,setCustomerName]=useState(params.get('customerName')??''),[invoiceCode,setInvoiceCode]=useState(params.get('invoiceCode')??'');
  const [q,search]=useState(params.get('q')??''),[state,filter]=useState<State|''>(selected&&Object.hasOwn(labels,selected)?selected:''),
    [from,setFrom]=useState(()=>linked?params.get('from')??'':vietnamMonth().from),[to,setTo]=useState(()=>linked?params.get('to')??'':vietnamMonth().to);
  const [page,setPage]=useState(1),[pageSize,size]=useState<10|20|50|100>(20),[id,open]=useState<string|undefined>(params.get('id')??undefined);
  const [sellerId,setSellerId]=useState('');
  const [creatorIds,setCreatorIds]=useState<string[]>([]),[cod,setCod]=useState<''|'yes'|'no'>(''),[starred,setStarred]=useState(false),[area,setArea]=useState({provinceCode:'',wardCode:''});
  function go(n:number){setPage(n);open(undefined);}
  const filters={q,...(customerName&&{customerName}),...(invoiceCode&&{invoiceCode}),...(alert&&{alert}),...(alertAsOf&&{alertAsOf}),...(sellerId&&{sellerId}),...(creatorIds.length&&{creatorIds}),...(cod&&{hasCod:cod==='yes'}),...(starred&&{starred}),...(area.provinceCode&&{provinceCode:area.provinceCode}),...(area.wardCode&&{wardCode:area.wardCode}),...(state&&{state}),...(from&&{from}),...(to&&{to})};
  const table=useWorkList({directory:'SHIPMENT',defs,fallback,scope:JSON.stringify(filters),listKey:'shipments'});
  const choices=useQuery({queryKey:['shipment-creator-options',admin],retry:false,queryFn:async({signal})=>{
    const r=admin?await api.GET('/api/v1/invoices/filter-options',{signal}):await api.GET('/api/v1/shipment-creators',{signal});
    if(!r.data)throw new Error('Không tải được danh mục người tạo.');
    return 'creators' in r.data?r.data.creators:r.data.items;
  }});
  const list=useQuery({queryKey:['shipments',filters,page,pageSize],queryFn:async({signal})=>{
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
  const month=vietnamMonth();
  // Khoảng ngày mặc định của tháng này không tính là một bộ lọc.
  const used=[alert,customerName,invoiceCode,state,from!==month.from&&from,to!==month.to&&to,sellerId,creatorIds.length,cod,starred,area.provinceCode].filter(Boolean).length;
  const counts=list.data?.stateCounts;
  const items=list.data&&!list.error?list.data.items:[];
  const view=<section className="work-detail" aria-label="Chi tiết vận đơn">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<p role="alert">{detail.error.message}</p>}
    {detail.data&&!detail.error&&<ShipmentDetail shipment={detail.data} admin={admin} canProcess={canProcess} canReturn={canReturn} canPrint={canPrint} canViewInvoices={canViewInvoices} canViewCustomers={canViewCustomers} canViewProducts={canViewProducts} canViewInactive={canViewInactive} {...(copied?.invoiceId===detail.data.invoiceId&&{copied})}/>}
  </section>;
  return <div className="work-page">
    <header className="work-bar"><h1>Vận đơn</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={()=>setOpen(!filtersOpen)}/>
      <WorkSearch label="Mã vận đơn / hóa đơn" placeholder="Tìm theo mã vận đơn, hóa đơn" value={q} onChange={value=>{search(value);go(1);}}
        fields={[{name:'customerName',label:'Tên khách hàng',value:customerName},{name:'invoiceCode',label:'Mã hóa đơn',value:invoiceCode}]}
        onSearch={values=>{if('customerName' in values)setCustomerName(values.customerName??'');if('invoiceCode' in values)setInvoiceCode(values.invoiceCode??'');go(1);}}/>
      <div className="work-bar-actions">
        {admin&&<TableExport title="Xuất danh sách vận đơn" description={table.ids.size?'Xuất '+table.ids.size+' vận đơn đã chọn.':'Xuất tất cả vận đơn theo bộ lọc, tối đa 50.000 dòng.'}
          prefix="VanDon" success="Đã tạo tệp vận đơn." disabled={list.isPending||list.isError||!list.data?.total}
          request={format=>api.POST('/api/v1/shipments/export',{parseAs:'blob',body:table.ids.size
            ?{format,scope:'selected',ids:[...table.ids]}:{format,scope:'filtered',filters}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột vận đơn"/>
        {admin&&<><Link className="button secondary list-toolbar-icon-button" to="/settings/delivery" aria-label="Thiết lập Giao hàng" title="Thiết lập Giao hàng"><ListToolbarIcon name="settings"/></Link>
        <Link className="button secondary" to="/orders/delivery">Quản lý giao hàng</Link>
        <Link className="button secondary" to="/orders/delivery/cod">Xác nhận COD</Link></>}
        {canCreate&&<Link className="button" to="/orders/pos?mode=delivery"><ListToolbarIcon name="cart"/> Bán giao hàng</Link>}
      </div>
    </header>
    {id&&!list.isPending&&!items.some(r=>r.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc vận đơn">
        {alert&&<p className="work-hint">Cảnh báo: {alertLabels[alert]} <button type="button" className="text-link" onClick={()=>{setAlert('');go(1);}}>Bỏ cảnh báo</button></p>}
        <label className="field">Trạng thái<select value={state} onChange={e=>{filter(e.target.value as State|'');go(1);}}>
          <option value="">Tất cả</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}{counts?' ('+counts[key as State]+')':''}</option>)}
        </select></label>
        <label className="field">Từ ngày<input type="date" value={from} onChange={e=>{setFrom(e.target.value);go(1);}}/></label>
        <label className="field">Đến ngày<input type="date" value={to} onChange={e=>{setTo(e.target.value);go(1);}}/></label>
        <SellerSelect filter value={sellerId} change={value=>{setSellerId(value);go(1);}}/>
        <CheckList label="Người tạo" options={peopleOptions(choices.data)} value={creatorIds} onChange={value=>{setCreatorIds(value);go(1);}}/>
        <label className="field">Thu hộ COD<select value={cod} onChange={e=>{setCod(e.target.value as typeof cod);go(1);}}>
          <option value="">Tất cả</option><option value="yes">Có COD</option><option value="no">Không COD</option></select></label>
        <AreaFilter province={area.provinceCode} ward={area.wardCode} onChange={(provinceCode,wardCode)=>{setArea({provinceCode,wardCode});go(1);}}/>
        <label className="work-choice"><input type="checkbox" checked={starred} onChange={e=>{setStarred(e.target.checked);go(1);}}/> Chỉ vận đơn đánh dấu</label>
        {(used>0||q||from||to)&&<button type="button" className="text-link" onClick={()=>{search('');setCustomerName('');setInvoiceCode('');setAlert('');setCreatorIds([]);setCod('');setStarred(false);setArea({provinceCode:'',wardCode:''});filter('');setFrom('');setTo('');setSellerId('');go(1);}}>Xóa bộ lọc</button>}
      </aside>
      <section className="work-frame" aria-label="Danh sách vận đơn">
        <WorkListNotices list={table} itemLabel="vận đơn"/>
        {list.isPending?<p className="work-state" role="status">Đang tải vận đơn…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng vận đơn">
            <WorkTable list={table} defs={defs} rows={items} selectable={admin} opened={id} onOpen={open} detail={()=>view}
              totals={list.data.totals&&{totalVnd:formatVnd(list.data.totals.totalVnd),codVnd:formatVnd(list.data.totals.codVnd),shippingVnd:formatVnd(list.data.totals.shippingVnd)}}/>
            {!items.length&&<p className="work-state">Không có vận đơn khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang vận đơn" itemLabel="vận đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={n=>go(n)} onPageSize={n=>{size(n as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}
function ShipmentDetail({shipment:s,copied,admin,canProcess,canReturn,canPrint,canViewInvoices,canViewCustomers,canViewProducts,canViewInactive}:{canViewInvoices:boolean;canViewCustomers:boolean;canViewProducts:boolean;canViewInactive:boolean;shipment:Detail;copied?:ReturnDraft;admin:boolean;canProcess:boolean;canReturn:boolean;canPrint:boolean}) {
  return <><div className="work-detail-head"><h2>Vận đơn {s.code}</h2><span className="work-badge" data-tone={tone(s.state)}>{labels[s.state]}</span></div>
    <dl className="work-facts">
      <div><dt>Ngày tạo</dt><dd>{s.createdAt?clock.format(new Date(s.createdAt)):'—'}</dd></div>
      <div><dt>Người tạo</dt><dd>{s.creatorName??'—'}</dd></div>
      {admin&&<SellerEdit key={s.invoiceId+s.sellerId} kind="delivery" id={s.invoiceId} current={s} allowed={s.cancellable}/>}
      <div><dt>Hóa đơn</dt><dd>{canViewInvoices?<Link className="text-link" to={'/orders/invoices?'+new URLSearchParams({id:s.invoiceId,code:s.invoiceCode})}>{s.invoiceCode}</Link>:s.invoiceCode}</dd></div>
      <div><dt>Khách hàng</dt><dd><CustomerSourceLink id={s.customerId} allowed={canViewCustomers} label={[s.customerCode,s.customerName].filter(Boolean).join(' ')}/></dd></div>
      <div><dt>Người nhận</dt><dd>{s.recipient} · {s.phone}</dd></div>
      <div className="delivery-address"><dt>Địa chỉ giao</dt><dd>{s.address}</dd></div>
      {s.province&&<div><dt>Khu vực giao</dt><dd>{[s.ward,s.province].filter(Boolean).join(', ')}</dd></div>}
      {s.expectedAt&&<div><dt>Dự kiến giao</dt><dd>{clock.format(new Date(s.expectedAt))}</dd></div>}
    </dl>
    {s.cancellable&&<RecipientEdit key={s.id+':recipient'} id={s.id}/>}
    <div className="work-inset" tabIndex={0} role="region" aria-label="Dòng hàng"><table className="work-table" data-cards="">
      <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Số lượng</th></tr></thead>
      <tbody>{s.lines.map(l=><tr key={l.id}><td className="work-code" data-label="Mã hàng"><ProductSourceLink id={l.productId} currentSku={l.currentSku} sku={l.sku} allowed={canViewProducts} includeInactive={canViewInactive}/></td><td className="work-text work-lead">{l.name}</td><td data-label="Đơn vị">{l.unitName}</td><td className="numeric" data-label="Số lượng">{l.quantity}</td></tr>)}</tbody>
    </table></div>
    <dl className="work-totals">
      <div><dt>Phí giao hàng</dt><dd>{formatVnd(s.shippingVnd)}</dd></div>
      <div><dt>COD dự kiến</dt><dd>{formatVnd(s.codVnd)}</dd></div>
      {admin&&<div><dt>COD đã xác nhận</dt><dd>{formatVnd(s.codReceivedVnd??"0")}</dd></div>}
      <div><dt>{s.state==='RETURNED'?'Phần COD chưa điều chỉnh':'Còn phải thu theo vận đơn'}</dt><dd>{formatVnd(s.codRemainingVnd)}</dd></div>
    </dl>
    <div className="delivery-steps">
      {canProcess&&<ShipmentActions key={s.id+':'+s.version} shipment={s}/>}
      {admin&&<ShipmentAssignment key={s.id+':assignment:'+s.version} shipment={s}/>}
    </div>
    {admin&&s.state==='DELIVERED'&&<CarrierShortfall key={s.id+':carrier'} shipment={s}/>}
    {canProcess&&<ShipmentReturn key={s.id+':return:'+s.version} shipment={s}/>}
    {!!s.returnItems.length&&<section className="work-section"><h3>Thực nhận chuyển hoàn</h3><ul className="delivery-log">{s.returnItems.map(r=><li key={r.lineId}>
      {s.lines.find(l=>l.id===r.lineId)?.sku} · Nhận tốt {r.good}{r.gap?' · Chênh lệch '+r.gap+': '+r.reason:''}
    </li>)}</ul></section>}
    {(admin||canReturn)&&(s.state==='DELIVERED'||s.state==='RETURNED')&&<DeliveryFinancialReturns key={s.id} id={s.id} admin={admin} canPrint={canPrint} {...(copied&&{copied})}/>}
    <div className="delivery-steps">
      <section className="work-section"><h3>Lịch sử</h3><ShipmentHistory events={s.events}/></section>
      {!!s.assignmentHistory.length&&<section className="work-section"><h3>Lịch sử phân công</h3><ol className="delivery-log">{s.assignmentHistory.map(a=><li key={a.version}><time>{clock.format(new Date(a.at))}</time> · {a.assigneeName??'Bỏ phân công'}</li>)}</ol></section>}
    </div>
    {canPrint&&<div className="work-section delivery-prints"><h3>Bản in PDF</h3><p className="work-hint">{printSnapshotNote}</p>
      <PrintSnapshotLinks kind="SHIPMENT" id={s.id} revision={s.version} label="Bản in vận đơn" title="Vận đơn" />
      <PrintSnapshotLinks kind="DELIVERY_INVOICE" id={s.invoiceId} formats={['A4','K80']} revision={s.version} label="Bản in hóa đơn giao hàng" title="Hóa đơn" /></div>}
  </>;
}
