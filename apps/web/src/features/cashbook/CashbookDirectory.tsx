import {CashCategories} from './CashCategories.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import { CashbookReconciliation } from './CashbookReconciliation.js';
import { keepPreviousData,useQuery } from '@tanstack/react-query';
import { Fragment,useId,useState } from 'react';
import {ListPagination} from '../../app/ListPagination.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkFilterButton,WorkRetry,WorkSearch} from '../../app/WorkSearch.js';
import './cashbook-directory.css';
import { Link,useSearchParams } from 'react-router';
import { api } from '@mya/api-client';
import { CashbookMovementForm, CashbookVoidForm } from './CashbookWorkflow.js';
import { formatVnd } from './cashbook-request.js';

export const cashbookPath = '/cashbook';
const sourceNames: Record<string,string> = { CUSTOMER_DEBT_RECEIPT:'Thu nợ khách hàng',SUPPLIER_PAYMENT:'Trả nợ nhà cung cấp',SUPPLIER_REFUND:'Nhận tiền NCC hoàn', POS_INVOICE:'Hóa đơn POS',POS_RETURN:'Trả hàng POS',PURCHASE_RECEIPT:'Phiếu nhập',MANUAL:'Lập tay',TRANSFER:'Chuyển quỹ',REVERSAL:'Đảo phiếu',DEPOSIT:'Cọc Phiếu đặt',DEPOSIT_REFUND:'Hoàn cọc Phiếu đặt',DELIVERY_SALES_REFUND:'Hoàn hàng giao',DELIVERY_INVOICE_PAYMENT:'Thu hóa đơn giao hàng',DELIVERY_INVOICE_REFUND:'Hoàn tiền hủy hóa đơn giao hàng',DELIVERY_COD:'Thu COD vận đơn',DELIVERY_COD_FEE:'Phí hãng đã trừ' };
const dateTime = new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const filters = {q:'',from:'',to:'',accountId:'',direction:'',categories:''};
const sizes = [20,50,100] as const;
export function CashbookDirectory() {
  const [query,setQuery] = useState(filters);
  const [selected,setSelected]=useState<string[]>([]);
  const categories=useQuery({queryKey:['cashbook','categories'],queryFn:async()=>{const r=await api.GET('/api/v1/cashbook/categories');if(!r.data)throw Error(r.error?.detail??'Không tải loại thu chi.');return r.data.items;}});
  const filterQuery={...(query.q&&{q:query.q}),...(query.from&&{from:query.from}),...(query.to&&{to:query.to}),...(query.accountId&&{accountId:query.accountId}),...(query.direction&&{direction:query.direction==='receipt'?'receipt' as const:'expense' as const}),...(query.categories&&{categories:query.categories})};
  const [page,setPage] = useState(1);
  const [size,setSize] = useState(20);
  const [params]=useSearchParams();
  const [id,select] = useState<string|undefined>(params.get('id')??undefined);
  const list = useQuery({queryKey:['cashbook','vouchers',query,page,size],placeholderData:keepPreviousData,queryFn:async () => {
    const reply = await api.GET('/api/v1/cashbook/vouchers',{params:{query:{
      page,pageSize:size,...(query.q && {q:query.q}),...(query.from && {from:query.from}),
      ...(query.to && {to:query.to}),...(query.accountId && {accountId:query.accountId}),
      ...(query.direction && {direction:query.direction === 'receipt' ? 'receipt' : 'expense'}),...(query.categories&&{categories:query.categories}),
    }}});
    if (!reply.data) throw new Error(reply.error?.detail ?? 'Không đọc được Sổ quỹ.');
    return reply.data;
  }});
  const detail = useQuery({queryKey:['cashbook','detail',id],enabled:!!id,queryFn:async () => {
    const reply = await api.GET('/api/v1/cashbook/vouchers/{id}',{params:{path:{id:id!}}});
    if (!reply.data) throw new Error(reply.error?.detail ?? 'Không đọc được phiếu.');
    return reply.data;
  }});
  function change(key: keyof typeof filters,value: string) {
    setQuery({...query,[key]:value});setPage(1);select(undefined);setSelected([]);
  }
  const panel=useId();
  const [open,setOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const used=[query.from,query.to,query.accountId,query.direction,query.categories].filter(Boolean).length;
  const items=list.data?.items??[];
  const totals=list.data?.totals;
  const voucher=detail.data;
  const view=<section className="work-detail" aria-label="Chi tiết phiếu">
    {detail.isPending && <p role="status">Đang tải chi tiết…</p>}
    {detail.error && <p role="alert">{detail.error.message}</p>}
    {voucher && <>
      <div className="work-detail-head"><h2>Phiếu {voucher.code}</h2>
        <span className="work-badge" data-tone={voucher.cancelled?'error':'success'}>{voucher.cancelled?'Đã hủy':'Đã ghi sổ'}</span></div>
      <p>{sourceNames[voucher.sourceKind]??voucher.sourceKind}: {voucher.sourceCode??'Không có mã nguồn'}</p>
      <dl className="work-facts">
        <div><dt>Giá trị</dt><dd><strong>{formatVnd(voucher.amountVnd)}</strong></dd></div>
        <div><dt>Loại thu chi</dt><dd>{voucher.categoryName}</dd></div>
        <div><dt>Quỹ</dt><dd>{voucher.accountName}</dd></div>
        <div><dt>Thời gian</dt><dd>{dateTime.format(new Date(voucher.postedAt))}</dd></div>
        {voucher.counterparty && <div><dt>Người nộp/nhận</dt><dd>{voucher.counterparty}</dd></div>}
        {voucher.note && <div><dt>Diễn giải</dt><dd>{voucher.note}</dd></div>}
      </dl>
      {!voucher.hasAccountSnapshot && <p className="work-hint">Tên quỹ trên chứng từ cũ được đối chiếu theo danh mục hiện tại.</p>}
      {voucher.cancelled && <p>Đã hủy qua bút toán đảo.</p>}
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
        {list.data&&<TableExport title="Xuất Sổ quỹ" description={selected.length?'Xuất '+selected.length+' phiếu đã chọn.':'Xuất toàn bộ kết quả lọc, tối đa 50.000 dòng.'} prefix="SoQuy" success="Đã tạo tệp Sổ quỹ." disabled={list.isFetching||list.isError||!list.data.total} request={format=>api.POST('/api/v1/cashbook/vouchers/export',{parseAs:'blob',body:selected.length?{scope:'selected',format,ids:selected}:{scope:'filtered',format,filters:filterQuery}})}/>}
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
        <label className="field">Loại thu chi<select aria-label="Lọc loại thu chi" multiple value={query.categories?query.categories.split(','):[]} onChange={e=>change('categories',Array.from(e.target.selectedOptions,o=>o.value).join(','))}>{categories.data?.map(c=><option key={c.id} value={c.id}>{c.name}{!c.active?' (ngừng)':''}</option>)}</select></label>
        {(used>0||query.q)&&<button type="button" className="text-link" onClick={()=>{setQuery(filters);setPage(1);select(undefined);setSelected([]);}}>Bỏ lọc</button>}
        <p className="work-hint">Đang dùng dữ liệu từ môi trường thử. Số dư là số theo sổ, không phải số dư xác minh tại ngân hàng.</p>
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu thu chi" aria-busy={list.isFetching}>
        {list.isPending?<p className="work-state" role="status">Đang tải phiếu…</p>:
          list.error||!list.data?<WorkRetry onRetry={()=>void list.refetch()}>{list.error?.message??'Không đọc được Sổ quỹ.'}</WorkRetry>:<>
          {selected.length>0&&<div className="work-notice" data-tone="selected"><span>Đã chọn {selected.length} phiếu</span>
            <button type="button" className="button secondary" onClick={()=>setSelected([])}>Bỏ chọn ({selected.length})</button></div>}
          <dl className="work-strip" aria-label="Số theo quỹ và kỳ">
            <div><dt>Đầu kỳ</dt><dd>{formatVnd(totals!.openingVnd)}</dd></div>
            <div><dt>Thu ròng trong kỳ</dt><dd>{formatVnd(totals!.receivedVnd)}</dd></div>
            <div><dt>Chi ròng trong kỳ</dt><dd>{formatVnd(totals!.paidVnd)}</dd></div>
            <div data-main><dt>Cuối kỳ</dt><dd>{formatVnd(totals!.balanceVnd)}</dd></div></dl>
          <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu thu chi"><table className="work-table">
            <thead><tr><th scope="col" className="work-check"><span className="sr-only">Chọn</span></th><th scope="col">Mã phiếu</th><th scope="col">Thời gian</th><th scope="col">Quỹ</th><th scope="col">Loại thu chi</th><th scope="col" className="numeric">Giá trị</th></tr></thead>
            <tbody>{items.map(row=><Fragment key={row.id}><tr data-open={id===row.id||undefined}>
              <td className="work-check"><input type="checkbox" aria-label={'Chọn '+row.code} checked={selected.includes(row.id)} disabled={!selected.includes(row.id)&&selected.length>=5000} onChange={e=>setSelected(old=>e.target.checked?[...old,row.id]:old.filter(i=>i!==row.id))}/></td>
              <td className="work-code"><button type="button" className="work-row-button" aria-expanded={id===row.id}
                onClick={()=>select(id===row.id?undefined:row.id)}>{row.code}</button></td>
              <td className="work-code">{dateTime.format(new Date(row.postedAt))}</td><td className="work-text">{row.accountName}</td><td className="work-text">{row.categoryName}</td>
              <td className="numeric">{formatVnd(row.amountVnd)}</td>
            </tr>{id===row.id&&<tr><td colSpan={6} className="work-detail-cell">{view}</td></tr>}</Fragment>)}</tbody></table>
            {!items.length&&<p className="work-state">Không có phiếu khớp bộ lọc.</p>}</div>
          <ListPagination label="Phân trang sổ quỹ" itemLabel="phiếu" page={page} pageSize={size} pageSizes={sizes} total={list.data.total}
            pageCount={Math.max(1,Math.ceil(list.data.total/size))} onPage={next=>{setPage(next);select(undefined);}} onPageSize={next=>{setSize(next);setPage(1);select(undefined);}} />
        </>}
      </section>
    </div>
  </div>;
}
