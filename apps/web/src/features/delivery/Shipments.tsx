import '../orders/invoice-directory.css';
import './delivery.css';
import {useId,useState,type ReactNode} from 'react';
import {Link,useLocation,useSearchParams} from 'react-router';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {FilterDate} from '../../app/FilterDate.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {isDirectoryLink,vietnamMonth} from '../../shared/directory-defaults.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {PrintSnapshotLinks,printSnapshotNote} from '../common-files/PrintSnapshotLinks.js';
import {AreaFilter} from '../customers/AreaFilter.js';
import type {ReturnDraft} from '../orders/copy-draft.js';
import {CustomerSourceLink} from '../orders/document-links.js';
import {documentStatuses} from '../orders/sales-labels.js';
import {SalesLines} from '../orders/SalesLines.js';
import {SellerEdit,SellerSelect} from '../orders/SellerSelect.js';
import {FilterGroup} from '../products/CatalogFilters.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {periodGroups,periodRange,type ReportPeriod} from '../reports/report-periods.js';
import {CarrierShortfall} from './CarrierShortfall.js';
import {DeliveryFinancialReturns} from './DeliveryFinancialReturns.js';
import {RecipientEdit} from './RecipientEdit.js';
import {ShipmentActions} from './ShipmentActions.js';
import {ShipmentAssignment} from './ShipmentAssignment.js';
import {ShipmentBulk} from './ShipmentBulk.js';
import {AssignmentHistory,ShipmentHistory} from './ShipmentHistory.js';
import {ShipmentPayment} from './ShipmentPayment.js';
import {ShipmentReplace} from './ShipmentReplace.js';
import {ShipmentReturn} from './ShipmentReturn.js';
import {alertLabels,labels,shipmentTone} from './shipment-states.js';

export const shipmentsPath='/orders/shipments';
export type Detail=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json'];
type State=Detail['state'];
type Alert=keyof typeof alertLabels;
type Shipment=paths['/api/v1/shipments']['get']['responses'][200]['content']['application/json']['items'][number];
const sizes=[10,20,50,100] as const;
const fallback=['code','invoiceCode','state','createdAt','codVnd','shippingVnd','sellerName','assigneeName'];
const vnd=(value:string|undefined)=>value===undefined?'—':formatVnd(value);
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const Status=({state}:{state:State})=><span className="work-badge" data-tone={shipmentTone(state)}>{labels[state]}</span>;
const defs:WorkColumnMap<Shipment>={
  code:{label:'Mã vận đơn',kind:'code',cell:r=>r.code},
  createdAt:{label:'Thời gian tạo',kind:'code',cell:r=>clock.format(new Date(r.createdAt))},
  invoiceCode:{label:'Mã hóa đơn',kind:'code',cell:r=>r.invoiceCode},
  state:{label:'Trạng thái giao',cell:r=><Status state={r.state}/>},
  invoiceStatus:{label:'Trạng thái hóa đơn',cell:r=>documentStatuses[r.invoiceStatus]},
  sellerName:{label:'Người bán',kind:'text',cell:r=>r.sellerName??'Chưa ghi nhận'},
  assigneeName:{label:'Người giao',kind:'text',cell:r=>r.assigneeName??'—'},
  creatorName:{label:'Người tạo',kind:'text',cell:r=>r.creatorName??'—'},
  province:{label:'Tỉnh/Thành phố',kind:'text',cell:r=>r.province??'—'},
  ward:{label:'Phường/Xã',kind:'text',cell:r=>r.ward??'—'},
  hasCod:{label:'Thu hộ',cell:r=>r.hasCod===undefined?'—':r.hasCod?'Có COD':'Không COD'},
  priceListName:{label:'Bảng giá',kind:'text',cell:r=>r.priceListName??'Bảng giá chung'},
  totalVnd:{label:'Tổng hóa đơn',kind:'numeric',cell:r=>vnd(r.totalVnd)},
  codVnd:{label:'Thu hộ (COD)',kind:'numeric',cell:r=>vnd(r.codVnd)},
  shippingVnd:{label:'Phí giao hàng',kind:'numeric',cell:r=>vnd(r.shippingVnd)},
};
const everything={q:'',customerName:'',invoiceCode:'',alert:'' as Alert|'',alertAsOf:'',state:'' as State|'',period:'' as ReportPeriod|'',from:'',to:'',sellerId:'',creatorIds:[] as string[],cod:'' as ''|'yes'|'no',starred:false,provinceCode:'',wardCode:''};
type Filters=typeof everything;
const initial=():Filters=>({...everything,period:'month',...vietnamMonth()});
/** Liên kết từ trang khác thì chỉ lọc đúng điều kiện trong đường dẫn, không thêm tháng này. */
function linked(params:URLSearchParams):Filters {
  if(!isDirectoryLink(params)&&!['alert','alertAsOf','customerName','invoiceCode'].some(key=>params.has(key)))return initial();
  const state=params.get('state')??'',alert=params.get('alert')??'',from=params.get('from')??'',to=params.get('to')??'';
  return {...everything,q:params.get('q')??'',customerName:params.get('customerName')??'',invoiceCode:params.get('invoiceCode')??'',from,to,period:from||to?'custom':'',
    ...(Object.hasOwn(labels,state)&&{state:state as State}),...(Object.hasOwn(alertLabels,alert)&&{alert:alert as Alert,alertAsOf:params.get('alertAsOf')??''})};
}
const panelKeys=['period','from','to','state','sellerId','creatorIds','cod','starred','provinceCode','wardCode'] as const;

type Access={admin:boolean;canProcess:boolean;canCreate:boolean;canReturn:boolean;canPrint:boolean;canViewInvoices:boolean;canViewCustomers:boolean;canViewProducts:boolean;canViewInactive:boolean};
export function Shipments({admin=true,canProcess=true,canCreate=true,canReturn=true,canPrint=true,canViewInvoices=false,canViewCustomers=false,canViewProducts=false,canViewInactive=false}:Partial<Access>) {
  const [params]=useSearchParams();
  const copied=(useLocation().state as {returnDraft?:ReturnDraft}|null)?.returnDraft;
  const base=initial(),[filters,update]=useState(()=>linked(params));
  const [page,setPage]=useState(1),[pageSize,size]=useState<10|20|50|100>(20),[id,open]=useState<string|undefined>(params.get('id')??undefined);
  const [dialog,show]=useState<'edit'|'pay'>();
  function go(n:number){setPage(n);open(undefined);}
  function change(next:Partial<Filters>){update({...filters,...next});go(1);}
  const {q,customerName,invoiceCode,alert,alertAsOf,state,from,to,sellerId,creatorIds,cod,starred,provinceCode,wardCode}=filters;
  const query={q,...(customerName&&{customerName}),...(invoiceCode&&{invoiceCode}),...(alert&&{alert}),...(alert&&alertAsOf&&{alertAsOf}),...(sellerId&&{sellerId}),...(creatorIds.length&&{creatorIds}),...(cod&&{hasCod:cod==='yes'}),
    ...(starred&&{starred}),...(provinceCode&&{provinceCode}),...(wardCode&&{wardCode}),...(state&&{state}),...(from&&{from}),...(to&&{to})};
  const table=useWorkList({directory:'SHIPMENT',defs,fallback,scope:JSON.stringify(query),listKey:'shipments'});
  const choices=useQuery({queryKey:['shipment-creator-options',admin],retry:false,queryFn:async({signal})=>{
    const r=admin?await api.GET('/api/v1/invoices/filter-options',{signal}):await api.GET('/api/v1/shipment-creators',{signal});
    if(!r.data)throw new Error('Không tải được danh mục người tạo.');
    return 'creators' in r.data?r.data.creators:r.data.items;
  }});
  const list=useQuery({queryKey:['shipments',query,page,pageSize],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments',{signal,params:{query:{...query,page,pageSize}}});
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
  const used=panelKeys.filter(key=>key!=='from'&&key!=='to'&&key!=='wardCode'&&String(filters[key])!==String(base[key])).length;
  const searching=!!(customerName||invoiceCode);
  const hidden=String(Object.values({...filters,q:''}))!==String(Object.values(everything));
  const counts=list.data?.stateCounts;
  const items=list.data&&!list.error?list.data.items:[];
  const picked=table.ids.size;
  const view=<section className="work-detail work-doc" aria-label="Chi tiết vận đơn">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>}
    {detail.data&&!detail.error&&<ShipmentDocument key={detail.data.id} shipment={detail.data} admin={admin} canProcess={canProcess} canCreate={canCreate} canReturn={canReturn} canPrint={canPrint} canViewInvoices={canViewInvoices} canViewCustomers={canViewCustomers} canViewProducts={canViewProducts} canViewInactive={canViewInactive}
      {...(copied?.invoiceId===detail.data.invoiceId&&{copied})}/>}
  </section>;
  return <div className="work-page filter-page receipt-directory">
    <header className="work-bar"><h1>Vận đơn</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={()=>setOpen(!filtersOpen)}/>
      <WorkSearch label="Mã vận đơn / hóa đơn" placeholder="Theo mã vận đơn, hóa đơn" value={q} onChange={q=>change({q})}
        fields={[{name:'q',label:'Theo mã vận đơn',value:q},{name:'customerName',label:'Theo tên khách hàng',value:customerName},{name:'invoiceCode',label:'Theo mã hóa đơn',value:invoiceCode}]}
        onSearch={values=>change(Object.fromEntries(Object.entries(values).map(([name,text])=>[name,text.trim()])))}/>
      <div className="work-bar-actions">
        {picked>0?<>
          {(admin||canProcess)&&<button type="button" className="button secondary" onClick={()=>show('edit')}><ListToolbarIcon name="pencil"/> Chỉnh sửa</button>}
          {admin&&<button type="button" className="button secondary" onClick={()=>show('pay')}><ListToolbarIcon name="money"/> Thanh toán</button>}
        </>:<>
          {canCreate&&<Link className="button secondary work-create" to="/orders/pos?mode=delivery"><ListToolbarIcon name="plus"/> Bán giao hàng</Link>}
          {admin&&<Link className="button secondary" to="/orders/delivery/cod"><ListToolbarIcon name="money"/> Xác nhận COD</Link>}
        </>}
        {admin&&<TableExport title="Xuất danh sách vận đơn" description={picked?'Xuất '+picked+' vận đơn đã chọn.':'Xuất tất cả vận đơn theo bộ lọc, tối đa 50.000 dòng.'}
          prefix="VanDon" success="Đã tạo tệp vận đơn." disabled={list.isPending||list.isError||!list.data?.total}
          request={format=>api.POST('/api/v1/shipments/export',{parseAs:'blob',body:picked
            ?{format,scope:'selected',ids:[...table.ids]}:{format,scope:'filtered',filters:query}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột vận đơn"/>
        {admin&&<Link className="button secondary list-toolbar-icon-button" to="/settings/delivery" aria-label="Thiết lập Giao hàng" title="Thiết lập Giao hàng"><ListToolbarIcon name="settings"/></Link>}
      </div>
    </header>
    {id&&!list.isPending&&!items.some(r=>r.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc vận đơn">
        <label className="field">Trạng thái giao hàng<select value={state} onChange={e=>change({state:e.target.value as State|''})}>
          <option value="">Tất cả trạng thái</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}{counts?' ('+counts[key as State]+')':''}</option>)}
        </select></label>
        <FilterDate label="Thời gian tạo" groups={periodGroups} preset={filters.period} from={from} to={to}
          isValid={(from,to)=>(!!from||!!to)&&(!from||!to||from<=to)}
          onPreset={key=>change(key?{period:key as ReportPeriod,...periodRange(key as Exclude<ReportPeriod,'custom'>)}:{period:'',from:'',to:''})}
          onRange={(from,to)=>change({from,to,period:'custom'})}/>
        <AreaFilter province={provinceCode} ward={wardCode} onChange={(provinceCode,wardCode)=>change({provinceCode,wardCode})}/>
        <fieldset><legend>Thu hộ tiền (COD)</legend><div className="filter-pills">{([['','Tất cả'],['yes','Có'],['no','Không']] as const).map(([value,label])=>
          <button key={value} type="button" className="filter-pill" aria-pressed={cod===value} onClick={()=>change({cod:value})}>{label}</button>)}</div></fieldset>
        <FilterGroup label="Người tạo" choices={(choices.data??[]).map(x=>({id:x.id,name:x.name+(x.active?'':' (đã ngừng)')}))} selected={creatorIds} onApply={creatorIds=>change({creatorIds})}/>
        <SellerSelect filter value={sellerId} change={sellerId=>change({sellerId})}/>
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={starred} onChange={e=>change({starred:e.target.checked})}/> Chỉ vận đơn đánh dấu</label>
        {choices.isError&&<p role="alert" className="work-hint">{choices.error.message} <button type="button" className="text-link" onClick={()=>void choices.refetch()}>Tải lại</button></p>}
        {used>0&&<button type="button" className="button secondary" onClick={()=>change(Object.fromEntries(panelKeys.map(key=>[key,base[key]])))}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen?'Ẩn bộ lọc':'Hiện bộ lọc'} title={filtersOpen?'Ẩn bộ lọc':'Hiện bộ lọc'} aria-expanded={filtersOpen} aria-controls={panel} data-active={!filtersOpen&&used>0||undefined}
        onClick={()=>setOpen(!filtersOpen)}><ListToolbarIcon name={filtersOpen?'chevronLeft':'chevronRight'}/></button>
      <section className="work-frame" aria-label="Danh sách vận đơn">
        <WorkListNotices list={table} itemLabel="vận đơn"/>
        {alert&&<div className="work-notice"><span>Cảnh báo: {alertLabels[alert]}</span><button type="button" className="button secondary" onClick={()=>change({alert:'',alertAsOf:''})}>Bỏ cảnh báo</button></div>}
        {searching&&<div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={()=>change({customerName:'',invoiceCode:''})}>Bỏ tìm nâng cao</button></div>}
        {list.isPending?<p className="work-state" role="status">Đang tải vận đơn…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng vận đơn">
            <WorkTable list={table} defs={defs} rows={items} selectable={admin||canProcess} starred={starred} onStarred={starred=>change({starred})} opened={id} onOpen={open} detail={()=>view}
              totals={list.data.totals&&{totalVnd:formatVnd(list.data.totals.totalVnd),codVnd:formatVnd(list.data.totals.codVnd),shippingVnd:formatVnd(list.data.totals.shippingVnd)}}/>
            {!items.length&&<div className="work-state"><p>Không có vận đơn khớp bộ lọc.</p>
              {hidden&&<button type="button" className="button secondary" onClick={()=>change({...everything,q})}>{q?'Tìm trong tất cả vận đơn':'Xem tất cả vận đơn'}</button>}</div>}</div>
          <ListPagination label="Phân trang vận đơn" itemLabel="vận đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={n=>go(n)} onPageSize={n=>{size(n as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
    {dialog==='edit'&&<ShipmentBulk ids={[...table.ids]} admin={admin} close={()=>show(undefined)}/>}
    {dialog==='pay'&&<ShipmentPayment ids={[...table.ids]} close={()=>show(undefined)}/>}
  </div>;
}

const Info=({title,children}:{title:string;children:ReactNode})=><div><dt>{title}</dt><dd>{children}</dd></div>;
type Popup='state'|'recipient'|'assignee'|'cancel'|'replace'|'pay';

function ShipmentDocument({shipment:s,copied,...can}:{shipment:Detail;copied?:ReturnDraft}&Access) {
  const [chosen,setTab]=useState<'info'|'history'|'cod'|'returns'>(copied?'returns':'info'),[popup,show]=useState<Popup>();
  const close=()=>show(undefined);
  const settling=can.admin&&s.state==='DELIVERED',returning=(can.admin||can.canReturn)&&(s.state==='DELIVERED'||s.state==='RETURNED');
  // Đổi trạng thái có thể làm mất tab đang mở.
  const tab=chosen==='cod'&&!settling||chosen==='returns'&&!returning?'info':chosen;
  const unpaid=settling&&BigInt(s.codRemainingVnd)>0n;
  const tabs=[['info','Thông tin'],['history','Lịch sử giao hàng'],...(settling?[['cod','Đối soát COD'] as const]:[]),...(returning?[['returns','Trả hàng'] as const]:[])] as const;
  return <>
    <div className="work-tabs invoice-tabs">{tabs.map(([key,label])=><button key={key} type="button" aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</div>
    {/* Ẩn chứ không bỏ, để số nhận chuyển hoàn đang gõ còn nguyên khi xem tab khác. */}
    <div className="work-detail work-doc invoice-info" hidden={tab!=='info'}>
      <div className="work-detail-head"><h3><CustomerSourceLink id={s.customerId} allowed={can.canViewCustomers} label={s.customerName}/></h3><span>{s.code}</span><Status state={s.state}/></div>
      <dl className="work-doc-facts">
        <Info title="Người tạo:">{s.creatorName??'—'}</Info>
        <SellerEdit key={s.invoiceId+s.sellerId} kind="delivery" id={s.invoiceId} current={s} allowed={can.admin&&s.cancellable}/>
        <Info title="Ngày tạo:">{clock.format(new Date(s.createdAt))}</Info>
      </dl>
      <dl className="work-doc-facts">
        <Info title="Mã hóa đơn:">{can.canViewInvoices?<Link className="text-link" to={'/orders/invoices?'+new URLSearchParams({id:s.invoiceId,code:s.invoiceCode})}>{s.invoiceCode}</Link>:s.invoiceCode}</Info>
        <Info title="Trạng thái hóa đơn:">{documentStatuses[s.invoiceStatus]}</Info>
        {s.customerCode&&<Info title="Mã KH:">{s.customerCode}</Info>}
        <Info title="Bảng giá:">{s.priceListName??'Bảng giá chung'}</Info>
      </dl>
      <div className="shipment-card">
        <dl aria-label="Người nhận">
          <Info title="Người nhận">{s.recipient}</Info>
          <Info title="Điện thoại">{s.phone}</Info>
          <Info title="Địa chỉ">{s.address}</Info>
          <Info title="Khu vực">{[s.ward,s.province].filter(Boolean).join(', ')||'—'}</Info>
        </dl>
        <dl aria-label="Giao hàng">
          <Info title="Người giao">{s.assigneeName??'Chưa phân công'}{can.admin&&s.invoiceStatus==='PROCESSING'&&<> <button type="button" className="text-link" aria-label="Đổi người giao" onClick={()=>show('assignee')}>Đổi</button></>}</Info>
          <Info title="Trạng thái giao">{labels[s.state]}</Info>
          <Info title="Dự kiến giao">{s.expectedAt?clock.format(new Date(s.expectedAt)):'—'}</Info>
        </dl>
        <dl aria-label="Tiền thu hộ" className="shipment-money">
          <Info title="Tổng hóa đơn">{formatVnd(s.totalVnd)}</Info>
          <Info title="Phí giao hàng">{formatVnd(s.shippingVnd)}</Info>
          <Info title="Thu hộ tiền (COD)">{formatVnd(s.codVnd)}</Info>
          {can.admin&&<Info title="COD đã thu">{formatVnd(s.codReceivedVnd??'0')}</Info>}
          <Info title={s.state==='RETURNED'?'COD chưa điều chỉnh':'Còn cần thu'}><strong>{formatVnd(s.codRemainingVnd)}</strong></Info>
        </dl>
      </div>
      <SalesLines discounts lines={s.lines} canViewProducts={can.canViewProducts} includeInactive={can.canViewInactive}/>
      {can.canProcess&&<ShipmentReturn key={s.id+':return:'+s.version} shipment={s}/>}
      {!!s.returnItems.length&&<section className="work-section"><h3>Thực nhận chuyển hoàn</h3><ul className="delivery-log">{s.returnItems.map(r=><li key={r.lineId}>
        {s.lines.find(l=>l.id===r.lineId)?.sku}: nhận tốt {r.good}{r.gap?', chênh lệch '+r.gap+' ('+r.reason+')':''}</li>)}</ul></section>}
      {can.canPrint&&<div className="work-section delivery-prints"><p className="work-hint">{printSnapshotNote}</p>
        <PrintSnapshotLinks kind="SHIPMENT" id={s.id} revision={s.version} label="Bản in vận đơn" title="Vận đơn"/>
        <PrintSnapshotLinks kind="DELIVERY_INVOICE" id={s.invoiceId} formats={['A4','K80']} revision={s.version} label="Bản in hóa đơn giao hàng" title="Hóa đơn"/></div>}
      <div className="work-detail-actions work-doc-foot">
        {s.cancellable&&<button type="button" className="button secondary" onClick={()=>show('cancel')}><ListToolbarIcon name="trash"/> Hủy</button>}
        {can.admin&&<TableExport title={'Xuất vận đơn '+s.code} description="Xuất riêng vận đơn này." prefix="VanDon" success="Đã tạo tệp vận đơn."
          request={format=>api.POST('/api/v1/shipments/export',{parseAs:'blob',body:{format,scope:'selected',ids:[s.id]}})}/>}
        <div className="work-doc-foot-end">
          {can.canProcess&&s.allowed.length>0&&<button type="button" className="button" onClick={()=>show('state')}><ListToolbarIcon name="truck"/> Cập nhật trạng thái</button>}
          {s.cancellable&&<button type="button" className="button secondary" onClick={()=>show('recipient')}><ListToolbarIcon name="pencil"/> Chỉnh sửa</button>}
          {can.admin&&can.canCreate&&(s.cancellable||s.state==='CANCELLED')&&<button type="button" className="button secondary" onClick={()=>show('replace')}><ListToolbarIcon name="plus"/> Tạo vận đơn khác</button>}
          {unpaid&&<button type="button" className="button" onClick={()=>show('pay')}><ListToolbarIcon name="money"/> Thanh toán COD</button>}
        </div>
      </div>
    </div>
    {tab==='history'&&<div className="work-detail shipment-tab"><ShipmentHistory events={s.events}/><AssignmentHistory rows={s.assignmentHistory}/></div>}
    {tab==='cod'&&<div className="work-detail shipment-tab">
      <dl className="work-totals"><Info title="Thu hộ tiền (COD)">{formatVnd(s.codVnd)}</Info><Info title="COD đã thu">{formatVnd(s.codReceivedVnd??'0')}</Info><Info title="Còn cần thu"><strong>{formatVnd(s.codRemainingVnd)}</strong></Info></dl>
      {unpaid?<button type="button" className="button shipment-pay" onClick={()=>show('pay')}><ListToolbarIcon name="money"/> Thanh toán COD</button>:<p className="work-hint">Vận đơn này không còn COD cần thu.</p>}
      <CarrierShortfall key={s.id+':carrier'} shipment={s}/></div>}
    {tab==='returns'&&<div className="work-detail shipment-tab"><DeliveryFinancialReturns key={s.id} id={s.id} admin={can.admin} canPrint={can.canPrint} {...(copied&&{copied})}/></div>}
    {popup==='state'&&<ShipmentActions shipment={s} close={close}/>}
    {popup==='cancel'&&<ShipmentActions shipment={s} cancel close={close}/>}
    {popup==='replace'&&<ShipmentReplace shipment={s} close={close}/>}
    {popup==='recipient'&&<RecipientEdit id={s.id} close={close}/>}
    {popup==='assignee'&&<ShipmentAssignment shipment={s} close={close}/>}
    {popup==='pay'&&<ShipmentPayment ids={[s.id]} close={close}/>}
  </>;
}
