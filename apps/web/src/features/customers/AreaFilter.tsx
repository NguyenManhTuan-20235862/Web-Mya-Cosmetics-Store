import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';

async function loadAreas(code?: string) {
  const result = await api.GET('/api/v1/customer-administrative-areas', code ? { params: { query: { provinceCode: code } } } : {});
  if (!result.data) throw new Error('Không tải được danh mục địa giới.');
  return result.data.items;
}

/** Tên tỉnh/thành theo mã, dùng cho cột của danh sách. */
export function useProvinces(enabled: boolean) {
  const provinces = useQuery({ queryKey: ['customer-areas'], queryFn: () => loadAreas(), retry: false, enabled });
  return new Map(provinces.data?.map(item => [item.code, item.name]));
}

export function AreaFilter({ province, ward, onChange, empty = 'Tất cả' }: { empty?: string; province: string; ward: string; onChange: (province: string, ward: string) => void }) {
  const provinces = useQuery({ queryKey: ['customer-areas'], queryFn: () => loadAreas(), retry: false });
  const wards = useQuery({ queryKey: ['customer-areas', province], queryFn: () => loadAreas(province), enabled: Boolean(province), retry: false });
  return <>
    <label className="field">Tỉnh/Thành phố<select value={province} onChange={event => onChange(event.target.value, '')}>
      <option value="">{empty}</option>{provinces.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
    </select></label>
    {province && <label className="field">Phường/Xã<select value={ward} onChange={event => onChange(province, event.target.value)}>
      <option value="">{empty}</option>{wards.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
    </select></label>}
    {(provinces.isError || wards.isError) && <p role="alert" className="work-hint">Không tải được danh mục địa giới. <button type="button" className="text-link"
      onClick={() => { if (provinces.isError) void provinces.refetch(); if (wards.isError) void wards.refetch(); }}>Tải lại</button></p>}
  </>;
}
