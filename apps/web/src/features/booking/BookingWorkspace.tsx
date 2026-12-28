import {BookingLifecycle,BookingMerge} from './BookingLifecycle.js';
import {SellerSelect,SellerEdit} from '../orders/SellerSelect.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {DiscountControl,noDiscount,type DiscountRule} from '../orders/SalesDiscountControl.js';
import {BookingDelivery} from './BookingDelivery.js';
import { useEffect, useId, useRef, useState } from 'react';
import { SalesLines } from '../orders/SalesLines.js';
import { ListPagination, ListStepper } from '../../app/ListPagination.js';
import { CheckList } from '../../app/CheckList.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { peopleOptions, useWorkList, WorkListColumns, WorkListNotices, WorkTable, type WorkColumnMap } from '../../app/WorkTable.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { isDirectoryLink, vietnamMonth } from '../../shared/directory-defaults.js';
import { api, type components } from '@mya/api-client';
import { BookingEditor } from './BookingEditor.js';
import { fetchCopyDraft } from '../orders/copy-draft.js';
import { BookingDepositPanel } from './BookingDepositPanel.js';
import { BookingCustomerPicker, BookingCustomerSummary, type BookingSelection } from './BookingCustomer.js';
import {BookingDraftUnitPicker,BookingStockHint} from './BookingStockHint.js';
import { listProductCatalogPage } from '../products/product-catalog.js';

type Booking = components['schemas']['BookingListItem'];
type Line = { id: string; rowId:string; note?:string; unitId?: string; unit?: string;unitFactor?:number|undefined;onHand?:number|null|undefined;baseUnitId?:string|undefined;baseUnitName?:string|null|undefined; sku: string; name: string; quantity: string;discount?:DiscountRule };
type PaymentMethod = NonNullable<Booking['paymentMethods']>[number];
type Filters = { id:string;sellerId:string;q: string; status: (keyof typeof statuses)[]; from: string; to: string;
  product: string; customer: string; note: string; creatorIds: string[]; paymentMethod: PaymentMethod[]; starred: boolean };
const defaultFilters: Filters = { id:'',sellerId:'',q: '', status: [], from: '', to: '', product: '', customer: '', note: '', creatorIds: [], paymentMethod: [], starred: false };
const methods: Record<PaymentMethod, string> = { CASH: 'Tiền mặt', BANK: 'Ngân hàng' };
const bookingFallback = ['code', 'createdAt', 'customer', 'sellerName', 'totalVnd', 'status'];
const statuses = { DRAFT: 'Phiếu tạm', OPEN: 'Phiếu đặt mở', CANCELLED: 'Đã hủy', COMPLETED: 'Đã lập hóa đơn', MERGED:'Đã gộp',FINISHED:'Đã kết thúc' } as const;
const tones = { DRAFT: undefined, OPEN: 'info', CANCELLED: 'error', COMPLETED: 'success',MERGED:undefined,FINISHED:undefined } as const;
const pageSizes = ['10', '20', '50', '100'] as const;
function initialFilters(params:URLSearchParams):Filters {
  if (!isDirectoryLink(params)) return {...defaultFilters,...vietnamMonth()};
  const state=params.get('state')??params.get('status');
  return {...defaultFilters,id:params.get('id')??'',q:params.get('q')??'',from:params.get('from')??'',to:params.get('to')??'',
    status:state&&Object.hasOwn(statuses,state)?[state as keyof typeof statuses]:[]};
}
const stamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const when = (value: string) => value ? stamp.format(new Date(value)) : '—';

function amounts(booking: Booking) {
  const gross = booking.lines.reduce((sum, line) => sum + BigInt(line.quantity) * BigInt(line.unitPriceVnd), 0n);
  const net = booking.lines.reduce((sum, line) => sum + BigInt(line.netVnd ?? String(BigInt(line.quantity) * BigInt(line.unitPriceVnd))), 0n);
  return { gross, net };
}

export function BookingWorkspace({ accountId, canCreate, canCancel, canViewCustomers, canReadContact, canSnapshotPrint, canSettings, canExport, canCreateCustomer=false, staff=false, canCollect=true }: {
  accountId: string; canCreate: boolean; canCancel: boolean; canViewCustomers: boolean; canReadContact: boolean; canSnapshotPrint?: boolean; canSettings?:boolean; canExport?: boolean; canCreateCustomer?: boolean; staff?: boolean; canCollect?: boolean;
}) {
  const queryClient = useQueryClient();
  const cacheKey = ['bookings', accountId, canViewCustomers, canReadContact];
  const [params]=useSearchParams();
  const [filters, setFilters] = useState<Filters>(()=>initialFilters(params));
  const [applied, setApplied] = useState<Filters>(()=>initialFilters(params));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<'10' | '20' | '50' | '100'>('20');
  const panel = useId();
  const [showFilters, setShowFilters] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const [creating, setCreating] = useState(false);
  const productInput = useRef<HTMLInputElement>(null), customerInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!creating || !canCreate) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (event.key !== 'F3' && event.key !== 'F4')) return;
      if (document.activeElement?.closest('[role=dialog]')) return;
      const input = (event.key === 'F3' ? productInput : customerInput).current;
      if (!input || input.disabled) return;
      event.preventDefault(); input.focus();
    };
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [creating, canCreate]);
  const [opened, setOpened] = useState<string | null | undefined>(()=>params.get('id')??undefined);
  const [editId, setEditId] = useState<string | null>(null);
  const [editorRevision, setEditorRevision] = useState(0);
  const [filterFailure, setFilterFailure] = useState('');
  const [selection, setSelection] = useState<BookingSelection>();
  const [search, setSearch] = useState('');
  const [targetSearch, setTargetSearch] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [priceListId,setPriceListId]=useState(''),[expectedAt,setExpectedAt]=useState('');
  const priceLists=useQuery({queryKey:['booking-price-lists',accountId],enabled:canCreate&&creating,queryFn:async()=>{const r=await api.GET('/api/v1/bookings/price-lists');if(!r.data)throw new Error(r.error?.detail??'Không tải được bảng giá.');return r.data.priceLists;}});
  const [sellerId,setSellerId]=useState('');
  const [note, setNote] = useState('');
  const [documentDiscount,setDocumentDiscount]=useState<DiscountRule>(noDiscount);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const filterQuery = {
    ...(applied.id && { id:applied.id }), ...(applied.sellerId && { sellerId: applied.sellerId }), ...(applied.q && { q: applied.q }), ...(applied.status.length && { status: applied.status }),
    ...(applied.from && { from: applied.from }), ...(applied.to && { to: applied.to }), ...(applied.product && { product: applied.product }),
    ...(applied.customer && { customer: applied.customer }), ...(applied.note && { note: applied.note }), ...(applied.creatorIds.length && { creatorIds: applied.creatorIds }),
    ...(applied.paymentMethod.length && { paymentMethod: applied.paymentMethod }), ...(applied.starred && { starred: true }),
  };
  const customerOf = (booking: Booking) => booking.customer === null ? 'Khách lẻ' : canViewCustomers && booking.customer ? booking.customer.name : 'Được ẩn';
  const defs: WorkColumnMap<Booking> = {
    code: { label: 'Mã đặt hàng', kind: 'code', cell: row => row.code },
    createdAt: { label: 'Ngày đặt', kind: 'code', cell: row => when(row.bookedAt??row.createdAt) },
    customerCode: { label: 'Mã khách', kind: 'code', cell: row => canViewCustomers && row.customer ? row.customer.code : '—' },
    customer: { label: 'Khách hàng', kind: 'text', cell: customerOf },
    ...(canReadContact && {
      primaryPhone: { label: 'Điện thoại', kind: 'code' as const, cell: (row: Booking) => row.customer?.primaryPhone ?? '—' },
      shippingAddress: { label: 'Địa chỉ giao', kind: 'text' as const, cell: (row: Booking) => {
        const address = row.customer?.shippingAddress;
        return address ? [address.addressLine, address.ward, address.province].join(', ') : '—';
      } },
    }),
    sellerName: { label: 'Người bán', cell: row => row.sellerName ?? 'Chưa ghi nhận' },
    creator: { label: 'Người tạo', cell: row => row.creator ?? '—' },
    originOrderCode: { label: 'Mã đơn web', kind: 'code', cell: row => row.originOrderCode ?? '—' },
    hasDeposit: { label: 'Đặt cọc', cell: row => row.hasDeposit ? 'Đã cọc' : 'Chưa cọc' },
    totalVnd: { label: 'Khách cần trả', kind: 'numeric', cell: row => formatVnd(row.totalVnd ?? String(amounts(row).net)) },
    ...(canSettings && {
      paidVnd: { label: 'Khách đã trả', kind: 'numeric' as const, cell: (row: Booking) => row.paidVnd === undefined ? '—' : formatVnd(row.paidVnd) },
      paymentMethods: { label: 'Phương thức', cell: (row: Booking) => row.paymentMethods?.map(method => methods[method]).join(', ') || '—' },
    }),
    note: { label: 'Ghi chú', kind: 'text', cell: row => row.note || '—' },
    status: { label: 'Trạng thái', cell: row => <span className="work-badge" data-tone={tones[row.status]}>{statuses[row.status]}</span> },
  };
  const table = useWorkList({ directory: 'BOOKING', defs, fallback: bookingFallback, scope: JSON.stringify(filterQuery), listKey: 'bookings' });
  const list = useQuery({ queryKey: [...cacheKey, applied, page, pageSize], gcTime: 0, queryFn: async ({ signal }) => {
    const query = { ...filterQuery,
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
          requestId, note,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(expectedAt&&{expectedAt:expectedAt+':00+07:00'}), lines: lines.map(line => ({ productId: line.id,...(lines.filter(r=>r.id===line.id).length>1&&{clientLineId:line.rowId}),...(line.note?.trim()&&{note:line.note.trim()}),...(line.unitId&&{unitId:line.unitId}), quantity: Number(line.quantity),...(line.discount&&line.discount.value!=='0'&&{discount:line.discount}) })),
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
        setSelection(undefined); setSellerId('');setLines([]);setExpectedAt('');setPriceListId(''); setDocumentDiscount(noDiscount);setNote(''); setRequestId(crypto.randomUUID());
        setCreating(false); setOpened(data.id); setPage(1); setApplied({...defaultFilters,...vietnamMonth()}); setFilters({...defaultFilters,...vietnamMonth()});
      }
      if (operation.type === 'cancel') { setCancelId(null); setReason(''); }
      await refresh();
    },
    onError: error => setFailure(error.message),
  });
  // Chỉ chép khách và hàng; giá, giảm giá, cọc và địa chỉ giao chọn lại trên phiếu mới.
  const copy = useMutation({
    mutationFn: async (booking: Booking) => {
      const draft = await fetchCopyDraft('BOOKING', booking.id);
      if (draft.kind === 'RETURN') throw new Error('Không sao chép được phiếu đặt.');
      return draft.lines.map(line => {
        const source = booking.lines.find(item => item.productId === line.productId&&item.unitId===line.unitId);
        if (!source) throw new Error('Phiếu đặt đã thay đổi. Tải lại rồi sao chép.');
        return { id: line.productId,rowId:crypto.randomUUID(), unitId: line.unitId, unit: source.unit,unitFactor:source.unitFactor??source.quantityBase/source.quantity,onHand:source.onHand,baseUnitName:source.baseUnitName, sku: source.sku, name: source.name, quantity: String(line.quantity) };
      });
    },
    onSuccess: (copied, booking) => {
      setLines(copied); setSelection(booking.customer ? { customer: booking.customer } : undefined);
      setSellerId('');setPriceListId('');setExpectedAt(''); setNote(''); setDocumentDiscount(noDiscount); setRequestId(crypto.randomUUID()); setSearch(''); setTargetSearch('');
      setMessage('Đã chép khách và hàng từ ' + booking.code + ', giá theo bảng giá hiện tại. Phiếu mới chỉ được tạo khi bấm Lưu phiếu tạm.'); setCreating(true);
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
    setFilterFailure(''); setOpened(null); setPage(1); setApplied({ ...next, q: next.q.trim(), product: next.product.trim(), customer: next.customer.trim(), note: next.note.trim() });
  }
  const usedFilters = [applied.id, applied.sellerId, applied.from, applied.to, applied.status.length, applied.creatorIds.length, applied.paymentMethod.length, applied.starred].filter(Boolean).length;
  const creators = peopleOptions(list.data?.creatorOptions);
  const bookingTotals = list.data?.totals && { totalVnd: formatVnd(list.data.totals.totalVnd),
    ...(list.data.totals.paidVnd !== undefined && { paidVnd: formatVnd(list.data.totals.paidVnd) }) };
  const goPage = (next: number) => { setPage(next); setOpened(null); };
  const changeSize = (size: number) => { const picked = pageSizes.find(value => Number(value) === size); if (picked) setPageSize(picked); setPage(1); setOpened(null); };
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
          <input ref={productInput} value={search} placeholder="Tìm theo SKU hoặc tên hàng" aria-keyshortcuts="F3" title="F3: Tìm hàng" onChange={event => setSearch(event.target.value)} maxLength={100} />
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
              <button type="button" disabled={put.isPending || lines.length >= 100}
                onClick={() => setLines(previous => [...previous, { id: product.id,rowId:crypto.randomUUID(), sku: product.sku, name: product.name, quantity: '1',unitFactor:1,onHand:product.onHand,baseUnitId:product.baseUnit?.id,baseUnitName:product.baseUnit?.name }])}>
                <ListToolbarIcon name="plus" /><span>Thêm {product.sku} · {product.name}<br/><BookingStockHint onHand={product.onHand} quantity="0" factor={1} baseUnit={product.baseUnit?.name}/></span>
              </button>
            </li>)}
          </ul>}
          {picker.data?.totalSkus === 0 && <p>Không có SKU đang kinh doanh và bán trực tiếp.</p>}
        </div>}
        <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng hàng trong phiếu đặt">
          {lines.length > 0 ? <table className="work-table booking-lines" data-cards="">
            <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
              <th scope="col">Giảm giá</th><th scope="col"><span className="sr-only">Bỏ hàng</span></th></tr></thead>
            <tbody>{lines.map((line,index) => <tr key={line.rowId}>
              <td className="work-code" data-label="Mã hàng">{line.sku}</td><td className="work-text work-wide work-line-name">{line.name}{(line.unit??line.baseUnitName) && <span className="work-hint"> · {line.unit??line.baseUnitName}</span>}
                <div><BookingStockHint onHand={line.onHand} quantity={lines.filter(r=>r.id===line.id).every(r=>/^\d+$/u.test(r.quantity))?String(lines.filter(r=>r.id===line.id).reduce((n,r)=>n+BigInt(r.quantity)*BigInt(r.unitFactor??1),0n)):line.quantity} factor={1} baseUnit={line.baseUnitName}/></div>
                <div className="booking-line-extra"><BookingDraftUnitPicker accountId={accountId} productId={line.id} unitId={line.unitId} baseUnitId={line.baseUnitId} label={line.sku+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} disabled={put.isPending}
                  onChange={unit=>setLines(previous=>previous.map(current=>current.rowId===line.rowId?{...current,unitId:unit.unitId,unit:unit.name,unitFactor:unit.factor}:current))}/>
                  <input className="booking-line-note" aria-label={'Ghi chú dòng '+(index+1)} placeholder="Ghi chú dòng" value={line.note??''} maxLength={500} disabled={put.isPending} onChange={e=>setLines(rows=>rows.map(r=>r.rowId===line.rowId?{...r,note:e.target.value}:r))}/></div></td>
              <td className="numeric" data-label="Số lượng"><input form={panel} className="work-cell-input" type="number" value={line.quantity} required min={1} max={1_000_000}
                aria-label={'Số lượng ' + line.sku + ' (' + (line.unit ?? 'đơn vị cơ bản') + ')'+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} disabled={put.isPending}
                onChange={event => setLines(previous => previous.map(current => current.rowId === line.rowId ? { ...current, quantity: event.target.value } : current))} /></td>
              <td className="work-wide" data-label="Giảm giá"><DiscountControl text="" disabled={put.isPending} label={'Giảm giá dòng ' + line.sku+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} rule={line.discount ?? noDiscount}
                onChange={discount => setLines(previous => previous.map(row => row.rowId === line.rowId ? { ...row, discount } : row))} /></td>
              <td className="booking-remove-cell"><button type="button" className="button secondary booking-remove" disabled={put.isPending} aria-label={'Bỏ ' + line.name+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} title={'Bỏ ' + line.name}
                onClick={() => setLines(previous => previous.filter(current => current.rowId !== line.rowId))}><ListToolbarIcon name="trash" /></button></td>
            </tr>)}</tbody>
          </table> : <p className="work-state">Chưa có hàng. Tìm theo SKU hoặc tên rồi bấm để thêm vào phiếu.</p>}
        </div>
      </section>
      <section className="work-frame booking-side" aria-label="Thông tin phiếu đặt">
        <div className="booking-side-fields">
          {canViewCustomers ? <BookingCustomerPicker key={requestId} accountId={accountId} canReadContact={canReadContact}
            selection={selection} onChange={setSelection} busy={put.isPending} canCreateCustomer={canCreateCustomer} searchRef={customerInput} /> : <p>Khách lẻ</p>}
          <form id={panel} className="work-form" onSubmit={event => { event.preventDefault(); if (canSave) submit({ type: 'draft' }); }}>
            <label className="field">Bảng giá<select value={priceListId} disabled={put.isPending} onChange={e=>setPriceListId(e.target.value)}><option value="">Bảng giá chung</option>{priceLists.data?.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>{priceLists.isError&&<p role="alert">{priceLists.error.message}</p>}
            <label className="field">Dự kiến giao<input type="datetime-local" value={expectedAt} disabled={put.isPending} onChange={e=>setExpectedAt(e.target.value)}/></label>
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
        <div><dt>Ngày đặt</dt><dd>{when(booking.bookedAt??booking.createdAt)}</dd></div>
        <div><dt>Dự kiến giao</dt><dd>{booking.expectedAt?when(booking.expectedAt):'Chưa chọn'}</dd></div>
        <div><dt>Bảng giá</dt><dd>{booking.priceListName??'Bảng giá chung'}</dd></div>
        {booking.hasPendingDeposit&&<div><dt>Còn cọc chưa hoàn</dt><dd>{!staff&&booking.availableDepositVnd!=null?formatVnd(booking.availableDepositVnd):'Chờ Admin hoàn tiền'}</dd></div>}
        {booking.finishReason&&<div><dt>Lý do kết thúc</dt><dd>{booking.finishReason}</dd></div>}
        {booking.mergedIntoId&&<div><dt>Phiếu gộp</dt><dd><Link to={'/orders/bookings?id='+booking.mergedIntoId}>Mở phiếu gộp</Link></dd></div>}
        <div><dt>Ngày lập</dt><dd>{when(booking.createdAt)}</dd></div>
        {booking.creator && <div><dt>Người tạo</dt><dd>{booking.creator}</dd></div>}
        <SellerEdit key={booking.id + booking.sellerId} kind="booking" id={booking.id} current={booking} allowed={!!canSettings && ['DRAFT', 'OPEN'].includes(booking.status)} />
        {booking.originOrderCode && <div><dt>Mã đơn web</dt><dd>{booking.originOrderCode}</dd></div>}
        {booking.note && <div><dt>Ghi chú</dt><dd>{booking.note}</dd></div>}
      </dl>
      {editing && booking.canEdit && booking.version ? <BookingEditor key={booking.id + ':' + editorRevision}
        accountId={accountId} canReadContact={canReadContact} canCreateCustomer={canCreateCustomer} reloading={list.isFetching} onReload={async () => {
          const result = await list.refetch();
          if (result.isSuccess) setEditorRevision(previous => previous + 1);
        }}
        booking={{ ...booking, version: booking.version }} onClose={() => { setEditId(null); void refresh(); }}
        onDone={async () => { setEditId(null); setMessage('Đã lưu ' + booking.code); await refresh(); }} /> : <>
        <SalesLines showStopped={booking.status==='OPEN'} lines={booking.lines.map(line => ({ ...line, id: line.id??line.productId, unitName: line.unit }))} />
        <dl className="work-totals">
          <div><dt>Tổng tiền hàng</dt><dd>{formatVnd(String(gross))}</dd></div>
          <div><dt>Giảm giá đã lưu</dt><dd>{formatVnd(String(gross - net))}</dd></div>
          <div><dt>Khách cần trả</dt><dd>{formatVnd(String(net))}</dd></div>
        </dl>
      </>}
      {!editing && booking.customerChangeReason && !booking.canChangeCustomer && !booking.canEdit && <p className="work-hint">{booking.customerChangeReason}</p>}
      {canSnapshotPrint && booking.status !== 'DRAFT' && <PrintSnapshotLinks kind="BOOKING" id={booking.id} revision={booking.version ?? undefined} />}
      {!editing && <div className="work-detail-actions booking-actions">
      {!staff && booking.status!=='DRAFT' && !!booking.version &&
        <BookingDepositPanel key={'deposit:' + booking.id + ':' + booking.version} id={booking.id} version={booking.version} code={booking.code} warehouses={list.data?.cashWarehouses ?? []}
          disabled={put.isPending || cancelId === booking.id} allowActions={!!(booking.canConvert||booking.canConvertDelivery||booking.hasPendingDeposit)} lines={booking.lines} allowCounter={!!booking.canConvert} gross={net}
          onChanged={refresh}
          onSuccess={async code => { setFailure(''); setMessage('Đã ghi hóa đơn ' + code); await refresh(); }} />}
      {booking.canConvertDelivery && !!booking.version && <BookingDelivery staff={staff} canReadContact={canReadContact} canCollect={canCollect} key={'delivery:' + booking.id + ':' + booking.version} booking={{ ...booking, version: booking.version }}
        warehouses={list.data?.cashWarehouses ?? []} onSuccess={async code => { setMessage(code); await refresh(); }} />}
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
      </form> : <BookingLifecycle booking={booking} admin={!!canSettings} onChanged={refresh}>
          {canCreate && booking.canOpen &&
            <button type="button" className="button" disabled={put.isPending} onClick={() => submit({ type: 'open', id: booking.id })}>Mở phiếu đặt</button>}
          {booking.canEdit && !!booking.version && <button type="button" className="button secondary"
            onClick={() => { setCancelId(null); setEditId(booking.id); }} disabled={put.isPending}><ListToolbarIcon name="pencil" /> Sửa phiếu</button>}
          {canCreate && <button type="button" className="button secondary" disabled={put.isPending || copy.isPending}
            onClick={() => { setFailure(''); setMessage(''); copy.mutate(booking); }}><ListToolbarIcon name="copy" /> Sao chép phiếu</button>}
          {canCancel && booking.canCancel && !booking.hasDeposit &&
            <button type="button" className="button secondary work-danger" disabled={put.isPending} onClick={() => { setCancelId(booking.id); setReason(''); }}>Hủy phiếu</button>}
        </BookingLifecycle>}
      </div>}
    </article>;
  }

  return <div className="work-page booking-directory">
    <header className="work-bar"><h1>Phiếu đặt</h1>
      <WorkFilterButton open={showFilters} count={usedFilters} controls={panel} onToggle={() => setShowFilters(!showFilters)} />
      <WorkSearch label="Tìm phiếu đặt" placeholder="Mã phiếu, mã web hoặc hàng hóa" value={filters.q}
        onChange={q => setFilters({ ...filters, q })}
        fields={[{ name: 'product', label: 'Theo mã hoặc tên hàng', value: applied.product },
          ...(canViewCustomers ? [{ name: 'customer', label: 'Theo mã hoặc tên khách', value: applied.customer }] : []),
          { name: 'note', label: 'Theo ghi chú', value: applied.note }]}
        onSearch={values => { const next = { ...filters, ...values }; setFilters(next); applyFilters(next); }} />
      <div className="work-bar-actions">
        {canExport && <TableExport title="Xuất danh sách phiếu đặt" prefix="DatHang" success="Đã tạo tệp phiếu đặt."
          description={table.ids.size ? 'Xuất ' + table.ids.size + ' phiếu đã chọn.' : 'Xuất tất cả phiếu theo bộ lọc, tối đa 50.000 dòng.'}
          disabled={list.isPending || list.isError || !list.data.items.length}
          request={format => api.POST('/api/v1/bookings/export', { parseAs: 'blob', body: table.ids.size
            ? { format, scope: 'selected', ids: [...table.ids], filters: filterQuery } : { format, scope: 'filtered', filters: filterQuery } })} />}
        <BookingMerge rows={list.data?.items??[]} ids={table.ids} onChanged={async code=>{table.clear();setFailure('');setMessage('Đã gộp thành '+code);await refresh();}}/><WorkListColumns list={table} defs={defs} title="Cấu hình cột phiếu đặt" />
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
          <CheckList label="Người tạo" options={creators} value={filters.creatorIds} onChange={creatorIds => setFilters({ ...filters, creatorIds })} />
          {canSettings && <CheckList label="Phương thức cọc" options={Object.entries(methods).map(([id, label]) => ({ id, label }))} value={filters.paymentMethod}
            onChange={paymentMethod => setFilters({ ...filters, paymentMethod: paymentMethod as PaymentMethod[] })} />}
          <label className="work-choice"><input type="checkbox" checked={filters.starred} onChange={event => setFilters({ ...filters, starred: event.target.checked })} /> Chỉ phiếu đánh dấu</label>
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
        <WorkListNotices list={table} itemLabel="phiếu đặt" />
        {(applied.product || applied.customer || applied.note) && <div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={() => { const next = { ...applied, product: '', customer: '', note: '' }; setFilters(next); applyFilters(next); }}>Bỏ tìm nâng cao</button></div>}
        {list.isPending ? <p className="work-state" role="status">Đang tải phiếu đặt…</p> :
          list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu đặt">
              <WorkTable list={table} defs={defs} rows={list.data.items} selectable={!!canExport||list.data.items.some(b=>b.canMerge)} totals={bookingTotals} totalLabel="Tổng theo bộ lọc, không kể phiếu hủy, đã gộp, đã kết thúc"
                opened={opened === undefined ? list.data.items[0]?.id : opened ?? undefined} onOpen={id => setOpened(id ?? null)} detail={detail} />
              {!list.data.items.length && <p className="work-state">Chưa có phiếu đặt.</p>}
            </div>
            {list.data.total === undefined ? <ListStepper label="Phân trang phiếu đặt" page={page} pageSize={Number(pageSize)} pageSizes={pageSizes.map(Number)}
              hasNext={!!list.data.hasNext && page < 10000} onPage={goPage} onPageSize={changeSize} />
              : <ListPagination label="Phân trang phiếu đặt" itemLabel="phiếu đặt" page={page} pageSize={Number(pageSize)} pageSizes={pageSizes.map(Number)} total={list.data.total}
                pageCount={Math.min(10000, Math.max(1, Math.ceil(list.data.total / Number(pageSize))))} onPage={goPage} onPageSize={changeSize} />}
          </>}
      </section>
    </div>
  </div>;
}
