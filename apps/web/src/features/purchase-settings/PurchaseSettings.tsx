import { SettingsSearch, SettingsSidebar } from '../attributes/SettingsSidebar.js';
import '../attributes/goods-settings.css';

export function PurchaseSettings() {
  return <div className="goods-settings-layout purchase-settings-layout">
    <SettingsSidebar label="Thiết lập" />
    <article>
      <header className="page-heading">
        <p>Thiết lập / Mua hàng</p>
        <h1>Thiết lập Mua hàng</h1>
        <p>Chỉ đọc. Các quy tắc dưới đây áp dụng cho toàn cửa hàng.</p>
      </header>
      <SettingsSearch />
      <section aria-labelledby="purchase-policy">
        <h2 id="purchase-policy">Quy tắc mua hàng</h2>
        <dl className="goods-policy-list">
          <dt>Nhà cung cấp</dt>
          <dd>Danh sách nhà cung cấp và công nợ được quản lý tập trung, không tách theo chi nhánh.</dd>
          <dt>Nhập hàng</dt>
          <dd>Phiếu tạm không làm tăng tồn. Khi hoàn thành phiếu, hệ thống cập nhật tồn kho và giá vốn bình quân gia quyền di động.</dd>
          <dt>Trả hàng nhập</dt>
          <dd>Chỉ trả theo phiếu nhập đã hoàn thành. Số lượng trả không vượt lượng còn được trả và tồn hiện có.</dd>
          <dt>Thanh toán</dt>
          <dd>Chỉ ghi chi tiền theo số thực trả. Cấn trừ công nợ không phát sinh dòng tiền.</dd>
        </dl>
      </section>
    </article>
  </div>;
}
