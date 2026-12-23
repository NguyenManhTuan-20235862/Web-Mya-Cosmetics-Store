import {SellerSelect,SellerEdit} from '../orders/SellerSelect.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {DiscountControl,noDiscount,type DiscountRule} from '../orders/SalesDiscountControl.js';
import {BookingDelivery,type OriginShipping} from './BookingDelivery.js';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@mya/api-client';
import { BookingEditor } from './BookingEditor.js';
import { BookingDepositPanel } from './BookingDepositPanel.js';
import { BookingCustomerPicker, BookingCustomerSummary, type BookingSelection } from './BookingCustomer.js';
import { listProductCatalogPage } from '../products/product-catalog.js';

type Line = { id: string; sku: string; name: string; quantity: string;discount?:DiscountRule };
type Filters = { sellerId:string;q: string; status: (keyof typeof statuses)[]; from: string; to: string };
const defaultFilters: Filters = { sellerId:'',q: '', status: [], from: '', to: '' };
const statuses = { DRAFT: 'Phiếu tạm', OPEN: 'Phiếu đặt mở', CANCELLED: 'Đã hủy', COMPLETED: 'Đã lập hóa đơn' } as const;

export function BookingWorkspace({ accountId, canCreate, canCancel, canViewCustomers, canReadContact, canSnapshotPrint, canSettings }: {
  accountId: string; canCreate: boolean; canCancel: boolean; canViewCustomers: boolean; canReadContact: boolean; canSnapshotPrint?: boolean; canSettings?:boolean;
}) {
  const queryClient = useQueryClient();
  const cacheKey = ['bookings', accountId, canViewCustomers, canReadContact];
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [applied, setApplied] = useState<Filters>(defaultFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<'10' | '20' | '50' | '100'>('20');
  const [opened, setOpened] = useState<string | null>();
  const [editId, setEditId] = useState<string | null>(null);
  const [editorRevision, setEditorRevision] = useState(0);
  const [filterFailure, setFilterFailure] = useState('');
  const [selection, setSelection] = useState<BookingSelection>();
  const [search, setSearch] = useState('');
  const [targetSearch, setTargetSearch] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [sellerId,setSellerId]=useState('');
  const [note, setNote] = useState('');
  const [documentDiscount,setDocumentDiscount]=useState<DiscountRule>(noDiscount);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const list = useQuery({ queryKey: [...cacheKey, applied, page, pageSize], gcTime: 0, queryFn: async ({ signal }) => {
    const { q, status, from, to,sellerId } = applied;
    const query = { ...(sellerId&&{sellerId}),...(q && { q }), ...(status.length && { status }), ...(from && { from }), ...(to && { to }),
      ...(page !== 1 && { page }), ...(pageSize !== '20' && { pageSize }) };
    const { data, error } = await api.GET('/api/v1/bookings', { signal, params: { query } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu đặt.');
    return data;
  } });
  const picker = useQuery({
    queryKey: ['booking-picker', accountId, targetSearch], enabled: canCreate && targetSearch.length > 0,
    queryFn: ({ signal }) => listProductCatalogPage({ q: targetSearch, page: 1, pageSize: 20,
      businessStatus: 'active', directSale: 'yes' }, signal),
  });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: cacheKey }),
    queryClient.invalidateQueries({ queryKey: ['product-catalog'] }), queryClient.invalidateQueries({ queryKey: ['products'] })]);
  const put = useMutation({
    mutationFn: async (operation: { type: 'draft' } | { type: 'open' | 'cancel'; id: string }) => {
      const result = operation.type === 'draft'
        ? await api.POST('/api/v1/bookings', { body: {
          requestId, note,...(sellerId&&{sellerId}), lines: lines.map(line => ({ productId: line.id, quantity: Number(line.quantity),...(line.discount&&line.discount.value!=='0'&&{discount:line.discount}) })),
          ...(documentDiscount.value!=='0'&&{documentDiscount}),
          ...(selection && { customerId: selection.customer.id }),
          ...(selection?.shippingAddressId && { shippingAddressId: selection.shippingAddressId }),
        } })
        : operation.type === 'open'
          ? await api.POST('/api/v1/bookings/{id}/open', { params: { path: { id: operation.id } } })
          : await api.POST('/api/v1/bookings/{id}/cancel', { params: { path: { id: operation.id } }, body: { reason } });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được phiếu đặt.');
      return result.data;
    },
    onSuccess: async (data, operation) => {
      setMessage(data.code + ': ' + statuses[data.status]);
      if (operation.type === 'draft') {
        setSelection(undefined); setSellerId('');setLines([]); setDocumentDiscount(noDiscount);setNote(''); setRequestId(crypto.randomUUID());
        setOpened(data.id); setPage(1); setApplied(defaultFilters); setFilters(defaultFilters);
      }
      if (operation.type === 'cancel') { setCancelId(null); setReason(''); }
      await refresh();
    },
    onError: error => setFailure(error.message),
  });
  const submit = (operation: Parameters<typeof put.mutate>[0]) => {
    setFailure(''); setMessage(''); put.mutate(operation);
  };
  const canSave = lines.length > 0 && lines.every(line => /^\d+$/u.test(line.quantity) &&
    Number(line.quantity) > 0 && Number(line.quantity) <= 1_000_000);
  return (
    <div className="card booking-workspace">
      <h1>Phiếu đặt</h1>{canSettings&&<p><Link to="/settings/orders">Thiết lập Đơn hàng</Link></p>}
      <p>Phiếu đặt không giữ hay trừ tồn. Lập hoặc mở phiếu đặt không ghi nhận thanh toán.</p>
      {message && <p role="status">{message}</p>}
      {failure && <p role="alert">{failure}</p>}
      {canCreate && <section aria-labelledby="booking-new">
        <h2 id="booking-new">Lập phiếu tạm</h2>
        {canViewCustomers ? <BookingCustomerPicker key={requestId} accountId={accountId} canReadContact={canReadContact}
          selection={selection} onChange={setSelection} busy={put.isPending} /> : <p>Khách lẻ</p>}
        <form onSubmit={event => { event.preventDefault(); setTargetSearch(search.trim()); }} className="form-fields">
          <label className="field">Tìm theo SKU hoặc tên
            <input value={search} onChange={event => setSearch(event.target.value)} maxLength={100} />
          </label>
          <button type="submit" className="button secondary" disabled={!search.trim() || put.isPending}>Tìm hàng</button>
        </form>
        {targetSearch && picker.isPending && <p role="status">Đang tìm hàng…</p>}
        {targetSearch && picker.isError && <p role="alert">Không tải được hàng bán trực tiếp.</p>}
        {picker.data && <ul aria-label="Kết quả tìm hàng">
          {picker.data.items.flatMap(group => group.skus).map(product => <li key={product.id}>
            <button type="button" className="text-link" disabled={put.isPending || lines.some(line => line.id === product.id) || lines.length >= 100}
              onClick={() => setLines(previous => [...previous, { id: product.id, sku: product.sku, name: product.name, quantity: '1' }])}>
              Thêm {product.sku} · {product.name}
            </button>
          </li>)}
        </ul>}
        {picker.data?.totalSkus === 0 && <p>Không có SKU đang kinh doanh và bán trực tiếp.</p>}
        <form className="form-fields" onSubmit={event => { event.preventDefault(); if (canSave) submit({ type: 'draft' }); }}>
          {lines.map(line => <div className="actions" key={line.id}>
            <label className="field">Số lượng {line.sku} (đơn vị cơ bản)
              <input type="number" value={line.quantity} required min={1} max={1_000_000} disabled={put.isPending}
                onChange={event => setLines(previous => previous.map(current => current.id === line.id ? { ...current, quantity: event.target.value } : current))} />
            </label>
            <DiscountControl disabled={put.isPending} label={'Gi\u1ea3m gi\u00e1 d\u00f2ng '+line.sku} rule={line.discount??noDiscount} onChange={discount=>setLines(previous=>previous.map(row=>row.id===line.id?{...row,discount}:row))}/>
            <button type="button" className="button secondary" disabled={put.isPending} aria-label={'Bỏ ' + line.name}
              onClick={() => setLines(previous => previous.filter(current => current.id !== line.id))}>Bỏ</button>
          </div>)}
          <SellerSelect value={sellerId} change={setSellerId} disabled={put.isPending}/>
          <DiscountControl disabled={put.isPending} label="Giảm giá toàn phiếu" rule={documentDiscount} onChange={setDocumentDiscount}/>
          <label className="field">Ghi chú
            <textarea value={note} maxLength={500} disabled={put.isPending} onChange={event => setNote(event.target.value)} />
          </label>
          <button type="submit" className="button" disabled={!canSave || put.isPending}>Lưu phiếu tạm</button>
        </form>
      </section>}
      <section aria-labelledby="booking-list">
        <h2 id="booking-list">Danh sách phiếu đặt</h2>
        <form className="form-fields" onSubmit={event => {
          event.preventDefault();
          if (filters.from && filters.to && filters.from > filters.to) { setFilterFailure('Ngày đến phải từ ngày bắt đầu.'); return; }
          setFilterFailure(''); setOpened(null); setPage(1); setApplied({ ...filters, q: filters.q.trim() });
        }}>
          <label className="field">Tìm phiếu đặt
            <input value={filters.q} maxLength={100} placeholder="Mã phiếu, mã web hoặc hàng hóa"
              onChange={event => setFilters({ ...filters, q: event.target.value })} />
          </label>
          <div className="actions">
            <label className="field">Từ ngày<input type="date" value={filters.from}
              onChange={event => setFilters({ ...filters, from: event.target.value })} /></label>
            <label className="field">Đến ngày<input type="date" value={filters.to}
              onChange={event => setFilters({ ...filters, to: event.target.value })} /></label>
          </div>
          <SellerSelect filter value={filters.sellerId} change={sellerId=>setFilters({...filters,sellerId})}/>
          <fieldset><legend>Trạng thái</legend><div className="actions">
            {(Object.keys(statuses) as (keyof typeof statuses)[]).map(status => <label key={status}>
              <input type="checkbox" checked={filters.status.includes(status)} onChange={event => setFilters({
                ...filters, status: event.target.checked ? [...filters.status, status] : filters.status.filter(value => value !== status),
              })} /> {statuses[status]}
            </label>)}
          </div></fieldset>
          {filterFailure && <p role="alert">{filterFailure}</p>}
          <div className="actions"><button type="submit" className="button secondary">Lọc phiếu</button>
            <button type="button" className="button secondary" onClick={() => {
              setFilterFailure(''); setFilters(defaultFilters); setApplied(defaultFilters); setPage(1); setOpened(null);
            }}>Xóa bộ lọc</button></div>
        </form>
        {list.isPending && <p role="status">Đang tải phiếu đặt…</p>}
        {list.isError && <><p role="alert">{list.error.message}</p>
          <button type="button" className="button secondary" onClick={() => void list.refetch()}>Thử lại</button></>}
        {list.data?.items.length === 0 && <p>Chưa có phiếu đặt.</p>}
        {list.data?.items.map((booking, index) => {
          const expanded = opened === undefined ? index === 0 : opened === booking.id;
          return <article key={booking.id}>
          <h3>{booking.code} · {statuses[booking.status]}</h3>
          <button type="button" className="text-link" aria-expanded={expanded} onClick={() => setOpened(expanded ? null : booking.id)}>
            {expanded ? 'Thu gọn' : 'Xem chi tiết'} {booking.code}
          </button>
          {expanded && <>
          {booking.originOrderCode && <p>Mã đơn web: {booking.originOrderCode}</p>}
          {booking.creator && <p>Người tạo: {booking.creator}</p>}
          <SellerEdit key={booking.id+booking.sellerId} kind="booking" id={booking.id} current={booking} allowed={!!canSettings&&['DRAFT','OPEN'].includes(booking.status)}/>
          <BookingCustomerSummary customer={booking.customer} canViewCustomers={canViewCustomers} canReadContact={canReadContact} />
          {booking.note && <p>{booking.note}</p>}
          {canSnapshotPrint && booking.status!=='DRAFT' && <PrintSnapshotLinks kind="BOOKING" id={booking.id} revision={booking.version??undefined} />}
          <ul>{booking.lines.map(line => <li key={line.productId}>{line.sku} · {line.name} · {line.quantity} {line.unit} {line.netVnd!==undefined&&<> · {formatVnd(line.netVnd)}</>}</li>)}</ul>
          <div className="actions">
            {booking.canEdit && booking.version && editId !== booking.id && <button type="button" className="button secondary"
              onClick={() => { setCancelId(null); setEditId(booking.id); }} disabled={put.isPending}>Sửa phiếu</button>}
            {canCreate && booking.canOpen && editId !== booking.id &&
              <button type="button" className="button" disabled={put.isPending} onClick={() => submit({ type: 'open', id: booking.id })}>Mở phiếu đặt</button>}
            {canCancel && booking.canCancel && !booking.hasDeposit && cancelId !== booking.id && editId !== booking.id &&
              <button type="button" className="button secondary" disabled={put.isPending} onClick={() => { setCancelId(booking.id); setReason(''); }}>Hủy phiếu</button>}
          </div>
          {editId === booking.id && booking.canEdit && booking.version && <BookingEditor key={booking.id + ':' + editorRevision}
            reloading={list.isFetching} onReload={async () => {
              const result = await list.refetch();
              if (result.isSuccess) setEditorRevision(previous => previous + 1);
            }}
            booking={{ ...booking, version: booking.version }} onClose={() => { setEditId(null); void refresh(); }}
            onDone={async () => { setEditId(null); setMessage('Đã lưu ' + booking.code); await refresh(); }} />}
          {editId!==booking.id && (booking.canConvert||booking.canConvertDelivery) && <p>Giảm giá đã lưu: {formatVnd(String(booking.lines.reduce((total,line)=>total+BigInt(line.quantity)*BigInt(line.unitPriceVnd)-BigInt(line.netVnd??String(BigInt(line.quantity)*BigInt(line.unitPriceVnd))),0n)))}</p>}
          {editId !== booking.id && (booking.canConvert||booking.canConvertDelivery) && !!booking.version &&
            <BookingDepositPanel key={'deposit:'+booking.id + ':' + booking.version} id={booking.id} version={booking.version} code={booking.code} warehouses={list.data.cashWarehouses ?? []}
              disabled={put.isPending || cancelId === booking.id} allowCounter={!!booking.canConvert}
              gross={booking.lines.reduce((total, line) => total + BigInt(line.netVnd??String(BigInt(line.quantity) * BigInt(line.unitPriceVnd))), 0n)}
              onChanged={refresh}
              onSuccess={async code => { setFailure(''); setMessage('Đã ghi hóa đơn thử ' + code); await refresh(); }} />}
          {booking.canConvertDelivery&&booking.version&&editId!==booking.id&&<BookingDelivery key={'delivery:'+booking.id+':'+booking.version} booking={{...booking,version:booking.version,originShipping:(booking as typeof booking & {originShipping?:OriginShipping}).originShipping}} warehouses={list.data.cashWarehouses??[]} onSuccess={async code=>{setMessage(code);await refresh();}}/>}
          {cancelId === booking.id && <form className="form-fields" onSubmit={event => {
            event.preventDefault(); if (reason.trim()) submit({ type: 'cancel', id: booking.id });
          }}>
            <p>Hủy phiếu sẽ bỏ nhu cầu khách đặt, không đổi tồn kho hay số tiền.</p>
            <label className="field">Lý do hủy {booking.code}
              <textarea value={reason} required maxLength={500} onChange={event => setReason(event.target.value)} disabled={put.isPending} />
            </label>
            <button type="submit" className="button" disabled={!reason.trim() || put.isPending}>Xác nhận hủy</button>
            <button type="button" className="button secondary" disabled={put.isPending} onClick={() => setCancelId(null)}>Quay lại</button>
          </form>}
          </>}
        </article>; })}
        {list.data && <div className="actions" aria-label="Phân trang phiếu đặt">
          <button type="button" className="button secondary" disabled={page <= 1} onClick={() => { setPage(page - 1); setOpened(null); }}>Trang trước</button>
          <span>Trang {page}</span>
          <button type="button" className="button secondary" disabled={!list.data.hasNext || page >= 10000}
            onClick={() => { setPage(page + 1); setOpened(null); }}>Trang sau</button>
          <label className="field">Số phiếu mỗi trang
            <select value={pageSize} onChange={event => { setPageSize(event.target.value as typeof pageSize); setPage(1); setOpened(null); }}>
              {(['10', '20', '50', '100'] as const).map(size => <option key={size}>{size}</option>)}
            </select>
          </label>
        </div>}
      </section>
      <Link to="/products">Quay về Hàng hóa</Link>
    </div>
  );
}
