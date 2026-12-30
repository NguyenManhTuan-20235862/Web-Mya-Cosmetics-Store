import {PartyImport} from '../common-files/PartyImport.js';
import { CustomerDetail, customerResult, type CustomerProfile, type CustomerRights } from './CustomerDetail.js';
import { AreaFilter } from './AreaFilter.js';
import { useEffect, useId, useState } from 'react';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { FilterDate } from '../../app/FilterDate.js';
import { MoneyInput } from '../../app/MoneyInput.js';
import { useWorkList, WorkListColumns, WorkListNotices, WorkTable, type WorkColumnMap } from '../../app/WorkTable.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { Link, useSearchParams } from 'react-router';
import { TableExport } from '../products/ProductCatalogExport.js';
import { FilterGroup } from '../products/CatalogFilters.js';
import { periodGroups, periodRange, type ReportPeriod } from '../reports/report-periods.js';
import { customerSettingsPath } from './customer-settings-path.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CustomerEditor } from './CustomerEditor.js';
import { api, type components } from '@mya/api-client';
import '../suppliers/suppliers.css';
import './customers.css';

type Status = 'all' | 'active' | 'inactive';
type PageSize = 10 | 20 | 50 | 100;
type Gender = '' | 'MALE' | 'FEMALE' | 'OTHER';
const empty = { q: '', status: 'active' as Status, period: '', createdFrom: '', createdTo: '',
  invoiceCode: '', email: '', gender: '' as Gender, provinceCode: '', wardCode: '', debtMin: '', debtMax: '', creatorIds: [] as string[], starred: false };
type CustomerRow = components['schemas']['CustomerDirectoryItem'];
const fallback = ['code', 'name', 'primaryPhone', 'debtVnd', 'createdAt'];
const statuses = [['all', 'Tất cả'], ['active', 'Đang hoạt động'], ['inactive', 'Ngừng hoạt động']] as const;
const genders = [['', 'Tất cả'], ['MALE', 'Nam'], ['FEMALE', 'Nữ'], ['OTHER', 'Khác']] as const;
const panelKeys = ['status', 'period', 'createdFrom', 'createdTo', 'gender', 'provinceCode', 'wardCode', 'debtMin', 'debtMax', 'creatorIds', 'starred'] as const;
const date = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const formatDate = (value: string) => date.format(new Date(value));
const statusName = (active: boolean) => active ? 'Đang hoạt động' : 'Ngừng hoạt động';

export function Customers({ accountId, canCreate, canExport, canManageSettings, ...can }: CustomerRights & { accountId: string; canCreate: boolean; canExport: boolean; canManageSettings: boolean }) {
  const { canReadContact, canEdit, canEditAddress, debtEnabled = false, canFindInvoice = false } = can;
  const cache = useQueryClient();
  const [editor, setEditor] = useState<{ customer?: CustomerProfile } | null>(null);
  const [notice, setNotice] = useState('');
  // Keep search terms out of browser history, referrers and query strings.
  const [filters, setFilters] = useState(empty);
  const [draftQ, setDraftQ] = useState('');
  const [debtDraft, setDebtDraft] = useState({ debtMin: '', debtMax: '' });
  const [debtError, setDebtError] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  // Document links carry only the opaque profile ID, not a mutable name/phone.
  const [params]=useSearchParams();
  const linkedId=params.get('id');
  const [open,setOpen]=useState(()=>linkedId&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(linkedId)?linkedId:'');
  const filterBody = { q: filters.q, status: filters.status,
    ...(filters.createdFrom && { createdFrom: filters.createdFrom }), ...(filters.createdTo && { createdTo: filters.createdTo }),
    ...(filters.invoiceCode && { invoiceCode: filters.invoiceCode }), ...(filters.email && { email: filters.email }),
    ...(canReadContact && filters.gender && { gender: filters.gender }),
    ...(canReadContact && filters.provinceCode && { provinceCode: filters.provinceCode }),
    ...(canReadContact && filters.provinceCode && filters.wardCode && { wardCode: filters.wardCode }),
    ...(filters.debtMin && { debtMinVnd: filters.debtMin }), ...(filters.debtMax && { debtMaxVnd: filters.debtMax }),
    ...(filters.creatorIds.length && { creatorIds: filters.creatorIds }), ...(filters.starred && { starred: true }) };
  const defs: WorkColumnMap<CustomerRow> = {
    code: { label: 'Mã khách hàng', kind: 'code', cell: row => row.code },
    name: { label: 'Tên khách hàng', kind: 'text', cell: row => row.name },
    ...(canReadContact && {
      primaryPhone: { label: 'Điện thoại', kind: 'code' as const, cell: (row: CustomerRow) => row.primaryPhone ?? '—' },
      email: { label: 'Email', kind: 'text' as const, cell: (row: CustomerRow) => row.email || '—' },
    }),
    ...(debtEnabled && { debtVnd: { label: 'Nợ hiện tại', kind: 'numeric' as const, cell: (row: CustomerRow) => row.debtVnd == null ? 'Chưa đối chiếu'
      : <>{formatVnd(row.debtVnd)}{row.debtOpeningVerified === false && <small className="customers-debt-hint">Chưa chốt đầu kỳ</small>}</> } }),
    creatorName: { label: 'Người tạo', cell: row => row.creatorName ?? '—' },
    active: { label: 'Trạng thái', cell: row => <span className="work-badge" data-tone={row.active ? 'success' : undefined}>{statusName(row.active)}</span> },
    createdAt: { label: 'Ngày tạo', kind: 'code', cell: row => formatDate(row.createdAt) },
  };
  const table = useWorkList({ directory: 'CUSTOMER', defs, fallback, scope: JSON.stringify(filterBody), listKey: 'customers' });
  const list = useQuery({
    queryKey: ['customers', accountId, canReadContact, 'list', filters, page, pageSize],
    retry: false, gcTime: 0,
    queryFn: async ({ signal }) => customerResult(await api.POST('/api/v1/customers/search', {
      body: { ...filterBody, page, pageSize },
      signal,
    }), 'Không tải được danh sách khách hàng.'),
  });
  function go(next: number) { setPage(next); setOpen(''); }
  function change(next: Partial<typeof empty>) { setFilters(old => ({ ...old, ...next })); go(1); }
  /** Áp dụng khi rời ô hoặc nhấn Enter; khoảng sai thì giữ kết quả cũ và báo ngay dưới ô. Nợ âm là cửa hàng nợ khách. */
  function applyDebt() {
    const { debtMin, debtMax } = debtDraft;
    const wrong = [debtMin, debtMax].some(value => value && !/^(0|-?[1-9]\d{0,17})$/u.test(value)) || !!debtMin && !!debtMax && BigInt(debtMin) > BigInt(debtMax);
    setDebtError(wrong);
    if (!wrong && (debtMin !== filters.debtMin || debtMax !== filters.debtMax)) change(debtDraft);
  }
  useEffect(() => {
    const timer = window.setTimeout(() => { if (draftQ.trim() !== filters.q) { setFilters(old => ({ ...old, q: draftQ.trim() })); setPage(1); setOpen(''); } }, 250);
    return () => window.clearTimeout(timer);
  }, [draftQ, filters.q]);
  function clearFilters() {
    setDebtDraft({ debtMin: '', debtMax: '' }); setDebtError(false);
    change(Object.fromEntries(panelKeys.map(key => [key, empty[key]])));
  }
  const rows = list.isError ? [] : list.data?.items ?? [];
  const view = (id: string) => <CustomerDetail key={id} id={id} accountId={accountId} {...can}
    onEdit={customer => { setNotice(''); setEditor({ customer }); }} />;
  const last = Math.min(10000, Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize)));
  const panel = useId();
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const used = [filters.status !== empty.status, filters.createdFrom || filters.createdTo, filters.debtMin || filters.debtMax, filters.creatorIds.length, filters.starred,
    canReadContact && filters.gender, canReadContact && filters.provinceCode].filter(Boolean).length;
  return <div className="work-page filter-page receipt-directory customer-page">
    <header className="work-bar"><h1>Khách hàng</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={() => setFiltersOpen(value => !value)} />
      <WorkSearch label="Tìm khách hàng" placeholder={canReadContact ? 'Theo mã, tên, số điện thoại' : 'Theo mã, tên'}
        value={draftQ} onChange={setDraftQ} onSearch={values => { setDraftQ(values.q ?? ''); change(Object.fromEntries(Object.entries(values).map(([name, text]) => [name, text.trim()]))); }}
        fields={[{ name: 'q', label: canReadContact ? 'Theo mã, tên, số điện thoại' : 'Theo mã, tên', value: draftQ }, ...(canFindInvoice ? [{ name: 'invoiceCode', label: 'Theo mã hóa đơn', value: filters.invoiceCode }] : []),
          ...(canReadContact ? [{ name: 'email', label: 'Theo email', value: filters.email }] : [])]} />
      <div className="work-bar-actions">
        {canCreate && <button className="button secondary work-create" type="button" onClick={() => { setNotice(''); setEditor({}); }}><ListToolbarIcon name="plus" /> Khách hàng</button>}
        {canManageSettings && <PartyImport kind="customers" onImported={()=>{void cache.invalidateQueries({queryKey:['customers',accountId]});void cache.invalidateQueries({queryKey:['booking-customers',accountId]});void cache.invalidateQueries({queryKey:['pos-customers']});void cache.invalidateQueries({queryKey:['report-filter-options',accountId]});}}/>}
        {canExport && <TableExport title="Xuất danh sách khách hàng" prefix="KhachHang"
          description={table.ids.size ? 'Xuất ' + table.ids.size + ' hồ sơ đã chọn, không gồm thông tin liên hệ hay công nợ.'
            : 'Xuất kết quả theo bộ lọc, tối đa 50.000 dòng; chỉ có mã, tên, trạng thái và ngày tạo.'}
          disabled={list.isPending || list.isError || !list.data?.total}
          success="Đã tạo tệp danh sách khách hàng."
          request={format => api.POST('/api/v1/customers/export', { parseAs: 'blob', body: table.ids.size
            ? { format, scope: 'selected', ids: [...table.ids], filters: filterBody } : { format, scope: 'filtered', filters: filterBody } })} />}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột khách hàng" />
        {canManageSettings && <Link to={customerSettingsPath} className="button secondary list-toolbar-icon-button"
          aria-label="Thiết lập Khách hàng" title="Thiết lập Khách hàng"><ListToolbarIcon name="settings" /></Link>}
      </div>
    </header>
    {editor && <CustomerEditor {...editor} canEditAddress={canEditAddress} canEditPhoto={canEdit && canReadContact} onClose={() => setEditor(null)} onSaved={() => {
      setNotice(editor.customer ? 'Đã cập nhật hồ sơ khách hàng.' : 'Đã thêm khách hàng.');
      setEditor(null); void cache.invalidateQueries({ queryKey: ['customers', accountId] });
    }} />}
    {open&&!list.isPending&&!rows.some(row=>row.id===open)&&<div className="work-external"><button type="button" className="text-link" onClick={()=>setOpen('')}>Đóng hồ sơ</button>{view(open)}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc khách hàng">
        <FilterDate label="Ngày tạo" groups={periodGroups} preset={filters.period} from={filters.createdFrom} to={filters.createdTo}
          isValid={(from, to) => (!!from || !!to) && (!from || !to || from <= to)}
          onPreset={key => { const range = key ? periodRange(key as Exclude<ReportPeriod, 'custom'>) : { from: '', to: '' }; change({ period: key, createdFrom: range.from, createdTo: range.to }); }}
          onRange={(createdFrom, createdTo) => change({ period: 'custom', createdFrom, createdTo })} />
        <FilterGroup label="Người tạo" choices={(list.data?.creators ?? []).map(item => ({ id: item.id, name: item.name + (item.active ? '' : ' (đã ngừng)') }))}
          selected={filters.creatorIds} onApply={creatorIds => change({ creatorIds })} />
        {canReadContact && <fieldset><legend>Giới tính</legend><div className="filter-pills">{genders.map(([value, name]) =>
          <button key={value} type="button" className="filter-pill" aria-pressed={filters.gender === value} onClick={() => change({ gender: value })}>{name}</button>)}</div></fieldset>}
        {debtEnabled && <fieldset><legend>Nợ hiện tại</legend>
          <div className="supplier-range" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) applyDebt(); }}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); applyDebt(); } }}>{([['debtMin', 'Từ'], ['debtMax', 'Tới']] as const).map(([key, edge]) => <label key={key}><span>{edge}</span>
              <MoneyInput signed aria-label={'Nợ hiện tại ' + edge.toLocaleLowerCase('vi') + ' (₫)'} placeholder="Nhập giá trị" value={debtDraft[key]} aria-invalid={debtError || undefined}
                onValueChange={value => { setDebtError(false); setDebtDraft(old => ({ ...old, [key]: value })); }} /></label>)}</div>
          {debtError && <p role="alert" className="status-error">Nhập số tiền hợp lệ; Từ không lớn hơn Tới.</p>}</fieldset>}
        {canReadContact && filtersOpen && <AreaFilter province={filters.provinceCode} ward={filters.wardCode}
          onChange={(provinceCode, wardCode) => change({ provinceCode, wardCode })} />}
        <fieldset><legend>Trạng thái</legend><div className="filter-pills">{statuses.map(([value, name]) =>
          <button key={value} type="button" className="filter-pill" aria-pressed={filters.status === value} onClick={() => change({ status: value })}>{name}</button>)}</div></fieldset>
        <label className="work-choice receipt-starred-filter"><input type="checkbox" checked={filters.starred} onChange={event => change({ starred: event.target.checked })} /> Chỉ khách đánh dấu</label>
        {used > 0 && <button type="button" className="button secondary" onClick={clearFilters}>Xóa bộ lọc</button>}
      </aside>
      <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
        aria-expanded={filtersOpen} aria-controls={panel} data-active={!filtersOpen && used > 0 || undefined}
        onClick={() => setFiltersOpen(value => !value)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
      <section className="work-frame" aria-label="Danh sách khách hàng" aria-busy={list.isPending}>
        {notice && <p role="status" className="work-notice" data-tone="success">{notice}</p>}
        <WorkListNotices list={table} itemLabel="khách hàng" />
        {(filters.invoiceCode || filters.email) && <div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={() => change({ invoiceCode: '', email: '' })}>Bỏ tìm nâng cao</button></div>}
        {list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : list.isPending ?
          <p className="work-state" role="status">Đang tải danh sách…</p> :
          <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng khách hàng">
              <WorkTable list={table} defs={defs} rows={rows} lead="name" selectable={canExport} starred={filters.starred} onStarred={starred => change({ starred })} opened={open || undefined} onOpen={id => setOpen(id ?? '')}
                detail={row=>view(row.id)} />
              {rows.length === 0 && <div className="work-state"><p>Không có khách hàng phù hợp.</p>
                {filters.status !== 'all' && <button type="button" className="button secondary" onClick={() => change({ status: 'all' })}>Tìm cả khách ngừng hoạt động</button>}</div>}
            </div>
            <ListPagination label="Phân trang khách hàng" itemLabel="khách hàng" page={page} pageCount={last} pageSize={pageSize} pageSizes={[10, 20, 50, 100]}
              total={list.data.total} onPage={go} onPageSize={size => { setPageSize(size as PageSize); go(1); }} />
          </>}
      </section>
    </div>
  </div>;
}
