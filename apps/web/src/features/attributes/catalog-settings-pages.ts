import type { components } from '@mya/api-client';

export type CatalogKind = components['schemas']['CatalogSetting']['kind'];

export const catalogSettingsPages = [
  { kind: 'categories', name: 'Nhóm hàng', path: '/settings/goods/categories' },
  { kind: 'brands', name: 'Thương hiệu', path: '/settings/goods/brands' },
  { kind: 'locations', name: 'Vị trí', path: '/settings/goods/locations' },
] as const;
