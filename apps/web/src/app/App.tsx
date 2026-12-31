import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { settingsMenu } from '../features/attributes/settings-menu.js';
import { AppShell } from './AppShell.js';
import { ListToolbarIcon } from './ListToolbarIcon.js';
import { posWorkspacePath } from '../features/orders/PosWorkspace.js';
import { invoiceCreatePath, invoiceListPath } from '../features/orders/invoice-preview-paths.js';
import { dashboardRoute, getWorkspaceRoutes, productsRoute, receiptsRoute } from './routes.js';
import { getWorkspaceAccess, signOut, useSession, type WorkspaceSession } from './session.js';
import './login.css';

const ProductsPreview = import.meta.env.DEV ? lazy(() => import('../features/products/ProductsPreview.js')) : null;
const ReceiptsPreview = import.meta.env.DEV ? lazy(() => import('../features/receiving/ReceiptsPreview.js')) : null;
const InvoicesPreview = import.meta.env.DEV ? lazy(() => import('../features/orders/InvoicesPreview.js')) : null;
const CustomersPreview = import.meta.env.DEV ? lazy(() => import('../features/customers/CustomersPreview.js')) : null;
const EmployeesPreview = import.meta.env.DEV ? lazy(() => import('../features/employees/EmployeesPreview.js')) : null;
const CashbookPreview = import.meta.env.DEV ? lazy(() => import('../features/cashbook/CashbookPreview.js')) : null;
const ReportsPreview = import.meta.env.DEV ? lazy(() => import('../features/reports/ReportsPreview.js')) : null;
const InvoiceCreatePreview = import.meta.env.DEV ? lazy(() => import('../features/orders/InvoiceCreatePreview.js')) : null;
const receiptCreatePath = receiptsRoute.path + '/new';
const invoicesPreviewRoute = { path: invoiceListPath, label: 'Đơn hàng' };
const customersPreviewRoute = { path: '/customers', label: 'Khách hàng' };
const employeesPreviewRoute = { path: '/employees', label: 'Nhân viên' };
const cashbookPreviewRoute = { path: '/cashbook', label: 'Sổ quỹ' };
const reportsPreviewRoute = { path: '/reports', label: 'Báo cáo' };
const previewLinks = [dashboardRoute, productsRoute, { path: receiptsRoute.path, label: 'Mua hàng' }, invoicesPreviewRoute, customersPreviewRoute, employeesPreviewRoute, cashbookPreviewRoute, reportsPreviewRoute];

function loginErrorMessage(code: string) {
  switch (code) {
    case 'LOGIN_EXPIRED': return 'Lần đăng nhập trước đã hết hạn. Hãy bấm Đăng nhập để vào lại.';
    case 'USER_NOT_PROVISIONED': return 'Tài khoản này chưa được cấp quyền vào cửa hàng. Hãy liên hệ chủ cửa hàng.';
    case 'STAFF_MFA_ENROLLMENT_REQUIRED': return 'Tài khoản cần đăng ký mã xác thực. Hãy bấm Đăng nhập để đăng ký.';
    case 'STAFF_SECURITY_SYNC_PENDING': return 'Tài khoản đang chờ đồng bộ bảo mật. Hãy thử lại sau ít phút.';
    default: return 'Chưa đăng nhập được. Hãy bấm Đăng nhập để thử lại.';
  }
}

export function App() {
  const { pathname, search } = useLocation();
  if (import.meta.env.DEV && import.meta.env.MODE === 'dashboard-preview' && pathname === dashboardRoute.path) {
    return <AppShell links={[dashboardRoute]}>{dashboardRoute.render()}</AppShell>;
  }
  if (InvoiceCreatePreview && import.meta.env.MODE === 'products-preview' && pathname === invoiceCreatePath) {
    return (
      <Suspense fallback={<main className="gate" role="status">Đang tải màn bán hàng…</main>}>
        <InvoiceCreatePreview />
      </Suspense>
    );
  }
  if (ProductsPreview && ReceiptsPreview && InvoicesPreview && CustomersPreview && EmployeesPreview && CashbookPreview && ReportsPreview && import.meta.env.MODE === 'products-preview' &&
    (previewLinks.some(link => link.path === pathname) || pathname === receiptCreatePath)) {
    let preview: ReactNode = null;
    if (pathname === dashboardRoute.path) preview = dashboardRoute.render();
    if (pathname === invoicesPreviewRoute.path) preview = <InvoicesPreview />;
    if (pathname === customersPreviewRoute.path) preview = <CustomersPreview />;
    if (pathname === employeesPreviewRoute.path) preview = <EmployeesPreview />;
    if (pathname === cashbookPreviewRoute.path) preview = <CashbookPreview />;
    if (pathname === reportsPreviewRoute.path) preview = <ReportsPreview />;
    if (pathname === receiptsRoute.path || pathname === receiptCreatePath) {
      preview = <ReceiptsPreview creating={pathname === receiptCreatePath}
        listPath={receiptsRoute.path} createPath={receiptCreatePath} />;
    }
    return (
      <AppShell links={previewLinks} saleTo={{ pathname: invoiceCreatePath, search: pathname === invoiceListPath ? search : "" }}>
        <Suspense fallback={<p role="status">Đang tải bản xem thử…</p>}>
          <ProductsPreview>{preview}</ProductsPreview>
        </Suspense>
      </AppShell>
    );
  }
  return <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const session = useSession();
  const cache = useQueryClient();
  const permissionRefresh = useRef(false);
  const refetchSession = session.refetch;
  const accessVersion = session.data
    ? JSON.stringify([session.data.id, session.data.role, [...session.data.permissions].sort(), session.data.enabledModules, session.data.trialMode])
    : null;
  const [appliedAccess, setAppliedAccess] = useState<string | null>(null);
  useEffect(() => {
    if (accessVersion !== appliedAccess) {
      // The old routes have unmounted; do not reuse their data under a new scope.
      cache.removeQueries({ predicate: query => query.queryKey[0] !== 'session' });
      setAppliedAccess(accessVersion);
    }
  }, [accessVersion, appliedAccess, cache]);
  useEffect(() => {
    async function refreshAfterForbidden() {
      if (permissionRefresh.current) return;
      permissionRefresh.current = true;
      try {
        await refetchSession();
      } finally {
        permissionRefresh.current = false;
      }
    }
    window.addEventListener('mya:permission-denied', refreshAfterForbidden);
    return () => window.removeEventListener('mya:permission-denied', refreshAfterForbidden);
  }, [refetchSession]);

  if (session.isPending) return <main className="gate">Đang kiểm tra phiên đăng nhập…</main>;
  if (session.isError && !session.data) {
    return (
      <main className="gate">
        <p className="status-error" role="alert">{session.error.message}</p>
        <button type="button" className="button" onClick={() => void session.refetch()}>Thử lại</button>
      </main>
    );
  }
  if (!session.data) {
    const loginError = new URLSearchParams(window.location.search).get('login_error');
    return (
      <main className="gate-login">
        <div className="gate-login-panel">
          <div className="gate-login-brand"><span className="mark" aria-hidden="true">M</span>Mya Cosmetics Store</div>
          <div>
            <h1>Vào làm việc</h1>
            <p>Bán hàng, giao hàng và quản lý kho</p>
          </div>
          {loginError !== null && <p className="status-error" role="alert">{loginErrorMessage(loginError)}</p>}
          <a className="button" href="/auth/login">Đăng nhập</a>
        </div>
      </main>
    );
  }

  if (accessVersion !== appliedAccess) return <main className="gate" role="status">Đang làm mới quyền truy cập.</main>;
  const { id } = session.data;
  const access = getWorkspaceAccess(session.data);
  const routes = getWorkspaceRoutes(access);
  return (
    <>
      <AppShell links={routes.filter(route => route.showInNavigation?.(access) !== false)} settingsMenu={settingsMenu(access)} account={<Account session={session.data} />}
        {...(routes.some(route => route.path === posWorkspacePath) ? { saleTo: posWorkspacePath } : {})}>
        {session.data.trialMode && <p role="status" className="trial-banner">Bản dùng thử, dữ liệu mẫu</p>}
        <Routes key={accessVersion}>
          {routes.map(route => <Route key={route.path} path={route.path} element={route.render(access, id)} />)}
          <Route path="*" element={<Navigate to={dashboardRoute.path} replace />} />
        </Routes>
      </AppShell>
      {session.isError && (
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Content className="gate session-lock" onEscapeKeyDown={event => event.preventDefault()}
              onKeyDown={event => event.stopPropagation()}>
              <Dialog.Title>Chưa xác minh được phiên đăng nhập</Dialog.Title>
              <Dialog.Description>Thử lại để tiếp tục làm việc với bản nháp hiện tại.</Dialog.Description>
              <button type="button" className="button" disabled={session.isFetching} onClick={() => void session.refetch()}>
                {session.isFetching ? 'Đang kiểm tra…' : 'Thử lại'}
              </button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </>
  );
}

function Account({ session }: { session: WorkspaceSession }) {
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [pending, setPending] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  async function logout() {
    setPending(true);
    setLogoutError(false);
    try {
      const destination = await signOut();
      cache.clear();
      window.location.assign(destination);
    } catch {
      setLogoutError(true);
      setPending(false);
    }
  }

  return (
    <div className="app-header-account"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault(); event.stopPropagation();
          setOpen(false); toggle.current?.focus();
        }
      }}>
      <button ref={toggle} type="button" className="app-header-account-toggle" title="Tài khoản"
        aria-label={'Tài khoản: ' + session.displayName} aria-expanded={open} aria-controls={panelId}
        onClick={() => setOpen(current => !current)}>
        <ListToolbarIcon name="user" /><span>{session.displayName}</span>
      </button>
      <div id={panelId} className="app-header-account-panel" hidden={!open}>
        <small>{session.role}</small>
        <a href="/auth/account">Tài khoản của tôi</a>
        <button type="button" disabled={pending} onClick={() => void logout()}>
          {pending ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
        {logoutError && <p className="status-error" role="alert">Không thể đăng xuất. Vui lòng thử lại.</p>}
      </div>
    </div>
  );
}
