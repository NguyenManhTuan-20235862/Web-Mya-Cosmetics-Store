import { api, type components } from '@mya/api-client';

import { listUnits, type Unit } from '../units/unit-catalog.js';

export type ProductInput = components['schemas']['ProductInput'];
export type ProductUpdateInput = components['schemas']['ProductUpdateInput'];
export type RelatedSkuInput = components['schemas']['RelatedSkuInput'];
export type RelatedSkuCreated = components['schemas']['RelatedSkuCreated'];
export type ProductCopyDraft = components['schemas']['ProductCopyDraft'];
export type ProductCopyInput = components['schemas']['ProductCopyInput'];
export type ProductCopyCreated = components['schemas']['ProductCopyCreated'];
export type ProductCopySource = { kind: 'single' | 'group'; id: string };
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

const price = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function formatProductPrice(value: number | undefined) {
  return value === undefined ? '—' : price.format(value);
}

export function summarizeStock(rows: CatalogProduct[]) {
  const byUnit = new Map<string, { name: string; onHand: number }>();
  let unassigned = 0;
  let reserved = 0;
  for (const product of rows) {
    reserved += product.reserved ?? 0;
    if (!product.baseUnit) {
      unassigned++;
      continue;
    }
    const { id, name } = product.baseUnit;
    const previous = byUnit.get(id);
    byUnit.set(id, { name, onHand: (previous?.onHand ?? 0) + product.onHand });
  }
  return { byUnit, unassigned, reserved };
}

export type ProductCatalog = {
  list: (query: string, unitStatus?: 'unassigned') => Promise<CatalogProduct[]>;
  listPage?: (query: ProductCatalogQuery) => Promise<ProductCatalogPage>;
  relatedSkus?: (productId: string, signal: AbortSignal) => Promise<CatalogProduct[]>;
  addRelatedSku?: (productId: string, input: RelatedSkuInput) => Promise<RelatedSkuCreated>;
  readCopy?: (source: ProductCopySource, signal?: AbortSignal) => Promise<ProductCopyDraft>;
  saveCopy?: (source: ProductCopySource, input: ProductCopyInput) => Promise<ProductCopyCreated>;
  units: () => Promise<Unit[]>;
  assignBaseUnit?: (productId: string, baseUnitId: string) => Promise<CatalogProduct>;
  create: (input: ProductInput) => Promise<CatalogProduct>;
  update?: (productId: string, input: ProductUpdateInput) => Promise<CatalogProduct>;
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
  async relatedSkus(id, signal) {
    const { data, error } = await api.GET('/api/v1/products/{id}/related-skus', { params: { path: { id } }, signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa cùng loại.');
    return data;
  },
  async addRelatedSku(id, body) {
    const { data, error } = await api.POST('/api/v1/products/{id}/related-skus', { params: { path: { id } }, body });
    if (!data) throw new Error(error?.detail ?? 'Không thêm được SKU cùng loại.');
    return data;
  },
  async readCopy(path, signal) {
    const { data, error } = await api.GET('/api/v1/product-copies/{kind}/{id}', { params: { path }, signal: signal ?? null });
    if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa nguồn.');
    return data;
  },
  async saveCopy(path, body) {
    const { data, error } = await api.POST('/api/v1/product-copies/{kind}/{id}', { params: { path }, body });
    if (!data) throw new Error(error?.detail ?? 'Không lưu được bản sao hàng hóa.');
    return data;
  },
  async create(body) {
    const { data, error } = await api.POST('/api/v1/products', { body });
    if (!data) throw new Error(error?.detail ?? 'Không tạo được hàng hóa');
    return data;
  },
  async update(id, body) {
    const { data, error } = await api.PATCH('/api/v1/products/{id}', { params: { path: { id } }, body });
    if (!data) throw new Error(error?.detail ?? 'Không lưu được thay đổi.');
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
