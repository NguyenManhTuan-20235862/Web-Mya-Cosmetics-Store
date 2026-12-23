import {CashCategories} from './CashCategories.js';
import {TableExport} from '../products/ProductCatalogExport.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import { CashbookReconciliation } from './CashbookReconciliation.js';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link,useSearchParams } from 'react-router';
import { api } from '@mya/api-client';
import { CashbookMovementForm, CashbookVoidForm } from './CashbookWorkflow.js';
import { formatVnd } from './cashbook-request.js';

export const cashbookPath = '/cashbook';
const sourceNames: Record<string,string> = { CUSTOMER_DEBT_RECEIPT:'Thu nợ khách hàng',SUPPLIER_PAYMENT:'Trả nợ nhà cung cấp',SUPPLIER_REFUND:'Nhận tiền NCC hoàn', POS_INVOICE:'Hóa đơn POS',POS_RETURN:'Trả hàng POS',PURCHASE_RECEIPT:'Phiếu nhập',MANUAL:'Lập tay',TRANSFER:'Chuyển quỹ',REVERSAL:'Đảo phiếu',DEPOSIT:'Cọc Phiếu đặt',DEPOSIT_REFUND:'Hoàn cọc Phiếu đặt',DELIVERY_SALES_REFUND:'Hoàn hàng giao',DELIVERY_INVOICE_PAYMENT:'Thu hóa đơn giao hàng',DELIVERY_INVOICE_REFUND:'Hoàn tiền hủy hóa đơn giao hàng',DELIVERY_COD:'Thu COD vận đơn',DELIVERY_COD_FEE:'Phí hãng đã trừ' };
const dateTime = new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const filters = {q:'',from:'',to:'',accountId:'',direction:'',categories:''};
const size = 20;
export function CashbookDirectory() {
  const [query,setQuery] = useState(filters);
  const [selected,setSelected]=useState<string[]>([]);
  const categories=useQuery({queryKey:['cashbook','categories'],queryFn:async()=>{const r=await api.GET('/api/v1/cashbook/categories');if(!r.data)throw Error(r.error?.detail??'Không tải loại thu chi.');return r.data.items;}});
  const filterQuery={...(query.q&&{q:query.q}),...(query.from&&{from:query.from}),...(query.to&&{to:query.to}),...(query.accountId&&{accountId:query.accountId}),...(query.direction&&{direction:query.direction==='receipt'?'receipt' as const:'expense' as const}),...(query.categories&&{categories:query.categories})};
  const [page,setPage] = useState(1);
  const [params]=useSearchParams();
  const [id,select] = useState<string|undefined>(params.get('id')??undefined);
  const list = useQuery({queryKey:['cashbook','vouchers',query,page],queryFn:async () => {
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
  return <main className="card" aria-labelledby="cashbook-title">
    <h1 id="cashbook-title">Sổ quỹ</h1>
    <Link to="/settings/cashbook">Thiết lập Sổ quỹ</Link>
    <CashbookReconciliation />
    <p>Đang dùng dữ liệu từ môi trường thử. Số dư là số theo sổ, không phải số dư xác minh tại ngân hàng.</p>
    <div className="form-fields">
      <label className="field">Tìm mã phiếu<input value={query.q} maxLength={80} onChange={e=>change('q',e.target.value)}/></label>
      <label className="field">Quỹ <select value={query.accountId} onChange={e=>change('accountId',e.target.value)}>
        <option value="">Tổng quỹ</option>{list.data?.funds.map(f=><option key={f.id} value={f.id}>{f.name}{!f.active?' (đã ngừng)':''}</option>)}
      </select></label>
      <label className="field">Từ ngày <input type="date" value={query.from} onChange={e=>change('from',e.target.value)}/></label>
      <label className="field">Đến ngày <input type="date" value={query.to} min={query.from||undefined} onChange={e=>change('to',e.target.value)}/></label>
      <label className="field">Hướng tiền <select value={query.direction} onChange={e=>change('direction',e.target.value)}>
        <option value="">Tất cả</option><option value="receipt">Thu</option><option value="expense">Chi</option>
      </select></label>
      <label className="field">Loại thu chi<select aria-label="Lọc loại thu chi" multiple value={query.categories?query.categories.split(','):[]} onChange={e=>change('categories',Array.from(e.target.selectedOptions,o=>o.value).join(','))}>{categories.data?.map(c=><option key={c.id} value={c.id}>{c.name}{!c.active?' (ngừng)':''}</option>)}</select></label>
      <button type="button" className="button secondary" onClick={()=>{setQuery(filters);setPage(1);select(undefined);setSelected([]);}}>Bỏ lọc</button>
    </div>
    {list.isPending && <p role="status">Đang tải phiếu…</p>}
    {list.error && <p role="alert">{list.error.message}</p>}
    {list.data && <>
      {categories.error&&<p role="alert">{categories.error.message}</p>}
      {categories.data&&<><CashCategories items={categories.data}/><CashbookMovementForm categories={categories.data} funds={list.data.funds.filter(f=>f.active)}/></>}
      <TableExport title="Xuất Sổ quỹ" description={selected.length?'Xuất '+selected.length+' phiếu đã chọn.':'Xuất toàn bộ kết quả lọc, tối đa 50.000 dòng.'} prefix="SoQuy" success="Đã tạo tệp Sổ quỹ." disabled={list.isFetching||list.isError||!list.data.total} request={format=>api.POST('/api/v1/cashbook/vouchers/export',{parseAs:'blob',body:selected.length?{scope:'selected',format,ids:selected}:{scope:'filtered',format,filters:filterQuery}})}/>
      {selected.length>0&&<button type="button" onClick={()=>setSelected([])}>Bỏ chọn ({selected.length})</button>}
      <h2>Số theo quỹ và kỳ</h2>
      <dl><dt>Đầu kỳ</dt><dd>{formatVnd(list.data.totals.openingVnd)}</dd>
        <dt>Thu ròng trong kỳ</dt><dd>{formatVnd(list.data.totals.receivedVnd)}</dd>
        <dt>Chi ròng trong kỳ</dt><dd>{formatVnd(list.data.totals.paidVnd)}</dd>
        <dt>Cuối kỳ</dt><dd>{formatVnd(list.data.totals.balanceVnd)}</dd></dl>
      <p>{list.data.total} phiếu khớp bộ lọc.</p>
      <div style={{overflowX:'auto'}}>
        <table><thead><tr><th scope="col">Chọn</th><th scope="col">Mã phiếu</th><th scope="col">Quỹ</th><th scope="col">Thời gian</th><th scope="col">Loại thu chi</th><th scope="col">Giá trị</th></tr></thead>
          <tbody>{list.data.items.map(row=><tr key={row.id}>
            <td><input type="checkbox" aria-label={'Chọn '+row.code} checked={selected.includes(row.id)} disabled={!selected.includes(row.id)&&selected.length>=5000} onChange={e=>setSelected(old=>e.target.checked?[...old,row.id]:old.filter(i=>i!==row.id))}/></td>
            <td><button type="button" className="button secondary" aria-expanded={id===row.id}
              onClick={()=>select(id===row.id?undefined:row.id)}>{row.code}</button></td>
            <td>{row.accountName}</td><td>{dateTime.format(new Date(row.postedAt))}</td><td>{row.categoryName}</td><td>{formatVnd(row.amountVnd)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <button type="button" className="button secondary" disabled={page<=1} onClick={()=>{setPage(page-1);select(undefined);}}>Trang trước</button>{' '}
      <button type="button" className="button secondary" disabled={page*size>=list.data.total} onClick={()=>{setPage(page+1);select(undefined);}}>Trang sau</button>
      <p>Trang {page}</p>
    </>}
    {id && <section aria-label="Chi tiết phiếu">
      {detail.isPending && <p role="status">Đang tải chi tiết…</p>}
      {detail.error && <p role="alert">{detail.error.message}</p>}
      {detail.data && <><h2>Phiếu {detail.data.code}</h2><PrintSnapshotLinks kind={BigInt(detail.data.amountVnd)>0n?'CASH_RECEIPT':'CASH_PAYMENT'} id={detail.data.id} />
        <p>{sourceNames[detail.data.sourceKind]??detail.data.sourceKind}: {detail.data.sourceCode??'Không có mã nguồn'}</p>
        <p>Loại thu chi: {detail.data.categoryName}</p>
        <p>{detail.data.accountName} · {formatVnd(detail.data.amountVnd)}</p>
        {!detail.data.hasAccountSnapshot && <p>Tên quỹ trên chứng từ cũ được đối chiếu theo danh mục hiện tại.</p>}
        {detail.data.counterparty && <p>Người nộp/nhận: {detail.data.counterparty}</p>}
        {detail.data.note && <p>Diễn giải: {detail.data.note}</p>}
        {detail.data.cancelled && <p>Đã hủy qua bút toán đảo.</p>}
        {!detail.data.cancelled && ['MANUAL','TRANSFER','SUPPLIER_REFUND','CUSTOMER_DEBT_RECEIPT'].includes(detail.data.sourceKind) && <CashbookVoidForm key={detail.data.id} id={detail.data.sourceKind==='TRANSFER'?detail.data.sourceId:detail.data.id} transfer={detail.data.sourceKind==='TRANSFER'} />}</>}
    </section>}
  </main>;
}
