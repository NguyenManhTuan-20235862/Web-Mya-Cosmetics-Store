import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { AppShell } from './AppShell.js';
import { invoiceCreatePath, invoiceListPath } from '../features/orders/invoice-preview-paths.js';
import { dashboardRoute, getWorkspaceRoutes, productsRoute, receiptsRoute } from './routes.js';
import { getWorkspaceAccess, signOut, useSession, type WorkspaceSession } from './session.js';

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
  if (session.isPending) return <main className="gate">Đang kiểm tra phiên đăng nhập…</main>;
  if (session.isError) {
    return (
      <main className="gate">
        <p className="status-error" role="alert">{session.error.message}</p>
        <button type="button" className="button" onClick={() => void session.refetch()}>Thử lại</button>
      </main>
    );
  }
  if (!session.data) {
    return (
      <main className="gate">
        <div className="card gate-card">
          <div className="mark" aria-hidden="true">M</div>
          <h1>Mya Cosmetics Store</h1>
          <p>Đăng nhập để quản lý hàng hóa và kho.</p>
          <a className="button" href="/auth/login">Đăng nhập</a>
        </div>
      </main>
    );
  }

  const { id, role } = session.data;
  const access = getWorkspaceAccess(role);
  const routes = getWorkspaceRoutes(access);
  return (
    <AppShell links={routes.filter(route => route.showInNavigation?.(access) !== false)} account={<Account session={session.data} />}>
      <Routes>
        {routes.map(route => <Route key={route.path} path={route.path} element={route.render(access, id)} />)}
        <Route path="*" element={<p>Không tìm thấy trang. <Link to={dashboardRoute.path}>Về tổng quan</Link></p>} />
      </Routes>
    </AppShell>
  );
}

function Account({ session }: { session: WorkspaceSession }) {
  const cache = useQueryClient();
  const [pending, setPending] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  async function logout() {
    setPending(true);
    setLogoutError(false);
    try {
      await signOut();
      cache.clear();
      window.location.assign(dashboardRoute.path);
    } catch {
      setLogoutError(true);
      setPending(false);
    }
  }

  return (
    <div className="app-header-account">
      <div className="app-header-identity"><strong>{session.displayName}</strong><small>{session.role}</small></div>
      <button type="button" className="button secondary" disabled={pending} onClick={() => void logout()}>
        {pending ? 'Đang đăng xuất…' : 'Đăng xuất'}
      </button>
      {logoutError && <p className="status-error" role="alert">Không thể đăng xuất. Vui lòng thử lại.</p>}
    </div>
  );
}
