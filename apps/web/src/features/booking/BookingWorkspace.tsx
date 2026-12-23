import {SellerSelect,SellerEdit} from '../orders/SellerSelect.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {DiscountControl,noDiscount,type DiscountRule} from '../orders/SalesDiscountControl.js';
import {BookingDelivery} from './BookingDelivery.js';
import { Fragment, useId, useState } from 'react';
import { SalesLines } from '../orders/SalesLines.js';
import { ListStepper } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api, type components } from '@mya/api-client';
import { BookingEditor } from './BookingEditor.js';
import { BookingDepositPanel } from './BookingDepositPanel.js';
import { BookingCustomerPicker, BookingCustomerSummary, type BookingSelection } from './BookingCustomer.js';
import { listProductCatalogPage } from '../products/product-catalog.js';

type Booking = components['schemas']['BookingListItem'];
type Line = { id: string; sku: string; name: string; quantity: string;discount?:DiscountRule };
type Filters = { sellerId:string;q: string; status: (keyof typeof statuses)[]; from: string; to: string };
const defaultFilters: Filters = { sellerId:'',q: '', status: [], from: '', to: '' };
const statuses = { DRAFT: 'Phiếu tạm', OPEN: 'Phiếu đặt mở', CANCELLED: 'Đã hủy', COMPLETED: 'Đã lập hóa đơn' } as const;
const tones = { DRAFT: undefined, OPEN: 'info', CANCELLED: 'error', COMPLETED: 'success' } as const;
const pageSizes = ['10', '20', '50', '100'] as const;
const stamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const when = (value: string) => value ? stamp.format(new Date(value)) : '—';

function amounts(booking: Booking) {
  const gross = booking.lines.reduce((sum, line) => sum + BigInt(line.quantity) * BigInt(line.unitPriceVnd), 0n);
  const net = booking.lines.reduce((sum, line) => sum + BigInt(line.netVnd ?? String(BigInt(line.quantity) * BigInt(line.unitPriceVnd))), 0n);
  return { gross, net };
}

export function BookingWorkspace({ accountId, canCreate, canCancel, canViewCustomers, canReadContact, canSnapshotPrint, canSettings }: {
  accountId: string; canCreate: boolean; canCancel: boolean; canViewCustomers: boolean; canReadContact: boolean; canSnapshotPrint?: boolean; canSettings?:boolean;
}) {
  const queryClient = useQueryClient();
  const cacheKey = ['bookings', accountId, canViewCustomers, canReadContact];
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [applied, setApplied] = useState<Filters>(defaultFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<'10' | '20' | '50' | '100'>('20');
  const panel = useId();
  const [showFilters, setShowFilters] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const [creating, setCreating] = useState(false);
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
        setCreating(false); setOpened(data.id); setPage(1); setApplied(defaultFilters); setFilters(defaultFilters);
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
  function applyFilters(next: Filters) {
    if (next.from && next.to && next.from > next.to) { setFilterFailure('Ngày đến phải từ ngày bắt đầu.'); return; }
    setFilterFailure(''); setOpened(null); setPage(1); setApplied({ ...next, q: next.q.trim() });
  }
  const usedFilters = [applied.sellerId, applied.from, applied.to, applied.status.length].filter(Boolean).length;
  const notices = <>
    {message && <p className="work-notice" data-tone="success" role="status">{message}</p>}
    {failure && <p className="work-notice" data-tone="error" role="alert">{failure}</p>}
  </>;

  if (canCreate && creating) return <div className="work-page booking-entry">
    <header className="work-bar">
      <button type="button" className="button secondary list-toolbar-icon-button" aria-label="Quay lại danh sách" title="Quay lại danh sách"
        disabled={put.isPending} onClick={() => { setFailure(''); setCreating(false); }}><ListToolbarIcon name="back" /></button>
      <h1>Lập phiếu đặt</h1>
      <form onSubmit={event => { event.preventDefault(); setTargetSearch(search.trim()); }} className="list-search" role="search">
        <label className="field list-search-field"><span className="sr-only">Tìm theo SKU hoặc tên</span><ListToolbarIcon name="search" />
          <input value={search} placeholder="Tìm theo SKU hoặc tên hàng" onChange={event => setSearch(event.target.value)} maxLength={100} />
        </label>
        <button type="submit" className="button secondary" disabled={!search.trim() || put.isPending}>Tìm hàng</button>
      </form>
    </header>
    <div className="work-body">
      <section className="work-frame" aria-label="Hàng trong phiếu đặt">
        {notices}
        {targetSearch && <div className="booking-results">
          {picker.isPending && <p role="status">Đang tìm hàng…</p>}
          {picker.isError && <p role="alert">Không tải được hàng bán trực tiếp.</p>}
          {picker.data && picker.data.totalSkus > 0 && <ul aria-label="Kết quả tìm hàng">
            {picker.data.items.flatMap(group => group.skus).map(product => <li key={product.id}>
              <button type="button" disabled={put.isPending || lines.some(line => line.id === product.id) || lines.length >= 100}
                onClick={() => setLines(previous => [...previous, { id: product.id, sku: product.sku, name: product.name, quantity: '1' }])}>
                <ListToolbarIcon name="plus" /><span>Thêm {product.sku} · {product.name}</span>
              </button>
            </li>)}
          </ul>}
          {picker.data?.totalSkus === 0 && <p>Không có SKU đang kinh doanh và bán trực tiếp.</p>}
        </div>}
        <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng hàng trong phiếu đặt">
          {lines.length > 0 ? <table className="work-table">
            <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
              <th scope="col">Giảm giá</th><th scope="col"><span className="sr-only">Bỏ hàng</span></th></tr></thead>
            <tbody>{lines.map(line => <tr key={line.id}>
              <td className="work-code">{line.sku}</td><td className="work-text">{line.name}</td>
              <td className="numeric"><input form={panel} className="work-cell-input" type="number" value={line.quantity} required min={1} max={1_000_000}
                aria-label={'Số lượng ' + line.sku + ' (đơn vị cơ bản)'} disabled={put.isPending}
                onChange={event => setLines(previous => previous.map(current => current.id === line.id ? { ...current, quantity: event.target.value } : current))} /></td>
              <td><DiscountControl text="" disabled={put.isPending} label={'Giảm giá dòng ' + line.sku} rule={line.discount ?? noDiscount}
                onChange={discount => setLines(previous => previous.map(row => row.id === line.id ? { ...row, discount } : row))} /></td>
              <td><button type="button" className="button secondary booking-remove" disabled={put.isPending} aria-label={'Bỏ ' + line.name} title={'Bỏ ' + line.name}
                onClick={() => setLines(previous => previous.filter(current => current.id !== line.id))}><ListToolbarIcon name="trash" /></button></td>
            </tr>)}</tbody>
          </table> : <p className="work-state">Chưa có hàng. Tìm theo SKU hoặc tên rồi bấm để thêm vào phiếu.</p>}
        </div>
      </section>
      <section className="work-frame booking-side" aria-label="Thông tin phiếu đặt">
        <div className="booking-side-fields">
          {canViewCustomers ? <BookingCustomerPicker key={requestId} accountId={accountId} canReadContact={canReadContact}
            selection={selection} onChange={setSelection} busy={put.isPending} /> : <p>Khách lẻ</p>}
          <form id={panel} className="work-form" onSubmit={event => { event.preventDefault(); if (canSave) submit({ type: 'draft' }); }}>
            <SellerSelect value={sellerId} change={setSellerId} disabled={put.isPending} />
            <DiscountControl disabled={put.isPending} label="Giảm giá toàn phiếu" rule={documentDiscount} onChange={setDocumentDiscount} />
            <label className="field">Ghi chú
              <textarea value={note} maxLength={500} disabled={put.isPending} onChange={event => setNote(event.target.value)} />
            </label>
          </form>
        </div>
        <div className="booking-side-foot">
          <p className="work-hint">Phiếu đặt không giữ hay trừ tồn. Lập hoặc mở phiếu đặt không ghi nhận thanh toán.</p>
          <button type="submit" form={panel} className="button" disabled={!canSave || put.isPending}>Lưu phiếu tạm</button>
        </div>
      </section>
    </div>
  </div>;

  function detail(booking: Booking) {
    const { gross, net } = amounts(booking);
    const editing = editId === booking.id;
    return <article className="work-detail" aria-label={'Chi tiết phiếu đặt ' + booking.code}>
      <div className="work-detail-head"><h2>{booking.code} · {statuses[booking.status]}</h2></div>
      <dl className="work-facts">
        <BookingCustomerSummary customer={booking.customer} canViewCustomers={canViewCustomers} canReadContact={canReadContact} />
        <div><dt>Ngày lập</dt><dd>{when(booking.createdAt)}</dd></div>
        {booking.creator && <div><dt>Người tạo</dt><dd>{booking.creator}</dd></div>}
        {booking.originOrderCode && <div><dt>Mã đơn web</dt><dd>{booking.originOrderCode}</dd></div>}
        {booking.note && <div><dt>Ghi chú</dt><dd>{booking.note}</dd></div>}
      </dl>
      <SellerEdit key={booking.id + booking.sellerId} kind="booking" id={booking.id} current={booking} allowed={!!canSettings && ['DRAFT', 'OPEN'].includes(booking.status)} />
      {editing && booking.canEdit && booking.version ? <BookingEditor key={booking.id + ':' + editorRevision}
        reloading={list.isFetching} onReload={async () => {
          const result = await list.refetch();
          if (result.isSuccess) setEditorRevision(previous => previous + 1);
        }}
        booking={{ ...booking, version: booking.version }} onClose={() => { setEditId(null); void refresh(); }}
        onDone={async () => { setEditId(null); setMessage('Đã lưu ' + booking.code); await refresh(); }} /> : <>
        <SalesLines lines={booking.lines.map(line => ({ ...line, id: line.productId, unitName: line.unit }))} />
        <dl className="work-totals">
          <div><dt>Tổng tiền hàng</dt><dd>{formatVnd(String(gross))}</dd></div>
          <div><dt>Giảm giá đã lưu</dt><dd>{formatVnd(String(gross - net))}</dd></div>
          <div><dt>Khách cần trả</dt><dd>{formatVnd(String(net))}</dd></div>
        </dl>
      </>}
      {!editing && (booking.canConvert || booking.canConvertDelivery) && !!booking.version &&
        <BookingDepositPanel key={'deposit:' + booking.id + ':' + booking.version} id={booking.id} version={booking.version} code={booking.code} warehouses={list.data?.cashWarehouses ?? []}
          disabled={put.isPending || cancelId === booking.id} allowCounter={!!booking.canConvert} gross={net}
          onChanged={refresh}
          onSuccess={async code => { setFailure(''); setMessage('Đã ghi hóa đơn thử ' + code); await refresh(); }} />}
      {booking.canConvertDelivery && booking.version && !editing && <BookingDelivery key={'delivery:' + booking.id + ':' + booking.version} booking={{ ...booking, version: booking.version }}
        warehouses={list.data?.cashWarehouses ?? []} onSuccess={async code => { setMessage(code); await refresh(); }} />}
      {canSnapshotPrint && booking.status !== 'DRAFT' && <PrintSnapshotLinks kind="BOOKING" id={booking.id} revision={booking.version ?? undefined} />}
      {cancelId === booking.id ? <form className="work-form booking-cancel" onSubmit={event => {
        event.preventDefault(); if (reason.trim()) submit({ type: 'cancel', id: booking.id });
      }}>
        <p>Hủy phiếu sẽ bỏ nhu cầu khách đặt, không đổi tồn kho hay số tiền.</p>
        <label className="field">Lý do hủy {booking.code}
          <textarea value={reason} required maxLength={500} onChange={event => setReason(event.target.value)} disabled={put.isPending} />
        </label>
        <div className="work-inline">
          <button type="submit" className="button" disabled={!reason.trim() || put.isPending}>Xác nhận hủy</button>
          <button type="button" className="button secondary" disabled={put.isPending} onClick={() => setCancelId(null)}>Quay lại</button>
        </div>
      </form> : !editing && ((booking.canEdit && !!booking.version) || (canCreate && booking.canOpen) || (canCancel && booking.canCancel && !booking.hasDeposit)) &&
        <div className="work-detail-actions">
          {canCreate && booking.canOpen &&
            <button type="button" className="button" disabled={put.isPending} onClick={() => submit({ type: 'open', id: booking.id })}>Mở phiếu đặt</button>}
          {booking.canEdit && !!booking.version && <button type="button" className="button secondary"
            onClick={() => { setCancelId(null); setEditId(booking.id); }} disabled={put.isPending}><ListToolbarIcon name="pencil" /> Sửa phiếu</button>}
          {canCancel && booking.canCancel && !booking.hasDeposit &&
            <button type="button" className="button secondary work-danger" disabled={put.isPending} onClick={() => { setCancelId(booking.id); setReason(''); }}>Hủy phiếu</button>}
        </div>}
    </article>;
  }

  return <div className="work-page">
    <header className="work-bar"><h1>Phiếu đặt</h1>
      <WorkFilterButton open={showFilters} count={usedFilters} controls={panel} onToggle={() => setShowFilters(!showFilters)} />
      <WorkSearch label="Tìm phiếu đặt" placeholder="Mã phiếu, mã web hoặc hàng hóa" value={filters.q}
        onChange={q => setFilters({ ...filters, q })} onSearch={() => applyFilters(filters)} />
      <div className="work-bar-actions">
        {canSettings && <Link className="button secondary list-toolbar-icon-button" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings" /></Link>}
        {canCreate && <button type="button" className="button" onClick={() => { setMessage(''); setFailure(''); setCreating(true); }}><ListToolbarIcon name="plus" /> Lập phiếu đặt</button>}
      </div>
    </header>
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!showFilters} aria-label="Bộ lọc phiếu đặt">
        <form className="work-form" onSubmit={event => { event.preventDefault(); applyFilters(filters); }}>
          <fieldset><legend>Trạng thái</legend>
            {(Object.keys(statuses) as (keyof typeof statuses)[]).map(status => <label key={status} className="work-choice">
              <input type="checkbox" checked={filters.status.includes(status)} onChange={event => setFilters({
                ...filters, status: event.target.checked ? [...filters.status, status] : filters.status.filter(value => value !== status),
              })} /> {statuses[status]}
            </label>)}
          </fieldset>
          <label className="field">Từ ngày<input type="date" value={filters.from}
            onChange={event => setFilters({ ...filters, from: event.target.value })} /></label>
          <label className="field">Đến ngày<input type="date" value={filters.to}
            onChange={event => setFilters({ ...filters, to: event.target.value })} /></label>
          <SellerSelect filter value={filters.sellerId} change={sellerId => setFilters({ ...filters, sellerId })} />
          {filterFailure && <p role="alert">{filterFailure}</p>}
          <p className="work-hint">Phiếu đặt không giữ hay trừ tồn.</p>
          <div className="work-filter-actions"><button type="submit" className="button secondary">Lọc phiếu</button>
            <button type="button" className="button secondary" onClick={() => {
              setFilterFailure(''); setFilters(defaultFilters); setApplied(defaultFilters); setPage(1); setOpened(null);
            }}>Xóa bộ lọc</button></div>
        </form>
      </aside>
      <section className="work-frame" aria-label="Danh sách phiếu đặt">
        {notices}
        {list.isPending ? <p className="work-state" role="status">Đang tải phiếu đặt…</p> :
          list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu đặt">
              <table className="work-table">
                <thead><tr><th scope="col">Mã đặt hàng</th><th scope="col">Thời gian</th><th scope="col">Khách hàng</th><th scope="col">Người bán</th>
                  <th scope="col" className="numeric">Khách cần trả</th><th scope="col">Trạng thái</th></tr></thead>
                <tbody>{list.data.items.map((booking, index) => {
                  const expanded = opened === undefined ? index === 0 : opened === booking.id;
                  return <Fragment key={booking.id}>
                    <tr data-open={expanded || undefined}>
                      <td className="work-code"><button type="button" className="work-row-button" aria-expanded={expanded}
                        onClick={() => setOpened(expanded ? null : booking.id)}>{booking.code}</button></td>
                      <td className="work-code">{when(booking.createdAt)}</td>
                      <td className="work-text">{booking.customer === null ? 'Khách lẻ' : canViewCustomers && booking.customer ? booking.customer.name : 'Được ẩn'}</td>
                      <td>{booking.sellerName ?? 'Chưa ghi nhận'}</td>
                      <td className="numeric">{formatVnd(String(amounts(booking).net))}</td>
                      <td><span className="work-badge" data-tone={tones[booking.status]}>{statuses[booking.status]}</span></td>
                    </tr>
                    {expanded && <tr><td colSpan={6} className="work-detail-cell">{detail(booking)}</td></tr>}
                  </Fragment>;
                })}</tbody>
              </table>
              {!list.data.items.length && <p className="work-state">Chưa có phiếu đặt.</p>}
            </div>
            <ListStepper label="Phân trang phiếu đặt" page={page} pageSize={Number(pageSize)} pageSizes={pageSizes.map(Number)}
              hasNext={!!list.data.hasNext && page < 10000} onPage={next => { setPage(next); setOpened(null); }}
              onPageSize={size => { const picked = pageSizes.find(value => Number(value) === size); if (picked) setPageSize(picked); setPage(1); setOpened(null); }} />
          </>}
      </section>
    </div>
  </div>;
}
