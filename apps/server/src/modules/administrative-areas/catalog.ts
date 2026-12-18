import { z } from 'zod';
import { Problem } from '../../platform/problem.js';
import { provinces, wards } from './vn-2025-07-01.js';

const provinceNames = new Map(provinces);
const wardNames = new Map(wards.map(([code, , name]) => [code, name]));
const wardParents = new Map(wards.map(([code, parent]) => [code, parent]));
const toItem = ([code, name]: readonly [string, string]) => ({ code, name });
const provinceItems = provinces.map(toItem);
const wardsByProvince = new Map<string, { code: string; name: string }[]>();
for (const [code, parent, name] of wards) {
  const items = wardsByProvince.get(parent);
  if (items) items.push({ code, name });
  else wardsByProvince.set(parent, [{ code, name }]);
}

export const provinceCodeInput = z.string().regex(/^[0-9]{2}$/u);
export const wardCodeInput = z.string().regex(/^[0-9]{5}$/u);
export const administrativeAreasQuery = z.strictObject({ provinceCode: provinceCodeInput.optional() });
export const hasProvince = (code: string) => provinceNames.has(code);
export const wardBelongsTo = (ward: string, province: string) => wardParents.get(ward) === province;

export function administrativeAreaNames(province: string | null, ward: string | null) {
  return { province: province ? provinceNames.get(province) ?? null : null, ward: ward ? wardNames.get(ward) ?? null : null };
}
export function listAdministrativeAreas(provinceCode?: string) {
  if (provinceCode !== undefined && !hasProvince(provinceCode)) {
    throw new Problem(422, 'INVALID_PROVINCE', 'Tỉnh/Thành phố không có trong danh mục.');
  }
  return { catalogVersion: 'vn-19-2025-2025-07-01', items: provinceCode === undefined ? provinceItems : wardsByProvince.get(provinceCode) ?? [] };
}
