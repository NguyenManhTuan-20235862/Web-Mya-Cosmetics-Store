import { useId, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, type To } from 'react-router';
import type { NavigationLink } from './routes.js';
import { ListToolbarIcon } from './ListToolbarIcon.js';
import './AppShell.css';

type AppShellProps = {
  children: ReactNode;
  links: readonly NavigationLink[];
  account?: ReactNode;
  saleTo?: To;
};

export function AppShell({ children, links, account, saleTo }: AppShellProps) {
  const [expanded, setExpanded] = useState(false);
  const menuId = useId();
  const [openGroup, setOpenGroup] = useState<NavigationLink['group']>();
  const { pathname } = useLocation();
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
          <Link to="/" className="app-brand" onClick={closeMenu}>
            <span className="mark" aria-hidden="true">M</span>
            <span className="app-brand-name">Mya Cosmetics</span>
          </Link>
          <button ref={toggle} type="button" className="app-menu-toggle button secondary"
            aria-expanded={expanded} aria-controls={menuId} onClick={() => setExpanded(open => !open)}>
            <span className="app-menu-icon" aria-hidden="true" />
            <span className="app-menu-label">Menu</span>
          </button>
          <div className="app-header-menu" id={menuId} data-expanded={expanded}>
            <nav className="app-navigation" aria-label="Quản lý">
              {links.map(link => {
                if (!link.group) {
                  return <NavLink key={link.path} to={link.path} end={link.path === '/'} onClick={closeMenu}>{link.label}</NavLink>;
                }
                const group = link.group;
                const children = links.filter(child => child.group === group);
                if (link !== children[0]) return null;
                const open = openGroup === group;
                const id = menuId + (group === 'Mua hàng' ? '-purchase' : '-orders');
                const active = children.some(child => pathname === child.path || pathname.startsWith(child.path + '/'));
                return <div key={group} className="app-navigation-group"
                  onBlur={event => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setOpenGroup(current => current === group ? undefined : current);
                  }}
                  onKeyDown={event => {
                    if (event.key === 'Escape' && open) {
                      event.preventDefault(); event.stopPropagation();
                      setOpenGroup(undefined); event.currentTarget.querySelector('button')?.focus();
                    }
                  }}>
                  <button type="button" aria-expanded={open} aria-controls={id}
                    data-active={active || undefined} onClick={() => setOpenGroup(current => current === group ? undefined : group)}>
                    {group} <span aria-hidden="true">▾</span>
                  </button>
                  <div id={id} className="app-navigation-submenu" hidden={!open}>
                    {children.map(child => <NavLink key={child.path} to={child.path} onClick={event => {
                      const button = event.currentTarget.closest('.app-navigation-group')?.querySelector('button');
                      closeMenu();
                      (window.matchMedia('(width < 48rem)').matches ? toggle.current : button)?.focus();
                    }}>{child.label}</NavLink>)}
                  </div>
                </div>;
              })}
            </nav>
            {account}
          </div>
          {saleTo && <Link to={saleTo} className="button app-header-sale" onClick={closeMenu}>
            <ListToolbarIcon name="cart" /> Bán hàng
          </Link>}
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}
