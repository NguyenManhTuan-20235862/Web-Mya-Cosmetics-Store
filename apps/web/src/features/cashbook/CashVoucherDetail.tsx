import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { cashDateText, cashMoney, funds, partnerTypes, signedValue, voucherKinds, voucherStatuses, type CashVoucher } from './cashbook-preview-data.js';

export function CashVoucherDetail({ voucher, id, onEdit, onCancel }: {
  voucher: CashVoucher; id: string; onEdit: (opener: HTMLButtonElement) => void; onCancel: (opener: HTMLButtonElement) => void;
}) {
  const expense = voucher.kind === 'expense';
  const sourceLabel = voucher.source?.kind === 'receipt' ? 'phiếu nhập hàng' : 'hóa đơn bán';
  return <section id={id} className="cash-detail" aria-label={'Chi tiết ' + voucher.code}>
    <div className="cash-detail-bar"><span>Thông tin</span></div>
    <div className="cash-detail-body">
      <header className="cash-detail-heading">
        <h2>{voucherKinds[voucher.kind]} <span>{voucher.code}</span></h2>
        <span className="cash-badge" data-state={voucher.status}>{voucherStatuses[voucher.status]}</span>
        <span className="cash-badge" data-state={voucher.accounted ? 'paid' : 'canceled'}>{voucher.accounted ? 'Hạch toán' : 'Không hạch toán'}</span>
        <span className="cash-branch">Chi nhánh trung tâm</span>
      </header>
      <dl className="cash-detail-meta">
        <div><dt>Người tạo</dt><dd>{voucher.creator}</dd></div>
        <div><dt>{expense ? 'Người chi' : 'Người thu'}</dt><dd>{voucher.employee}</dd></div>
        <div><dt>Thời gian</dt><dd>{cashDateText(voucher.date)}</dd></div>
      </dl>
      <dl className="cash-detail-fields">
        <div><dt>Số tiền</dt><dd className="cash-amount">{cashMoney(signedValue(voucher))}</dd></div>
        <div><dt>{expense ? 'Loại chi' : 'Loại thu'}</dt><dd>{voucher.category}</dd></div>
        <div><dt>{expense ? 'Đối tượng nhận' : 'Đối tượng nộp'}</dt><dd>{partnerTypes[voucher.partner.type]}</dd></div>
        <div><dt>Phương thức thanh toán</dt><dd>{funds[voucher.fund]}</dd></div>
        <div className="cash-detail-partner"><dt>{expense ? 'Người nhận' : 'Người nộp'}</dt><dd>
          <span>{voucher.partner.name}</span>
          {voucher.partner.code && <span className="cash-partner-secondary">{voucher.partner.code}</span>}
          {voucher.partner.phone && <span className="cash-partner-secondary">{voucher.partner.phone}</span>}
        </dd></div>
      </dl>
      {voucher.source && <details className="cash-source" open>
        <summary>{voucherKinds[voucher.kind]} được gắn với {sourceLabel} {voucher.source.code}</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Chứng từ liên quan">
          <table className="data-table cash-source-table">
            <thead><tr>
              <th scope="col">Mã phiếu</th><th scope="col">Thời gian</th><th scope="col" className="numeric">Giá trị phiếu</th>
              <th scope="col" className="numeric">Đã thu trước</th><th scope="col" className="numeric">{expense ? 'Giá trị chi' : 'Giá trị thu'}</th><th scope="col">Trạng thái</th>
            </tr></thead>
            <tbody><tr>
              <td>{voucher.source.code}</td><td>{cashDateText(voucher.date)}</td><td className="numeric">{cashMoney(voucher.source.value)}</td>
              <td className="numeric">{cashMoney(voucher.source.prepaid)}</td><td className="numeric">{cashMoney(voucher.amount)}</td><td>{voucherStatuses[voucher.status]}</td>
            </tr></tbody>
          </table>
        </div>
      </details>}
      <p className="cash-detail-note"><ListToolbarIcon name="note" />{voucher.note || 'Chưa có ghi chú'}</p>
    </div>
    <footer className="cash-detail-actions">
      <button className="button secondary" type="button" disabled={voucher.status === 'canceled'}
        onClick={event => onCancel(event.currentTarget)}><ListToolbarIcon name="trash" /> Hủy phiếu</button>
      <button className="button" type="button" disabled={voucher.status === 'canceled'}
        onClick={event => onEdit(event.currentTarget)}><ListToolbarIcon name="pencil" /> Chỉnh sửa</button>
      <button className="button secondary" type="button" disabled title="In chỉ hiển thị trong bản xem thử">In</button>
    </footer>
  </section>;
}

