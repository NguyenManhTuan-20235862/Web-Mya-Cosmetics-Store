import { Link } from 'react-router';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';

export const purchaseSettingsPath = '/settings/purchase';

export function PurchaseSettingsLink() {
  return <Link className="button secondary list-toolbar-icon-button" to={purchaseSettingsPath}
    aria-label="Thiết lập Mua hàng" title="Thiết lập Mua hàng"><ListToolbarIcon name="settings" /></Link>;
}
