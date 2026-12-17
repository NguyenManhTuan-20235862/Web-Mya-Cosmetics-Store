import { api, type components } from '@mya/api-client';

export type Unit = components['schemas']['Unit'];
export const goodsUnitsPath = '/settings/goods/units';
export const unitsKey = ['units'] as const;

export async function listUnits() {
  const { data, error } = await api.GET('/api/v1/units');
  if (!data) throw new Error(error?.detail ?? 'Không tải được danh mục đơn vị tính.');
  return data;
}

export async function saveUnit(name: string, id?: string) {
  const result = id
    ? await api.PATCH('/api/v1/units/{id}', { params: { path: { id } }, body: { name } })
    : await api.POST('/api/v1/units', { body: { name } });
  if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được đơn vị tính.');
}

export async function deleteUnit(id: string) {
  const { response, error } = await api.DELETE('/api/v1/units/{id}', { params: { path: { id } } });
  if (!response.ok) throw new Error(error?.detail ?? 'Không xóa được đơn vị tính.');
}
