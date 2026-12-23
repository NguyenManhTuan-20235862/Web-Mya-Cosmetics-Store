import {printSettingsPath} from '../print-settings/print-settings-path.js';
import { useState } from 'react';
import { getWorkspaceAccess, useSession } from '../../app/session.js';
import { Link, NavLink } from 'react-router';
import { customerSettingsPath } from '../customers/customer-settings-path.js';
import { currencySettingsPath } from '../currency-settings/currency-settings-path.js';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { usersSettingsPath } from '../users/UserSettings.js';
import { purchaseSettingsPath } from '../purchase-settings/purchase-settings-link.js';
import { storeProfilePath } from '../store-profile/store-profile-path.js';
import { goodsAttributesPath } from './attribute-catalog.js';

const pages = [
  { name: 'Thiết lập hàng hóa', href: '/settings/goods' },
  { name: 'Đơn vị tính', href: goodsUnitsPath },
  { name: 'Thuộc tính', href: goodsAttributesPath },
  { name: 'Quản lý người dùng', href: usersSettingsPath },
  { name: 'Mua hàng', href: purchaseSettingsPath },
  { name: 'Đơn hàng', href: '/settings/orders' },
  { name: 'Giao hàng', href: '/settings/delivery', cashbook: true },
  { name: 'Sổ quỹ', href: '/settings/cashbook', cashbook: true },
  { name: 'Khách hàng', href: customerSettingsPath },
  { name: 'Thông tin cửa hàng', href: storeProfilePath },
  { name: 'Quản lý tiền tệ', href: currencySettingsPath },
  { name: 'Mẫu in', href: printSettingsPath },
  { name: 'Lịch sử thao tác', href: '/settings/audit' },
];

/** Giao hàng và Sổ quỹ chỉ mở khi phiên có quyền Sổ quỹ, giống điều kiện của route. */
function usePages() {
  const session = useSession().data;
  const cashbook = Boolean(session && getWorkspaceAccess(session).canAccessCashbook);
  return pages.filter(page => cashbook || !('cashbook' in page));
}

const normalize = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();

export function SettingsSearch({ label = 'Tìm thiết lập', extra = [] }: {
  label?: string;
  extra?: { name: string; href: string }[];
}) {
  const [search, setSearch] = useState('');
  const pages = usePages();
  const query = normalize(search);
  const matches = [...pages, ...extra].filter(item => normalize(item.name).includes(query));
  return <>
    <label className="field">{label}<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
    {query && <nav aria-label="Kết quả tìm kiếm">{matches.length ? matches.map(item => item.href.startsWith('#')
      ? <a key={item.name} href={item.href}>{item.name}</a>
      : <Link key={item.href} to={item.href}>{item.name}</Link>) : <p>Không có kết quả.</p>}</nav>}
  </>;
}

export function SettingsSidebar({ label }: { label: string }) {
  const pages = usePages();
  return <aside><nav aria-label={label}>
    {pages.map(page => <NavLink key={page.href} to={page.href} end>{page.name}</NavLink>)}
  </nav></aside>;
}
