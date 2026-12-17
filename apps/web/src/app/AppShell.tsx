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
  const purchaseId = useId();
  const purchaseButton = useRef<HTMLButtonElement>(null);
  const [purchasesOpen, setPurchasesOpen] = useState(false);
  const { pathname } = useLocation();
  const purchaseLinks = links.filter(link => link.group === 'Mua hàng');
  const showPurchase = purchaseLinks.some(link => pathname === link.path || pathname.startsWith(link.path + '/'));
  const toggle = useRef<HTMLButtonElement>(null);
  function closeMenu() {
    setExpanded(false);
    setPurchasesOpen(false);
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
                if (link !== purchaseLinks[0]) return null;
                return <div key={link.group} className="app-navigation-group"
                  onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPurchasesOpen(false); }}
                  onKeyDown={event => {
                    if (event.key === 'Escape' && purchasesOpen) {
                      event.stopPropagation(); setPurchasesOpen(false); purchaseButton.current?.focus();
                    }
                  }}>
                  <button ref={purchaseButton} type="button" aria-expanded={purchasesOpen} aria-controls={purchaseId}
                    data-active={showPurchase || undefined} onClick={() => setPurchasesOpen(open => !open)}>
                    Mua hàng <span aria-hidden="true">▾</span>
                  </button>
                  <div id={purchaseId} className="app-navigation-submenu" hidden={!purchasesOpen}>
                    {purchaseLinks.map(child => <NavLink key={child.path} to={child.path} onClick={() => {
                      closeMenu();
                      const narrow = window.matchMedia('(width < 48rem)').matches;
                      (narrow ? toggle.current : purchaseButton.current)?.focus();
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
