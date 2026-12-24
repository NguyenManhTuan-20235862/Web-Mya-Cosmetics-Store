import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { api } from '@mya/api-client';
import { StaffAction } from './StaffAction.js';
import { StaffPermissions } from './StaffPermissions.js';
import './user-settings.css';

export const usersSettingsPath = '/settings/users';
const sizes = [10, 20, 50] as const;
const integer = new Intl.NumberFormat('vi-VN');
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu;
const roleLabel = { ADMIN: 'Admin', STAFF: 'Staff' } as const;

function StateBadge({ active }: { active: boolean }) {
  return <span className={'user-state ' + (active ? 'is-active' : 'is-inactive')}>
    {active ? 'Đang hoạt động' : 'Ngừng hoạt động'}
  </span>;
}

function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="user-error"><p className="status-error" role="alert">{message}</p>
    <button type="button" className="button secondary" onClick={onRetry}>Thử lại</button></div>;
}

function AccountDetail({ id, viewerId, close }: { id: string; viewerId: string; close: () => void }) {
  const query = useQuery({
    queryKey: ['user-directory', viewerId, 'detail', id],
    enabled: uuid.test(id),
    queryFn: async ({ signal }) => {
      const result = await api.GET('/api/v1/users/{id}', { params: { path: { id } }, signal });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không tải được tài khoản.');
      return result.data;
    },
  });
  const account = query.data;
  const info: { label: string; content: ReactNode }[] = account ? [
    { label: 'Tên hiển thị', content: <>{account.displayName}{account.isSelf && ' (Tôi)'}</> },
    { label: 'Tên đăng nhập', content: account.username ?? '—' },
    { label: 'Điện thoại', content: account.phone ?? '—' },
    { label: 'Email', content: account.email ?? '—' },
    { label: 'Vai trò', content: roleLabel[account.role] },
    { label: 'Trạng thái tài khoản', content: <StateBadge active={account.active} /> },
    { label: 'Hồ sơ nhân viên', content: account.employee?.displayName ?? 'Chưa liên kết' },
    ...(account.employee ? [{ label: 'Trạng thái hồ sơ nhân viên', content: <StateBadge active={account.employee.active} /> }] : []),
  ] : [];
  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content user-detail-dialog" onCloseAutoFocus={event => {
        event.preventDefault();
        (document.getElementById('user-open-' + id) ?? document.getElementById('users-title'))?.focus();
      }}>
        <Dialog.Title>Chi tiết tài khoản</Dialog.Title>
        <Dialog.Description>Thông tin tài khoản và hồ sơ nhân viên đã liên kết.</Dialog.Description>
        {!uuid.test(id) ? <p role="alert" className="status-error">Mã tài khoản không hợp lệ.</p>
          : query.isPending ? <p role="status">Đang tải tài khoản…</p>
          : query.isError ? <Retry message={query.error.message} onRetry={() => void query.refetch()} />
          : <>
            <dl className="user-detail-fields">{info.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.content}</dd></div>)}</dl>
            {account?.role === 'STAFF' && !account.employee && <p className="user-hint">Tài khoản cũ chưa có hồ sơ nhân viên liên kết.</p>}
            {account?.role === 'STAFF' && !account.isSelf && <div className="actions">
              <StaffPermissions account={account} viewerId={viewerId} />
              {account.employee && <StaffAction mode="edit" account={account} viewerId={viewerId} />}
              {account.active && account.employee?.active && <StaffAction mode="reset" account={account} viewerId={viewerId} />}
              {(account.active || account.employee?.active) && <StaffAction mode="status" account={account} viewerId={viewerId} />}
            </div>}
          </>}
        <Dialog.Close asChild><button type="button" className="button secondary">Đóng chi tiết</button></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function UserSettings({ viewerId }: { viewerId: string }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const q = (params.get('q') ?? '').slice(0, 100);
  const [search, setSearch] = useState({ base: q, value: q });
  if (search.base !== q) setSearch({ base: q, value: q });
  const [filtersVisible, setFiltersVisible] = useState(true);
  const rawRole = params.get('role');
  const role = rawRole === 'ADMIN' || rawRole === 'STAFF' ? rawRole : undefined;
  const rawStatus = params.get('status');
  const status = rawStatus === 'all' || rawStatus === 'inactive' ? rawStatus : 'active';
  const page = Math.min(10000, Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1));
  const pageSize = sizes.find(size => size === Number(params.get('size'))) ?? 20;
  const about = params.get('tab') === 'roles';
  const selected = !about ? params.get('account') : null;
  const query = useQuery({
    queryKey: ['user-directory', viewerId, 'list', q, role, status, page, pageSize],
    enabled: !about,
    queryFn: async ({ signal }) => {
      const result = await api.GET('/api/v1/users', { params: { query: {
        page, pageSize, status, ...(role ? { role } : {}), ...(q ? { q } : {}),
      } }, signal });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không tải được danh sách tài khoản.');
      return result.data;
    },
  });

  function next(changes: Record<string, string | null>) {
    const result = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) result.set(name, value); else result.delete(name);
    }
    return result;
  }
  function filter(changes: Record<string, string | null>) {
    setParams(next({ ...changes, page: null, account: null }));
  }

  return <section className="user-settings" aria-labelledby="users-title">
    <header>
      <nav aria-label="Đường dẫn thiết lập"><Link to="/settings">Thiết lập</Link><span aria-hidden="true"> / </span><span>Người dùng</span></nav>
      <h1 id="users-title" tabIndex={-1}>Quản lý người dùng</h1>
      <p className="user-hint">Xem tài khoản đăng nhập Store và hồ sơ nhân viên đã liên kết.</p>
    </header>
    <nav className="user-settings-tabs" aria-label="Nội dung quản lý người dùng">
      <Link to={{ search: next({ tab: null, account: null }).toString() }}
        aria-current={!about ? 'page' : undefined}>Tài khoản người dùng</Link>
      <Link to={{ search: next({ tab: 'roles', account: null }).toString() }}
        aria-current={about ? 'page' : undefined}>Quản lý vai trò</Link>
    </nav>
    {about ? <section className="card user-roles" aria-labelledby="user-roles-title">
      <h2 id="user-roles-title">Vai trò hệ thống</h2>
      <dl><dt>Admin</dt><dd>Chủ shop duy nhất, có quyền quản trị trong phạm vi chức năng đã triển khai.</dd>
        <dt>Staff</dt><dd>Tài khoản nhân viên. Chỉ có quyền do Admin cấp; tài khoản mới mặc định chưa có quyền nghiệp vụ.</dd></dl>
    </section> : <div className={'user-settings-grid' + (filtersVisible ? '' : ' filters-hidden')}>
      {filtersVisible && <aside className="card user-filters" id="user-filters" aria-label="Bộ lọc tài khoản">
        <div className="actions user-between"><h2>Bộ lọc</h2>
          <button type="button" className="text-link" onClick={() => {
            setFiltersVisible(false);
            requestAnimationFrame(() => document.getElementById('user-filter-toggle')?.focus());
          }}>Đóng bộ lọc</button></div>
        <label className="field">Vai trò<select value={role ?? ''} onChange={e => filter({ role: e.target.value })}>
          <option value="">Tất cả vai trò</option><option value="ADMIN">Admin</option><option value="STAFF">Staff</option>
        </select></label>
        <label className="field">Trạng thái<select value={status} onChange={e => filter({ status: e.target.value === 'active' ? null : e.target.value })}>
          <option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option><option value="all">Tất cả</option>
        </select></label>
        <button type="button" className="button secondary" onClick={() => {
          setSearch({ base: '', value: '' });
          filter({ q: null, role: null, status: null });
        }}>Đặt lại</button>
      </aside>}
      <section className="card user-results" aria-labelledby="users-list-title">
        <div className="actions user-between"><h2 id="users-list-title">Danh sách tài khoản</h2>
          {!filtersVisible && <button id="user-filter-toggle" className="button secondary" type="button"
            aria-expanded={false} aria-controls="user-filters" onClick={() => {
              setFiltersVisible(true);
              requestAnimationFrame(() => document.querySelector<HTMLSelectElement>('#user-filters select')?.focus());
            }}>Mở bộ lọc</button>}</div>
        <form className="actions user-search" onSubmit={e => {
          e.preventDefault();
          filter({ q: search.value.trim() });
        }}>
          <label className="field">Tên tài khoản hoặc nhân viên
            <input type="search" maxLength={100} placeholder="Tên, tên đăng nhập, điện thoại hoặc email" value={search.value}
              onChange={e => setSearch({ base: q, value: e.target.value })} />
          </label>
          <button type="submit" className="button">Tìm kiếm</button>
        </form>
        <div className="actions"><StaffAction mode="create" viewerId={viewerId} /></div>
        {!filtersVisible && <p className="user-hint">Đang lọc: {role ? roleLabel[role] : 'Tất cả vai trò'} · {status === 'all'
          ? 'Tất cả trạng thái' : status === 'inactive' ? 'Ngừng hoạt động' : 'Đang hoạt động'}.</p>}
        {query.isPending ? <p role="status">Đang tải danh sách tài khoản…</p>
          : query.isError ? <Retry message={query.error.message} onRetry={() => void query.refetch()} />
          : <>
            {query.data.items.length ? <div className="work-inset" role="region" aria-label="Bảng tài khoản" tabIndex={0}>
              <table className="work-table user-table" data-cards><thead><tr>
                <th scope="col">Tên hiển thị</th><th scope="col">Tên đăng nhập</th><th scope="col">Điện thoại</th>
                <th scope="col">Vai trò</th><th scope="col">Trạng thái</th>
              </tr></thead><tbody>{query.data.items.map(account => <tr key={account.id}>
                <th scope="row"><Link id={'user-open-' + account.id} aria-haspopup="dialog"
                  state={{ fromUserList: true }}
                  to={{ search: next({ account: account.id }).toString() }}>{account.displayName}</Link>
                  {account.isSelf && <span className="user-self">Tôi</span>}</th>
                <td data-label="Tên đăng nhập">{account.username ?? '—'}</td><td data-label="Điện thoại">{account.phone ?? '—'}</td>
                <td data-label="Vai trò">{roleLabel[account.role]}</td><td data-label="Trạng thái"><StateBadge active={account.active} /></td>
              </tr>)}</tbody></table>
            </div> : <p>{page > 1 && query.data.total > 0 ? 'Trang này không còn tài khoản.' : 'Không có tài khoản phù hợp.'}</p>}
            <div className="actions user-page">
              <span role="status">{integer.format(query.data.total)} tài khoản</span>
              <label>Số dòng mỗi trang <select value={pageSize} onChange={e => filter({ size: e.target.value })}>
                {sizes.map(size => <option key={size}>{size}</option>)}
              </select></label>
              <button type="button" className="button secondary" disabled={page <= 1 || query.isFetching}
                onClick={() => setParams(next({ page: String(page - 1) }))}>Trang trước</button>
              <span>Trang {page}</span>
              <button type="button" className="button secondary" disabled={!query.data.hasMore || query.isFetching}
                onClick={() => setParams(next({ page: String(page + 1) }))}>Trang sau</button>
            </div>
          </>}
        <p className="user-hint">Dấu — nghĩa là Store chưa có thông tin.</p>
      </section>
    </div>}
    {selected && <AccountDetail key={selected} id={selected} viewerId={viewerId}
      close={() => {
        if (location.state?.fromUserList) void navigate(-1);
        else setParams(next({ account: null }), { replace: true });
      }} />}
  </section>;
}
