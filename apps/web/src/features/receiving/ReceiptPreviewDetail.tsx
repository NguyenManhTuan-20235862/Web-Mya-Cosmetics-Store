import { useState } from 'react';
import { formatReceiptDate, formatReceiptMoney as money, receiptAmountDue, receiptStatuses, type SampleReceipt } from './receiving-preview-data.js';

const tabs = [
  ['info', 'Thông tin'], ['payments', 'Lịch sử thanh toán'], ['returns', 'Lịch sử trả hàng'], ['discounts', 'Lịch sử chiết khấu'],
] as const;
type Tab = typeof tabs[number][0];

export function ReceiptPreviewDetail({ receipt, id }: { receipt: SampleReceipt; id: string }) {
  const [tab, setTab] = useState<Tab>('info');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const lines = receipt.lines.filter(({ product }) => contains(product.sku, code) && contains(product.name, name));
  const units = receipt.lines.reduce((sum, line) => sum + line.quantity, 0);
  const intake = `${formatReceiptDate(receipt.date)} ${receipt.time}`;
  return (
    <section id={id} className="receipt-preview-detail" aria-label={`Chi tiết ${receipt.code}`}>
      <div className="receipt-detail-tabs" role="group" aria-label="Nội dung phiếu nhập">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'info' && (
        <>
          <header className="receipt-detail-heading">
            <h2>{receipt.code}</h2>
            <span className="receipt-status" data-status={receipt.status}>{receiptStatuses[receipt.status]}</span>
            <p>Kho trung tâm</p>
          </header>
          <dl className="receipt-detail-fields">
            <div><dt>Người tạo</dt><dd>{receipt.creator}</dd></div>
            <div><dt>Người nhập</dt><dd>{receipt.receiver || 'Chưa có'}</dd></div>
            <div><dt>Ngày nhập</dt><dd>{receipt.receiver ? intake : 'Chưa nhập'}</dd></div>
            <div><dt>Tên NCC</dt><dd>{receipt.supplier}</dd></div>
            <div><dt>Số hóa đơn đầu vào</dt><dd>{receipt.invoice || 'Chưa có'}</dd></div>
          </dl>
          <h3 className="sr-only receipt-line-heading">Hàng trên phiếu</h3>
          <div className="table-scroll receipt-detail-line-scroll" role="region" aria-label="Hàng trên phiếu có thể cuộn" tabIndex={0}>
            <table className="data-table receipt-line-table">
              <thead>
                <tr>
                  <th scope="col">Mã hàng</th><th scope="col">Tên hàng</th>
                  {['Số lượng', 'Đơn giá', 'Giảm giá', 'Giá nhập', 'Thành tiền'].map(label =>
                    <th key={label} scope="col" className="numeric">{label}</th>)}
                </tr>
                <tr className="receipt-line-filters">
                  <td><input type="search" maxLength={64} aria-label="Tìm mã hàng trong phiếu" placeholder="Tìm mã"
                    value={code} onChange={event => setCode(event.target.value)} /></td>
                  <td><input type="search" maxLength={200} aria-label="Tìm tên hàng trong phiếu" placeholder="Tìm tên hàng"
                    value={name} onChange={event => setName(event.target.value)} /></td>
                  <td colSpan={5} />
                </tr>
              </thead>
              <tbody>
                {lines.map(({ product, cost, quantity }) => (
                  <tr key={product.sku}>
                    <td>{product.sku}</td><td>{product.name}</td><td className="numeric">{quantity}</td>
                    <td className="numeric">{money(cost)}</td><td className="numeric">{money(0)}</td>
                    <td className="numeric">{money(cost)}</td><td className="numeric">{money(cost * quantity)}</td>
                  </tr>
                ))}
                {!lines.length && <tr><td colSpan={7}>Không có hàng phù hợp trong phiếu.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="receipt-detail-summary">
            <label className="field">Ghi chú<textarea rows={3} readOnly value={receipt.note} placeholder="Chưa có ghi chú" /></label>
            <dl className="receipt-detail-totals">
              <div><dt>Số lượng mặt hàng</dt><dd>{receipt.lines.length}</dd></div>
              <div><dt>Tổng tiền hàng ({units})</dt><dd>{money(receipt.total)}</dd></div>
              <div><dt>Giảm giá</dt><dd>{money(0)}</dd></div>
              <div><dt>Tổng cộng</dt><dd>{money(receipt.total)}</dd></div>
              <div><dt>Tiền đã trả NCC</dt><dd>{money(receipt.paid)}</dd></div>
              <div className="receipt-detail-due"><dt>Cần trả NCC</dt><dd>{money(receiptAmountDue(receipt))}</dd></div>
            </dl>
          </div>
        </>
      )}
      {tab === 'payments' && (
        <dl className="receipt-detail-fields">
          <div><dt>Tiền đã trả NCC</dt><dd>{money(receipt.paid)}</dd></div>
          <div><dt>Còn phải trả</dt><dd>{money(receiptAmountDue(receipt))}</dd></div>
        </dl>
      )}
      {tab === 'returns' && <p className="receipt-empty">Chưa có phiếu trả hàng.</p>}
      {tab === 'discounts' && <p className="receipt-empty">Chưa có chiết khấu.</p>}
      <div className="receipt-detail-actions">
        <div>
          {['Hủy', 'Sao chép', 'Xuất file'].map(label =>
            <button key={label} type="button" className="button secondary" disabled>{label}</button>)}
        </div>
        <div>
          <button type="button" className="button" disabled>Mở phiếu</button>
          {['Lưu', 'Trả hàng nhập', 'In tem mã'].map(label =>
            <button key={label} type="button" className="button secondary" disabled>{label}</button>)}
          <button type="button" className="button secondary" aria-label="Thao tác khác" disabled>…</button>
        </div>
      </div>
    </section>
  );
}

function contains(value: string, query: string) {
  return value.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'));
}
