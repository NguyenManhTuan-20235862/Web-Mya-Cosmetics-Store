import { NavLink } from 'react-router';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { usersSettingsPath } from '../users/UserSettings.js';
import { purchaseSettingsPath } from '../purchase-settings/purchase-settings-link.js';
import { goodsAttributesPath } from './attribute-catalog.js';

export function SettingsSidebar({ label }: { label: string }) {
  return <aside><nav aria-label={label}>
    <NavLink to="/settings/goods" end>Thiết lập hàng hóa</NavLink>
    <NavLink to={goodsUnitsPath}>Đơn vị tính</NavLink>
    <NavLink to={goodsAttributesPath}>Thuộc tính</NavLink>
    <NavLink to={usersSettingsPath}>Quản lý người dùng</NavLink>
    <NavLink to={purchaseSettingsPath} end>Mua hàng</NavLink>
  </nav></aside>;
}
