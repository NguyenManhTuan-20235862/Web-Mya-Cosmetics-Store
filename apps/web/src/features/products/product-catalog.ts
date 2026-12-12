import { api, type components } from '@mya/api-client';

import { listUnits, type Unit } from '../units/unit-catalog.js';

export type ProductInput = components['schemas']['ProductInput'];
export type ProductCatalogGroup = components['schemas']['ProductCatalogGroup'];
export type ProductCatalogPage = components['schemas']['ProductCatalogPage'];
export const catalogPageSizes = [10, 20, 50, 100] as const;

type ProductCatalogQuery = {
  q: string;
  stock?: 'in' | 'out';
  unitStatus?: 'unassigned';
  page: number;
  pageSize: typeof catalogPageSizes[number];
};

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
  listPage?: (query: ProductCatalogQuery) => Promise<ProductCatalogPage>;
  units: () => Promise<Unit[]>;
  assignBaseUnit?: (productId: string, baseUnitId: string) => Promise<CatalogProduct>;
  create: (input: ProductInput) => Promise<CatalogProduct>;
  ledger: (productId: string) => Promise<StockMovement[]>;
  previewFacets?: readonly ProductFacet[];
};

export const productCatalog: ProductCatalog = {
  units: listUnits,
  async list(q, unitStatus) {
    const { data, error } = await api.GET('/api/v1/products', { params: { query: { q, ...(unitStatus ? { unitStatus } : {}) } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa');
    return data;
  },
  async listPage(query) {
    const { data, error } = await api.GET('/api/v1/product-catalog', { params: { query } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được danh sách hàng hóa');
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
