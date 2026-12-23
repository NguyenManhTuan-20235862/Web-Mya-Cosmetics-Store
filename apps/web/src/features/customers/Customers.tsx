import { CustomerDebt } from './CustomerDebt.js';
import { Fragment, useState, type FormEvent } from 'react';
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

function Retry({ error, retry }: { error: Error; retry: () => void }) {
  return <div className="customers-state">
    <p className="status-error" role="alert">{error.message}</p>
    <button type="button" className="button secondary" onClick={retry}>Thử lại</button>
  </div>;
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
  if (detail.isError) return <Retry error={detail.error} retry={() => void detail.refetch()} />;
  if (detail.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  const row = detail.data;
  const fields = [
    ['Mã khách hàng', row.code], ['Tên khách hàng', row.name], ['Trạng thái', statusName(row.active)],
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
  return <><div className="customers-actions">
    {edit && <button className="button secondary" type="button" onClick={() => edit(row)}>Sửa hồ sơ</button>}
    {(row.active ? canDeactivate : canReactivate) && <button className="button secondary" type="button" disabled={pending}
      onClick={() => void toggleStatus()}>{row.active ? 'Ngừng hoạt động' : 'Kích hoạt lại'}</button>}
    </div>
    {issue && <p role="alert" className="status-error">{issue}</p>}
    <dl className="customers-profile">{fields.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value || 'Chưa có'}</dd></div>)}</dl>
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
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.createdFrom && draft.createdTo && draft.createdFrom > draft.createdTo) {
      setError('Ngày đến phải từ ngày bắt đầu trở đi.');
      return;
    }
    setError(''); setSelected([]); setFilters({ ...draft, q: draft.q.trim() }); go(1);
  }
  const rows = list.isError ? [] : list.data?.items ?? [];
  const last = Math.min(10000, Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize)));
  const colCount = (canReadContact ? 5 : 4) + (canExport ? 1 : 0);
  return <div className="customers-page">
    <header className="customers-heading"><div><h1>Khách hàng</h1><p>Tra cứu danh sách và thông tin hồ sơ.</p></div>
      <div className="customers-actions">
        {canManageSettings && <Link to={customerSettingsPath} className="button secondary">Thiết lập Khách hàng</Link>}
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
        {canCreate && <button className="button" type="button" onClick={() => { setNotice(''); setEditor({}); }}>Thêm khách hàng</button>}
      </div>
    </header>
    {notice && <p role="status">{notice}</p>}
    {editor && <CustomerEditor {...editor} canEditAddress={canEditAddress} onClose={() => setEditor(null)} onSaved={() => {
      setNotice(editor.customer ? 'Đã cập nhật hồ sơ khách hàng.' : 'Đã thêm khách hàng.');
      setEditor(null); void cache.invalidateQueries({ queryKey: ['customers', accountId] });
    }} />}
    <form className="card customers-filters" onSubmit={apply}>
      <label className="customers-search">Tìm khách hàng
        <input type="search" maxLength={100} placeholder={canReadContact ? 'Mã, tên hoặc điện thoại' : 'Mã hoặc tên'}
          value={draft.q} onChange={event => setDraft({ ...draft, q: event.target.value })} />
      </label>
      <label>Trạng thái
        <select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Status })}>
          <option value="all">Tất cả</option><option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option>
        </select>
      </label>
      <label>Ngày tạo từ<input type="date" value={draft.createdFrom} max="9999-12-31"
        onChange={event => { setError(''); setDraft({ ...draft, createdFrom: event.target.value }); }} /></label>
      <label>Ngày tạo đến<input type="date" value={draft.createdTo} max="9999-12-31" aria-invalid={Boolean(error)}
        aria-describedby={error ? 'customer-date-error' : undefined}
        onChange={event => { setError(''); setDraft({ ...draft, createdTo: event.target.value }); }} /></label>
      <div className="customers-actions">
        <button className="button">Lọc</button>
        <button type="button" className="button secondary" onClick={() => { setError(''); setDraft(empty); setFilters(empty); setSelected([]); go(1); }}>Đặt lại</button>
      </div>
      {error && <p id="customer-date-error" className="status-error" role="alert">{error}</p>}
    </form>
    <section className="card customers-table-card" aria-label="Danh sách khách hàng" aria-busy={list.isPending}>
      {list.isError ? <Retry error={list.error} retry={() => void list.refetch()} /> : list.isPending ?
        <p className="customers-state" role="status">Đang tải danh sách…</p> :
        <>
          <div className="customers-scroll" tabIndex={0} role="region" aria-label="Bảng khách hàng">
            <table>
              <thead><tr>{canExport && <th scope="col">Chọn</th>}<th scope="col">Mã khách hàng</th><th scope="col">Tên khách hàng</th>
                {canReadContact && <th scope="col">Điện thoại</th>}<th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th>
              </tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={colCount}>Không có khách hàng phù hợp.</td></tr>}
                {rows.map(row => <Fragment key={row.id}>
                  <tr data-selected={open === row.id || undefined}>
                    {canExport && <td><input type="checkbox" aria-label={'Chọn ' + row.code} checked={selected.includes(row.id)}
                      disabled={selected.length >= 5000 && !selected.includes(row.id)} onChange={event => setSelected(previous =>
                        event.target.checked ? [...previous, row.id] : previous.filter(id => id !== row.id))} /></td>}
                    <th scope="row"><button type="button" className="customers-code"
                      aria-expanded={open === row.id} aria-controls={open === row.id ? 'customer-' + row.id : undefined}
                      onClick={() => setOpen(open === row.id ? '' : row.id)}>{row.code}</button></th>
                    <td>{row.name}</td>{canReadContact && <td>{row.primaryPhone ?? '—'}</td>}
                    <td><span className="customers-status" data-active={row.active}>{statusName(row.active)}</span></td>
                    <td>{formatDate(row.createdAt)}</td>
                  </tr>
                  {open === row.id && <tr><td colSpan={colCount}><section id={'customer-' + row.id} aria-label="Hồ sơ khách hàng">
                    <h2>Thông tin hồ sơ</h2><CustomerDetail id={row.id} accountId={accountId} canReadContact={canReadContact} canEditAddress={canEditAddress}
                      canDeactivate={canDeactivate} canReactivate={canReactivate}
                      edit={canEdit ? (customer => { setNotice(''); setEditor({ customer }); }) : undefined} />
                    {debtEnabled&&<CustomerDebt id={row.id} accountId={accountId}/>}
                  </section></td></tr>}
                </Fragment>)}
              </tbody>
            </table>
          </div>
          <div className="customers-pagination">
            <span role="status">{new Intl.NumberFormat('vi-VN').format(list.data.total)} khách hàng</span>
            <label>Số dòng <select value={pageSize} onChange={event => { setPageSize(Number(event.target.value) as PageSize); go(1); }}>
              {[10, 20, 50, 100].map(size => <option key={size}>{size}</option>)}
            </select></label>
            <button type="button" className="button secondary" disabled={page <= 1} onClick={() => go(page - 1)}>Trang trước</button>
            <span>Trang {page}{page <= last ? ' / ' + last : ''}</span>
            <button type="button" className="button secondary" disabled={page >= last} onClick={() => go(page + 1)}>Trang sau</button>
          </div>
        </>}
    </section>
  </div>;
}
