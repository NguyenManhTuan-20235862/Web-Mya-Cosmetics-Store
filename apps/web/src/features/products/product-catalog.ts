import { api, type components } from '@mya/api-client';

import { listUnits, type Unit } from '../units/unit-catalog.js';

type LiveProductInput = components['schemas']['ProductInput'];
export type ProductInput = Omit<LiveProductInput, 'categoryId'> & { categoryId?: string };
export type ProductUpdateInput = components['schemas']['ProductUpdateInput'];
export type ProductNotes = components['schemas']['ProductNotes'];
export type ProductNotesInput = components['schemas']['ProductNotesInput'];
export type RelatedSkuInput = components['schemas']['RelatedSkuInput'];
export type RelatedSkuCreated = components['schemas']['RelatedSkuCreated'];
export type ProductCopyDraft = components['schemas']['ProductCopyDraft'];
export type ProductCopyInput = components['schemas']['ProductCopyInput'];
export type ProductCopyCreated = components['schemas']['ProductCopyCreated'];
export type ProductCopySource = { kind: 'single' | 'group'; id: string };
export type ProductCatalogGroup = components['schemas']['ProductCatalogGroup'];
export type ProductCatalogPage = components['schemas']['ProductCatalogPage'];
export const catalogPageSizes = [10, 20, 50, 100] as const;
export const stockThresholdDefaults = { minStock: 5, maxStock: 999_999_999 } as const;
export const stockThresholdError = 'Định mức tồn phải là số nguyên từ 0 đến 2.147.483.647 và mức ít nhất không lớn hơn mức nhiều nhất.';

export function isStockThreshold(value: string) {
  return /^\d+$/u.test(value) && Number(value) <= 2_147_483_647;
}

export type FilterOption = NonNullable<ProductCatalogPage['filterOptions']>[number];
export type CatalogSelection = Partial<Record<FilterOption['key'], string[]>>;
export type StockForecast = components['schemas']['StockForecast'];
export type ForecastPreset = NonNullable<NonNullable<import('@mya/api-client').paths['/api/v1/product-catalog']['get']['parameters']['query']>['forecastPreset']>;
export type ProductCatalogQuery = CatalogSelection & {
  includeForecast?: true;
  forecastPreset?: ForecastPreset;
  forecastFrom?: string;
  forecastTo?: string;
  includeFilters?: true;
  includePrimaryImage?: true;
  q: string;
  codeName?: string;
  notes?: string;
  createdFrom?: string;
  createdTo?: string;
  stock?: 'in' | 'out' | 'below-min' | 'low-stock' | 'above-max' | 'range';
  stockFrom?: number;
  stockTo?: number;
  unitStatus?: 'unassigned';
  businessStatus?: 'active' | 'inactive' | 'all';
  directSale?: 'yes' | 'no';
  starredOnly?: true;
  page: number;
  pageSize: typeof catalogPageSizes[number];
};

export type StockMovement = components['schemas']['Movement'];
export type ProductFacetKey = 'category' | 'expectedOut' | 'createdOn' | 'supplier' | 'location';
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
  const byUnit = new Map<string, { name: string; onHand: number | bigint }>();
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
    byUnit.set(id, { name, onHand: Number(previous?.onHand ?? 0) + product.onHand });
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
  setFavorite?: (productId: string, starred: boolean) => Promise<components['schemas']['ProductFavorite']>;
  create: (input: ProductInput) => Promise<CatalogProduct>;
  update?: (productId: string, input: ProductUpdateInput) => Promise<CatalogProduct>;
  readNotes?: (productId: string, signal?: AbortSignal) => Promise<ProductNotes>;
  saveNotes?: (productId: string, input: ProductNotesInput) => Promise<ProductNotes>;
  readForecast?: (productId:string, signal:AbortSignal) => Promise<StockForecast>;
  ledger: (productId: string) => Promise<StockMovement[]>;
  previewFacets?: readonly ProductFacet[];
};

export async function listProductCatalogPage(query: ProductCatalogQuery, signal?: AbortSignal) {
  const { data, error } = await api.GET('/api/v1/product-catalog', { params: { query }, signal: signal ?? null });
  if (!data) throw new Error(error?.detail ?? 'Không tải được danh sách hàng hóa');
  return data;
}

export const productCatalog: ProductCatalog = {
  units: listUnits,
  async list(q, unitStatus) {
    const { data, error } = await api.GET('/api/v1/products', { params: { query: { q, ...(unitStatus ? { unitStatus } : {}) } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa');
    return data.filter(row => 'onHand' in row);
  },
  listPage: listProductCatalogPage,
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
    if (!body.categoryId) throw new Error('Cần chọn Nhóm hàng.');
    const { data, error } = await api.POST('/api/v1/products', { body: { ...body, categoryId: body.categoryId } });
    if (!data) throw new Error(error?.detail ?? 'Không tạo được hàng hóa');
    return data;
  },
  async update(id, body) {
    const { data, error } = await api.PATCH('/api/v1/products/{id}', { params: { path: { id } }, body });
    if (!data) throw new Error(error?.detail ?? 'Không lưu được thay đổi.');
    return data;
  },
  async readNotes(id, signal) {
    const { data, error } = await api.GET('/api/v1/products/{id}/notes', { params: { path: { id } }, signal: signal ?? null });
    if (!data) throw new Error(error?.detail ?? 'Không tải được mô tả và ghi chú.');
    return data;
  },
  async saveNotes(id, body) {
    const { data, error } = await api.PATCH('/api/v1/products/{id}/notes', { params: { path: { id } }, body });
    if (!data) throw new Error(error?.detail ?? 'Không lưu được mô tả và ghi chú.');
    return data;
  },
  async assignBaseUnit(id, baseUnitId) {
    const { data, error } = await api.PUT('/api/v1/products/{id}/base-unit', {
      params: { path: { id } }, body: { baseUnitId },
    });
    if (!data) throw new Error(error?.detail ?? 'Không gán được đơn vị cơ bản.');
    return data;
  },
  async setFavorite(id, starred) {
    const { data, error } = await api.PUT('/api/v1/products/{id}/favorite', {
      params: { path: { id } }, body: { starred },
    });
    if (!data) throw new Error(error?.detail ?? 'Không cập nhật được SKU đã đánh dấu sao.');
    return data;
  },
  async readForecast(id,signal) {
    const {data,error}=await api.GET('/api/v1/products/{id}/forecast',{params:{path:{id}},signal});
    if(!data)throw new Error(error?.detail ?? 'Không tải được dự báo tồn kho.');
    return data;
  },
  async ledger(id) {
    const { data, error } = await api.GET('/api/v1/products/{id}/stock-ledger', { params: { path: { id } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được thẻ kho');
    return data;
  },
};
