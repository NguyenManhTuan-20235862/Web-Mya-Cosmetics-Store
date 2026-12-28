import {PartyImport} from '../common-files/PartyImport.js';
import { CustomerDebt } from './CustomerDebt.js';
import {CustomerPhoto} from './CustomerPhoto.js';
import {CustomerSalesPeriod} from './CustomerSalesPeriod.js';
import { AreaFilter } from './AreaFilter.js';
import { useId, useState } from 'react';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { CheckList } from '../../app/CheckList.js';
import { peopleOptions, useWorkList, WorkListColumns, WorkListNotices, WorkTable, type WorkColumnMap } from '../../app/WorkTable.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { Link, useSearchParams } from 'react-router';
import { TableExport } from '../products/ProductCatalogExport.js';
import { customerSettingsPath } from './customer-settings-path.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CustomerLocations } from './CustomerLocations.js';
import { CustomerEditor } from './CustomerEditor.js';
import { api, type components } from '@mya/api-client';
import './customers.css';

type Status = 'all' | 'active' | 'inactive';
type PageSize = 10 | 20 | 50 | 100;
type Gender = '' | 'MALE' | 'FEMALE' | 'OTHER';
const empty = { q: '', status: 'active' as Status, createdFrom: '', createdTo: '',
  invoiceCode: '', email: '', gender: '' as Gender, provinceCode: '', wardCode: '', debtMin: '', debtMax: '', creatorIds: [] as string[], starred: false };
type CustomerRow = components['schemas']['CustomerDirectoryItem'];
const fallback = ['code', 'name', 'primaryPhone', 'active', 'createdAt'];
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const formatDate = (value: string) => date.format(new Date(value));
const statusName = (active: boolean) => active ? 'Đang hoạt động' : 'Ngừng hoạt động';

/** Khoảng nợ cho phép số âm (cửa hàng nợ khách) nên không dùng MoneyInput; thêm dấu chấm khi rời ô. */
const debtDigits = (value: string) => value.trim().replace(/[.\s]/gu, '');
const debtText = (value: string) => /^-?\d{1,18}$/u.test(debtDigits(value)) ? debtDigits(value).replace(/\B(?=(?:\d{3})+$)/gu, '.') : value;

function result<T>(value: { data?: T | undefined; response: Response }, fallback: string): T {
  if (value.response.status === 403) {
    window.dispatchEvent(new Event('mya:permission-denied'));
    throw new Error('Bạn chưa được cấp quyền xem hồ sơ khách hàng.');
  }
  if (value.response.status === 404) throw new Error('Không tìm thấy khách hàng.');
  if (value.data === undefined) throw new Error(fallback);
  return value.data;
}

type Profile = components['schemas']['CustomerDirectoryDetail'];

function CustomerDetail({ id, accountId, canReadContact, edit, canEditAddress, canDeactivate, canReactivate }: {
  id: string; accountId: string; canReadContact: boolean; canEditAddress: boolean; canDeactivate: boolean; canReactivate: boolean; edit?: ((customer: Profile) => void) | undefined;
}) {
  const cache = useQueryClient();
  const [issue, setIssue] = useState('');
  const [pending, setPending] = useState(false);
  const detail = useQuery({
    queryKey: ['customers', accountId, canReadContact, 'detail', id],
    retry: false, gcTime: 0,
    queryFn: async ({ signal }) => result(await api.GET('/api/v1/customers/{id}', { params: { path: { id } }, signal }),
      'Không tải được hồ sơ khách hàng.'),
  });
  if (detail.isError) return <WorkRetry onRetry={() => void detail.refetch()}>{detail.error.message}</WorkRetry>;
  if (detail.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  const row = detail.data;
  const fields = [
    ['Mã khách hàng', row.code],
    ['Người tạo', row.creatorName], ['Ngày tạo', formatDate(row.createdAt)],
    ...(canReadContact && 'primaryPhone' in row ? [
      ['Điện thoại chính', row.primaryPhone], ['Điện thoại phụ', row.secondaryPhone], ['Địa chỉ hồ sơ', row.profileAddress],
      ['Email', row.email], ['Giới tính', row.gender ? ({ FEMALE: 'Nữ', MALE: 'Nam', OTHER: 'Khác' }[row.gender]) : null],
      ['Ngày sinh', row.birthDate ? formatDate(row.birthDate) : null], ['Facebook', row.facebook], ['Ghi chú', row.notes],
    ] : []),
  ];
  async function toggleStatus() {
    if (pending || (!row.active ? !canReactivate : !canDeactivate)) return;
    if (!window.confirm(row.active ? 'Ngừng hoạt động khách hàng này? Hồ sơ và lịch sử được giữ nguyên.' : 'Kích hoạt lại khách hàng này?')) return;
    setPending(true); setIssue('');
    try {
      const response = await api.PATCH('/api/v1/customers/{id}/status', {
        params: { path: { id } }, body: { active: !row.active, expectedVersion: row.version },
      });
      if (response.data) await cache.invalidateQueries({ queryKey: ['customers', accountId] });
      else {
        if (response.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
        setIssue(response.error?.detail ?? 'Không đổi được trạng thái.');
      }
    } catch { setIssue('Mất kết nối. Vui lòng thử lại.'); }
    finally { setPending(false); }
  }
  return <>
    <div className="work-detail-head"><h2>{row.name}</h2><span className="work-badge" data-tone={row.active ? 'success' : undefined}>{statusName(row.active)}</span></div>
    {canReadContact&&<CustomerPhoto key={id} id={id} name={row.name} version={row.version} hasPhoto={row.hasPhoto??false} canEdit={!!edit} updated={()=>void cache.invalidateQueries({queryKey:['customers',accountId]})}/>}
    <dl className="work-facts">{fields.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value || 'Chưa có'}</dd></div>)}</dl>
    {issue && <p role="alert" className="status-error">{issue}</p>}
    {(edit || (row.active ? canDeactivate : canReactivate)) && <div className="work-detail-actions">
      {edit && <button className="button secondary" type="button" onClick={() => edit(row)}><ListToolbarIcon name="pencil" /> Sửa hồ sơ</button>}
      {(row.active ? canDeactivate : canReactivate) && <button className={'button secondary' + (row.active ? ' work-danger' : '')} type="button" disabled={pending}
        onClick={() => void toggleStatus()}>{row.active ? 'Ngừng hoạt động' : 'Kích hoạt lại'}</button>}
    </div>}
    {canReadContact && <CustomerLocations id={id} accountId={accountId} canEdit={canEditAddress} />}</>;
}

export function Customers({ accountId, canReadContact, canCreate, canEdit, canEditAddress, canDeactivate, canReactivate, canExport, canManageSettings, debtEnabled=false, salesPeriodEnabled=false, canFindInvoice=false }: {
  accountId: string; canReadContact: boolean; canCreate: boolean; canEdit: boolean;
  canEditAddress: boolean; canDeactivate: boolean; canReactivate: boolean; canExport: boolean; canManageSettings: boolean; debtEnabled?: boolean; salesPeriodEnabled?:boolean; canFindInvoice?: boolean;
}) {
  const cache = useQueryClient();
  const [editor, setEditor] = useState<{ customer?: Profile } | null>(null);
  const [notice, setNotice] = useState('');
  // Keep search terms out of browser history, referrers and query strings.
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const [error, setError] = useState('');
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
    queryFn: async ({ signal }) => result(await api.POST('/api/v1/customers/search', {
      body: { ...filterBody, page, pageSize },
      signal,
    }), 'Không tải được danh sách khách hàng.'),
  });
  function go(next: number) { setPage(next); setOpen(''); }
  function apply(search?: Record<string, string>) {
    if (draft.createdFrom && draft.createdTo && draft.createdFrom > draft.createdTo) {
      setError('Ngày đến phải từ ngày bắt đầu trở đi.');
      return;
    }
    const next = { ...draft, ...search, q: (search?.q ?? draft.q).trim(), debtMin: debtDigits(draft.debtMin), debtMax: debtDigits(draft.debtMax) };
    if ([next.debtMin, next.debtMax].some(value => value && !/^-?\d{1,18}$/u.test(value)) ||
        next.debtMin && next.debtMax && BigInt(next.debtMin) > BigInt(next.debtMax)) {
      setError('Khoảng nợ phải là số tiền, giá trị từ không lớn hơn giá trị đến.');
      return;
    }
    setError(''); setDraft({ ...next, debtMin: debtText(next.debtMin), debtMax: debtText(next.debtMax) }); setFilters(next); go(1);
  }
  const rows = list.isError ? [] : list.data?.items ?? [];
  const view=(id:string)=><section className="work-detail" aria-label="Hồ sơ khách hàng">
    <CustomerDetail id={id} accountId={accountId} canReadContact={canReadContact} canEditAddress={canEditAddress}
      canDeactivate={canDeactivate} canReactivate={canReactivate}
      edit={canEdit ? (customer => { setNotice(''); setEditor({ customer }); }) : undefined}/>
    {salesPeriodEnabled&&<CustomerSalesPeriod key={id} id={id} accountId={accountId}/>}
    {debtEnabled&&<CustomerDebt id={id} accountId={accountId}/>}
  </section>;
  const last = Math.min(10000, Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize)));
  const panel = useId();
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const used = [filters.status !== empty.status, filters.createdFrom, filters.createdTo, filters.debtMin || filters.debtMax, filters.creatorIds.length, filters.starred,
    canReadContact && filters.gender, canReadContact && filters.provinceCode].filter(Boolean).length;
  return <div className="work-page">
    <header className="work-bar"><h1>Khách hàng</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={() => setFiltersOpen(value => !value)} />
      <WorkSearch label="Tìm khách hàng" placeholder={canReadContact ? 'Mã, tên hoặc điện thoại' : 'Mã hoặc tên'}
        value={draft.q} onChange={q => setDraft({ ...draft, q })} onSearch={apply}
        fields={[...(canFindInvoice ? [{ name: 'invoiceCode', label: 'Theo mã hóa đơn', value: filters.invoiceCode }] : []),
          ...(canReadContact ? [{ name: 'email', label: 'Theo email', value: filters.email }] : [])]} />
      <div className="work-bar-actions">
        {canManageSettings && <PartyImport kind="customers" onImported={()=>{void cache.invalidateQueries({queryKey:['customers',accountId]});void cache.invalidateQueries({queryKey:['booking-customers',accountId]});void cache.invalidateQueries({queryKey:['pos-customers']});void cache.invalidateQueries({queryKey:['report-filter-options',accountId]});}}/>}
        {canManageSettings && <Link to={customerSettingsPath} className="button secondary list-toolbar-icon-button"
          aria-label="Thiết lập Khách hàng" title="Thiết lập Khách hàng"><ListToolbarIcon name="settings" /></Link>}
        {canExport && <TableExport title="Xuất danh sách khách hàng" prefix="KhachHang"
          description={table.ids.size ? 'Xuất ' + table.ids.size + ' hồ sơ đã chọn, không gồm thông tin liên hệ hay công nợ.'
            : 'Xuất kết quả theo bộ lọc, tối đa 50.000 dòng; chỉ có mã, tên, trạng thái và ngày tạo.'}
          disabled={list.isPending || list.isError || !list.data?.total}
          success="Đã tạo tệp danh sách khách hàng."
          request={format => api.POST('/api/v1/customers/export', { parseAs: 'blob', body: table.ids.size
            ? { format, scope: 'selected', ids: [...table.ids], filters: filterBody } : { format, scope: 'filtered', filters: filterBody } })} />}
        <WorkListColumns list={table} defs={defs} title="Cấu hình cột khách hàng" />
        {canCreate && <button className="button" type="button" onClick={() => { setNotice(''); setEditor({}); }}><ListToolbarIcon name="plus" /> Thêm khách hàng</button>}
      </div>
    </header>
    {editor && <CustomerEditor {...editor} canEditAddress={canEditAddress} onClose={() => setEditor(null)} onSaved={() => {
      setNotice(editor.customer ? 'Đã cập nhật hồ sơ khách hàng.' : 'Đã thêm khách hàng.');
      setEditor(null); void cache.invalidateQueries({ queryKey: ['customers', accountId] });
    }} />}
    {open&&!list.isPending&&!rows.some(row=>row.id===open)&&<div className="work-external"><button type="button" className="text-link" onClick={()=>setOpen('')}>Đóng hồ sơ</button>{view(open)}</div>}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc khách hàng">
        <form className="work-form" onSubmit={event => { event.preventDefault(); apply(); }}>
          <label className="field">Trạng thái
            <select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Status })}>
              <option value="all">Tất cả</option><option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option>
            </select>
          </label>
          {canReadContact && <>
            <label className="field">Giới tính<select value={draft.gender} onChange={event => setDraft(value => ({ ...value, gender: event.target.value as Gender }))}>
              <option value="">Tất cả</option><option value="MALE">Nam</option><option value="FEMALE">Nữ</option><option value="OTHER">Khác</option>
            </select></label>
            {filtersOpen && <AreaFilter province={draft.provinceCode} ward={draft.wardCode}
              onChange={(provinceCode, wardCode) => setDraft(value => ({ ...value, provinceCode, wardCode }))} />}
          </>}
          <label className="field">Ngày tạo từ<input type="date" value={draft.createdFrom} max="9999-12-31"
            onChange={event => { setError(''); setDraft({ ...draft, createdFrom: event.target.value }); }} /></label>
          <label className="field">Ngày tạo đến<input type="date" value={draft.createdTo} max="9999-12-31" aria-invalid={Boolean(error)}
            aria-describedby={error ? 'customer-date-error' : undefined}
            onChange={event => { setError(''); setDraft({ ...draft, createdTo: event.target.value }); }} /></label>
          {debtEnabled && <><label className="field">Nợ từ (₫)<input inputMode="numeric" maxLength={24} value={draft.debtMin}
            onChange={event => { setError(''); setDraft({ ...draft, debtMin: event.target.value }); }} onBlur={() => setDraft(value => ({ ...value, debtMin: debtText(value.debtMin) }))} /></label>
          <label className="field">Nợ đến (₫)<input inputMode="numeric" maxLength={24} value={draft.debtMax}
            onChange={event => { setError(''); setDraft({ ...draft, debtMax: event.target.value }); }} onBlur={() => setDraft(value => ({ ...value, debtMax: debtText(value.debtMax) }))} /></label></>}
          <CheckList label="Người tạo" options={peopleOptions(list.data?.creators)} value={draft.creatorIds} onChange={creatorIds => setDraft({ ...draft, creatorIds })} />
          <label className="work-choice"><input type="checkbox" checked={draft.starred} onChange={event => setDraft({ ...draft, starred: event.target.checked })} /> Chỉ khách đánh dấu</label>
          {error && <p id="customer-date-error" className="status-error" role="alert">{error}</p>}
          <div className="work-filter-actions">
            <button className="button">Lọc</button>
            <button type="button" className="button secondary" onClick={() => { setError(''); setDraft(empty); setFilters(empty); go(1); }}>Đặt lại</button>
          </div>
        </form>
      </aside>
      <section className="work-frame" aria-label="Danh sách khách hàng" aria-busy={list.isPending}>
        {notice && <p role="status" className="work-notice" data-tone="success">{notice}</p>}
        <WorkListNotices list={table} itemLabel="khách hàng" />
        {(filters.invoiceCode || filters.email) && <div className="work-notice"><span>Đang áp dụng điều kiện tìm nâng cao.</span>
          <button type="button" className="button secondary" onClick={() => { const next = { ...filters, invoiceCode: '', email: '' }; setDraft(next); setFilters(next); go(1); }}>Bỏ tìm nâng cao</button></div>}
        {list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : list.isPending ?
          <p className="work-state" role="status">Đang tải danh sách…</p> :
          <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng khách hàng">
              <WorkTable list={table} defs={defs} rows={rows} lead="name" selectable={canExport} opened={open || undefined} onOpen={id => setOpen(id ?? '')}
                detail={row=>view(row.id)} />
              {rows.length === 0 && <p className="work-state">Không có khách hàng phù hợp.</p>}
            </div>
            <ListPagination label="Phân trang khách hàng" itemLabel="khách hàng" page={page} pageCount={last} pageSize={pageSize} pageSizes={[10, 20, 50, 100]}
              total={list.data.total} onPage={go} onPageSize={size => { setPageSize(size as PageSize); go(1); }} />
          </>}
      </section>
    </div>
  </div>;
}
