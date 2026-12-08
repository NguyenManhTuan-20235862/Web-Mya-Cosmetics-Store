import { useId, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, type To } from 'react-router';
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
  const toggle = useRef<HTMLButtonElement>(null);
  function closeMenu() {
    setExpanded(false);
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
              {links.map(link => (
                <NavLink key={link.path} to={link.path} end={link.path === '/'} onClick={closeMenu}>{link.label}</NavLink>
              ))}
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
