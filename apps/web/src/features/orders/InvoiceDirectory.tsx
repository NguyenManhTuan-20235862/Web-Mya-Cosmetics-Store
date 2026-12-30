import {SalesLines} from './SalesLines.js';
import {CustomerSourceLink} from './document-links.js';
import {InvoiceDelivery,InvoiceDeliveryHistory} from './InvoiceDeliveryHistory.js';
import {SellerSelect,SellerEdit} from './SellerSelect.js';
import {Link,useSearchParams} from 'react-router';
import {useId,useState,type ReactNode} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {FilterDate} from '../../app/FilterDate.js';
import {FilterGroup} from '../products/CatalogFilters.js';
import {useDocumentNote} from '../receiving/ReceiptDirectory.js';
import {periodGroups,periodRange,type ReportPeriod} from '../reports/report-periods.js';
import {useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {labels as shipmentLabels} from '../delivery/shipment-states.js';
import {AreaFilter,useProvinces} from '../customers/AreaFilter.js';
import {documentStatuses,documentTones,paymentMethods,type SourceKind} from './sales-labels.js';
import {returnLink} from './return-link.js';
import './invoice-directory.css';
import { dateTimeVn } from '../../shared/date-time.js';

export const invoiceWorkspacePath='/orders/invoices';
const stamp=dateTimeVn;
type Invoice=paths['/api/v1/invoices']['get']['responses'][200]['content']['application/json']['items'][number];
const fallback=['code','completedAt','customerName','sellerName','totalVnd'];
type InvoiceDetail=paths['/api/v1/invoices/{id}']['get']['responses'][200]['content']['application/json'];
const invoiceKinds:Record<SourceKind,string>={POS:'Không giao hàng',DELIVERY:'Giao hàng'};
const named=(options:Record<string,string>)=>Object.entries(options).map(([id,name])=>({id,name}));
const people=(rows:readonly {id:string;name:string;active:boolean}[]|undefined)=>(rows??[]).map(x=>({id:x.id,name:x.name+(x.active?'':' (đã ngừng)')}));
/** Người xem được đơn giao hàng thì mặc định bỏ hóa đơn hủy và không giao được. */
function initial(statuses:Invoice['status'][]=[]) {
  const d=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(d.slice(0,4)),Number(d.slice(5,7)),0)).toISOString().slice(0,10);
  return {period:'month' as ReportPeriod|'',sellerId:'',code:'',bookingCode:'',product:'',customer:'',from:d.slice(0,7)+'-01',to:end,note:'',sourceKind:'' as SourceKind|'',starred:false,
    hasReturn:'' as ''|'yes'|'no',provinceCode:'',wardCode:'',statuses,shipmentStates:[] as NonNullable<Invoice['shipmentState']>[],
    creatorIds:[] as string[],paymentMethods:[] as Invoice['paymentMethods'],priceListIds:[] as string[]};
}
const sizes=[10,20,50,100] as const;
export function InvoiceDirectory({canReturn=false,canSettings=false,canSell=true,canDelivery=true,canPrint=true,canReadBookingLink=true,canExport=false,canReadNote=false,canViewCustomers=false,canViewProducts=false,canViewInactive=false}:{canViewCustomers?:boolean;canViewProducts?:boolean;canViewInactive?:boolean;canExport?:boolean;canReturn?:boolean;canReadNote?:boolean;canSettings?:boolean;canSell?:boolean;canDelivery?:boolean;canPrint?:boolean;canReadBookingLink?:boolean}) {
  const [params]=useSearchParams();
  const base=initial(canDelivery?['PROCESSING','COMPLETED']:[]),everything={...initial(),period:'' as const,from:'',to:''};
  const [filters,update]=useState(()=>{
    const code=params.get('code')?.slice(0,100);
    return code?{...everything,code}:base;
  });
  const [page,setPage]=useState(1);
  const [pageSize,setSize]=useState<10|20|50|100>(20);
  const [id,select]=useState<string|undefined>(params.get('id')??undefined);
  const {code,bookingCode,product,customer,from,to,sellerId,note,sourceKind,starred,hasReturn,provinceCode,wardCode,statuses,shipmentStates,creatorIds,paymentMethods:methods,priceListIds}=filters,terms={code,bookingCode,product,customer};
  const query={...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),...(note&&{note}),...(sourceKind&&{sourceKind}),...(starred&&{starred}),
    ...(hasReturn&&{hasReturn:hasReturn==='yes'}),...(provinceCode&&{provinceCode}),...(wardCode&&{wardCode}),...(statuses.length&&{statuses}),...(shipmentStates.length&&{shipmentStates}),
    ...(creatorIds.length&&{creatorIds}),...(methods.length&&{paymentMethods:methods}),...(priceListIds.length&&{priceListIds})};
  const choices=useQuery({queryKey:['invoice-filter-options'],retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/invoices/filter-options',{signal});
    if(!r.data)throw new Error('Không tải được danh mục lọc.');
    return r.data;
  }});
  const provinces=useProvinces(canDelivery);
  const money=(value:string|null)=>value===null?'Chưa đối chiếu':formatVnd(value);
  const defs:WorkColumnMap<Invoice>={
    code:{label:'Mã hóa đơn',kind:'code',cell:x=>x.code},
    completedAt:{label:'Thời gian',kind:'code',cell:x=>stamp.format(new Date(x.completedAt))},
    customerCode:{label:'Mã KH',kind:'code',cell:x=>x.customerCode??'—'},
    customerName:{label:'Khách hàng',kind:'text',cell:x=>x.customerName??'Khách lẻ'},
    sellerName:{label:'Người bán',kind:'text',cell:x=>x.sellerName??'—'},
    createdByName:{label:'Người tạo',kind:'text',cell:x=>x.createdByName},
    sourceKind:{label:'Loại hóa đơn',cell:x=>invoiceKinds[x.sourceKind]},
    status:{label:'Trạng thái',cell:x=><span className="work-badge" data-tone={documentTones[x.status]}>{documentStatuses[x.status]}</span>},
    priceListName:{label:'Bảng giá',kind:'text',cell:x=>x.priceListName??'Bảng giá chung'},
    grossVnd:{label:'Tổng tiền hàng',kind:'numeric',cell:x=>money(x.grossVnd)},
    discountVnd:{label:'Giảm giá',kind:'numeric',cell:x=>money(x.discountVnd)},
    goodsVnd:{label:'Tổng sau giảm giá',kind:'numeric',cell:x=>money(x.goodsVnd)},
    shippingVnd:{label:'Phí giao hàng',kind:'numeric',cell:x=>money(x.shippingVnd)},
    totalVnd:{label:'Khách cần trả',kind:'numeric',cell:x=>money(x.totalVnd)},
    paidVnd:{label:'Khách đã trả',kind:'numeric',cell:x=>money(x.paidVnd)},
    ...(canDelivery&&{receivableVnd:{label:'Còn phải thu',kind:'numeric' as const,cell:(x:Invoice)=>x.status==='CANCELLED'?'—':money(x.receivableVnd)}}),
    paymentMethods:{label:'Phương thức',cell:x=>x.paymentMethods.map(m=>paymentMethods[m]).join(', ')||'—'},
    ...(canReadBookingLink&&{bookingCode:{label:'Mã đặt hàng',kind:'code' as const,cell:(x:Invoice)=>x.bookingCode??'—'}}),
    ...(canReadNote&&{note:{label:'Ghi chú',kind:'text' as const,cell:(x:Invoice)=>x.note||'—'}}),
    hasReturn:{label:'Trả hàng',cell:x=>x.hasReturn===null?'—':x.hasReturn?'Có trả':'Không'},
    returnCodes:{label:'Mã trả hàng',kind:'code',cell:x=>x.returnCodes?.join(', ')||'—'},
    shipmentCode:{label:'Mã vận đơn',kind:'code',cell:x=>x.shipmentCode??'—'},
    shipmentState:{label:'Trạng thái giao hàng',cell:x=>x.shipmentState?shipmentLabels[x.shipmentState]:'—'},
    provinceCode:{label:'Tỉnh/Thành phố',kind:'text',cell:x=>x.provinceCode?provinces.get(x.provinceCode)??x.provinceCode:'—'},
  };
  const table=useWorkList({directory:'INVOICE',defs,fallback,scope:JSON.stringify(query),listKey:'invoices'});
  // Tổng còn phải thu tốn thời gian tính: chỉ xin khi đang hiện cột, đổi cột thì giữ bảng cũ trong lúc chờ.
  const receivableTotal=table.columns.includes('receivableVnd');
  const list=useQuery({queryKey:['invoices',filters,page,pageSize,receivableTotal],
    queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{...query,page,pageSize,...(receivableTotal&&{receivableTotal})}}});
    if(!r.data) throw new Error(r.error?.detail??'Không tải được hóa đơn.');
    return r.data;
  },placeholderData:(old,last)=>last&&JSON.stringify(last.queryKey.slice(1,4))===JSON.stringify([filters,page,pageSize])?old:undefined});
  const detail=useQuery({queryKey:['invoice',id],enabled:!!id,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id:id!}}});
    if(!r.data) throw new Error(r.error?.detail??'Không đọc được hóa đơn.');
    return r.data;
  }});
  function go(p:number){setPage(p);select(undefined);}
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const panelKeys=['period','from','to','sellerId','sourceKind','starred','hasReturn','provinceCode','wardCode','statuses','shipmentStates','creatorIds','paymentMethods','priceListIds'] as const;
  const used=panelKeys.filter(key=>key!=='from'&&key!=='to'&&String(filters[key])!==String(base[key])).length;
  const searching=!!(filters.product||filters.customer||filters.bookingCode||filters.note);
  // Bộ lọc mặc định đã bỏ bớt hóa đơn, nên khi không thấy gì phải cho xem tất cả.
  const hidden=String(Object.values({...filters,code:''}))!==String(Object.values(everything));
  const items=list.data&&!list.error?list.data.items:[];
  function change(next:Partial<typeof filters>){update({...filters,...next});go(1);}
  const view=<section className="work-detail work-doc" aria-label="Chi tiết hóa đơn">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>}
    {detail.data&&!detail.error&&<InvoiceDocument key={detail.data.id} doc={detail.data} money={money} canViewCustomers={canViewCustomers} canViewProducts={canViewProducts} canViewInactive={canViewInactive}
      canExport={canExport} canReturn={canReturn} canReadNote={canReadNote} canSettings={canSettings} canSell={canSell} canDelivery={canDelivery} canPrint={canPrint}/>}
  </section>;
  return <div className="work-page filter-page receipt-directory">
    <header className="work-bar"><h1>Hóa đơn</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Mã hóa đơn" placeholder="Theo mã hóa đơn" value={filters.code} onChange={code=>change({code})}
        fields={[{name:'q',label:'Theo mã hóa đơn',value:filters.code},{name:'product',label:'Theo mã, tên hàng',value:filters.product},{name:'customer',label:'Theo mã, tên khách hàng',value:filters.customer},
          ...(canReadBookingLink?[{name:'bookingCode',label:'Theo mã đặt hàng',value:filters.bookingCode}]:[]),...(canReadNote?[{name:'note',label:'Theo ghi chú',value:filters.note}]:[])]}
        onSearch={({q='',...terms})=>change({code:q.trim(),...Object.fromEntries(Object.entries(terms).map(([name,text])=>[name,text.trim()]))})}/>
      <div className="work-bar-actions">
        {canSell&&<Link className="button secondary work-create" to="/orders/pos"><ListToolbarIcon name="plus"/> Hóa đơn</Link>}
        {canExport&&<TableExport title="Xuất danh sách hóa đơn" prefix="HoaDon" success="Đã tạo tệp hóa đơn." disabled={list.isPending||list.isError||!list.data?.total}
          description={table.ids.size?'Xuất '+table.ids.size+' hóa đơn đã chọn.':'Xuất tất cả hóa đơn theo bộ lọc, tối đa 50.000 dòng.'}
          request={format=>api.POST('/api/v1/invoices/export',{parseAs:'blob',body:table.ids.size
            ?{format,scope:'selected',ids:[...table.ids],filters:query}:{format,scope:'filtered',filters:query}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột hóa đơn"/>
        {canSettings&&<Link className="button secondary list-toolbar-icon-button" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings"/></Link>}
      </div>
    </header>
    {id&&!list.isPending&&!items.some(x=>x.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc hóa đơn">
        <FilterDate label="Thời gian" groups={periodGroups} preset={filters.period} from={filters.from} to={filters.to}
          isValid={(from,to)=>(!!from||!!to)&&(!from||!to||from<=to)}
          onPreset={key=>change(key?{period:key as ReportPeriod,...periodRange(key as Exclude<ReportPeriod,'custom'>)}:{period:'',from:'',to:''})}
          onRange={(from,to)=>change({from,to,period:'custom'})}/>
        {canDelivery&&<>
          <fieldset><legend>Loại hóa đơn</legend>{(Object.keys(invoiceKinds) as SourceKind[]).map(kind=><label key={kind} className="work-choice"><input type="checkbox"
            checked={filters.sourceKind===''||filters.sourceKind===kind} disabled={filters.sourceKind===kind}
            onChange={()=>change({sourceKind:filters.sourceKind===''?kind==='POS'?'DELIVERY':'POS':''})}/> {invoiceKinds[kind]}</label>)}</fieldset>
          <fieldset><legend>Trạng thái hóa đơn</legend>{(Object.keys(documentStatuses) as Invoice['status'][]).map(status=><label key={status} className="work-choice"><input type="checkbox" checked={filters.statuses.includes(status)}
            onChange={e=>change({statuses:e.target.checked?[...filters.statuses,status]:filters.statuses.filter(x=>x!==status)})}/> {documentStatuses[status]}</label>)}</fieldset>
          <FilterGroup label="Trạng thái giao hàng" placeholder="Chọn trạng thái" choices={named(shipmentLabels)} selected={filters.shipmentStates} onApply={v=>change({shipmentStates:v as NonNullable<Invoice['shipmentState']>[]})}/>
          <label className="field">Trả hàng<select value={filters.hasReturn} onChange={e=>change({hasReturn:e.target.value as typeof filters.hasReturn})}>
            <option value="">Tất cả</option><option value="yes">Có trả hàng</option><option value="no">Không trả hàng</option></select></label>
        </>}
        <FilterGroup label="Phương thức thanh toán" placeholder="Chọn phương thức" choices={named(paymentMethods)} selected={filters.paymentMethods} onApply={v=>change({paymentMethods:v as Invoice['paymentMethods']})}/>
        <FilterGroup label="Bảng giá" choices={people(choices.data?.priceLists)} selected={filters.priceListIds} onApply={priceListIds=>change({priceListIds})}/>
        <FilterGroup label="Người tạo" choices={people(choices.data?.creators)} selected={filters.creatorIds} onApply={creatorIds=>change({creatorIds})}/>
        <SellerSelect filter value={filters.sellerId} change={sellerId=>change({sellerId})}/>
        {canDelivery&&<AreaFilter province={filters.provinceCode} ward={filters.wardCode} onChange={(provinceCode,wardCode)=>change({provinceCode,wardCode})}/>}
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={filters.starred} onChange={e=>change({starred:e.target.checked})}/> Chỉ hóa đơn đánh dấu</label>
        {choices.isError&&<p role="alert" className="work-hint">{choices.error.message} <button type="button" className="text-link" onClick={()=>void choices.refetch()}>Tải lại</button></p>}
        {used>0&&<button type="button" className="button secondary" onClick={()=>change({...filters,...Object.fromEntries(panelKeys.map(key=>[key,base[key]]))})}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={open?'Ẩn bộ lọc':'Hiện bộ lọc'} title={open?'Ẩn bộ lọc':'Hiện bộ lọc'} aria-expanded={open} aria-controls={panel} data-active={!open&&used>0||undefined}
        onClick={()=>setOpen(!open)}><ListToolbarIcon name={open?'chevronLeft':'chevronRight'}/></button>
      <section className="work-frame" aria-label="Danh sách hóa đơn">
        <WorkListNotices list={table} itemLabel="hóa đơn"/>
        {searching&&<div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={()=>change({product:'',customer:'',bookingCode:'',note:''})}>Bỏ tìm nâng cao</button></div>}
        {list.isPending?<p className="work-state" role="status">Đang tải hóa đơn…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng hóa đơn">
            <WorkTable list={table} defs={defs} rows={items} selectable={canExport} starred={filters.starred} onStarred={starred=>change({starred})} opened={id} onOpen={select} detail={()=>view} totalLabel="Tổng theo bộ lọc, không kể hóa đơn hủy"
              totals={list.data.totals&&{totalVnd:money(list.data.totals.totalVnd),goodsVnd:money(list.data.totals.goodsVnd),shippingVnd:money(list.data.totals.shippingVnd),grossVnd:money(list.data.totals.grossVnd),
                discountVnd:money(list.data.totals.discountVnd),...(canDelivery&&{paidVnd:money(list.data.totals.paidVnd),...(list.data.totals.receivableVnd!==undefined&&{receivableVnd:money(list.data.totals.receivableVnd)})})}}/>
            {!items.length&&<div className="work-state"><p>Không có hóa đơn khớp bộ lọc.</p>
              {hidden&&<button type="button" className="button secondary" onClick={()=>change({...everything,code:filters.code})}>{filters.code?'Tìm trong tất cả hóa đơn':'Xem tất cả hóa đơn'}</button>}</div>}</div>
          <ListPagination label="Phân trang hóa đơn" itemLabel="hóa đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={go} onPageSize={size=>{setSize(size as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}

const Info=({title,children}:{title:string;children:ReactNode})=><div><dt>{title}</dt><dd>{children}</dd></div>;
type Access=Record<'canViewCustomers'|'canViewProducts'|'canViewInactive'|'canExport'|'canReturn'|'canReadNote'|'canSettings'|'canSell'|'canDelivery'|'canPrint',boolean>;

function InvoiceDocument({doc,money,...can}:{doc:InvoiceDetail;money:(value:string|null)=>string}&Access) {
  const [tab,setTab]=useState<'info'|'delivery'>('info');
  const delivery=doc.sourceKind==='DELIVERY',shipment=delivery&&can.canDelivery&&can.canReadNote?doc.shipmentId:null;
  return <>
    <div className="work-tabs invoice-tabs">
      <button type="button" aria-pressed={tab==='info'} onClick={()=>setTab('info')}>Thông tin</button>
      {shipment&&<button type="button" aria-pressed={tab==='delivery'} onClick={()=>setTab('delivery')}>Lịch sử giao hàng</button>}
    </div>
    {/* Ẩn chứ không bỏ, để ghi chú đang gõ còn nguyên khi xem tab khác. */}
    <div className="work-detail work-doc invoice-info" hidden={tab!=='info'}>
      <div className="work-detail-head"><h3><CustomerSourceLink id={doc.customerId} allowed={can.canViewCustomers} label={doc.customerName??'Khách lẻ'}/></h3>
        <span>{doc.code}</span><span className="work-badge" data-tone={documentTones[doc.status]}>{documentStatuses[doc.status]}</span></div>
      <dl className="work-doc-facts">
        <Info title="Người tạo:">{doc.createdByName}</Info>
        <SellerEdit key={doc.id+doc.sellerId} kind={delivery?'delivery':'invoice'} id={doc.id} current={doc} allowed={can.canSettings&&!delivery&&doc.status!=='CANCELLED'}/>
        <Info title="Ngày bán:">{stamp.format(new Date(doc.completedAt))}</Info>
      </dl>
      <dl className="work-doc-facts">
        {doc.customerCode&&<Info title="Mã KH:">{doc.customerCode}</Info>}
        <Info title="Loại hóa đơn:">{invoiceKinds[doc.sourceKind]}</Info>
        <Info title="Bảng giá:">{doc.priceListName??'Bảng giá chung'}</Info>
        {doc.paymentMethods.length>0&&<Info title="Phương thức:">{doc.paymentMethods.map(m=>paymentMethods[m]).join(', ')}</Info>}
        {doc.bookingCode&&<Info title="Mã đặt hàng:">{doc.bookingCode}</Info>}
        {!!doc.returnCodes?.length&&<Info title="Mã trả hàng:">{doc.returnCodes.join(', ')}</Info>}
        {delivery&&!shipment&&doc.shipmentCode&&<Info title="Vận đơn:">{doc.shipmentCode}</Info>}
      </dl>
      {shipment&&<InvoiceDelivery id={shipment} code={doc.shipmentCode}/>}
      <SalesLines discounts lines={doc.lines} canViewProducts={can.canViewProducts} includeInactive={can.canViewInactive}/>
      <InvoiceEnd key={doc.metadataVersion} doc={doc} money={money} {...can}/>
    </div>
    {shipment&&tab==='delivery'&&<InvoiceDeliveryHistory id={shipment}/>}
  </>;
}

function InvoiceEnd({doc,money,...can}:{doc:InvoiceDetail;money:(value:string|null)=>string}&Access) {
  const cache=useQueryClient(),form=useId(),delivery=doc.sourceKind==='DELIVERY',editable=can.canSettings&&can.canReadNote;
  const note=useDocumentNote({note:doc.note??'',canEditNote:editable},async text=>{
    const r=await api.PATCH('/api/v1/sales-documents/{kind}/{id}/metadata',{params:{path:{kind:delivery?'DELIVERY_INVOICE':'POS_INVOICE',id:doc.id}},
      body:{expectedVersion:doc.metadataVersion,note:text.trim()||null}});
    if(!r.data)throw new Error(r.error?.detail??'Không lưu được ghi chú.');
  },()=>void Promise.all(['invoice','invoices'].map(key=>cache.invalidateQueries({queryKey:[key]}))));
  const copy=delivery?can.canSettings:can.canSell,positive=(value:string|null)=>value!==null&&BigInt(value)>0n;
  return <>
    <div className="work-doc-summary">
      {can.canReadNote?<form id={form} className="work-doc-note" onSubmit={e=>{e.preventDefault();note.submit();}}>
        {/* Máy chủ chỉ nhận ghi chú một dòng. */}
        <textarea aria-label="Ghi chú hóa đơn" placeholder={editable?'Ghi chú':'Chưa có ghi chú'} maxLength={500} readOnly={!editable} disabled={note.save.isPending} value={note.value}
          onChange={e=>note.setValue(e.target.value.replace(/\s*[\r\n\t]+\s*/gu,' '))}/>
        {note.save.error&&<p role="alert" className="status-error">{note.save.error.message}</p>}
      </form>:<div/>}
      <dl className="work-totals" aria-label="Tổng hóa đơn">
        <Info title={'Tổng tiền hàng ('+doc.lines.reduce((sum,l)=>sum+l.quantity,0).toLocaleString('vi-VN')+')'}>{money(doc.grossVnd)}</Info>
        <Info title="Giảm giá">{money(doc.discountVnd)}</Info>
        {positive(doc.shippingVnd)&&<Info title="Phí giao hàng">{formatVnd(doc.shippingVnd)}</Info>}
        <Info title="Khách cần trả"><strong>{formatVnd(doc.totalVnd)}</strong></Info>
        {doc.exchangeCreditVnd!==undefined&&<Info title="Bù từ đổi hàng (không phải tiền thu)">{formatVnd(doc.exchangeCreditVnd)}</Info>}
        {doc.paidVnd!==null&&<Info title="Khách đã trả">{formatVnd(doc.paidVnd)}</Info>}
        {doc.receivableVnd!==null&&<Info title="Còn phải thu">{formatVnd(doc.receivableVnd)}</Info>}
      </dl>
    </div>
    {delivery&&can.canDelivery&&can.canPrint&&<PrintSnapshotLinks kind="DELIVERY_INVOICE" id={doc.id} formats={['A4','K80']} label="Bản in hóa đơn giao hàng"/>}
    <div className="work-detail-actions work-doc-foot">
      {copy&&<Link className="button secondary" to={'/orders/pos?'+(delivery?'mode=delivery&':'')+'copy='+doc.id}><ListToolbarIcon name="copy"/> Sao chép</Link>}
      {can.canExport&&<TableExport title={'Xuất hóa đơn '+doc.code} description="Xuất riêng hóa đơn này." prefix="HoaDon" success="Đã tạo tệp hóa đơn."
        request={format=>api.POST('/api/v1/invoices/export',{parseAs:'blob',body:{format,scope:'selected',ids:[doc.id],filters:{}}})}/>}
      <div className="work-doc-foot-end">
        {editable&&<button type="submit" form={form} className="button" title="Lưu ghi chú" disabled={!note.changed||note.save.isPending}><ListToolbarIcon name="save"/> {note.save.isPending?'Đang lưu…':'Lưu'}</button>}
        {can.canReturn&&!delivery&&doc.status!=='CANCELLED'&&<Link className="button secondary" to={returnLink(can.canSell,{id:doc.id,kind:'POS'})}><ListToolbarIcon name="undo"/> Trả hàng</Link>}
        {!delivery&&can.canPrint&&<><Link className="button secondary" to={invoiceWorkspacePath+'/'+doc.id+'/print/k80'}><ListToolbarIcon name="print"/> In K80</Link>
          <Link className="button secondary" to={invoiceWorkspacePath+'/'+doc.id+'/print/a4'}><ListToolbarIcon name="print"/> In A4</Link></>}
      </div>
    </div>
  </>;
}
