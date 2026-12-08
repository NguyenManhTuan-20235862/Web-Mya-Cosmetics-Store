import { api, type components } from '@mya/api-client';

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
  list: (query: string) => Promise<CatalogProduct[]>;
  create: (input: ProductInput) => Promise<CatalogProduct>;
  ledger: (productId: string) => Promise<StockMovement[]>;
  resultLimit?: number;
  previewFacets?: readonly ProductFacet[];
};

export const productCatalog: ProductCatalog = {
  resultLimit: 100,
  async list(q) {
    const { data, error } = await api.GET('/api/v1/products', { params: { query: { q } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được hàng hóa');
    return data;
  },
  async create(body) {
    const { data, error } = await api.POST('/api/v1/products', { body });
    if (!data) throw new Error(error?.detail ?? 'Không tạo được hàng hóa');
    return data;
  },
  async ledger(id) {
    const { data, error } = await api.GET('/api/v1/products/{id}/stock-ledger', { params: { path: { id } } });
    if (!data) throw new Error(error?.detail ?? 'Không tải được thẻ kho');
    return data;
  },
};
