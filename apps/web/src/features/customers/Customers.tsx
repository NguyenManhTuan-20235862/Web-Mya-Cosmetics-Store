import { CustomerDebt } from './CustomerDebt.js';
import { Fragment, useId, useState } from 'react';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkFilterButton, WorkRetry, WorkSearch } from '../../app/WorkSearch.js';
import { Link } from 'react-router';
import { TableExport } from '../products/ProductCatalogExport.js';
import { customerSettingsPath } from './customer-settings-path.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CustomerLocations } from './CustomerLocations.js';
import { CustomerEditor } from './CustomerEditor.js';
import { api, type components } from '@mya/api-client';
import './customers.css';

type Status = 'all' | 'active' | 'inactive';
type PageSize = 10 | 20 | 50 | 100;
const empty = { q: '', status: 'active' as Status, createdFrom: '', createdTo: '' };
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const formatDate = (value: string) => date.format(new Date(value));
const statusName = (active: boolean) => active ? 'Đang hoạt động' : 'Ngừng hoạt động';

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

export function Customers({ accountId, canReadContact, canCreate, canEdit, canEditAddress, canDeactivate, canReactivate, canExport, canManageSettings, debtEnabled=false }: {
  accountId: string; canReadContact: boolean; canCreate: boolean; canEdit: boolean;
  canEditAddress: boolean; canDeactivate: boolean; canReactivate: boolean; canExport: boolean; canManageSettings: boolean; debtEnabled?: boolean;
}) {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<{ customer?: Profile } | null>(null);
  const [notice, setNotice] = useState('');
  // Keep search terms out of browser history, referrers and query strings.
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [open, setOpen] = useState('');
  const list = useQuery({
    queryKey: ['customers', accountId, canReadContact, 'list', filters, page, pageSize],
    retry: false, gcTime: 0,
    queryFn: async ({ signal }) => result(await api.POST('/api/v1/customers/search', {
      body: { q: filters.q, status: filters.status, page, pageSize,
        ...(filters.createdFrom ? { createdFrom: filters.createdFrom } : {}),
        ...(filters.createdTo ? { createdTo: filters.createdTo } : {}) },
      signal,
    }), 'Không tải được danh sách khách hàng.'),
  });
  function go(next: number) { setPage(next); setOpen(''); }
  function apply() {
    if (draft.createdFrom && draft.createdTo && draft.createdFrom > draft.createdTo) {
      setError('Ngày đến phải từ ngày bắt đầu trở đi.');
      return;
    }
    setError(''); setSelected([]); setFilters({ ...draft, q: draft.q.trim() }); go(1);
  }
  const rows = list.isError ? [] : list.data?.items ?? [];
  const last = Math.min(10000, Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize)));
  const panel = useId();
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const used = [filters.status !== empty.status, filters.createdFrom, filters.createdTo].filter(Boolean).length;
  const colCount = (canReadContact ? 5 : 4) + (canExport ? 1 : 0);
  return <div className="work-page">
    <header className="work-bar"><h1>Khách hàng</h1>
      <WorkFilterButton open={filtersOpen} count={used} controls={panel} onToggle={() => setFiltersOpen(value => !value)} />
      <WorkSearch label="Tìm khách hàng" placeholder={canReadContact ? 'Mã, tên hoặc điện thoại' : 'Mã hoặc tên'}
        value={draft.q} onChange={q => setDraft({ ...draft, q })} onSearch={apply} />
      <div className="work-bar-actions">
        {canManageSettings && <Link to={customerSettingsPath} className="button secondary list-toolbar-icon-button"
          aria-label="Thiết lập Khách hàng" title="Thiết lập Khách hàng"><ListToolbarIcon name="settings" /></Link>}
        {canExport && <TableExport title="Xuất danh sách khách hàng" prefix="KhachHang"
          description={selected.length ? 'Xuất ' + selected.length + ' hồ sơ đã chọn, không gồm thông tin liên hệ hay công nợ.'
            : 'Xuất kết quả theo bộ lọc, tối đa 50.000 dòng; chỉ có mã, tên, trạng thái và ngày tạo.'}
          disabled={list.isPending || list.isError || !list.data?.total}
          success="Đã tạo tệp danh sách khách hàng."
          request={format => api.POST('/api/v1/customers/export', { parseAs: 'blob', body: selected.length
            ? { format, scope: 'selected', ids: selected }
            : { format, scope: 'filtered', filters: { q: filters.q, status: filters.status,
              ...(filters.createdFrom ? { createdFrom: filters.createdFrom } : {}),
              ...(filters.createdTo ? { createdTo: filters.createdTo } : {}) } },
          })} />}
        {canCreate && <button className="button" type="button" onClick={() => { setNotice(''); setEditor({}); }}><ListToolbarIcon name="plus" /> Thêm khách hàng</button>}
      </div>
    </header>
    {editor && <CustomerEditor {...editor} canEditAddress={canEditAddress} onClose={() => setEditor(null)} onSaved={() => {
      setNotice(editor.customer ? 'Đã cập nhật hồ sơ khách hàng.' : 'Đã thêm khách hàng.');
      setEditor(null); void cache.invalidateQueries({ queryKey: ['customers', accountId] });
    }} />}
    <div className="work-body">
      <aside className="work-filter" id={panel} hidden={!filtersOpen} aria-label="Bộ lọc khách hàng">
        <form className="work-form" onSubmit={event => { event.preventDefault(); apply(); }}>
          <label className="field">Trạng thái
            <select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Status })}>
              <option value="all">Tất cả</option><option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option>
            </select>
          </label>
          <label className="field">Ngày tạo từ<input type="date" value={draft.createdFrom} max="9999-12-31"
            onChange={event => { setError(''); setDraft({ ...draft, createdFrom: event.target.value }); }} /></label>
          <label className="field">Ngày tạo đến<input type="date" value={draft.createdTo} max="9999-12-31" aria-invalid={Boolean(error)}
            aria-describedby={error ? 'customer-date-error' : undefined}
            onChange={event => { setError(''); setDraft({ ...draft, createdTo: event.target.value }); }} /></label>
          {error && <p id="customer-date-error" className="status-error" role="alert">{error}</p>}
          <div className="work-filter-actions">
            <button className="button">Lọc</button>
            <button type="button" className="button secondary" onClick={() => { setError(''); setDraft(empty); setFilters(empty); setSelected([]); go(1); }}>Đặt lại</button>
          </div>
        </form>
      </aside>
      <section className="work-frame" aria-label="Danh sách khách hàng" aria-busy={list.isPending}>
        {notice && <p role="status" className="work-notice" data-tone="success">{notice}</p>}
        {selected.length > 0 && <div className="work-notice" data-tone="selected"><span>Đã chọn {selected.length} khách hàng</span>
          <button type="button" className="button secondary" onClick={() => setSelected([])}>Bỏ chọn</button></div>}
        {list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : list.isPending ?
          <p className="work-state" role="status">Đang tải danh sách…</p> :
          <>
            <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng khách hàng">
              <table className="work-table">
                <thead><tr>{canExport && <th scope="col" className="work-check"><span className="sr-only">Chọn</span></th>}<th scope="col">Mã khách hàng</th><th scope="col">Tên khách hàng</th>
                  {canReadContact && <th scope="col">Điện thoại</th>}<th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th>
                </tr></thead>
                <tbody>
                  {rows.map(row => <Fragment key={row.id}>
                    <tr data-open={open === row.id || undefined}>
                      {canExport && <td className="work-check"><input type="checkbox" aria-label={'Chọn ' + row.code} checked={selected.includes(row.id)}
                        disabled={selected.length >= 5000 && !selected.includes(row.id)} onChange={event => setSelected(previous =>
                          event.target.checked ? [...previous, row.id] : previous.filter(id => id !== row.id))} /></td>}
                      <th scope="row" className="work-code"><button type="button" className="work-row-button"
                        aria-expanded={open === row.id} aria-controls={open === row.id ? 'customer-' + row.id : undefined}
                        onClick={() => setOpen(open === row.id ? '' : row.id)}>{row.code}</button></th>
                      <td className="work-text">{row.name}</td>{canReadContact && <td className="work-code">{row.primaryPhone ?? '—'}</td>}
                      <td><span className="work-badge" data-tone={row.active ? 'success' : undefined}>{statusName(row.active)}</span></td>
                      <td className="work-code">{formatDate(row.createdAt)}</td>
                    </tr>
                    {open === row.id && <tr><td colSpan={colCount} className="work-detail-cell"><section className="work-detail" id={'customer-' + row.id} aria-label="Hồ sơ khách hàng">
                      <CustomerDetail id={row.id} accountId={accountId} canReadContact={canReadContact} canEditAddress={canEditAddress}
                        canDeactivate={canDeactivate} canReactivate={canReactivate}
                        edit={canEdit ? (customer => { setNotice(''); setEditor({ customer }); }) : undefined} />
                      {debtEnabled&&<CustomerDebt id={row.id} accountId={accountId}/>}
                    </section></td></tr>}
                  </Fragment>)}
                </tbody>
              </table>
              {rows.length === 0 && <p className="work-state">Không có khách hàng phù hợp.</p>}
            </div>
            <ListPagination label="Phân trang khách hàng" itemLabel="khách hàng" page={page} pageCount={last} pageSize={pageSize} pageSizes={[10, 20, 50, 100]}
              total={list.data.total} onPage={go} onPageSize={size => { setPageSize(size as PageSize); go(1); }} />
          </>}
      </section>
    </div>
  </div>;
}
