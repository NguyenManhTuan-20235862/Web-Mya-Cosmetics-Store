import {AuditHistory,auditHistoryPath} from '../features/audit/AuditHistory.js';
import {PrintSettings} from '../features/print-settings/PrintSettings.js';
import {printSettingsPath} from '../features/print-settings/print-settings-path.js';
import { DeliveryCod, deliveryCodPath } from '../features/delivery/DeliveryCod.js';
import { DeliveryOverview, deliveryDetailsPath, deliveryOverviewPath } from '../features/delivery/DeliveryOverview.js';
import { DeliveryDetails } from '../features/delivery/DeliveryDetails.js';
import { DeliverySettings, deliverySettingsPath } from '../features/delivery/DeliverySettings.js';
import { Shipments, shipmentsPath } from '../features/delivery/Shipments.js';
import { InvoicePrint, invoicePrintPath } from '../features/orders/InvoicePrint.js';
import { PosWorkspace, posWorkspacePath } from '../features/orders/PosWorkspace.js';
import {SalesReturns,salesReturnsPath} from '../features/orders/SalesReturns.js';
import { InvoiceDirectory, invoiceWorkspacePath } from '../features/orders/InvoiceDirectory.js';
import { CashbookDirectory, cashbookPath } from '../features/cashbook/CashbookDirectory.js';
import { CashbookSettings, cashbookSettingsPath } from '../features/cashbook/CashbookSettings.js';
import { CustomerSettings } from '../features/customers/CustomerSettings.js';
import { customerSettingsPath } from '../features/customers/customer-settings-path.js';
import { EmployeeDirectory } from '../features/employees/EmployeeDirectory.js';
import { Customers } from '../features/customers/Customers.js';
import { BookingWorkspace } from '../features/booking/BookingWorkspace.js';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { AttributesSettings } from '../features/attributes/AttributesSettings.js';
import { GoodsSettings } from '../features/attributes/GoodsSettings.js';
import { CatalogManagement } from '../features/attributes/CatalogManagement.js';
import { catalogSettingsPages } from '../features/attributes/catalog-settings-pages.js';
import { goodsAttributesPath } from '../features/attributes/attribute-catalog.js';
import { CurrencySettings } from '../features/currency-settings/CurrencySettings.js';
import { currencySettingsPath } from '../features/currency-settings/currency-settings-path.js';
import { ReportRedirect, ReportViewer } from '../features/reports/ReportViewer.js';
import { reportSections } from '../features/reports/report-periods.js';
import { Dashboard } from '../features/dashboard/Dashboard.js';
import { OrderSettings, orderSettingsPath } from '../features/orders/OrderSettings.js';
import { PriceListSettings, priceSettingsPath } from '../features/products/PriceListSettings.js';
import { PurchaseSettings } from '../features/purchase-settings/PurchaseSettings.js';
import { purchaseSettingsPath } from '../features/purchase-settings/purchase-settings-link.js';
import { Products } from '../features/products/Products.js';
import { UnitsSettings } from '../features/units/UnitsSettings.js';
import { goodsUnitsPath } from '../features/units/unit-catalog.js';
import { Receipts } from '../features/receiving/Receipts.js';
import { ReceiptDirectory } from '../features/receiving/ReceiptDirectory.js';
import { ReceiptWorkspaceEditor } from '../features/receiving/ReceiptWorkspaceEditor.js';
import { receiptPath, workspaceNewPath } from '../features/receiving/receipt-workspace.js';
import { Stocktakes, stocktakesPath } from '../features/stocktake/Stocktakes.js';
import { PurchaseReturnDirectory } from '../features/purchase-returns/PurchaseReturnDirectory.js';
import { PurchaseReturnEditor } from '../features/purchase-returns/PurchaseReturnEditor.js';
import { newPurchaseReturnPath, purchaseReturnPath } from '../features/purchase-returns/purchase-return.js';
import { Suppliers, suppliersPath } from '../features/suppliers/Suppliers.js';
import { StoreProfileSettings } from '../features/store-profile/StoreProfileSettings.js';
import { storeProfilePath } from '../features/store-profile/store-profile-path.js';
import {SecuritySettings,securitySettingsPath} from '../features/security/SecuritySettings.js';
import { UserSettings, usersSettingsPath } from '../features/users/UserSettings.js';
import type { getWorkspaceAccess } from './session.js';

type WorkspaceAccess = ReturnType<typeof getWorkspaceAccess>;

export type NavigationLink = {
  path: string;
  label: string;
  group?: 'Hàng hóa' | 'Mua hàng' | 'Đơn hàng' | 'Báo cáo';
  /** Tên cột trong menu con, khi menu con chia cột. */
  section?: string;
};

type WorkspaceRoute = NavigationLink & {
  access?: keyof WorkspaceAccess;
  showInNavigation?: (access: WorkspaceAccess) => boolean;
  render: (access: WorkspaceAccess, accountId: string) => ReactNode;
};

export const dashboardRoute = {
  path: '/',
  label: 'Tổng quan',
  render: (access?: WorkspaceAccess, accountId?: string) => <Dashboard {...(access?.isAdmin && access.originEnabled && accountId ? { originAdminAccountId:accountId } : {})} {...(access?.canAccessCashbook && accountId ? { salesAccountId: accountId } : {})} canViewData={access?.isAdmin ?? true} {...(access?.canViewProducts && accountId ? { stockAccountId: accountId,includeInactiveStock:access.canViewInactiveProducts } : {})}
    {...(access?.canViewStocktake && accountId ? { stocktakeAccountId: accountId } : {})} />,
} satisfies WorkspaceRoute;

export const productsRoute = {
  path: '/products',
  label: 'Danh sách hàng hóa', group: 'Hàng hóa', section: 'Hàng hóa',
  access: 'canViewProducts',
  render: (access, accountId) => (
    <Products key={accountId} accountId={accountId}
      canCreate={access.canCreateProduct} canEdit={access.canEditProduct} canDelete={access.isAdmin}
      trialGoodsActions={access.trialGoodsActions} canSeeSalePrice={access.canViewSalePrice} canEditPrice={access.canEditPrice}
      canPrint={access.canPrintReceipts} canSeeLedger={access.canSeeLedger} canSeeReceipts={access.canViewReceipts} canSeeInactive={access.canViewInactiveProducts}
      canSeeSuppliers={access.canViewSuppliers} canManageUnits={access.canManageUnits} />
  ),
} satisfies WorkspaceRoute;

function receiptAccess(access: WorkspaceAccess, accountId: string) {
  return {
    accountId, admin: access.isAdmin, canCreate: access.canCreateReceipts, canComplete: access.canCompleteReceipts,
    canPrint: access.canPrintReceipts, canStartPurchaseReturn: access.canCreatePurchaseReturns, canSelectSupplier: access.canViewSuppliers, canViewProducts: access.canViewProducts,
    canCreateProduct: access.canViewProducts && access.canCreateProduct, canEditPrice: access.canEditPrice,
  };
}

export const receiptsRoute = {
  path: receiptPath, label: 'Nhập hàng', group: 'Mua hàng', section: 'Mua hàng', access: 'canAccessReceipts',
  render: (access, accountId) => <ReceiptDirectory key={accountId} {...receiptAccess(access, accountId)} />,
} satisfies WorkspaceRoute;

const receiptFormRoutes = [workspaceNewPath, receiptPath + '/:id/edit'].map(path => ({
  path, label: 'Lập phiếu nhập', access: 'canCreateReceipts', showInNavigation: () => false,
  render: (access, accountId) => <ReceiptWorkspaceEditor key={accountId} {...receiptAccess(access, accountId)} />,
} satisfies WorkspaceRoute));

const legacyReceiving = {
  path: receiptPath + '/legacy', label: 'Lập nhanh theo luồng cũ', access: 'canAccessReceipts', showInNavigation: () => false,
  render: (access, accountId) => <Receipts key={accountId} accountId={accountId} canSelectSupplier={access.canViewSuppliers}
    canCreateSupplier={access.isAdmin} canView={access.canViewReceipts} canCreate={access.canCreateReceipts}
    canComplete={access.canCompleteReceipts} canPrint={access.canPrintReceipts} />,
} satisfies WorkspaceRoute;

function purchaseReturnAccess(access: WorkspaceAccess, accountId: string) {
  return {
    accountId, admin: access.isAdmin, canCreate: access.canCreatePurchaseReturns, canComplete: access.canCompletePurchaseReturns,
    canPrint: access.canPrintReceipts, canViewSupplier: access.canViewSuppliers, canViewProduct: access.canViewProducts,
  };
}

const purchaseReturnRoute = {
  path: purchaseReturnPath, label: 'Trả hàng nhập', group: 'Mua hàng', section: 'Mua hàng', access: 'canViewPurchaseReturns',
  render: (access, id) => <PurchaseReturnDirectory key={id} {...purchaseReturnAccess(access, id)} />,
} satisfies WorkspaceRoute;

const purchaseReturnForms = [newPurchaseReturnPath, purchaseReturnPath + '/:id/edit'].map(path => ({
  path, label: 'Lập phiếu trả hàng nhập', access: 'canCreatePurchaseReturns', showInNavigation: () => false,
  render: (access, id) => <PurchaseReturnEditor key={id} {...purchaseReturnAccess(access, id)} />,
} satisfies WorkspaceRoute));

const suppliersRoute = {
  path: suppliersPath, label: 'Nhà cung cấp', group: 'Mua hàng', section: 'Nhà cung cấp', access: 'canViewSuppliers',
  render: (access, id) => <Suppliers key={id} accountId={id} canManage={access.isAdmin} canViewReceipts={access.canViewReceipts} canViewReturns={access.canViewPurchaseReturns} debtEnabled={access.canAccessCashbook} />,
} satisfies WorkspaceRoute;

const customersRoute = {
  path: '/customers', label: 'Khách hàng', access: 'canViewCustomers',
  render: (access, id) => <Customers key={id} accountId={id} canReadContact={access.canReadCustomerContact}
    canCreate={access.canCreateCustomer} canEdit={access.canEditCustomer} canEditAddress={access.canEditCustomerAddress}
    canDeactivate={access.canDeactivateCustomer} canReactivate={access.canReactivateCustomer}
    canExport={access.canExportCustomers} canManageSettings={access.isAdmin} debtEnabled={access.canAccessCashbook} salesPeriodEnabled={access.isAdmin&&access.salesEnabled&&access.reportsEnabled} canFindInvoice={access.canViewInvoices} canViewReturns={access.canViewSalesReturns} />,
} satisfies WorkspaceRoute;

const employeesRoute = {
  path: '/employees', label: 'Nhân viên', access: 'isAdmin',
  render: (_,id) => <EmployeeDirectory key={id} accountId={id} />,
} satisfies WorkspaceRoute;

const unitsRoute = {
  path: goodsUnitsPath,
  label: 'Đơn vị tính',
  showInNavigation: () => false,
  access: 'canManageProductSettings',
  render: () => <UnitsSettings />,
} satisfies WorkspaceRoute;

const goodsSettingsRoute = {
  path: '/settings/goods', label: 'Thiết lập', access: 'canManageProductSettings',
  render: () => <GoodsSettings />,
} satisfies WorkspaceRoute;

const attributesRoute = {
  path: goodsAttributesPath,
  label: 'Thuộc tính',
  access: 'canManageProductSettings',
  showInNavigation: () => false,
  render: () => <AttributesSettings canManage />,
} satisfies WorkspaceRoute;

const catalogRoutes = catalogSettingsPages.map(page => ({
  path: page.path, label: page.name, access: 'canManageProductSettings', showInNavigation: () => false,
  render: () => <CatalogManagement key={page.kind} kind={page.kind} />,
} satisfies WorkspaceRoute));

const orderSettingsRoute = {
  path: orderSettingsPath, label: 'Thiết lập Đơn hàng', access: 'isAdmin',
  showInNavigation: () => false,
  render: access => <OrderSettings canAccessBookings={access.canViewBookings} />,
} satisfies WorkspaceRoute;

const customerSettingsRoute = {
  path: customerSettingsPath, label: 'Thiết lập Khách hàng', access: 'isAdmin',
  showInNavigation: () => false, render: () => <CustomerSettings />,
} satisfies WorkspaceRoute;

const settingsAliasRoute = {
  path: '/settings',
  label: 'Thiết lập',
  access: 'isAdmin',
  showInNavigation: () => false,
  render: (access) => <Navigate to={access.goodsEnabled ? '/settings/goods' : storeProfilePath} replace />,
} satisfies WorkspaceRoute;

const auditHistoryRoute={path:auditHistoryPath,label:"Lịch sử thao tác",access:"isAdmin",showInNavigation:()=>false,render:(_,id)=><AuditHistory key={id} accountId={id}/>} satisfies WorkspaceRoute;

const securitySettingsRoute={path:securitySettingsPath,label:'Khóa sổ và bảo mật',access:'isAdmin',showInNavigation:()=>false,render:()=> <SecuritySettings/>} satisfies WorkspaceRoute;
const usersSettingsRoute = {
  path: usersSettingsPath, label: 'Quản lý người dùng', access: 'isAdmin',
  showInNavigation: () => false, render: (_, id) => <UserSettings key={id} viewerId={id} />,
} satisfies WorkspaceRoute;

const storeProfileRoute = {
  path: storeProfilePath, label: 'Thông tin cửa hàng', access: 'isAdmin',
  showInNavigation: access => !access.goodsEnabled, render: (_, id) => <StoreProfileSettings key={id} accountId={id} />,
} satisfies WorkspaceRoute;

const printSettingsRoute = {path:printSettingsPath,label:'Mẫu in',access:'isAdmin',showInNavigation:()=>false,render:()=> <PrintSettings/>} satisfies WorkspaceRoute;

const currencySettingsRoute = {
  path: currencySettingsPath, label: 'Quản lý tiền tệ', access: 'isAdmin',
  showInNavigation: () => false, render: () => <CurrencySettings />,
} satisfies WorkspaceRoute;

const purchaseSettingsRoute = {
  path: purchaseSettingsPath, label: 'Thiết lập Mua hàng', access: 'canManageProductSettings',
  showInNavigation: () => false, render: () => <PurchaseSettings />,
} satisfies WorkspaceRoute;

const priceSettingsRoute = {
  path: priceSettingsPath, label:'Thiết lập giá', group:'Hàng hóa', section:'Hàng hóa', access:'canManageProductSettings',
  render:() => <PriceListSettings />,
} satisfies WorkspaceRoute;

const stocktakesRoute = {
  path: stocktakesPath,
  label: 'Kiểm kho', group: 'Hàng hóa', section: 'Kho hàng',
  access: 'canViewStocktake',
  render: (access, id) => <Stocktakes key={id} accountId={id} canCreate={access.canCreateStocktake}
    canViewProduct={access.canViewProducts} canPrint={access.isAdmin} canExport={access.isAdmin} canBalance={access.isAdmin} canSnapshotPrint={access.canAccessCashbook}
    canCreateProduct={access.canViewProducts && access.canCreateProduct} canManageUnits={access.canManageUnits}
    canSeeSalePrice={access.canViewSalePrice} canEditPrice={access.canEditPrice} canSeeSuppliers={access.canViewSuppliers} />,
} satisfies WorkspaceRoute;

const invoicePrintRoute = {path:invoicePrintPath,label:'In hóa đơn',access:'canPrintInvoices',showInNavigation:()=>false,render:()=> <InvoicePrint />} satisfies WorkspaceRoute;
const posRoute = {path:posWorkspacePath,label:'Bán hàng',access:'canSellCounter',showInNavigation:()=>false,render:(access)=> <PosWorkspace counterOnly={!access.isAdmin} canDelivery={access.canCreateShipment} canCollect={access.has('invoice.payment.collect')} canCreateCustomer={access.canViewCustomers&&access.canCreateCustomer} canEditCustomer={access.canEditCustomer&&access.canReadCustomerContact} canCreateProduct={access.isAdmin&&access.goodsEnabled} canReadContact={access.canReadCustomerContact} canBook={access.canCreateBooking} canFindBookings={access.canViewBookings} canViewCustomers={access.canViewCustomers}
  links={{bookings:access.canViewBookings?'/orders/bookings':undefined,returns:access.canViewSalesReturns?salesReturnsPath:undefined,returning:access.canViewSalesReturns&&access.has('sales_return.create')?{canPrint:access.canPrintInvoices,canDelivery:access.canViewShipments}:undefined,banks:access.canAccessCashbook?cashbookSettingsPath:undefined}} />} satisfies WorkspaceRoute;
const deliverySettingsRoute = {path:deliverySettingsPath,label:'Thiết lập Giao hàng',access:'canAccessCashbook',showInNavigation:()=>false,render:()=> <DeliverySettings />} satisfies WorkspaceRoute;
const deliveryCodRoute = {path:deliveryCodPath,label:'Xác nhận COD',access:'canAccessCashbook',showInNavigation:()=>false,render:()=> <DeliveryCod />} satisfies WorkspaceRoute;
const deliveryOverviewRoute = {path:deliveryOverviewPath,label:'Quản lý giao hàng',group:'Đơn hàng',section:'Giao hàng',access:'canAccessCashbook',render:()=> <DeliveryOverview />} satisfies WorkspaceRoute;
const deliveryDetailsRoute = {path:deliveryDetailsPath,label:'Chi tiết đơn giao và thu chi',access:'canAccessCashbook',showInNavigation:()=>false,render:()=> <DeliveryDetails />} satisfies WorkspaceRoute;
const shipmentsRoute = {path:shipmentsPath,label:'Vận đơn',group:'Đơn hàng',section:'Giao hàng',access:'canViewShipments',render:(access)=> <Shipments canViewInvoices={access.canViewInvoices} canViewCustomers={access.canViewCustomers} canViewProducts={access.canViewProducts} canViewInactive={access.canViewInactiveProducts} admin={access.isAdmin} canProcess={access.has('shipment.process')} canCreate={access.canCreateShipment} canReturn={access.has('sales_return.create')} canPrint={access.canPrintInvoices} />} satisfies WorkspaceRoute;
const salesReturnsRoute = {path:salesReturnsPath,label:'Trả hàng',group:'Đơn hàng',section:'Đơn hàng',access:'canViewSalesReturns',render:(access)=> <SalesReturns canViewProducts={access.canViewProducts} canViewInactive={access.canViewInactiveProducts} admin={access.isAdmin} canSell={access.canSellCounter} canDelivery={access.canViewShipments} canViewCustomers={access.canViewCustomers} canCreate={access.has('sales_return.create')} canPrint={access.canPrintInvoices} />} satisfies WorkspaceRoute;
const invoicesRoute = {path:invoiceWorkspacePath,label:'Hóa đơn',group:'Đơn hàng',section:'Đơn hàng',access:'canViewInvoices',render:(access)=> <InvoiceDirectory canViewCustomers={access.canViewCustomers} canViewProducts={access.canViewProducts} canViewInactive={access.canViewInactiveProducts} canSettings={access.isAdmin} canSell={access.canSellCounter} canDelivery={access.canViewShipments} canPrint={access.canPrintInvoices} canReadBookingLink={access.has('booking.view')&&access.has('booking.view.others')} canExport={access.has('invoice.export')} canReturn={access.canViewSalesReturns&&access.has('sales_return.create')} canReadNote={access.canReadCustomerContact} />} satisfies WorkspaceRoute;

const bookingsRoute = {
  path: '/orders/bookings',
  label: 'Đặt hàng', group: 'Đơn hàng', section: 'Đơn hàng',
  access: 'canViewBookings',
  render: (access, id) => <BookingWorkspace accountId={id} canViewProducts={access.canViewProducts} canViewInactive={access.canViewInactiveProducts} canCreate={access.canCreateBooking} canCancel={access.canCancelBooking}
    canViewCustomers={access.canViewCustomers} canReadContact={access.canReadCustomerContact} canCreateCustomer={access.canCreateCustomer} canSnapshotPrint={access.canAccessCashbook} canSettings={access.isAdmin} canExport={access.has('booking.export')} canSell={access.canSellCounter} staff={!access.isAdmin} canCollect={access.has('invoice.payment.collect')} />,
} satisfies WorkspaceRoute;

const reportRoutes: WorkspaceRoute[] = [
  ...reportSections.map(section => ({
    path: section.path, label: section.label, group: 'Báo cáo' as const,
    access: section.id === 'daily' ? 'canViewDailyReports' as const : 'canViewAllReports' as const,
    render: (access: WorkspaceAccess, id: string) => <ReportViewer key={[section.id, id, access.has('report.daily.view.others'), access.has('report.daily.money'), access.has('report.daily.cash'), access.has('report.daily.export'), access.has('report.daily.print'), access.isAdmin, access.canViewCustomers, access.canViewInvoices].join(':')}
      accountId={id} section={section} admin={access.isAdmin} canCustomers={access.canViewCustomers} canInvoices={access.canViewInvoices} canMoney={access.has('report.daily.money')}
      canExport={access.has('report.daily.export')} canPrint={access.has('report.daily.print')} canCash={access.has('report.daily.money') && access.has('report.daily.cash')} />,
  })),
  // Đường dẫn cũ dạng /reports?report=… vẫn mở đúng báo cáo.
  { path: '/reports', label: 'Báo cáo', access: 'canViewDailyReports', showInNavigation: () => false, render: access => <ReportRedirect admin={access.isAdmin} /> },
];

const routes: WorkspaceRoute[] = [dashboardRoute, productsRoute, suppliersRoute, receiptsRoute, purchaseReturnRoute, ...purchaseReturnForms, ...receiptFormRoutes, ...(import.meta.env.DEV ? [legacyReceiving] : []), goodsSettingsRoute, unitsRoute, attributesRoute, ...catalogRoutes, settingsAliasRoute, auditHistoryRoute, usersSettingsRoute, securitySettingsRoute, orderSettingsRoute, priceSettingsRoute, purchaseSettingsRoute, storeProfileRoute, currencySettingsRoute, printSettingsRoute, stocktakesRoute, bookingsRoute, invoicesRoute, posRoute, shipmentsRoute, deliveryOverviewRoute, deliveryDetailsRoute, salesReturnsRoute, deliveryCodRoute, deliverySettingsRoute, invoicePrintRoute, customersRoute, employeesRoute, customerSettingsRoute, ...(import.meta.env.DEV ? [{path:'/reports/workspace',label:'Báo cáo thử',access:'canAccessCashbook',showInNavigation:()=>false,render:(_access:WorkspaceAccess,id:string)=><ReportViewer key={id} accountId={id} />}] as const : []), ...reportRoutes, { path: cashbookPath, label: "Sổ quỹ", access: "canAccessCashbook", render: () => <CashbookDirectory /> }, { path: cashbookSettingsPath, label: "Thiết lập Sổ quỹ", access: "canAccessCashbook", showInNavigation: () => false, render: () => <CashbookSettings /> }];

export function getWorkspaceRoutes(access: WorkspaceAccess) {
  return routes.filter(route => !route.access || access[route.access]);
}
