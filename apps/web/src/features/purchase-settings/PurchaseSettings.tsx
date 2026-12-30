import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { SettingsCard, SettingsRow } from '../attributes/SettingsRows.js';

export function PurchaseSettings() {
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" />
    <article className="settings-cards"><h1 className="sr-only">Thiết lập Mua hàng</h1>
      <SettingsCard titleId="purchase-policy" title="Quy tắc mua hàng" note="Áp dụng cho toàn cửa hàng, chỉ để xem.">
        <SettingsRow name="Nhà cung cấp" note="Danh sách nhà cung cấp và công nợ được quản lý tập trung, không tách theo chi nhánh." />
        <SettingsRow name="Nhập hàng" note="Phiếu tạm không làm tăng tồn. Khi hoàn thành phiếu, hệ thống cập nhật tồn kho và giá vốn bình quân gia quyền di động." />
        <SettingsRow name="Trả hàng nhập" note="Chỉ trả theo phiếu nhập đã hoàn thành. Số lượng trả không vượt lượng còn được trả và tồn hiện có." />
        <SettingsRow name="Thanh toán" note="Chỉ ghi chi tiền theo số thực trả. Cấn trừ công nợ không phát sinh dòng tiền." />
      </SettingsCard>
    </article>
  </div>;
}
