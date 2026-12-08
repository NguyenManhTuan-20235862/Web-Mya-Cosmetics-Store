import { useState } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { customerGenders, dateText, money, type CustomerPreviewRecord } from './customer-preview-data.js';

const tabs = ['Thông tin', 'Địa chỉ nhận hàng', 'Lịch sử bán/trả hàng', 'Nợ cần thu từ khách'] as const;

export function CustomerPreviewDetail({ id, customer, onEdit, onInvoice, onToggleStatus }: {
  id: string; customer: CustomerPreviewRecord; onEdit: () => void; onInvoice: () => void; onToggleStatus: () => void;
}) {
  const [tab, setTab] = useState<typeof tabs[number]>('Thông tin');
  const initials = customer.name.split(/\s+/).slice(-2).map(word => word.charAt(0).toLocaleUpperCase('vi')).join('');
  return (
    <section id={id} className="customer-detail" aria-label={`Chi tiết ${customer.code}`}>
      <nav className="customer-detail-tabs" aria-label="Thông tin khách hàng">
        {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
      </nav>
      <div className="customer-detail-body">
        {tab === 'Thông tin' && <>
          <header className="customer-profile">
            <div className="customer-avatar" aria-hidden="true">{initials}</div>
            <div>
              <div className="customer-profile-title"><h2>{customer.name}</h2><span>{customer.code}</span></div>
              <dl className="customer-profile-meta">
                <div><dt>Người tạo</dt><dd>{customer.creator}</dd></div>
                <div><dt>Ngày tạo</dt><dd>{dateText(customer.created)}</dd></div>
                <div><dt>Nhóm khách</dt><dd>{customer.group || 'Chưa có'}</dd></div>
              </dl>
            </div>
            <span className="customer-branch">Chi nhánh trung tâm</span>
          </header>
          <dl className="customer-detail-fields">
            <DetailField label="Điện thoại" value={customer.phone} />
            <DetailField label="Sinh nhật" value={customer.birthday ? dateText(customer.birthday) : ''} />
            <DetailField label="Giới tính" value={customer.gender ? customerGenders[customer.gender] : ''} />
            <DetailField label="Email" value={customer.email} />
            <DetailField label="Facebook" value={customer.facebook} />
            <DetailField label="Địa chỉ" value={[customer.address, customer.area].filter(Boolean).join(' · ')} wide />
          </dl>
          <button type="button" className="customer-text-button" onClick={onInvoice}>
            {customer.taxCode ? 'Thông tin xuất hóa đơn' : 'Thêm thông tin xuất hóa đơn'}
          </button>
          {customer.taxCode && <p className="customer-detail-note">Mã số thuế {customer.taxCode}</p>}
          <p className="customer-detail-note"><ListToolbarIcon name="note" />{customer.note || 'Chưa có ghi chú'}</p>
        </>}
        {tab === 'Địa chỉ nhận hàng' && (
          customer.address || customer.area ? <dl className="customer-detail-fields">
            <DetailField label="Người nhận" value={customer.name} />
            <DetailField label="Điện thoại" value={customer.phone} />
            <DetailField label="Khu vực giao hàng" value={customer.area} />
            <DetailField label="Địa chỉ" value={customer.address} wide />
          </dl> : <p className="customer-empty">Chưa có địa chỉ nhận hàng.</p>
        )}
        {tab === 'Lịch sử bán/trả hàng' && (
          customer.transactions.length ? <div className="table-scroll" role="region" aria-label="Bảng lịch sử giao dịch" tabIndex={0}>
            <table className="data-table customer-history">
              <thead><tr><th scope="col">Mã chứng từ</th><th scope="col">Thời gian</th>
                <th scope="col">Loại giao dịch</th><th scope="col" className="numeric">Giá trị</th></tr></thead>
              <tbody>{customer.transactions.map(transaction => <tr key={transaction.code}>
                <td>{transaction.code}</td><td>{dateText(transaction.date)}</td>
                <td>{transaction.kind === 'sale' ? 'Bán hàng' : 'Trả hàng'}</td>
                <td className="numeric">{money(transaction.kind === 'return' ? -transaction.amount : transaction.amount)}</td>
              </tr>)}</tbody>
            </table>
          </div> : <p className="customer-empty">Chưa có giao dịch bán hoặc trả hàng.</p>
        )}
        {tab === 'Nợ cần thu từ khách' && <dl className="customer-detail-fields">
          <DetailField label="Nợ hiện tại" value={money(customer.debt)} />
        </dl>}
      </div>
      <footer className="customer-detail-actions">
        <button type="button" className="button secondary" title="Xóa hồ sơ chưa bật trong bản xem thử" disabled>
          <ListToolbarIcon name="trash" /> Xóa
        </button>
        <button type="button" className="button" onClick={onEdit}><ListToolbarIcon name="pencil" /> Chỉnh sửa</button>
        <button type="button" className="button secondary" onClick={onToggleStatus}>
          <ListToolbarIcon name="lock" /> {customer.active ? 'Ngừng hoạt động' : 'Hoạt động lại'}
        </button>
      </footer>
    </section>
  );
}

function DetailField({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return <div className={wide ? 'customer-field-wide' : undefined}>
    <dt>{label}</dt><dd data-empty={!value}>{value || 'Chưa có'}</dd>
  </div>;
}
