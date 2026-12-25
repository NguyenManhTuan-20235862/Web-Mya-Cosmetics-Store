import { Link } from 'react-router';
import './attributes.css';

import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';

export function GoodsSettingsLink() {
  return <Link className="button secondary list-toolbar-icon-button" to="/settings/goods"
    aria-label="Thiết lập hàng hóa" title="Thiết lập hàng hóa"><ListToolbarIcon name="settings" /></Link>;
}
