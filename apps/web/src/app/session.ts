import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';

async function loadSession() {
  const result = await api.GET('/api/v1/session', { cache: 'no-store' });
  if (result.response.status === 401 || result.response.status === 403) return null;
  if (!result.data) throw new Error('Không thể kiểm tra phiên đăng nhập.');
  return { ...result.data, permissions: Array.isArray(result.data.permissions) ? result.data.permissions : [] };
}

export type WorkspaceSession = NonNullable<Awaited<ReturnType<typeof loadSession>>>;

export function useSession() {
  return useQuery({ queryKey: ['session'], queryFn: loadSession, refetchInterval: 30_000 });
}

export function getWorkspaceAccess(session: Pick<WorkspaceSession, 'role' | 'permissions' | 'enabledModules'>) {
  const modules = session.enabledModules ?? [];
  const goodsEnabled = modules.includes('goods');
  const salesEnabled = modules.includes('sales');
  const reportsEnabled = modules.includes('reports');
  const stocktakeEnabled = modules.includes('stocktake');
  const isAdmin = session.role === 'ADMIN';
  const has = (permission: string) => isAdmin || session.permissions.includes(permission);
  const canViewProducts = goodsEnabled && has('product.view');
  const canViewReceipts = goodsEnabled && has('purchase.view');
  const canCreateReceipts = canViewReceipts && has('purchase.create');
  const canViewPurchaseReturns = canViewReceipts && has('purchase.return.view');
  const canViewInvoices = salesEnabled && ['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view'].every(has);
  return {
    isAdmin, goodsEnabled, salesEnabled, reportsEnabled, stocktakeEnabled, originEnabled: modules.includes('origin'),
    canViewInvoices,
    canViewShipments:canViewInvoices&&has("shipment.view"),
    canViewSalesReturns:canViewInvoices&&has("sales_return.view"),
    canCreateShipment:canViewInvoices&&has("shipment.create"),
    canSellCounter: canViewInvoices && has('invoice.create') && (has('invoice.payment.collect')||has('shipment.create')),
    canPrintInvoices: canViewInvoices && has('invoice.print'),
    canViewDailyReports: reportsEnabled && has('report.daily.view'),
    canViewAllReports: reportsEnabled && isAdmin,
    canAccessCashbook: isAdmin && salesEnabled,
    has,
    canViewProducts,
    canCreateProduct: has('product.create'),
    canEditProduct: has('product.edit'),
    canViewSalePrice: has('product.saleprice.view'),
    canEditPrice: has('price.edit'),
    canViewInactiveProducts: isAdmin || (canViewProducts && has('product.inactive.view')),
    canViewCustomers: has('customer.view'),
    canReadCustomerContact: has('customer.view') && has('customer.sensitive.view'),
    canCreateCustomer: has('customer.sensitive.view') && has('customer.create'),
    canEditCustomer: has('customer.sensitive.view') && has('customer.edit'),
    canEditCustomerAddress: has('customer.sensitive.view') && has('customer.address.edit'),
    canDeactivateCustomer: has('customer.deactivate'),
    canReactivateCustomer: has('customer.reactivate'),
    canExportCustomers: has('customer.export'),
    canViewSuppliers: goodsEnabled && has('supplier.view'),
    canSeeLedger: canViewProducts && has('product.ledger.view'),
    canManageUnits: isAdmin,
    canManageProductSettings: goodsEnabled && isAdmin,
    canViewReceipts,
    canViewPurchaseReturns,
    canCreatePurchaseReturns: canViewPurchaseReturns && has('purchase.return.create'),
    canCompletePurchaseReturns: canViewPurchaseReturns && has('purchase.return.complete'),
    canCreateReceipts,
    canCompleteReceipts: canViewReceipts && has('purchase.complete'),
    canPrintReceipts: canViewReceipts && has('purchase.print'),
    canAccessReceipts: canViewReceipts,
    trialGoodsActions: goodsEnabled,
    canViewStocktake: stocktakeEnabled && has('stocktake.view'),
    canViewBookings: salesEnabled && has('product.view') && has('product.saleprice.view') && has('booking.view'),
    canCreateBooking: has('booking.create'),
    canCancelBooking: has('booking.cancel'),
    canCreateStocktake: has('stocktake.view') && has('stocktake.create'),
  };
}

export async function signOut() {
  const { response } = await api.POST('/auth/logout');
  if (!response.ok) throw new Error('Không thể đăng xuất. Vui lòng thử lại.');
  const destination = response.headers.get('x-mya-logout-url');
  if (destination) {
    try {
      const url = new URL(destination);
      if (!url.username && !url.password && (url.protocol === 'https:' ||
          (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) return url.href;
    } catch { /* The Store session is already gone. Fall back to the Store login gate. */ }
  }
  return '/';
}
