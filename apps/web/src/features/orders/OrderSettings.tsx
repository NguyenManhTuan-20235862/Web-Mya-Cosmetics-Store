import { Link } from 'react-router';
import { SettingsSearch, SettingsSidebar } from '../attributes/SettingsSidebar.js';
import '../attributes/goods-settings.css';

export const orderSettingsPath = '/settings/orders';
export const transactionTimeSection = 'thoi-gian-giao-dich';

export function OrderSettings({canAccessBookings=false}:{canAccessBookings?:boolean}) {
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" /><article>
      <header className="page-heading"><p>Thiết lập / Đơn hàng</p><h1>Thiết lập Đơn hàng</h1>
        <p>Các quy tắc đang áp dụng, chỉ để xem.</p></header>
      <SettingsSearch />
      <section aria-labelledby="order-stock">
        <h2 id="order-stock">Phiếu đặt và tồn kho</h2>
        <p>Phiếu đặt theo dõi nhu cầu, không giữ hàng, không trừ tồn hay đổi giá vốn. Có thể đặt vượt số hiện có.</p>
        <p>Hóa đơn bán tại quầy không được làm tồn kho âm.</p>
        {import.meta.env.DEV && canAccessBookings && <Link className="button secondary" to="/orders/bookings">Mở Phiếu đặt (môi trường thử)</Link>}
      </section>
      <section aria-labelledby="order-returns">
        <h2 id="order-returns">Trả hàng bán</h2>
        <p>Không giới hạn số ngày. Chỉ trả trong lượng đã mua còn có thể trả, theo chứng từ gốc.</p>
      </section>
      <section id={transactionTimeSection} aria-labelledby="order-transaction-time">
        <h2 id="order-transaction-time">Thời gian giao dịch</h2>
        <p>Chỉ đọc. Không cho lùi ngày chứng từ kho hoặc tiền. Thời điểm chứng từ là lúc hoàn thành hoặc ghi nhận, theo giờ Việt Nam.</p>
        <p>Ngày hóa đơn của nhà cung cấp chỉ dùng để tham chiếu, không làm thay đổi tồn kho hoặc giá vốn.</p>
      </section>
    </article>
  </div>;
}
