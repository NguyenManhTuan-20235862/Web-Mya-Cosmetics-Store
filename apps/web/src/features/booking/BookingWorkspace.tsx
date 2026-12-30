import { Activity, useId, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { api } from '@mya/api-client';
import { FilterDate } from '../../app/FilterDate.js';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { useWorkList, WorkListColumns, WorkListNotices, WorkTable, type WorkColumnMap } from '../../app/WorkTable.js';
import { isDirectoryLink, vietnamMonth } from '../../shared/directory-defaults.js';
import { formatVnd } from '../cashbook/cashbook-request.js';
import { SellerSelect } from '../orders/SellerSelect.js';
import { FilterGroup } from '../products/CatalogFilters.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { periodGroups, periodRange, type ReportPeriod } from '../reports/report-periods.js';
import { BookingCreate, copyBooking, type BookingCopy } from './BookingCreate.js';
import { amounts, BookingDetail, statuses, tones, when, type Booking, type BookingRights } from './BookingDetail.js';
import { BookingMerge } from './BookingLifecycle.js';
import './booking-customer.css';
import '../orders/invoice-directory.css';

type Status = keyof typeof statuses;
type PaymentMethod = NonNullable<Booking['paymentMethods']>[number];
type Filters = { period: ReportPeriod | ''; id: string; sellerId: string; q: string; status: Status[]; from: string; to: string;
  product: string; customer: string; note: string; creatorIds: string[]; paymentMethod: PaymentMethod[]; starred: boolean };
const everything: Filters = { period: '', id: '', sellerId: '', q: '', status: [], from: '', to: '', product: '', customer: '', note: '', creatorIds: [], paymentMethod: [], starred: false };
/** Mặc định xem tháng này và bỏ phiếu đã hủy, đã gộp. */
const defaults = (): Filters => ({ ...everything, period: 'month', ...vietnamMonth(), status: ['DRAFT', 'OPEN', 'COMPLETED', 'FINISHED'] });
const methods: Record<PaymentMethod, string> = { CASH: 'Tiền mặt', BANK: 'Ngân hàng' };
const bookingFallback = ['code', 'createdAt', 'customer', 'sellerName', 'totalVnd', 'status'];
const pageSizes = ['10', '20', '50', '100'] as const;
const named = (options: Record<string, string>) => Object.entries(options).map(([id, name]) => ({ id, name }));
function initialFilters(params: URLSearchParams): Filters {
  if (!isDirectoryLink(params)) return defaults();
  const state = params.get('state') ?? params.get('status'), from = params.get('from') ?? '', to = params.get('to') ?? '';
  return { ...everything, id: params.get('id') ?? '', q: params.get('q') ?? '', from, to, period: from || to ? 'custom' : '',
    status: state && Object.hasOwn(statuses, state) ? [state as Status] : [] };
}

export function BookingWorkspace({ accountId, canCreate, canCancel, canViewCustomers, canReadContact, canSnapshotPrint = false, canViewProducts = false, canViewInactive = false, canSettings = false, canExport = false, canCreateCustomer = false, canSell = false, staff = false, canCollect = true }:
  Pick<BookingRights, 'accountId' | 'canCreate' | 'canCancel' | 'canViewCustomers' | 'canReadContact'> & Partial<BookingRights>) {
  const can: BookingRights = { accountId, canCreate, canCancel, canViewCustomers, canReadContact, canSnapshotPrint, canViewProducts, canViewInactive, canSettings, canExport, canCreateCustomer, canSell, staff, canCollect };
  const queryClient = useQueryClient();
  const cacheKey = ['bookings', accountId, canViewCustomers, canReadContact];
  const [params] = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => initialFilters(params));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<typeof pageSizes[number]>('20');
  const panel = useId();
  const [open, setOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const [creating, setCreating] = useState(false);
  // Phiếu đang lập còn nguyên khi quay lại danh sách; chỉ bỏ khi đã lưu hoặc sao chép phiếu khác.
  const [draft, setDraft] = useState<{ key: string; copied?: BookingCopy }>();
  const startDraft = (copied?: BookingCopy) => { setDraft({ key: crypto.randomUUID(), ...(copied && { copied }) }); setCreating(true); };
  const [opened, setOpened] = useState<string | undefined>(() => params.get('id') ?? undefined);
  const [message, setMessage] = useState(''), [failure, setFailure] = useState('');
  const filterQuery = Object.fromEntries(Object.entries(filters).filter(([key, value]) => key !== 'period' && (Array.isArray(value) ? value.length : value))) as Partial<Omit<Filters, 'period'>>;
  const customerOf = (booking: Booking) => booking.customer === null ? 'Khách lẻ' : canViewCustomers && booking.customer ? booking.customer.name : 'Được ẩn';
  const defs: WorkColumnMap<Booking> = {
    code: { label: 'Mã đặt hàng', kind: 'code', cell: row => row.code },
    createdAt: { label: 'Thời gian', kind: 'code', cell: row => when(row.bookedAt??row.createdAt) },
    customerCode: { label: 'Mã KH', kind: 'code', cell: row => canViewCustomers && row.customer ? row.customer.code : '—' },
    customer: { label: 'Khách hàng', kind: 'text', cell: customerOf },
    ...(canReadContact && {
      primaryPhone: { label: 'Điện thoại', kind: 'code' as const, cell: (row: Booking) => row.customer?.primaryPhone ?? '—' },
      shippingAddress: { label: 'Địa chỉ giao', kind: 'text' as const, cell: (row: Booking) => {
        const address = row.customer?.shippingAddress;
        return address ? [address.addressLine, address.ward, address.province].join(', ') : '—';
      } },
    }),
    sellerName: { label: 'Người bán', cell: row => row.sellerName ?? '—' },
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
  const list = useQuery({ queryKey: [...cacheKey, filterQuery, page, pageSize], gcTime: 0, placeholderData: keepPreviousData, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/bookings', { signal, params: { query: { ...filterQuery, page, pageSize } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu đặt.');
    return data;
  } });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: cacheKey }),
    queryClient.invalidateQueries({ queryKey: ['product-catalog'] }), queryClient.invalidateQueries({ queryKey: ['products'] })]);
  const changed = async (text?: string) => { setFailure(''); if (text) setMessage(text); await refresh(); };
  const copy = useMutation({ mutationFn: copyBooking, onSuccess: startDraft, onError: error => setFailure(error.message) });
  function change(next: Partial<Filters>) { setFilters({ ...filters, id: '', ...next }); setPage(1); setOpened(undefined); }

  const editor = canCreate && draft && <Activity mode={creating ? 'visible' : 'hidden'}><BookingCreate key={draft.key} accountId={accountId} canViewCustomers={canViewCustomers} canReadContact={canReadContact} canCreateCustomer={canCreateCustomer}
    copied={draft.copied} onClose={() => setCreating(false)}
    onSaved={saved => { setCreating(false); setDraft(undefined); change(defaults()); setOpened(saved.id); return changed(saved.code + ': ' + statuses.DRAFT); }} /></Activity>;

  const base = defaults(), panelKeys = ['period', 'from', 'to', 'sellerId', 'status', 'creatorIds', 'paymentMethod', 'starred'] as const;
  const used = panelKeys.filter(key => key !== 'from' && key !== 'to' && String(filters[key]) !== String(base[key])).length;
  const items = list.data?.items ?? [], totals = list.data?.totals;
  const narrowed = Object.keys(filterQuery).some(key => key !== 'q');
  return <>{editor}{!(editor && creating) && <div className="work-page filter-page receipt-directory booking-directory">
    <header className="work-bar"><h1>Đặt hàng</h1>
      <WorkFilterButton open={open} count={used} controls={panel} onToggle={() => setOpen(!open)} />
      <WorkSearch label="Mã phiếu đặt" placeholder="Theo mã phiếu đặt, mã web hoặc hàng" value={filters.q} onChange={q => change({ q })}
        fields={[{ name: 'q', label: 'Theo mã phiếu đặt', value: filters.q }, { name: 'product', label: 'Theo mã, tên hàng', value: filters.product },
          ...(canViewCustomers ? [{ name: 'customer', label: 'Theo mã, tên khách hàng', value: filters.customer }] : []),
          { name: 'note', label: 'Theo ghi chú', value: filters.note }]}
        onSearch={terms => change(Object.fromEntries(Object.entries(terms).map(([name, text]) => [name, text.trim()])))} />
      <div className="work-bar-actions">
        {canCreate && (canSell ? <Link className="button secondary work-create" to="/orders/pos?mode=booking"><ListToolbarIcon name="plus" /> Đặt hàng</Link>
          : <button type="button" className="button secondary work-create" onClick={() => { setMessage(''); setFailure(''); if (draft) setCreating(true); else startDraft(); }}><ListToolbarIcon name="plus" /> Đặt hàng</button>)}
        {canExport && <TableExport title="Xuất danh sách phiếu đặt" prefix="DatHang" success="Đã tạo tệp phiếu đặt." disabled={list.isPending || list.isError || !items.length}
          description={table.ids.size ? 'Xuất ' + table.ids.size + ' phiếu đã chọn.' : 'Xuất tất cả phiếu theo bộ lọc, tối đa 50.000 dòng.'}
          request={format => api.POST('/api/v1/bookings/export', { parseAs: 'blob', body: table.ids.size
            ? { format, scope: 'selected', ids: [...table.ids], filters: filterQuery } : { format, scope: 'filtered', filters: filterQuery } })} />}
        <BookingMerge rows={items} ids={table.ids} onChanged={code => { table.clear(); return changed('Đã gộp thành ' + code); }} />
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột phiếu đặt" />
        {canSettings && <Link className="button secondary list-toolbar-icon-button work-wide-only" to="/settings/orders" aria-label="Thiết lập Đơn hàng" title="Thiết lập Đơn hàng"><ListToolbarIcon name="settings" /></Link>}
      </div>
    </header>
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!open} aria-label="Bộ lọc phiếu đặt">
        <FilterDate label="Thời gian" groups={periodGroups} preset={filters.period} from={filters.from} to={filters.to}
          isValid={(from, to) => (!!from || !!to) && (!from || !to || from <= to)}
          onPreset={key => change(key ? { period: key as ReportPeriod, ...periodRange(key as Exclude<ReportPeriod, 'custom'>) } : { period: '', from: '', to: '' })}
          onRange={(from, to) => change({ from, to, period: 'custom' })} />
        <FilterGroup label="Trạng thái" choices={named(statuses)} selected={filters.status} onApply={status => change({ status: status as Status[] })} />
        {canSettings && <FilterGroup label="Phương thức thanh toán" placeholder="Chọn phương thức" choices={named(methods)} selected={filters.paymentMethod} onApply={value => change({ paymentMethod: value as PaymentMethod[] })} />}
        <FilterGroup label="Người tạo" choices={(list.data?.creatorOptions ?? []).map(x => ({ id: x.id, name: x.name + (x.active ? '' : ' (đã ngừng)') }))} selected={filters.creatorIds} onApply={creatorIds => change({ creatorIds })} />
        <SellerSelect filter value={filters.sellerId} change={sellerId => change({ sellerId })} />
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={filters.starred} onChange={event => change({ starred: event.target.checked })} /> Chỉ phiếu đánh dấu</label>
        {used > 0 && <button type="button" className="button secondary" onClick={() => change(Object.fromEntries(panelKeys.map(key => [key, base[key]])))}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={open ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={open ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} aria-expanded={open} aria-controls={panel} data-active={!open && used > 0 || undefined}
        onClick={() => setOpen(!open)}><ListToolbarIcon name={open ? 'chevronLeft' : 'chevronRight'} /></button>
      <section className="work-frame" aria-label="Danh sách phiếu đặt">
        {message && <p className="work-notice" data-tone="success" role="status">{message}</p>}
        {failure && <p className="work-notice" data-tone="error" role="alert">{failure}</p>}
        <WorkListNotices list={table} itemLabel="phiếu đặt" />
        {(filters.product || filters.customer || filters.note) && <div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={() => change({ product: '', customer: '', note: '' })}>Bỏ tìm nâng cao</button></div>}
        {list.isPending ? <p className="work-state" role="status">Đang tải phiếu đặt…</p> :
          list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng phiếu đặt">
              <WorkTable list={table} defs={defs} rows={items} selectable={canExport || items.some(b => b.canMerge)} starred={filters.starred} onStarred={starred => change({ starred })}
                totals={totals && { totalVnd: formatVnd(totals.totalVnd), ...(totals.paidVnd !== undefined && { paidVnd: formatVnd(totals.paidVnd) }) }} totalLabel="Tổng, không kể phiếu hủy, gộp, kết thúc"
                opened={opened} onOpen={setOpened} detail={booking => <BookingDetail key={booking.id} booking={booking} can={can} warehouses={list.data.cashWarehouses ?? []} reloading={list.isFetching}
                  onReload={async () => (await list.refetch()).isSuccess} onChanged={changed} onCopy={() => { setFailure(''); copy.mutate(booking); }} copying={copy.isPending} />} />
              {!items.length && <div className="work-state"><p>Không có phiếu đặt khớp bộ lọc.</p>
                {narrowed && <button type="button" className="button secondary" onClick={() => change({ ...everything, q: filters.q })}>{filters.q ? 'Tìm trong tất cả phiếu đặt' : 'Xem tất cả phiếu đặt'}</button>}</div>}
            </div>
            <ListPagination label="Phân trang phiếu đặt" itemLabel="phiếu đặt" page={page} pageSize={Number(pageSize)} pageSizes={pageSizes.map(Number)} total={list.data.total ?? 0}
              pageCount={Math.min(10000, Math.max(1, Math.ceil((list.data.total ?? 0) / Number(pageSize))))} onPage={next => { setPage(next); setOpened(undefined); }}
              onPageSize={size => { const picked = pageSizes.find(value => Number(value) === size); if (picked) setPageSize(picked); setPage(1); setOpened(undefined); }} />
          </>}
      </section>
    </div>
  </div>}</>;
}
