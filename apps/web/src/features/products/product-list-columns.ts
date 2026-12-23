import { api, type components } from '@mya/api-client';

export type ProductListColumns = components['schemas']['ProductListColumns'];
type Column = ProductListColumns['columns'][number];

export const productColumnLabels: Record<Column, string> = {
  image: 'Hình ảnh',
  sku: 'Mã hàng',
  barcode: 'Mã vạch',
  name: 'Tên hàng',
  category: 'Nhóm hàng',
  salePrice: 'Giá bán',
  brand: 'Thương hiệu',
  stock: 'Tồn thực tế',
  location: 'Vị trí',
  reserved: 'Khách đặt',
  createdAt: 'Thời gian tạo',
  expectedOut: 'Dự kiến hết hàng',
  minStock: 'Định mức tồn ít nhất',
  maxStock: 'Định mức tồn nhiều nhất',
  status: 'Trạng thái tồn',
};

export const defaultProductColumns = ['sku', 'name', 'stock', 'status'] as const satisfies readonly Column[];
const visibleProductColumns = [...defaultProductColumns, 'createdAt', 'barcode', 'salePrice', 'minStock', 'maxStock', 'category', 'brand', 'location', 'image', 'reserved', 'expectedOut'] as const satisfies readonly Column[];
export type VisibleProductColumn = typeof visibleProductColumns[number];

export function isVisibleProductColumn(column: string, bookingAvailable = false, forecastAvailable = false): column is VisibleProductColumn {
  return (column !== 'reserved' || bookingAvailable) && (column !== 'expectedOut' || forecastAvailable) && visibleProductColumns.some(available => column === available);
}

export function productColumnsForDisplay(preferences?: ProductListColumns, canSeeSalePrice = true, bookingAvailable = false, forecastAvailable = false): readonly VisibleProductColumn[] {
  const columns = preferences?.columns.filter((key): key is VisibleProductColumn => isVisibleProductColumn(key, bookingAvailable, forecastAvailable)).filter(key => canSeeSalePrice || key !== 'salePrice');
  return columns?.length ? columns : defaultProductColumns;
}

export const productColumnsKey = (accountId: string | undefined) => ['product-list-columns', accountId] as const;

export async function getProductColumns(signal: AbortSignal): Promise<ProductListColumns> {
  const { data, error } = await api.GET('/api/v1/product-list-columns', { signal });
  if (!data) throw new Error(error?.detail ?? 'Không tải được cấu hình cột.');
  return data;
}

export async function saveProductColumns(body: ProductListColumns): Promise<ProductListColumns> {
  const { data, error } = await api.PUT('/api/v1/product-list-columns', { body });
  if (!data) throw new Error(error?.detail ?? 'Không lưu được cấu hình cột.');
  return data;
}
