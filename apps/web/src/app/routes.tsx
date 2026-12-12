import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { AttributesSettings } from '../features/attributes/AttributesSettings.js';
import { goodsAttributesPath } from '../features/attributes/attribute-catalog.js';
import { Dashboard } from '../features/dashboard/Dashboard.js';
import { Products } from '../features/products/Products.js';
import { UnitsSettings } from '../features/units/UnitsSettings.js';
import { goodsUnitsPath } from '../features/units/unit-catalog.js';
import { Receipts } from '../features/receiving/Receipts.js';
import type { getWorkspaceAccess } from './session.js';

type WorkspaceAccess = ReturnType<typeof getWorkspaceAccess>;

export type NavigationLink = {
  path: string;
  label: string;
};

type WorkspaceRoute = NavigationLink & {
  access?: keyof WorkspaceAccess;
  showInNavigation?: (access: WorkspaceAccess) => boolean;
  render: (access: WorkspaceAccess, accountId: string) => ReactNode;
};

export const dashboardRoute = {
  path: '/',
  label: 'Tổng quan',
  render: () => <Dashboard />,
} satisfies WorkspaceRoute;

export const productsRoute = {
  path: '/products',
  label: 'Hàng hóa',
  render: (access: WorkspaceAccess, accountId: string) => (
    <Products key={accountId} accountId={accountId} canWrite={access.canWriteInventory}
      canSeeLedger={access.canSeeLedger} canManageUnits={access.canManageUnits} />
  ),
} satisfies WorkspaceRoute;

export const receiptsRoute = {
  path: '/warehouse/receipts',
  label: 'Nhập hàng',
  access: 'canSeeReceipts',
  render: access => <Receipts canWrite={access.canWriteInventory} />,
} satisfies WorkspaceRoute;

const unitsRoute = {
  path: goodsUnitsPath,
  label: 'Thiết lập',
  access: 'canManageUnits',
  render: () => <UnitsSettings />,
} satisfies WorkspaceRoute;

const attributesRoute = {
  path: goodsAttributesPath,
  label: 'Thuộc tính',
  access: 'canWriteInventory',
  showInNavigation: access => !access.canManageUnits,
  render: access => <AttributesSettings canManage={access.canManageUnits} />,
} satisfies WorkspaceRoute;

const settingsAliasRoute = {
  path: '/settings',
  label: 'Thiết lập',
  access: 'canManageUnits',
  showInNavigation: () => false,
  render: () => <Navigate to={goodsUnitsPath} replace />,
} satisfies WorkspaceRoute;

const routes: WorkspaceRoute[] = [dashboardRoute, productsRoute, receiptsRoute, unitsRoute, attributesRoute, settingsAliasRoute];

export function getWorkspaceRoutes(access: WorkspaceAccess) {
  return routes.filter(route => !route.access || access[route.access]);
}
