import {ExchangeReturnEditor,QuickReturnEditor,ExchangeRefundEditor} from './ExchangeReturnEditor.js';
import '../receiving/receipt-entry.css';
import './return-entry.css';
import {SellerSelect} from './SellerSelect.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {useEffect,useId,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router';
import {useMutation,useQuery} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {SalesRefund} from './SalesRefund.js';
import {SalesReturnSource,type ReturnCopy,type ExchangeSeed} from './SalesReturnSource.js';
import {fetchCopyDraft} from './copy-draft.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListPagination} from '../../app/ListPagination.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import {SalesLines} from './SalesLines.js';
import {CheckList} from '../../app/CheckList.js';
import {peopleOptions,useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {documentStatuses,documentTones,sourceKinds,type SourceKind} from './sales-labels.js';

export const salesReturnsPath='/orders/sales-returns';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const money=(value:string|null)=>value===null?'Chưa đối chiếu':formatVnd(value);
const fields=[['invoiceCode','Mã hóa đơn'],['product','Mã / tên hàng'],
  ['customer','Mã / tên khách'],['from','Từ ngày'],['to','Đến ngày']] as const;
function initial() {
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).toISOString().slice(0,10);
  return {sellerId:'',code:'',invoiceCode:'',product:'',customer:'',from:today.slice(0,7)+'-01',to:end,note:'',sourceKind:'' as SourceKind|'',starred:false,pendingRefund:false,creatorIds:[] as string[]};
}
const sizes=[10,20,50,100] as const;
const tasks={return:'Lập phiếu trả',exchange:'Đổi hàng',quick:'Trả nhanh'} as const;
type Task=keyof typeof tasks;
type Return=components['schemas']['SalesReturnHead'];
const fallback=['code','invoiceCode','completedAt','customerName','sellerName','returnValueVnd','paidRefundVnd'];
const defs:WorkColumnMap<Return>={
  code:{label:'Mã phiếu trả',kind:'code',cell:x=>x.code},
  invoiceCode:{label:'Hóa đơn',kind:'code',cell:x=>x.invoiceCode||'—'},
  completedAt:{label:'Ngày trả',kind:'code',cell:x=>stamp.format(new Date(x.completedAt))},
  customerCode:{label:'Mã khách',kind:'code',cell:x=>x.customerCode??'—'},
  customerName:{label:'Khách hàng',kind:'text',cell:x=>x.customerName??'Không có hồ sơ'},
  sellerName:{label:'Người bán',kind:'text',cell:x=>x.sellerName??'Chưa ghi nhận'},
  createdByName:{label:'Người tạo',kind:'text',cell:x=>x.createdByName},
  sourceKind:{label:'Nguồn bán',cell:x=>x.returnKind==='QUICK_RETURN'?'Trả nhanh':sourceKinds[x.sourceKind]},
  returnValueVnd:{label:'Giá trị trả',kind:'numeric',cell:x=>money(x.returnValueVnd)},
  paidRefundVnd:{label:'Đã hoàn',kind:'numeric',cell:x=>money(x.paidRefundVnd)},
  note:{label:'Ghi chú',kind:'text',cell:x=>x.note||'—'},
  status:{label:'Trạng thái',cell:x=><span className="work-badge" data-tone={x.pendingRefund?'warning':documentTones[x.status]}>{x.pendingRefund?"Chờ Admin hoàn tiền":documentStatuses[x.status]}</span>},
};
export function SalesReturns({admin=true,canCreate=true,canPrint=true}:{admin?:boolean;canCreate?:boolean;canPrint?:boolean}) {
  const [params]=useSearchParams();
  // Mở từ nút Trả hàng của hóa đơn thì vào thẳng form với hóa đơn đó.
  const startCode=canCreate?params.get('invoice')?.slice(0,100):undefined;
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
  const {from,to,sellerId,note,sourceKind,starred,pendingRefund,creatorIds,...terms}=filters;
  const query={...terms,...(sellerId&&{sellerId}),...(from&&{from}),...(to&&{to}),...(note&&{note}),...(sourceKind&&{sourceKind}),...(starred&&{starred}),...(pendingRefund&&{pendingRefund}),...(creatorIds.length&&{creatorIds})};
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
  const navigate=useNavigate();
  const [copied,setCopied]=useState<ReturnCopy>();
  const [exchangeSeed,setExchangeSeed]=useState<ExchangeSeed|null>(null);
  const [returnEditorVersion,bumpReturnEditor]=useState(0);
  // Ba form giữ nguyên nội dung khi quay về danh sách; đóng form thì trả focus về nút đã mở.
  const [task,setTask]=useState<Task|null>(startCode?'return':null);
  const lastTask=useRef<Task|null>(null),startExchange=useRef<()=>void>(null);
  const buttons=useId();
  useEffect(()=>{if(task)lastTask.current=task;else if(lastTask.current)document.getElementById(buttons+lastTask.current)?.focus();},[task,buttons]);
  const copy=useMutation({mutationFn:async(doc:NonNullable<typeof detail.data>)=>{
    const draft=await fetchCopyDraft(doc.sourceKind==='POS'?'POS_RETURN':'DELIVERY_RETURN',doc.id);
    if(draft.kind!=='RETURN')throw new Error('Không sao chép được phiếu trả.');
    return draft;
  },onSuccess:(draft,doc)=>{
    if(doc.sourceKind==='POS'){setCopied({invoiceCode:doc.invoiceCode,draft});setTask('return');}
    else void navigate('/orders/shipments?id='+doc.shipmentId,{state:{returnDraft:draft}});
  }});
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const base=initial();
  const used=(Object.keys(base) as (keyof typeof base)[]).filter(key=>key!=='code'&&String(filters[key])!==''&&String(filters[key])!==String(base[key])).length;
  const items=list.data&&!list.error?list.data.items:[];
  function apply(){setFilters(draft);go(1);}
  const view=<section className="work-detail" aria-label="Chi tiết phiếu trả">
    {detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
    {detail.error&&<WorkRetry onRetry={()=>void detail.refetch()}>{detail.error.message}</WorkRetry>}
    {detail.data&&!detail.error&&<>
      <div className="work-detail-head"><h2>Phiếu trả {detail.data.code}</h2><span className="work-badge" data-tone={detail.data.pendingRefund?'warning':'success'}>{detail.data.pendingRefund?'Chờ Admin hoàn tiền':'Đã nhận hàng'}</span></div>
      <div className="work-tabs">
        <button type="button" aria-pressed={tab==='info'} onClick={()=>setTab('info')}>Thông tin</button>
        {admin&&<button type="button" aria-pressed={tab==='money'} onClick={()=>setTab('money')}>Hoàn tiền</button>}
      </div>
      {tab==='money'&&(detail.data.exchangeId?detail.data.pendingRefund&&<ExchangeRefundEditor key={detail.data.exchangeId} id={detail.data.exchangeId} amountVnd={detail.data.refundRemainingVnd}/>:detail.data.sourceKind==='POS'?detail.data.hasPosting&&<SalesRefund key={id} id={detail.data.id} />
        :<p>Hoàn tiền đơn giao hàng làm ở {detail.data.shipmentId?<Link className="text-link" to={'/orders/shipments?id='+detail.data.shipmentId}>vận đơn của phiếu này</Link>:'màn Vận đơn'}.</p>)}
      {tab==='info'?<>
        <dl className="work-facts">
          <div><dt>Hóa đơn</dt><dd>{detail.data.invoiceCode||'Không có hóa đơn gốc'}</dd></div>
          <div><dt>Ngày trả</dt><dd>{stamp.format(new Date(detail.data.completedAt))}</dd></div>
          <div><dt>Nguồn bán</dt><dd>{detail.data.returnKind==='QUICK_RETURN'?'Trả nhanh':sourceKinds[detail.data.sourceKind]}</dd></div>
          <div><dt>Người bán</dt><dd>{detail.data.sellerName??'Chưa ghi nhận'}</dd></div>
          <div><dt>Lý do</dt><dd>{detail.data.reason}</dd></div>{detail.data.exchangeId&&<><div><dt>Hóa đơn đổi</dt><dd>{detail.data.exchangeInvoiceId?<Link to={'/orders/invoices?id='+detail.data.exchangeInvoiceId}>{detail.data.exchangeInvoiceCode}</Link>:'Theo phạm vi quyền'}</dd></div><div><dt>Bù hàng đổi</dt><dd>{formatVnd(detail.data.exchangeCreditVnd??'0')}</dd></div></>}
        </dl>
        <SalesLines lines={detail.data.lines}/>
        {canPrint&&<PrintSnapshotLinks kind={detail.data.sourceKind==='POS'?'SALES_RETURN':'DELIVERY_SALES_RETURN'} id={detail.data.id} formats={['A4','K80']} />}
        {copy.error&&<p role="alert">{copy.error.message}</p>}
        {admin&&detail.data.returnKind!=='QUICK_RETURN'&&(detail.data.sourceKind==='POS'||detail.data.shipmentId)&&<div className="work-detail-actions"><button type="button" className="button secondary" disabled={copy.isPending}
          onClick={()=>copy.mutate(detail.data)}><ListToolbarIcon name="copy"/> Sao chép phiếu trả</button></div>}
      </>:detail.data.payments.length?<div className="work-inset" tabIndex={0} role="region" aria-label="Phiếu chi hoàn tiền"><table className="work-table">
        <thead><tr><th scope="col">Phiếu chi</th><th scope="col">Thời gian</th><th scope="col">Hình thức</th><th scope="col" className="numeric">Số tiền</th></tr></thead>
        <tbody>{detail.data.payments.map(p=><tr key={p.id}><td className="work-code">{p.code}</td><td className="work-code">{stamp.format(new Date(p.postedAt))}</td>
          <td>{p.method==='CASH'?'Tiền mặt':'Chuyển khoản'}</td><td className="numeric">{formatVnd(p.amountVnd)}</td></tr>)}</tbody></table></div>:
        <p className="work-hint">Chưa có phiếu chi hoàn tiền.</p>}
    </>}
  </section>;
  const editors=canCreate&&<>
    <SalesReturnSource key={(copied?.draft.sourceId??'new')+returnEditorVersion} copied={copied} startCode={startCode} active={task==='return'} onExchangeDraft={setExchangeSeed}/>
    <ExchangeReturnEditor admin={admin} canPrint={canPrint} seed={task==='return'?exchangeSeed:null} active={task==='exchange'} begin={startExchange} onOpen={()=>setTask('exchange')}
      onCompleted={()=>{setCopied(undefined);setExchangeSeed(null);bumpReturnEditor(v=>v+1);}}/>
    {admin&&<QuickReturnEditor canPrint={canPrint} active={task==='quick'}/>}
  </>;
  return <div className={task?'work-page receipt-entry return-entry':'work-page'}>
    {task?<header className="work-bar">
      <button type="button" className="button secondary list-toolbar-icon-button" aria-label="Quay lại" title="Quay lại danh sách trả hàng" onClick={()=>setTask(null)}><ListToolbarIcon name="back"/></button>
      <h1>{tasks[task]}</h1>
      {task==='return'&&<div className="work-bar-actions"><button type="button" className="button secondary" onClick={()=>startExchange.current?.()}>Đổi hàng (F7)</button></div>}
    </header>:<header className="work-bar"><h1>Trả hàng bán</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)}/>
      <WorkSearch label="Mã phiếu trả" placeholder="Tìm theo mã phiếu trả" value={draft.code} onChange={code=>setDraft({...draft,code})} onSearch={apply}/>
      <div className="work-bar-actions">
        {admin&&<TableExport title="Xuất danh sách trả hàng bán" prefix="TraHangBan" success="Đã tạo tệp trả hàng bán." disabled={list.isPending||list.isError||!list.data?.total}
          description={table.ids.size?'Xuất '+table.ids.size+' phiếu trả đã chọn.':'Xuất tất cả phiếu trả theo bộ lọc, tối đa 50.000 dòng.'}
          request={format=>api.POST('/api/v1/sales-returns/export',{parseAs:'blob',body:table.ids.size
            ?{format,scope:'selected',ids:[...table.ids],filters:query}:{format,scope:'filtered',filters:query}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột trả hàng bán"/>
        <Link className="button secondary work-wide-only" to="/orders/invoices">Hóa đơn</Link>
        {canCreate&&<>{admin&&<button type="button" className="button secondary" id={buttons+'quick'} onClick={()=>setTask('quick')}>Trả nhanh</button>}
          <button type="button" className="button secondary" id={buttons+'exchange'} onClick={()=>startExchange.current?.()}>Đổi hàng (F7)</button>
          <button type="button" className="button" id={buttons+'return'} onClick={()=>setTask('return')}><ListToolbarIcon name="plus"/> Lập phiếu trả</button></>}</div>
    </header>}
    {editors}
    {!task&&id&&!list.isPending&&!items.some(x=>x.id===id)&&<div className="work-external">{view}</div>}
    {!task&&<div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc phiếu trả">
        <form className="work-form" onSubmit={e=>{e.preventDefault();apply();}}>
          {fields.map(([key,label])=><label className="field" key={key}>{label}<input type={key==='from'||key==='to'?'date':'text'}
            maxLength={100} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
          <SellerSelect filter value={draft.sellerId} change={sellerId=>setDraft({...draft,sellerId})}/>
          <label className="field">Ghi chú<input value={draft.note} maxLength={100} onChange={e=>setDraft({...draft,note:e.target.value})}/></label>
          <label className="field">Nguồn bán<select value={draft.sourceKind} onChange={e=>setDraft({...draft,sourceKind:e.target.value as SourceKind|''})}>
            <option value="">Tất cả</option>{Object.entries(sourceKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          {admin&&<label className="work-choice"><input type="checkbox" checked={draft.pendingRefund} onChange={e=>setDraft({...draft,pendingRefund:e.target.checked})}/> Chờ Admin hoàn tiền</label>}
          <CheckList label="Người tạo" options={peopleOptions(choices.data?.creators)} value={draft.creatorIds} onChange={creatorIds=>setDraft({...draft,creatorIds})}/>
          <label className="work-choice"><input type="checkbox" checked={draft.starred} onChange={e=>setDraft({...draft,starred:e.target.checked})}/> Chỉ phiếu đánh dấu</label>
          {choices.isError&&<p role="alert">{choices.error.message}</p>}
          <div className="work-filter-actions"><button className="button secondary" type="submit">Lọc phiếu</button>
            <button className="button secondary" type="button" onClick={()=>{const v={...initial(),from:'',to:''};setDraft(v);setFilters(v);go(1);}}>Xóa bộ lọc</button></div>
        </form>
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu trả">
        <WorkListNotices list={table} itemLabel="phiếu trả"/>
        {list.isPending?<p className="work-state" role="status">Đang tải phiếu trả…</p>:
          list.error?<WorkRetry onRetry={()=>void list.refetch()}>{list.error.message}</WorkRetry>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu trả">
            <WorkTable list={table} defs={defs} rows={items} selectable={admin} opened={id} onOpen={next=>{select(next);setTab('info');copy.reset();}} detail={()=>view} totalLabel="Tổng theo bộ lọc, không kể phiếu hủy"
              totals={list.data.totals&&{returnValueVnd:money(list.data.totals.returnValueVnd),paidRefundVnd:money(list.data.totals.paidRefundVnd)}}/>
            {!items.length&&<p className="work-state">Không có phiếu trả khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang phiếu trả" itemLabel="phiếu trả" page={page} pageSize={pageSize} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/pageSize))} onPage={go} onPageSize={size=>{setPageSize(size as typeof pageSize);go(1);}}/>
        </>}
      </section>
    </div>}
  </div>;
}
