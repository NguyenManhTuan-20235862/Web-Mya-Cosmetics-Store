import { api, type components } from '@mya/api-client';

export type ProductAttribute = components['schemas']['ProductAttribute'];
export const goodsAttributesPath = '/settings/goods/attributes';
export const productAttributesKey = ['product-attributes'] as const;

export async function listProductAttributes() {
  const { data, error } = await api.GET('/api/v1/product-attributes');
  if (!data) throw new Error(error?.detail ?? 'Không tải được danh mục thuộc tính.');
  return data;
}

export async function saveProductAttribute(name: string, id?: string) {
  const result = id
    ? await api.PATCH('/api/v1/product-attributes/{id}', { params: { path: { id } }, body: { name } })
    : await api.POST('/api/v1/product-attributes', { body: { name } });
  if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được thuộc tính.');
}

export async function deleteProductAttribute(id: string) {
  const { response, error } = await api.DELETE('/api/v1/product-attributes/{id}', { params: { path: { id } } });
  if (!response.ok) throw new Error(error?.detail ?? 'Không xóa được thuộc tính.');
}
