import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { SettingsCard, SettingsRow } from '../attributes/SettingsRows.js';
import { formatVnd, formatVndDecimal } from '../../shared/vnd-format.js';

export function CurrencySettings() {
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" />
    <article className="settings-cards"><h1 className="sr-only">Quản lý tiền tệ</h1>
      <SettingsCard titleId="currency-policy" title="Tiền tệ và định dạng" note="Áp dụng cho toàn cửa hàng, chỉ để xem.">
        <SettingsRow name="Tiền tệ mặc định" note="Dùng cho mọi giao dịch và báo cáo.">Đồng Việt Nam (VND)</SettingsRow>
        <SettingsRow name="Số tiền" note="Hiển thị đến đồng, không có phần thập phân.">Ví dụ: {formatVnd(1_234_567, '')}</SettingsRow>
        <SettingsRow name="Đơn giá nhập và giá vốn" note="Giữ tối đa 6 chữ số thập phân khi cần.">Ví dụ: {formatVndDecimal('1234.567890')}</SettingsRow>
      </SettingsCard>
    </article>
  </div>;
}
