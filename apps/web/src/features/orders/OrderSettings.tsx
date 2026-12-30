import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { SettingsCard, SettingsRow, SettingsToc } from '../attributes/SettingsRows.js';

export const orderSettingsPath = '/settings/orders';
export const transactionTimeSection = 'thoi-gian-giao-dich';

const sections = [
  { id: 'dat-hang', name: 'Đặt hàng và tồn kho' },
  { id: 'tra-hang', name: 'Trả hàng' },
  { id: transactionTimeSection, name: 'Thời gian giao dịch' },
] as const;

export function OrderSettings({canAccessBookings=false}:{canAccessBookings?:boolean}) {
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" /><article className="settings-cards"><h1 className="sr-only">Thiết lập Đơn hàng</h1>
      <SettingsCard id="dat-hang" titleId="order-stock" title="Đặt hàng và tồn kho">
        <SettingsRow name="Đặt hàng" note="Theo dõi nhu cầu, không giữ hàng, không trừ tồn hay đổi giá vốn. Có thể đặt vượt số hiện có."
          {...(canAccessBookings ? { to: '/orders/bookings' } : {})}>{canAccessBookings && 'Mở Đặt hàng'}</SettingsRow>
        <SettingsRow name="Bán khi hết tồn kho" note="Hóa đơn bán tại quầy không được làm tồn kho âm.">Không cho phép</SettingsRow>
      </SettingsCard>
      <SettingsCard id="tra-hang" titleId="order-returns" title="Trả hàng">
        <SettingsRow name="Thời hạn trả hàng" note="Chỉ trả trong lượng đã mua còn có thể trả, theo chứng từ gốc.">Không giới hạn số ngày</SettingsRow>
      </SettingsCard>
      <SettingsCard id={transactionTimeSection} titleId="order-transaction-time" title="Thời gian giao dịch">
        <SettingsRow name="Lùi ngày chứng từ" note="Không cho lùi ngày chứng từ kho hoặc tiền. Thời điểm chứng từ là lúc hoàn thành hoặc ghi nhận, theo giờ Việt Nam.">Không cho phép</SettingsRow>
        <SettingsRow name="Ngày hóa đơn của nhà cung cấp" note="Chỉ dùng để tham chiếu, không làm thay đổi tồn kho hoặc giá vốn." />
      </SettingsCard>
    </article>
    <SettingsToc sections={sections} />
  </div>;
}
