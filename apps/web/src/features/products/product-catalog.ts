import { api, type components } from '@mya/api-client';

import { listUnits, type Unit } from '../units/unit-catalog.js';

export type ProductInput = components['schemas']['ProductInput'];
export type StockMovement = components['schemas']['Movement'];
export type ProductFacetKey = 'category' | 'expectedOut' | 'createdOn' | 'supplier' | 'location' | 'productType';
export type ProductFacet = {
  key: ProductFacetKey;
  label: string;
  allLabel: string;
  options: readonly { value: string; label: string }[];
};

export type CatalogProduct = components['schemas']['Product'] & Partial<Record<ProductFacetKey, string>> & {
  salePrice?: number;
  costPrice?: number;
  reserved?: number;
};

export type ProductCatalog = {
  list: (query: string, unitStatus?: 'unassigned') => Promise<CatalogProduct[]>;
  units: () => Promise<Unit[]>;
  assignBaseUnit?: (productId: string, baseUnitId: string) => Promise<CatalogProduct>;
  create: (input: ProductInput) => Promise<CatalogProduct>;
  ledger: (productId: string) => Promise<StockMovement[]>;
  resultLimit?: number;
  previewFacets?: readonly ProductFacet[];
};

export const productCatalog: ProductCatalog = {
  resultLimit: 100,
  units: listUnits,
  async list(q, unitStatus) {
    const { data, error } = await api.GET('/api/v1/products', { params: { query: { q, ...(unitStatus ? { unitStatus } : {}) } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa');
    return data;
  },
  async create(body) {
    const { data, error } = await api.POST('/api/v1/products', { body });
    if (!data) throw new Error(error?.detail ?? 'Không tạo được hàng hóa');
    return data;
  },
  async assignBaseUnit(id, baseUnitId) {
    const { data, error } = await api.PUT('/api/v1/products/{id}/base-unit', {
      params: { path: { id } }, body: { baseUnitId },
    });
    if (!data) throw new Error(error?.detail ?? 'Không gán được đơn vị cơ bản.');
    return data;
  },
  async ledger(id) {
    const { data, error } = await api.GET('/api/v1/products/{id}/stock-ledger', { params: { path: { id } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được thẻ kho');
    return data;
  },
};
