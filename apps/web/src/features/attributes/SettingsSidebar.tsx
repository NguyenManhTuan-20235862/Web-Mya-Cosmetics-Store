import {printSettingsPath} from '../print-settings/print-settings-path.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getWorkspaceAccess, useSession } from '../../app/session.js';
import { Link, NavLink } from 'react-router';
import { customerSettingsPath } from '../customers/customer-settings-path.js';
import { currencySettingsPath } from '../currency-settings/currency-settings-path.js';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { usersSettingsPath } from '../users/UserSettings.js';
import { purchaseSettingsPath } from '../purchase-settings/purchase-settings-link.js';
import { storeProfilePath } from '../store-profile/store-profile-path.js';
import { goodsAttributesPath } from './attribute-catalog.js';
import { catalogSettingsPages } from './catalog-settings-pages.js';

const pages: { name: string; href: string; needs?: 'canManageProductSettings' | 'canAccessCashbook' }[] = [
  { name: 'Thiết lập hàng hóa', href: '/settings/goods', needs: 'canManageProductSettings' },
  { name: 'Đơn vị tính', href: goodsUnitsPath, needs: 'canManageProductSettings' },
  { name: 'Thuộc tính', href: goodsAttributesPath, needs: 'canManageProductSettings' },
  ...catalogSettingsPages.map(page => ({ name: page.name, href: page.path, needs: 'canManageProductSettings' as const })),
  { name: 'Quản lý người dùng', href: usersSettingsPath },
  { name: 'Mua hàng', href: purchaseSettingsPath, needs: 'canManageProductSettings' },
  { name: 'Đơn hàng', href: '/settings/orders' },
  { name: 'Giao hàng', href: '/settings/delivery', needs: 'canAccessCashbook' },
  { name: 'Sổ quỹ', href: '/settings/cashbook', needs: 'canAccessCashbook' },
  { name: 'Khách hàng', href: customerSettingsPath },
  { name: 'Thông tin cửa hàng', href: storeProfilePath },
  { name: 'Quản lý tiền tệ', href: currencySettingsPath },
  { name: 'Mẫu in', href: printSettingsPath },
  { name: 'Lịch sử thao tác', href: '/settings/audit' },
];

/** Mục thuộc module đang tắt thì ẩn, giống điều kiện của route. */
function usePages() {
  const session = useSession().data;
  const access = session && getWorkspaceAccess(session);
  return pages.filter(page => !page.needs || access?.[page.needs]);
}

const normalize = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();

export function SettingsSearch({ label = 'Tìm thiết lập', extra = [] }: {
  label?: string;
  extra?: { name: string; href: string }[];
}) {
  const [search, setSearch] = useState('');
  const pages = usePages();
  const query = normalize(search);
  // Mục có sẵn ngay trên trang này thì nhảy tới mục đó, không liệt kê thêm trang riêng cùng tên.
  const matches = [...pages.filter(page => !extra.some(item => item.name === page.name)), ...extra].filter(item => normalize(item.name).includes(query));
  return <>
    <label className="field settings-search"><span className="sr-only">{label}</span><input type="search" placeholder={label} value={search} onChange={e => setSearch(e.target.value)} /></label>
    {query && <nav className="settings-results" aria-label="Kết quả tìm kiếm">{matches.length ? matches.map(item => item.href.startsWith('#')
      ? <a key={item.name} href={item.href}>{item.name}</a>
      : <Link key={item.href} to={item.href}>{item.name}</Link>) : <p>Không có kết quả.</p>}</nav>}
  </>;
}

/** Menu trái của mọi trang Thiết lập. Đang tìm thì kết quả thay chỗ danh sách trang. */
export function SettingsSidebar({ label, search = <SettingsSearch /> }: { label: string; search?: ReactNode }) {
  const pages = usePages();
  const list = useRef<HTMLElement>(null);
  const count = pages.length;
  // Màn hẹp xếp menu thành một hàng cuộn ngang: cuộn sẵn tới trang đang mở.
  useEffect(() => {
    const nav = list.current, current = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && current) nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - current.clientWidth) / 2;
  }, [count]);
  return <aside>{search}<nav ref={list} className="settings-pages" aria-label={label}>
    {pages.map(page => <NavLink key={page.href} to={page.href} end>{page.name}</NavLink>)}
  </nav></aside>;
}
