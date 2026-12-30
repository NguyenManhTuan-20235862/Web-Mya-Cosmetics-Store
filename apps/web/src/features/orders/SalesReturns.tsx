import './return-entry.css';
import './invoice-directory.css';
import {useId,useState,type ReactNode} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {ExchangeRefundEditor} from './ExchangeRefund.js';
import {SalesRefund} from './SalesRefund.js';
import {PosReturnDesk} from './PosReturnDesk.js';
import {dropReturnTarget,returnLink,returnTarget} from './return-link.js';
import {fetchCopyDraft} from './copy-draft.js';
import {CustomerSourceLink} from './document-links.js';
import {SellerSelect} from './SellerSelect.js';
import {SalesLines} from './SalesLines.js';
import {DeliveryRefund} from '../delivery/DeliveryFinancialReturns.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {FilterDate} from '../../app/FilterDate.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {vietnamMonth} from '../../shared/directory-defaults.js';
import {FilterGroup} from '../products/CatalogFilters.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {useDocumentNote} from '../receiving/ReceiptDirectory.js';
import {periodGroups,periodRange,type ReportPeriod} from '../reports/report-periods.js';
import {paymentMethods,type SourceKind} from './sales-labels.js';
import { dateTimeVn } from '../../shared/date-time.js';

export const salesReturnsPath='/orders/sales-returns';
type Return=components['schemas']['SalesReturnHead'];
type ReturnDetail=components['schemas']['SalesReturnDetail'];
const stamp=dateTimeVn;
const money=(value:string|null)=>value===null?'Chưa đối chiếu':formatVnd(value);
const invoiceKinds:Record<SourceKind,string>={POS:'Không giao hàng',DELIVERY:'Giao hàng'};
const refundStates={pending:'Chờ hoàn tiền',done:'Đã trả'} as const;
const everything={period:'' as ReportPeriod|'',from:'',to:'',sellerId:'',code:'',invoiceCode:'',product:'',customer:'',note:'',sourceKind:'' as SourceKind|'',starred:false,refund:'' as keyof typeof refundStates|'',creatorIds:[] as string[]};
const initial=()=>({...everything,period:'month' as ReportPeriod|'',...vietnamMonth()});
const sizes=[10,20,50,100] as const;
const fallback=['code','sellerName','completedAt','customerCode','customerName','returnValueVnd','paidRefundVnd','status'];
const kindLabel=(x:Return)=>x.returnKind==='QUICK_RETURN'?'Trả nhanh':x.returnKind==='CARRIER_RETURN'?'Chuyển hoàn':x.exchangeId?'Đổi trả hàng':'Theo hóa đơn';
const Status=({row}:{row:Return})=><span className="work-badge" data-tone={row.pendingRefund?'warning':'success'}>{row.pendingRefund?refundStates.pending:refundStates.done}</span>;
const defs:WorkColumnMap<Return>={
  code:{label:'Mã trả hàng',kind:'code',cell:x=>x.code},
  invoiceCode:{label:'Mã hóa đơn',kind:'code',cell:x=>x.invoiceCode||'—'},
  sellerName:{label:'Người bán',kind:'text',cell:x=>x.sellerName??'—'},
  completedAt:{label:'Thời gian',kind:'code',cell:x=>stamp.format(new Date(x.completedAt))},
  customerCode:{label:'Mã KH',kind:'code',cell:x=>x.customerCode??'—'},
  customerName:{label:'Khách hàng',kind:'text',cell:x=>x.customerName??'Khách lẻ'},
  createdByName:{label:'Người tạo',kind:'text',cell:x=>x.createdByName},
  sourceKind:{label:'Loại trả hàng',cell:kindLabel},
  returnValueVnd:{label:'Tổng tiền hàng trả',kind:'numeric',cell:x=>money(x.returnValueVnd)},
  paidRefundVnd:{label:'Đã trả khách',kind:'numeric',cell:x=>money(x.paidRefundVnd)},
  note:{label:'Ghi chú',kind:'text',cell:x=>x.note||'—'},
  status:{label:'Trạng thái',cell:x=><Status row={x}/>},
};
const panelKeys=['period','from','to','sellerId','sourceKind','starred','refund','creatorIds'] as const;

type Props={admin?:boolean;canCreate?:boolean;canPrint?:boolean;/** Được mở trang Bán hàng; không thì lập phiếu trả ngay tại trang này. */canSell?:boolean;canDelivery?:boolean;canViewCustomers?:boolean;canViewProducts?:boolean;canViewInactive?:boolean};
export function SalesReturns(props:Props) {
  const {admin=true,canCreate=true,canPrint=true,canDelivery=true}=props;
  const [params,setParams]=useSearchParams(),target=canCreate?returnTarget(params):undefined;
  if(target)return <PosReturnDesk key={params.toString()} target={target} admin={admin} canPrint={canPrint} canDelivery={canDelivery} close={()=>setParams(old=>dropReturnTarget(old),{replace:true})}/>;
  return <ReturnDirectory {...props}/>;
}

function ReturnDirectory({admin=true,canCreate=true,canPrint=true,canSell=true,canViewCustomers=false,canViewProducts=false,canViewInactive=false}:Props) {
  const [params]=useSearchParams(),base=initial();
  const [filters,update]=useState(()=>{
    const code=params.get('code')?.slice(0,100);
    return code?{...everything,code}:base;
  });
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState<10|20|50|100>(20);
  const [id,select]=useState<string|undefined>(params.get('id')??undefined);
  function go(n:number){setPage(n);select(undefined);}
  function change(next:Partial<typeof filters>){update({...filters,...next});go(1);}
  const {from,to,sellerId,note,sourceKind,starred,refund,creatorIds,code,invoiceCode,product,customer}=filters,terms={code,invoiceCode,product,customer};
  const query={...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),...(note&&{note}),...(sourceKind&&{sourceKind}),...(starred&&{starred}),...(refund&&{pendingRefund:refund==='pending'}),...(creatorIds.length&&{creatorIds})};
  const table=useWorkList({directory:'RETURN',defs,fallback,scope:JSON.stringify(query),listKey:'sales-returns'});
  const choices=useQuery({queryKey:['sales-return-filter-options'],retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/filter-options',{signal});
    if(!r.data)throw new Error('Không tải được danh mục lọc.');
    return r.data;
  }});
  const list=useQuery({queryKey:['sales-returns',filters,page,pageSize],retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns',{signal,params:{query:{...query,page,pageSize}}});
    if(!r.data) throw new Error(r.response.status===403?'Bạn không có quyền xem phiếu trả.':r.error?.detail??'Không tải được danh sách.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['sales-return',id],enabled:!!id,retry:false,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/sales-returns/{id}',{signal,params:{path:{id:id!}}});
    if(!r.data) throw new Error(r.response.status===403?'Bạn không có quyền xem phiếu trả.':r.error?.detail??'Không tải được chi tiết.');
    return r.data;
  }});
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=panelKeys.filter(key=>key!=='from'&&key!=='to'&&String(filters[key])!==String(base[key])).length;
  const searching=!!(filters.invoiceCode||filters.product||filters.customer||filters.note);
  const hidden=String(Object.values({...filters,code:''}))!==String(Object.values(everything));
  const items=list.data&&!list.error?list.data.items:[];
  const view=<section className="work-detail work-doc" aria-label="Chi tiết phiếu trả">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>}
    {detail.data&&!detail.error&&<ReturnDocument key={detail.data.id} doc={detail.data} admin={admin} canCreate={canCreate} canPrint={canPrint} canSell={canSell} canViewCustomers={canViewCustomers} canViewProducts={canViewProducts} canViewInactive={canViewInactive}/>}
  </section>;
  return <div className="work-page filter-page receipt-directory">
    <header className="work-bar"><h1>Trả hàng</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Mã phiếu trả" placeholder="Theo mã phiếu trả" value={filters.code} onChange={code=>change({code})}
        fields={[{name:'q',label:'Theo mã phiếu trả',value:filters.code},{name:'invoiceCode',label:'Theo mã hóa đơn',value:filters.invoiceCode},{name:'product',label:'Theo mã, tên hàng',value:filters.product},
          {name:'customer',label:'Theo mã, tên khách hàng',value:filters.customer},{name:'note',label:'Theo ghi chú',value:filters.note}]}
        onSearch={({q='',...rest})=>change({code:q.trim(),...Object.fromEntries(Object.entries(rest).map(([name,text])=>[name,text.trim()]))})}/>
      <div className="work-bar-actions">
        {canCreate&&<Link className="button secondary work-create" to={returnLink(canSell,'pick')}><ListToolbarIcon name="plus"/> Trả hàng</Link>}
        {admin&&<TableExport title="Xuất danh sách trả hàng" prefix="TraHangBan" success="Đã tạo tệp trả hàng." disabled={list.isPending||list.isError||!list.data?.total}
          description={table.ids.size?'Xuất '+table.ids.size+' phiếu trả đã chọn.':'Xuất tất cả phiếu trả theo bộ lọc, tối đa 50.000 dòng.'}
          request={format=>api.POST('/api/v1/sales-returns/export',{parseAs:'blob',body:table.ids.size
            ?{format,scope:'selected',ids:[...table.ids],filters:query}:{format,scope:'filtered',filters:query}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột trả hàng"/>
        {admin&&<Link className="button secondary list-toolbar-icon-button" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings"/></Link>}
      </div>
    </header>
    {id&&!list.isPending&&!items.some(x=>x.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc phiếu trả">
        <fieldset><legend>Loại hóa đơn</legend>{(Object.keys(invoiceKinds) as SourceKind[]).map(kind=><label key={kind} className="work-choice"><input type="checkbox"
          checked={filters.sourceKind===''||filters.sourceKind===kind} disabled={filters.sourceKind===kind}
          onChange={()=>change({sourceKind:filters.sourceKind===''?kind==='POS'?'DELIVERY':'POS':''})}/> {invoiceKinds[kind]}</label>)}</fieldset>
        {admin&&<fieldset><legend>Trạng thái</legend>{(['done','pending'] as const).map(state=><label key={state} className="work-choice"><input type="checkbox"
          checked={filters.refund===''||filters.refund===state} disabled={filters.refund===state}
          onChange={()=>change({refund:filters.refund===''?state==='done'?'pending':'done':''})}/> {refundStates[state]}</label>)}</fieldset>}
        <FilterDate label="Thời gian" groups={periodGroups} preset={filters.period} from={filters.from} to={filters.to}
          isValid={(from,to)=>(!!from||!!to)&&(!from||!to||from<=to)}
          onPreset={key=>change(key?{period:key as ReportPeriod,...periodRange(key as Exclude<ReportPeriod,'custom'>)}:{period:'',from:'',to:''})}
          onRange={(from,to)=>change({from,to,period:'custom'})}/>
        <FilterGroup label="Người tạo" choices={(choices.data?.creators??[]).map(x=>({id:x.id,name:x.name+(x.active?'':' (đã ngừng)')}))} selected={filters.creatorIds} onApply={creatorIds=>change({creatorIds})}/>
        <SellerSelect filter value={filters.sellerId} change={sellerId=>change({sellerId})}/>
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={filters.starred} onChange={e=>change({starred:e.target.checked})}/> Chỉ phiếu đánh dấu</label>
        {choices.isError&&<p role="alert" className="work-hint">{choices.error.message} <button type="button" className="text-link" onClick={()=>void choices.refetch()}>Tải lại</button></p>}
        {used>0&&<button type="button" className="button secondary" onClick={()=>change({...filters,...Object.fromEntries(panelKeys.map(key=>[key,base[key]]))})}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={open?'Ẩn bộ lọc':'Hiện bộ lọc'} title={open?'Ẩn bộ lọc':'Hiện bộ lọc'} aria-expanded={open} aria-controls={panel} data-active={!open&&used>0||undefined}
        onClick={()=>setOpen(!open)}><ListToolbarIcon name={open?'chevronLeft':'chevronRight'}/></button>
      <section className="work-frame" aria-label="Danh sách phiếu trả">
        <WorkListNotices list={table} itemLabel="phiếu trả"/>
        {searching&&<div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={()=>change({invoiceCode:'',product:'',customer:'',note:''})}>Bỏ tìm nâng cao</button></div>}
        {list.isPending?<p className="work-state" role="status">Đang tải phiếu trả…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu trả">
            <WorkTable list={table} defs={defs} rows={items} selectable={admin} starred={filters.starred} onStarred={starred=>change({starred})} opened={id} onOpen={select} detail={()=>view} totalLabel="Tổng theo bộ lọc"
              totals={list.data.totals&&{returnValueVnd:money(list.data.totals.returnValueVnd),paidRefundVnd:money(list.data.totals.paidRefundVnd)}}/>
            {!items.length&&<div className="work-state"><p>Không có phiếu trả khớp bộ lọc.</p>
              {hidden&&<button type="button" className="button secondary" onClick={()=>change({...everything,code:filters.code})}>{filters.code?'Tìm trong tất cả phiếu trả':'Xem tất cả phiếu trả'}</button>}</div>}</div>
          <ListPagination label="Phân trang phiếu trả" itemLabel="phiếu trả" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={go} onPageSize={size=>{setPageSize(size as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>
  </div>;
}

const Info=({title,children}:{title:string;children:ReactNode})=><div><dt>{title}</dt><dd>{children}</dd></div>;
type Access=Record<'admin'|'canCreate'|'canPrint'|'canSell'|'canViewCustomers'|'canViewProducts'|'canViewInactive',boolean>;

function ReturnDocument({doc,...can}:{doc:ReturnDetail}&Access) {
  const [tab,setTab]=useState<'info'|'money'>('info');
  // Hoàn đủ rồi vẫn giữ khung hoàn tiền tới khi đóng phiếu, để thấy mã phiếu chi vừa ghi.
  const [refunding]=useState(doc.pendingRefund);
  return <>
    <div className="work-tabs invoice-tabs">
      <button type="button" aria-pressed={tab==='info'} onClick={()=>setTab('info')}>Thông tin</button>
      {can.admin&&<button type="button" aria-pressed={tab==='money'} onClick={()=>setTab('money')}>Hoàn tiền</button>}
    </div>
    {/* Ẩn chứ không bỏ, để ghi chú đang gõ còn nguyên khi xem tab khác. */}
    <div className="work-detail work-doc invoice-info" hidden={tab!=='info'}>
      <div className="work-detail-head"><h3><CustomerSourceLink id={doc.customerId} allowed={can.canViewCustomers} label={doc.customerName??'Khách lẻ'}/></h3>
        <span>{doc.code}</span><Status row={doc}/></div>
      <dl className="work-doc-facts">
        <Info title="Người tạo:">{doc.createdByName}</Info>
        <Info title="Người bán:">{doc.sellerName??'Chưa ghi nhận'}</Info>
        <Info title="Ngày trả:">{stamp.format(new Date(doc.completedAt))}</Info>
      </dl>
      <dl className="work-doc-facts">
        <Info title="Mã hóa đơn:">{doc.invoiceId?<Link className="text-link" to={'/orders/invoices?id='+doc.invoiceId}>{doc.invoiceCode}</Link>:'Không có hóa đơn gốc'}</Info>
        {doc.customerCode&&<Info title="Mã KH:">{doc.customerCode}</Info>}
        <Info title="Loại trả hàng:">{kindLabel(doc)}</Info>
        {doc.exchangeId&&<Info title="Hóa đơn đổi:">{doc.exchangeInvoiceId?<Link className="text-link" to={'/orders/invoices?id='+doc.exchangeInvoiceId}>{doc.exchangeInvoiceCode}</Link>:'Ngoài quyền xem'}</Info>}
        <Info title="Lý do:">{doc.reason}</Info>
      </dl>
      <SalesLines discounts lines={doc.lines} canViewProducts={can.canViewProducts} includeInactive={can.canViewInactive}/>
      <ReturnEnd key={doc.metadataVersion} doc={doc} {...can}/>
    </div>
    {tab==='money'&&<div className="work-detail return-money">
      {doc.payments.length?<div className="work-inset" tabIndex={0} role="region" aria-label="Phiếu chi hoàn tiền"><table className="work-table">
        <thead><tr><th scope="col">Mã phiếu chi</th><th scope="col">Thời gian</th><th scope="col">Phương thức</th><th scope="col" className="numeric">Tiền trả khách</th></tr></thead>
        <tbody>{doc.payments.map(p=><tr key={p.id}><td className="work-code">{p.code}</td><td className="work-code">{stamp.format(new Date(p.postedAt))}</td>
          <td>{paymentMethods[p.method]}</td><td className="numeric">{formatVnd(p.amountVnd)}</td></tr>)}</tbody></table></div>
        :<p className="work-hint">Chưa có phiếu chi hoàn tiền.</p>}
      {(refunding||doc.pendingRefund)&&(doc.exchangeId?<ExchangeRefundEditor key={doc.exchangeId} id={doc.exchangeId} amountVnd={doc.refundRemainingVnd}/>
        :doc.sourceKind==='DELIVERY'?<DeliveryRefund id={doc.id}/>:doc.hasPosting&&<SalesRefund id={doc.id}/>)}
    </div>}
  </>;
}

function ReturnEnd({doc,...can}:{doc:ReturnDetail}&Access) {
  const cache=useQueryClient(),navigate=useNavigate(),form=useId(),delivery=doc.sourceKind==='DELIVERY';
  const note=useDocumentNote({note:doc.note??'',canEditNote:can.admin},async text=>{
    const r=await api.PATCH('/api/v1/sales-documents/{kind}/{id}/metadata',{params:{path:{kind:delivery?'DELIVERY_RETURN':'POS_RETURN',id:doc.id}},
      body:{expectedVersion:doc.metadataVersion,note:text.trim()||null}});
    if(!r.data)throw new Error(r.error?.detail??'Không lưu được ghi chú.');
  },()=>void Promise.all(['sales-return','sales-returns'].map(key=>cache.invalidateQueries({queryKey:[key]}))));
  // Đơn giao lập lại ở Vận đơn vì phần đối soát COD nằm ở đó.
  const copy=useMutation({mutationFn:async()=>{
    const draft=await fetchCopyDraft('DELIVERY_RETURN',doc.id);
    if(draft.kind!=='RETURN')throw new Error('Không sao chép được phiếu trả.');
    return draft;
  },onSuccess:draft=>void navigate('/orders/shipments?id='+doc.shipmentId,{state:{returnDraft:draft}})});
  const gross=doc.lines.reduce((sum,l)=>sum+BigInt(l.unitPriceVnd)*BigInt(l.quantity),0n),off=gross-BigInt(doc.returnValueVnd);
  const copying=can.admin&&can.canCreate&&!!doc.invoiceId;
  return <>
    <div className="work-doc-summary">
      <form id={form} className="work-doc-note" onSubmit={e=>{e.preventDefault();note.submit();}}>
        {/* Máy chủ chỉ nhận ghi chú một dòng. */}
        <textarea aria-label="Ghi chú phiếu trả" placeholder={can.admin?'Ghi chú':'Chưa có ghi chú'} maxLength={500} readOnly={!can.admin} disabled={note.save.isPending} value={note.value}
          onChange={e=>note.setValue(e.target.value.replace(/\s*[\r\n\t]+\s*/gu,' '))}/>
        {note.save.error&&<p role="alert" className="status-error">{note.save.error.message}</p>}
      </form>
      <dl className="work-totals" aria-label="Tổng phiếu trả">
        <Info title={'Tổng tiền hàng ('+doc.lines.reduce((sum,l)=>sum+l.quantity,0).toLocaleString('vi-VN')+')'}>{formatVnd(String(gross))}</Info>
        {off>0n&&<Info title="Giảm giá khi mua">{formatVnd(String(off))}</Info>}
        <Info title="Tổng tiền hàng trả"><strong>{formatVnd(doc.returnValueVnd)}</strong></Info>
        {!!doc.exchangeCreditVnd&&<Info title="Trừ vào hóa đơn đổi">{formatVnd(doc.exchangeCreditVnd)}</Info>}
        {doc.paidRefundVnd!==null&&<Info title="Đã trả khách">{formatVnd(doc.paidRefundVnd)}</Info>}
        {doc.refundRemainingVnd!==undefined&&BigInt(doc.refundRemainingVnd)>0n&&<Info title="Còn cần trả khách">{formatVnd(doc.refundRemainingVnd)}</Info>}
      </dl>
    </div>
    {can.canPrint&&<PrintSnapshotLinks kind={delivery?'DELIVERY_SALES_RETURN':'SALES_RETURN'} id={doc.id} formats={['A4','K80']}/>}
    {copy.error&&<p role="alert">{copy.error.message}</p>}
    <div className="work-detail-actions work-doc-foot">
      {copying&&(!delivery?<Link className="button secondary" to={returnLink(can.canSell,{id:doc.invoiceId!,kind:'POS',copyId:doc.id})}><ListToolbarIcon name="copy"/> Sao chép</Link>
        :doc.shipmentId&&<button type="button" className="button secondary" disabled={copy.isPending} onClick={()=>copy.mutate()}><ListToolbarIcon name="copy"/> Sao chép</button>)}
      {can.admin&&<TableExport title={'Xuất phiếu trả '+doc.code} description="Xuất riêng phiếu trả này." prefix="TraHangBan" success="Đã tạo tệp trả hàng."
        request={format=>api.POST('/api/v1/sales-returns/export',{parseAs:'blob',body:{format,scope:'selected',ids:[doc.id],filters:{}}})}/>}
      <div className="work-doc-foot-end">
        {can.admin&&<button type="submit" form={form} className="button" title="Lưu ghi chú" disabled={!note.changed||note.save.isPending}><ListToolbarIcon name="save"/> {note.save.isPending?'Đang lưu…':'Lưu'}</button>}
      </div>
    </div>
  </>;
}
