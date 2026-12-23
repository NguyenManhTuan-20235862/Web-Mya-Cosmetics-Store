import { NavLink, Link } from 'react-router';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { goodsAttributesPath } from './attribute-catalog.js';
import { catalogSettingsPages } from './catalog-settings-pages.js';
import './attributes.css';

import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';

export function GoodsSettingsLink() {
  return <Link className="button secondary list-toolbar-icon-button" to="/settings/goods"
    aria-label="Thiết lập hàng hóa" title="Thiết lập hàng hóa"><ListToolbarIcon name="settings" /></Link>;
}

export function GoodsSettingsNav() {
  return (
    <nav className="goods-settings-links" aria-label="Thiết lập hàng hóa">
      <NavLink to="/settings/goods" end>Quay lại Thiết lập hàng hóa</NavLink>
      <NavLink to={goodsUnitsPath} end>Đơn vị tính</NavLink>
      <NavLink to={goodsAttributesPath} end>Thuộc tính</NavLink>
      {catalogSettingsPages.map(page => <NavLink key={page.kind} to={page.path} end>{page.name}</NavLink>)}
    </nav>
  );
}
