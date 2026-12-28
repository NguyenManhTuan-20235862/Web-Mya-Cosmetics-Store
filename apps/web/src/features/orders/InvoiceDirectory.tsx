import {SalesLines} from './SalesLines.js';
import {CustomerSourceLink} from './document-links.js';
import {InvoiceDeliveryHistory} from './InvoiceDeliveryHistory.js';
import {SellerSelect,SellerEdit} from './SellerSelect.js';
import {Link,useSearchParams} from 'react-router';
import {useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {CheckList} from '../../app/CheckList.js';
import {peopleOptions,useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {labels as shipmentLabels} from '../delivery/shipment-states.js';
import {AreaFilter,useProvinces} from '../customers/AreaFilter.js';
import {documentStatuses,documentTones,paymentMethods,sourceKinds,type SourceKind} from './sales-labels.js';

export const invoiceWorkspacePath='/orders/invoices';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
type Invoice=paths['/api/v1/invoices']['get']['responses'][200]['content']['application/json']['items'][number];
const fallback=['code','completedAt','customerName','sellerName','totalVnd'];
function initial() {
  const d=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(d.slice(0,4)),Number(d.slice(5,7)),0)).toISOString().slice(0,10);
  return {sellerId:'',code:'',bookingCode:'',product:'',customer:'',from:d.slice(0,7)+'-01',to:end,note:'',sourceKind:'' as SourceKind|'',starred:false,
    hasReturn:'' as ''|'yes'|'no',provinceCode:'',wardCode:'',statuses:[] as Invoice['status'][],shipmentStates:[] as NonNullable<Invoice['shipmentState']>[],
    creatorIds:[] as string[],paymentMethods:[] as Invoice['paymentMethods'],priceListIds:[] as string[]};
}
const fields=[['bookingCode','Mã phiếu đặt'],['product','Mã / tên hàng'],['customer','Mã / tên khách'],
  ['from','Từ ngày'],['to','Đến ngày']] as const;
const sizes=[10,20,50,100] as const;
export function InvoiceDirectory({canSettings=false,canSell=true,canDelivery=true,canPrint=true,canReadBookingLink=true,canExport=false,canReadNote=false,canViewCustomers=false,canViewProducts=false,canViewInactive=false}:{canViewCustomers?:boolean;canViewProducts?:boolean;canViewInactive?:boolean;canExport?:boolean;canReadNote?:boolean;canSettings?:boolean;canSell?:boolean;canDelivery?:boolean;canPrint?:boolean;canReadBookingLink?:boolean}) {
  const [params]=useSearchParams();
  const [filters,update]=useState(()=>{
    const code=params.get('code')?.slice(0,100);
    return code?{...initial(),code,from:'',to:''}:initial();
  });
  const [page,setPage]=useState(1);
  const [pageSize,setSize]=useState<10|20|50|100>(20);
  const [id,select]=useState<string|undefined>(params.get('id')??undefined);
  const {from,to,sellerId,note,sourceKind,starred,hasReturn,provinceCode,wardCode,statuses,shipmentStates,creatorIds,paymentMethods:methods,priceListIds,...terms}=filters;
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
    customerCode:{label:'Mã khách',kind:'code',cell:x=>x.customerCode??'—'},
    customerName:{label:'Khách hàng',kind:'text',cell:x=>x.customerName??'Không có hồ sơ'},
    sellerName:{label:'Người bán',kind:'text',cell:x=>x.sellerName??'Chưa ghi nhận'},
    createdByName:{label:'Người tạo',kind:'text',cell:x=>x.createdByName},
    sourceKind:{label:'Nguồn bán',cell:x=>sourceKinds[x.sourceKind]},
    status:{label:'Trạng thái',cell:x=><span className="work-badge" data-tone={documentTones[x.status]}>{documentStatuses[x.status]}</span>},
    priceListName:{label:'Bảng giá',kind:'text',cell:x=>x.priceListName??'Bảng giá chung'},
    grossVnd:{label:'Tổng tiền hàng',kind:'numeric',cell:x=>money(x.grossVnd)},
    discountVnd:{label:'Giảm giá',kind:'numeric',cell:x=>money(x.discountVnd)},
    goodsVnd:{label:'Tiền sau giảm giá',kind:'numeric',cell:x=>money(x.goodsVnd)},
    shippingVnd:{label:'Phí giao hàng',kind:'numeric',cell:x=>money(x.shippingVnd)},
    totalVnd:{label:'Khách cần trả',kind:'numeric',cell:x=>money(x.totalVnd)},
    paidVnd:{label:'Khách đã trả',kind:'numeric',cell:x=>money(x.paidVnd)},
    ...(canDelivery&&{receivableVnd:{label:'Còn phải thu',kind:'numeric' as const,cell:(x:Invoice)=>x.status==='CANCELLED'?'—':money(x.receivableVnd)}}),
    paymentMethods:{label:'Phương thức',cell:x=>x.paymentMethods.map(m=>paymentMethods[m]).join(', ')||'—'},
    ...(canReadBookingLink&&{bookingCode:{label:'Mã phiếu đặt',kind:'code' as const,cell:(x:Invoice)=>x.bookingCode??'—'}}),
    ...(canReadNote&&{note:{label:'Ghi chú',kind:'text' as const,cell:(x:Invoice)=>x.note||'—'}}),
    hasReturn:{label:'Trả hàng',cell:x=>x.hasReturn===null?'—':x.hasReturn?'Có trả':'Không'},
    returnCodes:{label:'Mã trả hàng',kind:'code',cell:x=>x.returnCodes?.join(', ')||'—'},
    shipmentCode:{label:'Mã vận đơn',kind:'code',cell:x=>x.shipmentCode??'—'},
    shipmentState:{label:'Trạng thái giao',cell:x=>x.shipmentState?shipmentLabels[x.shipmentState]:'—'},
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
  const base=initial();
  const used=(Object.keys(base) as (keyof typeof base)[]).filter(key=>key!=='code'&&String(filters[key])!==String(base[key])).length;
  const items=list.data&&!list.error?list.data.items:[];
  function change(next:Partial<typeof filters>){update({...filters,...next});go(1);}
  const view=<section className="work-detail" aria-label="Chi tiết hóa đơn">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<p role="alert">{detail.error.message}</p>}
    {detail.data&&!detail.error&&<>
      <div className="work-detail-head"><h2>Hóa đơn {detail.data.code}</h2><span className="work-badge" data-tone={documentTones[detail.data.status]}>{documentStatuses[detail.data.status]}</span></div>
      <dl className="work-facts">
        <div><dt>Ghi nhận</dt><dd>{stamp.format(new Date(detail.data.completedAt))}</dd></div>
        <div><dt>Khách hàng</dt><dd><CustomerSourceLink id={detail.data.customerId} allowed={canViewCustomers} label={[detail.data.customerCode,detail.data.customerName??'Không có hồ sơ khách'].filter(Boolean).join(' ')}/></dd></div>
        <div><dt>Nguồn bán</dt><dd>{sourceKinds[detail.data.sourceKind]}</dd></div>
        <div><dt>Người tạo</dt><dd>{detail.data.createdByName}</dd></div>
        <SellerEdit key={detail.data.id+detail.data.sellerId} kind={detail.data.sourceKind==='DELIVERY'?'delivery':'invoice'} id={detail.data.id} current={detail.data} allowed={canSettings&&detail.data.sourceKind==='POS'&&detail.data.status!=='CANCELLED'}/>
        {detail.data.shipmentId&&<div><dt>Vận đơn</dt><dd>{canDelivery&&canReadNote?<Link className="text-link" to={'/orders/shipments?id='+detail.data.shipmentId}>{detail.data.shipmentCode??'Xem vận đơn'}</Link>:detail.data.shipmentCode??'—'}</dd></div>}
        {detail.data.note&&<div><dt>Ghi chú</dt><dd>{detail.data.note}</dd></div>}
        {detail.data.bookingCode&&<div><dt>Phiếu đặt</dt><dd>{detail.data.bookingCode}</dd></div>}
      </dl>
      <SalesLines lines={detail.data.lines} canViewProducts={canViewProducts} includeInactive={canViewInactive}/>
      {detail.data.sourceKind==='DELIVERY'&&detail.data.shipmentId&&canDelivery&&canReadNote&&<InvoiceDeliveryHistory id={detail.data.shipmentId} code={detail.data.shipmentCode}/>}
      <dl className="work-totals">{BigInt(detail.data.shippingVnd??0)>0n&&<div><dt>Phí giao hàng</dt><dd>{formatVnd(detail.data.shippingVnd)}</dd></div>}<div><dt>Tổng tiền</dt><dd>{formatVnd(detail.data.totalVnd)}</dd></div>
        {detail.data.exchangeCreditVnd!==undefined&&<div><dt>Bù từ đổi hàng (không phải tiền thu)</dt><dd>{formatVnd(detail.data.exchangeCreditVnd)}</dd></div>}{detail.data.receivableVnd&&<div><dt>Còn phải thu theo hóa đơn</dt><dd>{formatVnd(detail.data.receivableVnd)}</dd></div>}</dl>
      {detail.data.sourceKind==='DELIVERY'&&canDelivery&&canPrint&&<PrintSnapshotLinks kind="DELIVERY_INVOICE" id={detail.data.id} formats={['A4','K80']} label="Bản in hóa đơn giao hàng"/>}
      {(detail.data.sourceKind==='POS'?canPrint||canSell:canDelivery)&&<div className="work-detail-actions">
        {detail.data.sourceKind==='POS'&&canPrint&&<><Link className="button secondary" to={invoiceWorkspacePath+'/'+id+'/print/k80'}><ListToolbarIcon name="print"/> In K80</Link>
          <Link className="button secondary" to={invoiceWorkspacePath+'/'+id+'/print/a4'}><ListToolbarIcon name="print"/> In A4</Link></>}
        {(detail.data.sourceKind==='POS'?canSell:canSettings)&&<Link className="button secondary" to={'/orders/pos?'+(detail.data.sourceKind==='DELIVERY'?'mode=delivery&':'')+'copy='+detail.data.id}><ListToolbarIcon name="copy"/> Sao chép hóa đơn</Link>}</div>}
    </>}
  </section>;
  return <div className="work-page">
    <header className="work-bar"><h1>Hóa đơn</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Mã hóa đơn" placeholder="Tìm theo mã hóa đơn" value={filters.code} onChange={code=>change({code})} onSearch={()=>{}}/>
      <div className="work-bar-actions">
        {canExport&&<TableExport title="Xuất danh sách hóa đơn" prefix="HoaDon" success="Đã tạo tệp hóa đơn." disabled={list.isPending||list.isError||!list.data?.total}
          description={table.ids.size?'Xuất '+table.ids.size+' hóa đơn đã chọn.':'Xuất tất cả hóa đơn theo bộ lọc, tối đa 50.000 dòng.'}
          request={format=>api.POST('/api/v1/invoices/export',{parseAs:'blob',body:table.ids.size
            ?{format,scope:'selected',ids:[...table.ids],filters:query}:{format,scope:'filtered',filters:query}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột hóa đơn"/>
        {canSettings&&<Link className="button secondary list-toolbar-icon-button" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings"/></Link>}
        {canDelivery&&<Link className="button secondary" to="/orders/shipments">Vận đơn</Link>}
        {canSell&&<Link className="button work-wide-only" to="/orders/pos"><ListToolbarIcon name="cart"/> Bán hàng POS</Link>}
      </div>
    </header>
    {id&&!list.isPending&&!items.some(x=>x.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc hóa đơn">
        {fields.filter(([key])=>canReadBookingLink||key!=='bookingCode').map(([key,label])=><label key={key} className="field">{label}<input value={filters[key]}
          type={key==='from'||key==='to'?'date':'text'} maxLength={100} onChange={e=>change({[key]:e.target.value})}/></label>)}
        <SellerSelect filter value={filters.sellerId} change={sellerId=>change({sellerId})}/>
        {canReadNote&&<label className="field">Ghi chú<input value={filters.note} maxLength={100} onChange={e=>change({note:e.target.value})}/></label>}
        <CheckList label="Người tạo" options={peopleOptions(choices.data?.creators)} value={filters.creatorIds} onChange={creatorIds=>change({creatorIds})}/>
        <CheckList label="Phương thức" options={Object.entries(paymentMethods).map(([id,label])=>({id,label}))} value={filters.paymentMethods} onChange={v=>change({paymentMethods:v as Invoice['paymentMethods']})}/>
        <CheckList label="Bảng giá" options={peopleOptions(choices.data?.priceLists)} value={filters.priceListIds} onChange={priceListIds=>change({priceListIds})}/>
        {canDelivery&&<>
          <label className="field">Nguồn bán<select value={filters.sourceKind} onChange={e=>change({sourceKind:e.target.value as SourceKind|''})}>
            <option value="">Tất cả</option>{Object.entries(sourceKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <CheckList label="Trạng thái" options={Object.entries(documentStatuses).map(([id,label])=>({id,label}))} value={filters.statuses} onChange={v=>change({statuses:v as Invoice['status'][]})}/>
          <label className="field">Trả hàng<select value={filters.hasReturn} onChange={e=>change({hasReturn:e.target.value as typeof filters.hasReturn})}>
            <option value="">Tất cả</option><option value="yes">Có trả hàng</option><option value="no">Không trả hàng</option></select></label>
          <CheckList label="Trạng thái giao" options={Object.entries(shipmentLabels).map(([id,label])=>({id,label}))} value={filters.shipmentStates}
            onChange={v=>change({shipmentStates:v as NonNullable<Invoice['shipmentState']>[]})}/>
          <AreaFilter province={filters.provinceCode} ward={filters.wardCode} onChange={(provinceCode,wardCode)=>change({provinceCode,wardCode})}/>
        </>}
        <label className="work-choice"><input type="checkbox" checked={filters.starred} onChange={e=>change({starred:e.target.checked})}/> Chỉ hóa đơn đánh dấu</label>
        {choices.isError&&<p role="alert" className="work-hint">{choices.error.message} <button type="button" className="text-link" onClick={()=>void choices.refetch()}>Tải lại</button></p>}
        {used>0&&<button type="button" className="text-link" onClick={()=>change({...base,code:filters.code})}>Xóa bộ lọc</button>}
      </aside>
      <section className="work-frame" aria-label="Danh sách hóa đơn">
        <WorkListNotices list={table} itemLabel="hóa đơn"/>
        {list.isPending?<p className="work-state" role="status">Đang tải hóa đơn…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng hóa đơn">
            <WorkTable list={table} defs={defs} rows={items} selectable={canExport} opened={id} onOpen={select} detail={()=>view} totalLabel="Tổng theo bộ lọc, không kể hóa đơn hủy"
              totals={list.data.totals&&{totalVnd:money(list.data.totals.totalVnd),goodsVnd:money(list.data.totals.goodsVnd),shippingVnd:money(list.data.totals.shippingVnd),grossVnd:money(list.data.totals.grossVnd),
                discountVnd:money(list.data.totals.discountVnd),...(canDelivery&&{paidVnd:money(list.data.totals.paidVnd),...(list.data.totals.receivableVnd!==undefined&&{receivableVnd:money(list.data.totals.receivableVnd)})})}}/>
            {!items.length&&<p className="work-state">Không có hóa đơn khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang hóa đơn" itemLabel="hóa đơn" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={go} onPageSize={size=>{setSize(size as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}
