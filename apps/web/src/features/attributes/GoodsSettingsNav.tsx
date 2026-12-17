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
      <NavLink className="button secondary" to="/settings/goods" end>Quay lại Thiết lập hàng hóa</NavLink>
      <NavLink className="button secondary" to={goodsUnitsPath} end>Đơn vị tính</NavLink>
      <NavLink className="button secondary" to={goodsAttributesPath} end>Thuộc tính</NavLink>
      {catalogSettingsPages.map(page => <NavLink key={page.kind} className="button secondary" to={page.path} end>{page.name}</NavLink>)}
    </nav>
  );
}
