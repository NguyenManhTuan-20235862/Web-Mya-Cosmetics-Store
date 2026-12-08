import type { ReactNode } from 'react';
import { Dashboard } from '../features/dashboard/Dashboard.js';
import { Products } from '../features/products/Products.js';
import { Receipts } from '../features/receiving/Receipts.js';
import type { getWorkspaceAccess } from './session.js';

type WorkspaceAccess = ReturnType<typeof getWorkspaceAccess>;

export type NavigationLink = {
  path: string;
  label: string;
};

type WorkspaceRoute = NavigationLink & {
  access?: keyof WorkspaceAccess;
  render: (access: WorkspaceAccess) => ReactNode;
};

export const dashboardRoute = {
  path: '/',
  label: 'Tổng quan',
  render: () => <Dashboard />,
} satisfies WorkspaceRoute;

export const productsRoute = {
  path: '/products',
  label: 'Hàng hóa',
  render: (access: WorkspaceAccess) => <Products canWrite={access.canWriteInventory} canSeeLedger={access.canSeeLedger} />,
} satisfies WorkspaceRoute;

export const receiptsRoute = {
  path: '/warehouse/receipts',
  label: 'Nhập hàng',
  access: 'canSeeReceipts',
  render: access => <Receipts canWrite={access.canWriteInventory} />,
} satisfies WorkspaceRoute;

const routes: WorkspaceRoute[] = [dashboardRoute, productsRoute, receiptsRoute];

export function getWorkspaceRoutes(access: WorkspaceAccess) {
  return routes.filter(route => !route.access || access[route.access]);
}
