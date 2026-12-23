import {printSettingsPath} from '../print-settings/print-settings-path.js';
import { useState } from 'react';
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
  { name: 'Khách hàng', href: customerSettingsPath },
  { name: 'Thông tin cửa hàng', href: storeProfilePath },
  { name: 'Quản lý tiền tệ', href: currencySettingsPath },
  { name: 'Mẫu in', href: printSettingsPath },
  { name: 'Lịch sử thao tác', href: '/settings/audit' },
];

import {useSession} from '../../app/session.js';
function useVisibleSettingsPages() {
  const session=useSession();
  const goods=session.data?.enabledModules?.includes('goods')===true;
  return pages.filter(page=>goods||!['/settings/goods',goodsUnitsPath,goodsAttributesPath,purchaseSettingsPath].includes(page.href));
}

const normalize = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();

export function SettingsSearch({ label = 'Tìm thiết lập', extra = [] }: {
  label?: string;
  extra?: { name: string; href: string }[];
}) {
  const [search, setSearch] = useState('');
  const query = normalize(search);
  const visiblePages=useVisibleSettingsPages();
  const matches = [...visiblePages, ...extra].filter(item => normalize(item.name).includes(query));
  return <>
    <label className="field">{label}<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
    {query && <nav aria-label="Kết quả tìm kiếm">{matches.length ? matches.map(item => item.href.startsWith('#')
      ? <a key={item.name} href={item.href}>{item.name}</a>
      : <Link key={item.href} to={item.href}>{item.name}</Link>) : <p>Không có kết quả.</p>}</nav>}
  </>;
}

export function SettingsSidebar({ label }: { label: string }) {
  const visiblePages=useVisibleSettingsPages();
  return <aside><nav aria-label={label}>
    {visiblePages.map(page => <NavLink key={page.href} to={page.href} end>{page.name}</NavLink>)}
  </nav></aside>;
}
