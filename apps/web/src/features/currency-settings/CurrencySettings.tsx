import { SettingsSearch, SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { formatVnd, formatVndDecimal } from '../../shared/vnd-format.js';
import './currency-settings.css';

export function CurrencySettings() {
  return <div className="goods-settings-layout currency-settings-layout">
    <SettingsSidebar label="Thiết lập" />
    <article>
      <header className="page-heading">
        <p>Thiết lập / Quản lý tiền tệ</p>
        <h1>Quản lý tiền tệ</h1>
        <p>Chỉ đọc. Quy tắc này áp dụng cho toàn cửa hàng.</p>
      </header>
      <SettingsSearch />
      <section aria-labelledby="currency-policy">
        <h2 id="currency-policy">Tiền tệ và định dạng</h2>
        <dl className="goods-policy-list">
          <dt>Tiền tệ mặc định</dt>
          <dd>Đồng Việt Nam (VND)</dd>
          <dt>Số tiền</dt>
          <dd>Hiển thị đến đồng, không có phần thập phân. Ví dụ: <strong>{formatVnd(1_234_567, '')}</strong>.</dd>
          <dt>Đơn giá nhập và giá vốn</dt>
          <dd>Giữ tối đa 6 chữ số thập phân khi cần. Ví dụ: <strong>{formatVndDecimal('1234.567890')}</strong>.</dd>
        </dl>
      </section>
    </article>
  </div>;
}
