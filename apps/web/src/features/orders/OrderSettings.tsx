import { Link } from 'react-router';
import '../units/units.css';

export const orderSettingsPath = '/settings/orders';
export const transactionTimeSection = 'thoi-gian-giao-dich';

export function OrderSettings() {
  return <section className="units-page">
    <header className="page-heading"><p>Thiết lập / Đơn hàng</p><h1>Thiết lập Đơn hàng</h1></header>
    <nav aria-label="Thiết lập Đơn hàng">
      <Link className="button secondary" to="/settings/goods">Quay lại Thiết lập Hàng hóa</Link>
    </nav>
    <section className="card" id={transactionTimeSection} aria-labelledby="order-transaction-time">
      <h2 id="order-transaction-time">Thời gian giao dịch</h2>
      <p>Chỉ đọc. Không cho lùi ngày chứng từ kho hoặc tiền. Thời điểm chứng từ là lúc hoàn thành hoặc ghi nhận, theo giờ Việt Nam.</p>
      <p>Ngày hóa đơn của nhà cung cấp chỉ dùng để tham chiếu, không làm thay đổi tồn kho hoặc giá vốn.</p>
    </section>
  </section>;
}
