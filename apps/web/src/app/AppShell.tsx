import { useId, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, type To } from 'react-router';
import type { SettingsMenuItem } from '../features/attributes/settings-menu.js';
import type { NavigationLink } from './routes.js';
import { ListToolbarIcon } from './ListToolbarIcon.js';
import './AppShell.css';

type AppShellProps = {
  children: ReactNode;
  links: readonly NavigationLink[];
  account?: ReactNode;
  settingsMenu?: readonly SettingsMenuItem[];
  saleTo?: To;
};

const settingsRoot = '/settings';
const isCompact = () => window.matchMedia('(width < 64rem)').matches;

function SettingsMenu({ label, all, items, active, onNavigate }: {
  label: string; all: string; items: readonly SettingsMenuItem[]; active: boolean; onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const go = () => {
    setOpen(false);
    if (!isCompact()) button.current?.focus();
    onNavigate();
  };
  return <div className="app-header-account"
    onBlur={event => { if (!isCompact() && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.preventDefault(); event.stopPropagation();
        setOpen(false); button.current?.focus();
      }
    }}>
    <button ref={button} type="button" className="app-header-settings" title={label} aria-expanded={open} aria-controls={id}
      data-active={active || undefined} onClick={() => setOpen(current => !current)}>
      <ListToolbarIcon name="settings" /><span>{label}</span>
    </button>
    <div id={id} className="app-header-account-panel app-settings-panel" hidden={!open}>
      <nav aria-label="Lối tắt thiết lập">{items.map(item => <Link key={item.name} to={item.href} onClick={go}>
        <ListToolbarIcon name={item.icon} /><span><strong>{item.name}</strong><small>{item.note}</small></span></Link>)}</nav>
      <Link to={all} className="app-settings-all" onClick={go}>Xem tất cả thiết lập</Link>
    </div>
  </div>;
}

export function AppShell({ children, links, account, saleTo, settingsMenu }: AppShellProps) {
  const [expanded, setExpanded] = useState(false);
  const menuId = useId();
  const [openGroup, setOpenGroup] = useState<NavigationLink['group']>();
  const { pathname } = useLocation();
  const settings = links.find(link => !link.group && link.path.startsWith(settingsRoot + '/'));
  const settingsActive = (pathname === settingsRoot || pathname.startsWith(settingsRoot + '/')) && !links.some(link => link.group && link.path === pathname);
  const toggle = useRef<HTMLButtonElement>(null);
  function closeMenu() {
    setExpanded(false);
    setOpenGroup(undefined);
  }

  return (
    <div className="shell">
      <header className="app-header" onKeyDown={event => {
        if (event.key === 'Escape' && expanded) {
          event.preventDefault();
          closeMenu();
          toggle.current?.focus();
        }
      }}>
        <div className="app-header-inner">
          <Link to="/" className="app-brand" aria-label="Mya Cosmetics – Tổng quan" onClick={closeMenu}>
            <span className="mark" aria-hidden="true">M</span>
            <span className="app-brand-name">Mya Cosmetics</span>
          </Link>
          <button ref={toggle} type="button" className="app-menu-toggle button secondary"
            aria-expanded={expanded} aria-controls={menuId + ' ' + menuId + '-tail'} onClick={() => setExpanded(open => !open)}>
            <span className="app-menu-icon" aria-hidden="true" />
            <span className="app-menu-label">Menu</span>
          </button>
          <div className="app-header-menu" id={menuId} data-expanded={expanded}>
            <nav className="app-navigation" aria-label="Quản lý">
              {links.filter(link => link !== settings).map(link => {
                if (!link.group) {
                  return <NavLink key={link.path} to={link.path} end={link.path === '/'} onClick={closeMenu}>{link.label}</NavLink>;
                }
                const group = link.group;
                const children = links.filter(child => child.group === group);
                if (link !== children[0]) return null;
                // Người chỉ xem được một trang thì vào thẳng trang đó.
                if ((group === 'Hàng hóa' || group === 'Báo cáo') && children.length === 1) return <NavLink key={group} to={link.path} onClick={closeMenu}>{group}</NavLink>;
                const open = openGroup === group;
                const sections = [...new Set(children.map(child => child.section))];
                const id = menuId + { 'Hàng hóa': '-goods', 'Mua hàng': '-purchase', 'Đơn hàng': '-orders', 'Báo cáo': '-reports' }[group];
                const active = children.some(child => pathname === child.path || pathname.startsWith(child.path + '/'));
                return <div key={group} className="app-navigation-group"
                  onPointerEnter={event => { if (event.pointerType === 'mouse' && !isCompact()) setOpenGroup(group); }}
                  onPointerLeave={event => {
                    if (event.pointerType === 'mouse' && !isCompact() && !event.currentTarget.querySelector('.app-navigation-submenu')?.contains(document.activeElement)) setOpenGroup(current => current === group ? undefined : current);
                  }}
                  onBlur={event => {
                    // In the stacked menu, closing here would move the control being pressed.
                    if (!isCompact() && !event.currentTarget.contains(event.relatedTarget)) setOpenGroup(current => current === group ? undefined : current);
                  }}
                  onKeyDown={event => {
                    if (event.key === 'Escape' && open) {
                      event.preventDefault(); event.stopPropagation();
                      setOpenGroup(undefined); event.currentTarget.querySelector('button')?.focus();
                    }
                  }}>
                  <button type="button" aria-expanded={open} aria-controls={id}
                    data-active={active || undefined} onClick={event => {
                      // Trỏ chuột đã mở menu, bấm thêm không đóng lại.
                      const byMouse = event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === 'mouse' && !isCompact();
                      setOpenGroup(current => current === group && !byMouse ? undefined : group);
                    }}>
                    {group} <ListToolbarIcon name="chevron" />
                  </button>
                  <div id={id} className="app-navigation-submenu" data-columns={sections.length > 1 || undefined} data-wide={sections.length === 1 && children.length > 6 || undefined} hidden={!open}>
                    {sections.map(section => <div key={section ?? group} role={section ? 'group' : undefined} aria-label={section}>
                    {section && sections.length > 1 && <span className="app-navigation-section" aria-hidden="true">{section}</span>}
                    {children.filter(child => child.section === section).map(child => <NavLink key={child.path} to={child.path} onClick={event => {
                      const button = event.currentTarget.closest('.app-navigation-group')?.querySelector('button');
                      closeMenu();
                      (isCompact() ? toggle.current : button)?.focus();
                    }}>{child.label}</NavLink>)}</div>)}
                  </div>
                </div>;
              })}
            </nav>
          </div>
          {saleTo && <Link to={saleTo} className="button app-header-sale" onClick={closeMenu}>
            <ListToolbarIcon name="cart" /> Bán hàng
          </Link>}
          {(settings || account) && <div className="app-header-tail" id={menuId + '-tail'} data-expanded={expanded}>
            {settings && settingsMenu?.length ? <SettingsMenu label={settings.label} all={settings.path} items={settingsMenu} active={settingsActive} onNavigate={closeMenu} />
            : settings && <Link to={settings.path} className="app-header-settings" title={settings.label} onClick={closeMenu}
              aria-current={settingsActive ? 'page' : undefined}>
              <ListToolbarIcon name="settings" /><span>{settings.label}</span>
            </Link>}
            {account}
          </div>}
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}
