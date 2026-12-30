import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { getWorkspaceAccess, useSession } from '../../app/session.js';
import { goodsSettingsPath, settingsGroups } from './settings-menu.js';
import './goods-settings.css';

type Target = { name: string; href: string };

function useGroups() {
  const session = useSession().data;
  return settingsGroups(session ? getWorkspaceAccess(session) : undefined);
}

const normalize = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();

function SettingsSearch({ pages, extra }: { pages: Target[]; extra: Target[] }) {
  const [search, setSearch] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const query = normalize(search);
  const matches = [...pages, ...extra].filter(item => normalize(item.name).includes(query));
  const clear = () => setSearch('');
  return <div className="settings-search" onKeyDown={event => {
    if (event.key === 'Escape' && query) { event.preventDefault(); clear(); input.current?.focus(); }
  }} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) clear(); }}>
    <label><span className="sr-only">Tìm thiết lập</span><ListToolbarIcon name="search" />
      <input ref={input} type="search" autoComplete="off" placeholder="Tìm kiếm thiết lập" value={search} onChange={e => setSearch(e.target.value)} /></label>
    {query && <nav className="settings-results" aria-label="Kết quả tìm kiếm">{matches.length ? matches.map(item => item.href.startsWith('#')
      ? <a key={item.name} href={item.href} onClick={clear}>{item.name}</a>
      : <Link key={item.name} to={item.href} onClick={clear}>{item.name}</Link>) : <p>Không có kết quả.</p>}</nav>}
  </div>;
}

/** Đầu trang và menu trái của mọi trang Thiết lập. `extra` là các mục nằm ngay trong trang đang mở. */
export function SettingsSidebar({ label, extra = [] }: { label: string; extra?: Target[] }) {
  const groups = useGroups();
  const { pathname } = useLocation();
  const id = useId();
  const list = useRef<HTMLElement>(null);
  const pages = groups.flatMap(group => group.pages);
  const count = pages.length;
  // Màn hẹp xếp menu thành một hàng cuộn ngang: cuộn sẵn tới trang đang mở.
  useEffect(() => {
    const nav = list.current, current = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && current) nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - current.clientWidth) / 2;
  }, [count]);
  return <>
    <div className="settings-bar"><p className="settings-title">Thiết lập</p>
      <SettingsSearch pages={pages.flatMap(page => [page, ...(page.children ?? [])])} extra={extra} /></div>
    <aside><nav ref={list} className="settings-pages" aria-label={label}>
      {groups.map((group, index) => <div key={group.name} className="settings-group" role="group" aria-labelledby={id + index}>
        <h2 id={id + index}>{group.name}</h2>
        {group.pages.map(page => <NavLink key={page.href} to={page.href} end data-divided={page.divided}
          className={page.children?.some(child => child.href === pathname) ? 'settings-parent' : ''}><ListToolbarIcon name={page.icon} /> {page.name}</NavLink>)}
      </div>)}
    </nav></aside>
  </>;
}

/** Đường quay lại từ trang con của Thiết lập hàng hóa. */
export function GoodsSettingsBack() {
  return <p className="settings-back"><Link to={goodsSettingsPath}><ListToolbarIcon name="chevronLeft" /> Hàng hóa</Link></p>;
}
