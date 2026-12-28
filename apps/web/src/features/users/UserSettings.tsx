import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { api, type components } from '@mya/api-client';
import { WorkColumns } from '../../app/WorkColumns.js';
import { StaffAction } from './StaffAction.js';
import { StaffPermissions } from './StaffPermissions.js';
import {StaffSecurityActions} from './StaffSecurity.js';
import { ListPagination } from '../../app/ListPagination.js';
import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import '../attributes/goods-settings.css';
import './user-settings.css';

export const usersSettingsPath = '/settings/users';
const sizes = [10, 20, 50] as const;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu;
const roleLabel = { ADMIN: 'Admin', STAFF: 'Staff' } as const;
type Column = components['schemas']['UserListColumns']['columns'][number];
type Account = components['schemas']['UserDirectoryAccount'];
const columnLabels = {displayName:'Tên hiển thị',username:'Tên đăng nhập',phone:'Điện thoại',role:'Vai trò',status:'Trạng thái',
  email:'Email',birthDate:'Sinh nhật',address:'Địa chỉ',region:'Khu vực',ward:'Phường/Xã',notes:'Ghi chú'} satisfies Record<Column,string>;
const availableColumns = Object.keys(columnLabels) as Column[];
const defaultColumns = availableColumns.slice(0,5);
function accountCell(account:Account,column:Column):ReactNode {
  if(column==='role')return roleLabel[account.role];
  if(column==='status')return <StateBadge active={account.active}/>;
  if(column==='birthDate')return account.birthDate?.split('-').reverse().join('/')??'Chưa ghi nhận';
  if(column==='region'||column==='ward')return account[column]??'Chưa ghi nhận';
  return account[column]??'—';
}

function StateBadge({ active }: { active: boolean }) {
  return <span className="work-badge" data-tone={active ? 'success' : undefined}>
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
            {account?.role === 'STAFF' && !account.isSelf && <StaffSecurityActions id={account.id}/>}
          </>}
        <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Đóng chi tiết</button></Dialog.Close></div>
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
  const rawRole = params.get('role');
  const role = rawRole === 'ADMIN' || rawRole === 'STAFF' ? rawRole : undefined;
  const rawStatus = params.get('status');
  const status = rawStatus === 'all' || rawStatus === 'inactive' ? rawStatus : 'active';
  // Điện thoại mở sẵn danh sách; bộ lọc chỉ mở khi đang có điều kiện lọc.
  const [filtersVisible, setFiltersVisible] = useState(() => Boolean(role) || status !== 'active' || window.matchMedia('(width >= 48rem)').matches);
  const page = Math.min(10000, Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1));
  const pageSize = sizes.find(size => size === Number(params.get('size'))) ?? 20;
  const about = params.get('tab') === 'roles';
  const selected = !about ? params.get('account') : null;
  const cache = useQueryClient();
  const preferenceKey = ['user-directory',viewerId,'columns'];
  const preferences = useQuery({queryKey:preferenceKey,enabled:!about,retry:false,queryFn:async({signal})=>{
    const result = await api.GET('/api/v1/user-list-columns',{signal});
    if(!result.data)throw new Error(result.error?.detail??'Không tải được cấu hình cột.');
    return result.data;
  }});
  const columns = preferences.data?.columns ?? defaultColumns;
  async function saveColumns(next:Column[]|null) {
    const result=await api.PUT('/api/v1/user-list-columns',{body:{columns:next}});
    if(!result.data)throw Error(result.error?.detail??'Không lưu được cấu hình cột.');
    cache.setQueryData(preferenceKey,result.data);
  }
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

  return <div className="goods-settings-layout"><SettingsSidebar label="Thiết lập" /><article className="user-settings" aria-labelledby="users-title">
    <header className="page-heading"><p>Thiết lập / Người dùng</p>
      <h1 id="users-title" tabIndex={-1}>Quản lý người dùng</h1>
      <p>Tài khoản đăng nhập Store và hồ sơ nhân viên đã liên kết.</p>
    </header>
    <nav className="user-settings-tabs" aria-label="Nội dung quản lý người dùng">
      <Link to={{ search: next({ tab: null, account: null }).toString() }}
        aria-current={!about ? 'page' : undefined}>Tài khoản người dùng</Link>
      <Link to={{ search: next({ tab: 'roles', account: null }).toString() }}
        aria-current={about ? 'page' : undefined}>Quản lý vai trò</Link>
    </nav>
    {about ? <section className="user-roles" aria-labelledby="user-roles-title">
      <h2 id="user-roles-title">Vai trò hệ thống</h2>
      <dl><dt>Admin</dt><dd>Chủ shop duy nhất, có quyền quản trị trong phạm vi chức năng đã triển khai.</dd>
        <dt>Staff</dt><dd>Tài khoản nhân viên. Chỉ có quyền do Admin cấp; tài khoản mới mặc định chưa có quyền nghiệp vụ.</dd></dl>
    </section> : <section className="user-results" aria-labelledby="users-list-title">
        <h2 id="users-list-title" className="sr-only">Danh sách tài khoản</h2>
        <div className="user-tools">
          <form className="user-search" role="search" onSubmit={e => {
            e.preventDefault();
            filter({ q: search.value.trim() });
          }}>
            <label className="field"><span className="sr-only">Tên tài khoản hoặc nhân viên</span>
              <input type="search" maxLength={100} placeholder="Tên, tên đăng nhập, điện thoại hoặc email" value={search.value}
                onChange={e => setSearch({ base: q, value: e.target.value })} />
            </label>
            <button type="submit" className="button secondary">Tìm kiếm</button>
          </form>
          <button type="button" className="button secondary" aria-expanded={filtersVisible} aria-controls="user-filters"
            onClick={() => setFiltersVisible(value => !value)}>{filtersVisible ? 'Đóng bộ lọc' : 'Mở bộ lọc'}</button>
          {!preferences.isPending && !preferences.isError && <WorkColumns title="Cấu hình cột tài khoản" labels={columnLabels}
            available={availableColumns} columns={columns} onSave={saveColumns}/>}
          <StaffAction mode="create" viewerId={viewerId} />
        </div>
        {preferences.isError && <Retry message={preferences.error.message} onRetry={()=>void preferences.refetch()}/>}
        <div className="user-filters" id="user-filters" role="group" aria-label="Bộ lọc tài khoản" hidden={!filtersVisible}>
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
        </div>
        {!filtersVisible && <p className="user-hint">Đang lọc: {role ? roleLabel[role] : 'Tất cả vai trò'} · {status === 'all'
          ? 'Tất cả trạng thái' : status === 'inactive' ? 'Ngừng hoạt động' : 'Đang hoạt động'}.</p>}
        {query.isPending ? <p role="status">Đang tải danh sách tài khoản…</p>
          : query.isError ? <Retry message={query.error.message} onRetry={() => void query.refetch()} />
          : <>
            {query.data.items.length ? <div className="work-inset" role="region" aria-label="Bảng tài khoản" tabIndex={0}>
              <table className="work-table user-table" data-cards><thead><tr>
                {columns.map(column=><th key={column} scope="col">{columnLabels[column]}</th>)}
              </tr></thead><tbody>{query.data.items.map(account => <tr key={account.id}>
                {columns.map((column,index)=>index===0
                  ? <th scope="row" key={column}><Link id={'user-open-' + account.id} aria-haspopup="dialog"
                    {...(column!=='displayName'&&{'aria-label':'Chi tiết tài khoản '+account.displayName})}
                    state={{ fromUserList: true }} to={{ search: next({account:account.id}).toString() }}>{accountCell(account,column)}</Link>
                    {account.isSelf && <span className="user-self">Tôi</span>}</th>
                  : <td key={column} data-label={columnLabels[column]}>{accountCell(account,column)}</td>)}
              </tr>)}</tbody></table>
            </div> : <p>{page > 1 && query.data.total > 0 ? 'Trang này không còn tài khoản.' : 'Không có tài khoản phù hợp.'}</p>}
            <ListPagination label="Phân trang tài khoản" itemLabel="tài khoản" page={page} pageSize={pageSize} pageSizes={sizes} total={query.data.total}
              pageCount={Math.min(10000, Math.max(1, Math.ceil(query.data.total / pageSize)))} onPage={value => setParams(next({ page: String(value) }))}
              onPageSize={size => filter({ size: String(size) })} />
          </>}
      </section>}
    {selected && <AccountDetail key={selected} id={selected} viewerId={viewerId}
      close={() => {
        if (location.state?.fromUserList) void navigate(-1);
        else setParams(next({ account: null }), { replace: true });
      }} />}
  </article></div>;
}
