import { NavLink } from 'react-router';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { goodsAttributesPath } from './attribute-catalog.js';
import './attributes.css';

export function GoodsSettingsNav() {
  return (
    <nav className="goods-settings-links" aria-label="Thiết lập hàng hóa">
      <NavLink className="button secondary" to={goodsUnitsPath} end>Đơn vị tính</NavLink>
      <NavLink className="button secondary" to={goodsAttributesPath} end>Thuộc tính</NavLink>
    </nav>
  );
}
