import {printSettingsPath} from '../print-settings/print-settings-path.js';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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

type Page = { name: string; href: string; needs?: 'canManageProductSettings' | 'canAccessCashbook' };
const groups: { name: string; pages: Page[] }[] = [
  { name: 'Hàng hóa', pages: [
    { name: 'Thiết lập hàng hóa', href: '/settings/goods', needs: 'canManageProductSettings' },
    { name: 'Đơn vị tính', href: goodsUnitsPath, needs: 'canManageProductSettings' },
    { name: 'Thuộc tính', href: goodsAttributesPath, needs: 'canManageProductSettings' },
    ...catalogSettingsPages.map(page => ({ name: page.name, href: page.path, needs: 'canManageProductSettings' as const })),
    { name: 'Thiết lập giá', href: '/settings/goods/price-lists', needs: 'canManageProductSettings' },
  ] },
  { name: 'Giao dịch', pages: [
    { name: 'Mua hàng', href: purchaseSettingsPath, needs: 'canManageProductSettings' },
    { name: 'Đơn hàng', href: '/settings/orders' },
    { name: 'Giao hàng', href: '/settings/delivery', needs: 'canAccessCashbook' },
    { name: 'Sổ quỹ', href: '/settings/cashbook', needs: 'canAccessCashbook' },
    { name: 'Khách hàng', href: customerSettingsPath },
  ] },
  { name: 'Cửa hàng', pages: [
    { name: 'Thông tin cửa hàng', href: storeProfilePath },
    { name: 'Quản lý tiền tệ', href: currencySettingsPath },
    { name: 'Mẫu in', href: printSettingsPath },
  ] },
  { name: 'Hệ thống', pages: [
    { name: 'Quản lý người dùng', href: usersSettingsPath },
    { name: 'Lịch sử thao tác', href: '/settings/audit' },
    {name:'Khóa sổ và bảo mật',href:'/settings/security'},
  ] },
];

/** Mục thuộc module đang tắt thì ẩn, giống điều kiện của route. */
function useGroups() {
  const session = useSession().data;
  const access = session && getWorkspaceAccess(session);
  return groups.map(group => ({ ...group, pages: group.pages.filter(page => !page.needs || access?.[page.needs]) })).filter(group => group.pages.length);
}

const normalize = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();

export function SettingsSearch({ label = 'Tìm thiết lập', extra = [] }: {
  label?: string;
  extra?: { name: string; href: string }[];
}) {
  const [search, setSearch] = useState('');
  const pages = useGroups().flatMap(group => group.pages);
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
  const groups = useGroups();
  const id = useId();
  const list = useRef<HTMLElement>(null);
  const count = groups.reduce((sum, group) => sum + group.pages.length, 0);
  // Màn hẹp xếp menu thành một hàng cuộn ngang: cuộn sẵn tới trang đang mở.
  useEffect(() => {
    const nav = list.current, current = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && current) nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - current.clientWidth) / 2;
  }, [count]);
  return <aside>{search}<nav ref={list} className="settings-pages" aria-label={label}>
    {groups.map((group, index) => <div key={group.name} className="settings-group" role="group" aria-labelledby={id + index}>
      <h2 id={id + index}>{group.name}</h2>
      {group.pages.map(page => <NavLink key={page.href} to={page.href} end>{page.name}</NavLink>)}
    </div>)}
  </nav></aside>;
}
