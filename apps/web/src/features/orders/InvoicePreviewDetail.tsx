import { useState } from 'react';
import { formatInvoiceDate, formatInvoiceMoney as money, invoiceStatuses, type SampleInvoice } from './invoice-preview-data.js';

const detailViews = [['info', 'Thông tin'], ['payment', 'Thanh toán'], ['delivery', 'Giao hàng']] as const;
type DetailView = typeof detailViews[number][0];

export function InvoicePreviewDetail({ invoice, id }: { invoice: SampleInvoice; id: string }) {
  const [view, setView] = useState<DetailView>('info');
  const recoverable = invoice.status === 'CANCELLED' || invoice.status === 'UNDELIVERED' ? 0 : invoice.total - invoice.paid;

  return (
    <section id={id} className="invoice-detail" aria-label={`Chi tiết ${invoice.code}`}>
      <div className="invoice-detail-tabs" role="group" aria-label="Nội dung hóa đơn">
        {detailViews.map(([key, label]) => (
          <button type="button" key={key} aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>
        ))}
      </div>
      {view === 'info' && (
        <>
          <header className="invoice-detail-heading">
            <h2>{invoice.code}</h2>
            <span className="invoice-status" data-status={invoice.status}>{invoiceStatuses[invoice.status]}</span>
          </header>
          <InvoiceFields items={[
            ['Khách hàng', invoice.customer.name], ['Mã KH', invoice.customer.code],
            ['Kênh bán', invoice.channel], ['Người bán', invoice.seller],
            ['Mã trả hàng', invoice.returnCode || '—'],
          ]} />
          <div className="table-scroll invoice-item-scroll" role="region" aria-label="Hàng trên hóa đơn có thể cuộn" tabIndex={0}>
            <table className="data-table invoice-item-table">
              <thead><tr>
                <th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
                <th scope="col" className="numeric">Đơn giá</th><th scope="col" className="numeric">Thành tiền</th>
              </tr></thead>
              <tbody>{invoice.items.map(item => (
                <tr key={item.sku}>
                  <td>{item.sku}</td><td>{item.name}</td><td className="numeric">{item.quantity}</td>
                  <td className="numeric">{money(item.price)}</td><td className="numeric">{money(item.price * item.quantity)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <dl className="invoice-detail-totals">
            <div><dt>Tổng tiền hàng</dt><dd>{money(invoice.subtotal)}</dd></div>
            <div><dt>Giảm giá</dt><dd>{money(invoice.discount)}</dd></div>
            <div><dt>Tổng thanh toán</dt><dd>{money(invoice.total)}</dd></div>
          </dl>
        </>
      )}
      {view === 'payment' && <InvoiceFields items={[
        ['Phương thức thanh toán', invoice.payment], ['Khách đã trả', money(invoice.paid)],
        ['Còn phải thu', money(recoverable)],
      ]} />}
      {view === 'delivery' && (
        invoice.delivery === 'pickup' ? <p className="invoice-message">Hóa đơn này không giao hàng.</p> :
          <InvoiceFields items={[
            ['Trạng thái giao hàng', invoice.shippingStatus || invoiceStatuses[invoice.status]],
            ['Đối tác giao hàng', invoice.partner], ['Khu vực giao hàng', invoice.area],
            ['Ngày giao hàng', invoice.deliveryDate ? formatInvoiceDate(new Date(invoice.deliveryDate)) : '—'],
          ]} />
      )}
      <div className="invoice-detail-actions">
        <button type="button" className="button secondary" disabled>In hóa đơn</button>
        <button type="button" className="button secondary" disabled>Xuất file</button>
      </div>
    </section>
  );
}

function InvoiceFields({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <dl className="invoice-detail-fields">
      {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}
