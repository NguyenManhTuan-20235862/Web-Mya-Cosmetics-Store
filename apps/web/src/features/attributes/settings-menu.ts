import type { ToolbarIconName } from '../../app/ListToolbarIcon.js';
import type { getWorkspaceAccess } from '../../app/session.js';
import { currencySettingsPath } from '../currency-settings/currency-settings-path.js';
import { customerSettingsPath } from '../customers/customer-settings-path.js';
import { printSettingsPath } from '../print-settings/print-settings-path.js';
import { purchaseSettingsPath } from '../purchase-settings/purchase-settings-link.js';
import { storeProfilePath } from '../store-profile/store-profile-path.js';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { goodsAttributesPath } from './attribute-catalog.js';
import { catalogSettingsPages } from './catalog-settings-pages.js';

type Access = ReturnType<typeof getWorkspaceAccess>;
type Page = {
  name: string; href: string; icon: ToolbarIconName;
  /** Module đang tắt thì ẩn mục, giống điều kiện của route. */
  needs?: 'canManageProductSettings' | 'canAccessCashbook';
  /** Kẻ một đường phía trên, tách mục khỏi các mục liền trước. */
  divided?: boolean;
  /** Trang con chỉ mở từ trong trang này; vẫn tìm được ở ô tìm thiết lập. */
  children?: { name: string; href: string }[];
};

export const goodsSettingsPath = '/settings/goods';
export const priceListSettingsPath = '/settings/goods/price-lists';

const groups: { name: string; pages: Page[] }[] = [
  { name: 'Quản lý', pages: [
    { name: 'Hàng hóa', href: goodsSettingsPath, icon: 'parcel', needs: 'canManageProductSettings', children: [
      { name: 'Đơn vị tính', href: goodsUnitsPath },
      { name: 'Thuộc tính', href: goodsAttributesPath },
      ...catalogSettingsPages.map(page => ({ name: page.name, href: page.path })),
      { name: 'Thiết lập giá', href: priceListSettingsPath },
    ] },
    { name: 'Mua hàng', href: purchaseSettingsPath, icon: 'bag', needs: 'canManageProductSettings' },
    { name: 'Đơn hàng', href: '/settings/orders', icon: 'swap' },
    { name: 'Khách hàng', href: customerSettingsPath, icon: 'user' },
    { name: 'Sổ quỹ', href: '/settings/cashbook', icon: 'wallet', needs: 'canAccessCashbook' },
    { name: 'Mẫu in', href: printSettingsPath, icon: 'print', divided: true },
  ] },
  { name: 'Tiện ích', pages: [
    { name: 'Giao hàng', href: '/settings/delivery', icon: 'truck', needs: 'canAccessCashbook' },
  ] },
  { name: 'Cửa hàng', pages: [
    { name: 'Thông tin cửa hàng', href: storeProfilePath, icon: 'store' },
    { name: 'Quản lý tiền tệ', href: currencySettingsPath, icon: 'money' },
    { name: 'Quản lý người dùng', href: '/settings/users', icon: 'badge' },
  ] },
  { name: 'Dữ liệu', pages: [
    { name: 'Khóa sổ và bảo mật', href: '/settings/security', icon: 'lock' },
    { name: 'Lịch sử thao tác', href: '/settings/audit', icon: 'history' },
  ] },
];

export function settingsGroups(access: Access | undefined) {
  return groups.map(group => ({ ...group, pages: group.pages.filter(page => !page.needs || access?.[page.needs]) }))
    .filter(group => group.pages.length);
}

export type SettingsMenuItem = { name: string; note: string; href: string; icon: ToolbarIconName };

/** Lối tắt trong bảng mở từ nút Thiết lập ở header. */
export function settingsMenu(access: Access): SettingsMenuItem[] {
  const goods = access.canManageProductSettings, cash = access.canAccessCashbook;
  return [
    ...(goods ? [
      { name: 'Hàng hóa', note: 'Đơn vị tính, Thuộc tính, Nhóm hàng', href: goodsSettingsPath, icon: 'parcel' as const },
      { name: 'Mua hàng', note: 'Nhà cung cấp, Nhập hàng, Trả hàng nhập', href: purchaseSettingsPath, icon: 'bag' as const },
    ] : []),
    { name: 'Đơn hàng', note: 'Đặt hàng, Trả hàng, Thời gian giao dịch', href: '/settings/orders', icon: 'swap' },
    { name: 'Khách hàng', note: 'Thông tin bắt buộc', href: customerSettingsPath, icon: 'user' },
    ...(cash ? [{ name: 'Sổ quỹ', note: 'Tài khoản thu chi', href: '/settings/cashbook', icon: 'wallet' as const }] : []),
    cash ? { name: 'Tiện ích', note: 'Giao hàng, Mẫu in', href: '/settings/delivery', icon: 'truck' }
      : { name: 'Tiện ích', note: 'Mẫu in', href: printSettingsPath, icon: 'print' },
    { name: 'Cửa hàng', note: 'Thông tin, Tiền tệ, Người dùng', href: storeProfilePath, icon: 'store' },
    { name: 'Dữ liệu và lịch sử thao tác', note: 'Khóa sổ, Bảo mật, Lịch sử thao tác', href: '/settings/security', icon: 'history' },
  ];
}
