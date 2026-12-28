import {CashCategories} from './CashCategories.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import { CashbookReconciliation } from './CashbookReconciliation.js';
import { useQuery } from '@tanstack/react-query';
import { useEffect,useId,useState } from 'react';
import { isDirectoryLink,vietnamMonth } from '../../shared/directory-defaults.js';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import './cashbook-directory.css';
import { Link,useSearchParams } from 'react-router';
import { api,type components } from '@mya/api-client';
import {CheckList} from '../../app/CheckList.js';
import {peopleOptions,useWorkList,WorkListColumns,WorkListNotices,WorkTable,type WorkColumnMap} from '../../app/WorkTable.js';
import { CashbookMovementForm, CashbookVoidForm } from './CashbookWorkflow.js';
import {CashbookAccounting} from './CashbookAccounting.js';
import { formatVnd } from './cashbook-request.js';

export const cashbookPath = '/cashbook';
const sourceNames: Record<string,string> = { CUSTOMER_DEBT_RECEIPT:'Thu nợ khách hàng',SUPPLIER_PAYMENT:'Trả nợ nhà cung cấp',SUPPLIER_REFUND:'Nhận tiền NCC hoàn', POS_INVOICE:'Hóa đơn POS',POS_RETURN:'Trả hàng POS',QUICK_RETURN:'Trả nhanh',PURCHASE_RECEIPT:'Phiếu nhập',MANUAL:'Lập tay',TRANSFER:'Chuyển quỹ',REVERSAL:'Đảo phiếu',DEPOSIT:'Cọc Phiếu đặt',DEPOSIT_REFUND:'Hoàn cọc Phiếu đặt',DELIVERY_SALES_REFUND:'Hoàn hàng giao',DELIVERY_INVOICE_PAYMENT:'Thu hóa đơn giao hàng',DELIVERY_INVOICE_REFUND:'Hoàn tiền hủy hóa đơn giao hàng',DELIVERY_COD:'Thu COD vận đơn',DELIVERY_COD_FEE:'Phí hãng đã trừ' };
const dateTime = new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const filters = {q:'',from:'',to:'',accountId:'',direction:'',status:'' as ''|'POSTED'|'CANCELLED',categories:[] as string[],creatorIds:[] as string[],note:'',starred:false,accounted:'' as ''|'true'|'false'};
const sizes = [20,50,100] as const;
type Voucher=components['schemas']['CashVoucher'];
// API trả độ lớn tiền chi; Sổ quỹ hiện tiền chi là số âm (CASH-D013).
const outflow=(vnd:string)=>String(-BigInt(vnd));
const fallback=['code','postedAt','accountName','categoryName','amountVnd'];
const statusOf=(row:Voucher)=>row.cancelled?{label:'Đã hủy',tone:'error'}:row.sourceKind==='REVERSAL'?{label:'Phiếu đảo'}:{label:'Đã ghi sổ',tone:'success'};
const defs:WorkColumnMap<Voucher>={
  code:{label:'Mã phiếu',kind:'code',cell:row=>row.code},
  postedAt:{label:'Thời gian',kind:'code',cell:row=>dateTime.format(new Date(row.postedAt))},
  accountName:{label:'Quỹ',kind:'text',cell:row=>row.accountName},
  categoryName:{label:'Loại thu chi',kind:'text',cell:row=>row.categoryName},
  counterparty:{label:'Người nộp/nhận',kind:'text',cell:row=>row.counterparty||'—'},
  accounted:{label:'Hạch toán KQKD',cell:row=>row.accounted?'Có':'Không'},
  sourceKind:{label:'Nguồn',cell:row=>sourceNames[row.sourceKind]??row.sourceKind},
  sourceCode:{label:'Mã chứng từ gốc',kind:'code',cell:row=>row.sourceCode??'—'},
  note:{label:'Diễn giải',kind:'text',cell:row=>row.note||'—'},
  creatorName:{label:'Người tạo',cell:row=>row.creatorName??'—'},
  cancelled:{label:'Trạng thái',cell:row=><span><span className="work-badge" data-tone={statusOf(row).tone}>{statusOf(row).label}</span></span>},
  amountVnd:{label:'Giá trị',kind:'numeric',cell:row=><span className="work-aside" data-income={BigInt(row.amountVnd)>0n||undefined}>{BigInt(row.amountVnd)>0n&&'+'}{formatVnd(row.amountVnd)}</span>},
};
function initialCashFilters(params:URLSearchParams):typeof filters {
  if(!isDirectoryLink(params)) return {...filters,...vietnamMonth(),status:'POSTED'};
  const state=params.get('state')??params.get('status');
  return {...filters,q:params.get('q')??'',from:params.get('from')??'',to:params.get('to')??'',accountId:params.get('accountId')??'',
    status:state==='POSTED'||state==='CANCELLED'?state:''};
}
export function CashbookDirectory() {
  const [params]=useSearchParams();
  const [query,setQuery] = useState(()=>initialCashFilters(params));
  const [awaitCashDefault,setAwaitCashDefault]=useState(()=>!isDirectoryLink(params));
  const categories=useQuery({queryKey:['cashbook','categories'],queryFn:async()=>{const r=await api.GET('/api/v1/cashbook/categories');if(!r.data)throw Error(r.error?.detail??'Không tải loại thu chi.');return r.data.items;}});
  const filterQuery={...(query.q&&{q:query.q}),...(query.from&&{from:query.from}),...(query.to&&{to:query.to}),...(query.accountId&&{accountId:query.accountId}),...(query.direction&&{direction:query.direction==='receipt'?'receipt' as const:'expense' as const}),...(query.status&&{status:query.status}),...(query.categories.length&&{categories:query.categories.join(',')}),...(query.creatorIds.length&&{creatorIds:query.creatorIds}),...(query.note&&{note:query.note}),...(query.starred&&{starred:true}),...(query.accounted&&{accounted:query.accounted==='true'})};
  const table=useWorkList({directory:'CASHBOOK',defs,fallback,scope:JSON.stringify(filterQuery),listKey:'cashbook'});
  const [page,setPage] = useState(1);
  const [size,setSize] = useState(20);
  const [id,select] = useState<string|undefined>(params.get('id')??undefined);
  const list = useQuery({queryKey:['cashbook','vouchers',query,page,size],placeholderData:(previous,last)=>{
    const before=last?.queryKey[2] as typeof filters|undefined;
    return before&&before.accountId===query.accountId&&before.from===query.from&&before.to===query.to?previous:undefined;
  },queryFn:async () => {
    const reply = await api.GET('/api/v1/cashbook/vouchers',{params:{query:{
      page,pageSize:size,...filterQuery,
    }}});
    if (!reply.data) throw new Error(reply.error?.detail ?? 'Không đọc được Sổ quỹ.');
    return reply.data;
  }});
  // Resolve the cash fund once from the server's real active-warehouse designation. A
  // deep link or explicit clear/selection must never be replaced by a late response.
  useEffect(()=>{
    if(!awaitCashDefault||!list.data||list.isFetching)return;
    const cash=list.data.defaultCashAccountId??(list.data.defaultCashAccountId===undefined?list.data.funds.find(f=>f.kind==='CASH'&&f.active)?.id:null);
    if(cash)setQuery(current=>({...current,accountId:cash}));
    setAwaitCashDefault(false);
  },[awaitCashDefault,list.data,list.isFetching]);
  const detail = useQuery({queryKey:['cashbook','detail',id],enabled:!!id,queryFn:async () => {
    const reply = await api.GET('/api/v1/cashbook/vouchers/{id}',{params:{path:{id:id!}}});
    if (!reply.data) throw new Error(reply.error?.detail ?? 'Không đọc được phiếu.');
    return reply.data;
  }});
  function change<Key extends keyof typeof filters>(key: Key,value: (typeof filters)[Key]) {
    if(key==='accountId')setAwaitCashDefault(false);
    setQuery(current=>({...current,[key]:value}));setPage(1);select(undefined);
  }
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=[query.from,query.to,query.accountId,query.direction,query.status,query.categories.length,query.creatorIds.length,query.note,query.starred,query.accounted].filter(Boolean).length;
  const items=list.data?.items??[];
  const totals=list.data?.totals;
  const day=(value:string)=>value.split('-').reverse().join('/');
  // Bộ lọc mở sẵn dễ làm người tìm mã tưởng phiếu không tồn tại, nên nói rõ đang tìm ở đâu.
  const narrowed=[list.data?.funds.find(f=>f.id===query.accountId)?.name,query.from&&'từ '+day(query.from),query.to&&'đến '+day(query.to),
    query.status&&(query.status==='POSTED'?'phiếu đã ghi sổ':'phiếu đã hủy')].filter(Boolean).join(', ');
  const voucher=detail.data;
  const view=<section className="work-detail" aria-label="Chi tiết phiếu">
    {detail.isPending && <p role="status">Đang tải chi tiết…</p>}
    {detail.error && <p role="alert">{detail.error.message}</p>}
    {voucher && <>
      <div className="work-detail-head"><h2>Phiếu {voucher.code}</h2>
        <span className="work-badge" data-tone={statusOf(voucher).tone}>{statusOf(voucher).label}</span></div>
      <p>{sourceNames[voucher.sourceKind]??voucher.sourceKind}{voucher.sourceCode&&': '+voucher.sourceCode}</p>
      <dl className="work-facts">
        <div><dt>Giá trị</dt><dd><strong>{formatVnd(voucher.amountVnd)}</strong></dd></div>
        <div><dt>Loại thu chi</dt><dd>{voucher.categoryName}</dd></div>
        <div><dt>Hạch toán KQKD</dt><dd>{voucher.accounted?'Có':'Không'}</dd></div>
        <div><dt>Quỹ</dt><dd>{voucher.accountName}</dd></div>
        <div><dt>Thời gian</dt><dd>{dateTime.format(new Date(voucher.postedAt))}</dd></div>
        {voucher.counterparty && <div><dt>Người nộp/nhận</dt><dd>{voucher.counterparty}</dd></div>}
        {voucher.note && <div><dt>Diễn giải</dt><dd>{voucher.note}</dd></div>}
      </dl>
      {voucher.canEditAccounting&&<CashbookAccounting key={voucher.id+':'+voucher.accountingVersion} id={voucher.id} accounted={voucher.accounted} version={voucher.accountingVersion}/>}
      {!voucher.hasAccountSnapshot && <p className="work-hint">Tên quỹ trên chứng từ cũ được đối chiếu theo danh mục hiện tại.</p>}
      {voucher.cancelled && <p>Đã hủy bằng một phiếu ngược lại; phiếu gốc được giữ.</p>}
      <PrintSnapshotLinks kind={BigInt(voucher.amountVnd)>0n?'CASH_RECEIPT':'CASH_PAYMENT'} id={voucher.id} />
      {!voucher.cancelled && ['MANUAL','TRANSFER','SUPPLIER_REFUND','CUSTOMER_DEBT_RECEIPT'].includes(voucher.sourceKind) && <CashbookVoidForm key={voucher.id} id={voucher.sourceKind==='TRANSFER'?voucher.sourceId:voucher.id} transfer={voucher.sourceKind==='TRANSFER'} />}
    </>}
  </section>;
  return <div className="work-page">
    <header className="work-bar"><h1>Sổ quỹ</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={()=>setOpen(!open)} />
      <WorkSearch label="Tìm mã phiếu" placeholder="Tìm theo mã phiếu" value={query.q} onChange={value=>change('q',value.slice(0,80))} onSearch={()=>{}} />
      <div className="work-bar-actions">
        <Link className="button secondary list-toolbar-icon-button" to="/settings/cashbook" aria-label="Thiết lập Sổ quỹ" title="Thiết lập Sổ quỹ"><ListToolbarIcon name="settings" /></Link>
        {list.data&&!awaitCashDefault&&<TableExport title="Xuất Sổ quỹ" description={table.ids.size?'Xuất '+table.ids.size+' phiếu đã chọn.':'Xuất toàn bộ kết quả lọc, tối đa 50.000 dòng.'} prefix="SoQuy" success="Đã tạo tệp Sổ quỹ." disabled={list.isFetching||list.isError||!list.data.total} request={format=>api.POST('/api/v1/cashbook/vouchers/export',{parseAs:'blob',body:table.ids.size?{scope:'selected',format,ids:[...table.ids],filters:filterQuery}:{scope:'filtered',format,filters:filterQuery}})}/>}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột Sổ quỹ"/>
      </div>
    </header>
    <div className="cash-tools">
      {list.data&&categories.data&&<><CashbookMovementForm categories={categories.data} funds={list.data.funds.filter(f=>f.active)}/><CashCategories items={categories.data}/></>}
      {categories.error&&<p role="alert">{categories.error.message}</p>}
      <CashbookReconciliation />
    </div>
    {id&&!list.isPending&&!items.some(row=>row.id===id)&&<div className="work-external">{view}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc sổ quỹ">
        <label className="field">Quỹ <select value={query.accountId} onChange={e=>change('accountId',e.target.value)}>
          <option value="">Tổng quỹ</option>{list.data?.funds.map(f=><option key={f.id} value={f.id}>{f.name}{!f.active?' (đã ngừng)':''}</option>)}
        </select></label>
        <label className="field">Từ ngày <input type="date" value={query.from} onChange={e=>change('from',e.target.value)}/></label>
        <label className="field">Đến ngày <input type="date" value={query.to} min={query.from||undefined} onChange={e=>change('to',e.target.value)}/></label>
        <label className="field">Hướng tiền <select value={query.direction} onChange={e=>change('direction',e.target.value)}>
          <option value="">Tất cả</option><option value="receipt">Thu</option><option value="expense">Chi</option>
        </select></label>
        <label className="field">Trạng thái <select value={query.status} onChange={e=>change('status',e.target.value as typeof query.status)}>
          <option value="">Tất cả</option><option value="POSTED">Đã ghi sổ</option><option value="CANCELLED">Đã hủy</option>
        </select></label>
        <label className="field">Hạch toán KQKD<select value={query.accounted} onChange={e=>change('accounted',e.target.value as typeof query.accounted)}><option value="">Tất cả</option><option value="true">Có</option><option value="false">Không</option></select></label>
        <CheckList label="Loại thu chi" options={(categories.data??[]).map(c=>({id:c.id,label:c.name+(c.active?'':' (ngừng)')}))} value={query.categories} onChange={value=>change('categories',value)}/>
        <CheckList label="Người tạo" options={peopleOptions(list.data?.creators)} value={query.creatorIds} onChange={value=>change('creatorIds',value)}/>
        <label className="field">Diễn giải<input value={query.note} maxLength={100} onChange={e=>change('note',e.target.value)}/></label>
        <label className="work-choice"><input type="checkbox" checked={query.starred} onChange={e=>change('starred',e.target.checked)}/> Chỉ phiếu đánh dấu</label>
        {(used>0||query.q)&&<button type="button" className="text-link" onClick={()=>{setAwaitCashDefault(false);setQuery(filters);setPage(1);select(undefined);}}>Xóa bộ lọc</button>}
        <p className="work-hint">Số dư là số theo sổ, không phải số dư xác minh tại ngân hàng.</p>
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu thu chi" aria-busy={list.isFetching}>
        {(list.isPending||awaitCashDefault&&!list.error)?<p className="work-state" role="status">Đang tải phiếu…</p>:
          list.error||!list.data?<WorkRetry onRetry={()=>void list.refetch()}>{list.error?.message??'Không đọc được Sổ quỹ.'}</WorkRetry>:<>
          <WorkListNotices list={table} itemLabel="phiếu"/>
          <dl className="work-strip" aria-label="Số theo quỹ và kỳ">
            <div><dt>Đầu kỳ</dt><dd>{formatVnd(totals!.openingVnd)}</dd></div>
            <div><dt>Thu ròng trong kỳ</dt><dd>{formatVnd(totals!.receivedVnd)}</dd></div>
            <div><dt>Chi ròng trong kỳ</dt><dd>{formatVnd(outflow(totals!.paidVnd))}</dd></div>
            <div data-main><dt>Cuối kỳ</dt><dd>{formatVnd(totals!.balanceVnd)}</dd></div></dl>
          {list.isPlaceholderData?<p className="work-state" role="status">Đang tải phiếu…</p>:<>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu thu chi">
            <WorkTable list={table} defs={defs} rows={items} selectable opened={id} onOpen={select} detail={()=>view}
              totalLabel={list.data.filteredTotals&&'Theo bộ lọc: thu '+formatVnd(list.data.filteredTotals.receivedVnd)+', chi '+formatVnd(outflow(list.data.filteredTotals.paidVnd))}
              totals={list.data.filteredTotals&&{amountVnd:formatVnd(list.data.filteredTotals.netVnd)}}/>
            {!items.length&&<div className="work-state"><p>Không có phiếu khớp bộ lọc.</p>
              {query.q&&used>0&&<><p>{narrowed?'Đang tìm trong: '+narrowed+'.':'Đang dùng thêm bộ lọc khác.'}</p>
                <button type="button" className="button secondary" onClick={()=>{setAwaitCashDefault(false);setQuery({...filters,q:query.q});setPage(1);select(undefined);}}>Tìm trong tất cả phiếu</button></>}</div>}</div>
          <ListPagination label="Phân trang sổ quỹ" itemLabel="phiếu" page={page} pageSize={size} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/size))} onPage={next=>{setPage(next);select(undefined);}} onPageSize={next=>{setSize(next);setPage(1);select(undefined);}} />
          </>}
        </>}
      </section>
    </div>
  </div>;
}
