import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@mya/api-client';
import { ListPagination } from '../../app/ListPagination.js';
import { WorkRetry } from '../../app/WorkSearch.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { documentStatuses, documentTones } from '../orders/sales-labels.js';
import { SalesLines } from '../orders/SalesLines.js';

const stamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const time = (value: string) => stamp.format(new Date(value));
const money = (value: string | null | undefined) => value == null ? '—' : formatVnd(value);
const pageSize = 10;

function InvoiceContent({ id }: { id: string }) {
  const invoice = useQuery({ queryKey: ['invoice', id], queryFn: async ({ signal }) => {
    const answer = await api.GET('/api/v1/invoices/{id}', { params: { path: { id } }, signal });
    if (!answer.data) throw new Error(answer.error?.detail ?? 'Không đọc được hóa đơn.');
    return answer.data;
  } });
  if (invoice.isError) return <WorkRetry onRetry={() => void invoice.refetch()}>{invoice.error.message}</WorkRetry>;
  if (!invoice.data) return <p role="status">Đang tải hóa đơn…</p>;
  const doc = invoice.data;
  const totals: [string, string | null | undefined][] = [['Tổng tiền hàng', doc.grossVnd], ['Giảm giá', doc.discountVnd],
    ...(doc.shippingVnd && doc.shippingVnd !== '0' ? [['Phí giao hàng', doc.shippingVnd] as [string, string]] : []), ['Khách cần trả', doc.totalVnd],
    ...(doc.paidVnd != null ? [['Khách đã trả', doc.paidVnd] as [string, string]] : [])];
  return <div className="customer-invoice">
    <dl className="work-doc-facts"><div><dt>Thời gian:</dt><dd>{time(doc.completedAt)}</dd></div><div><dt>Người bán:</dt><dd>{doc.sellerName ?? 'Chưa ghi nhận'}</dd></div>
      <div><dt>Khách hàng:</dt><dd>{doc.customerName ?? 'Khách lẻ'}</dd></div></dl>
    <SalesLines lines={doc.lines} discounts />
    <dl className="work-totals" aria-label="Tổng hóa đơn">{totals.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{label === 'Khách cần trả' ? <strong>{money(value)}</strong> : money(value)}</dd></div>)}</dl>
  </div>;
}

/** Bấm mã hóa đơn mở hộp xem nhanh; “Mở phiếu” sang trang Hóa đơn. */
export function InvoicePopup({ id, code }: { id: string; code: string }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild><button type="button" className="work-row-button">{code}</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content dialog-table" aria-describedby={undefined}>
        <Dialog.Title>Hóa đơn {code}</Dialog.Title>
        <InvoiceContent id={id} />
        <div className="dialog-foot"><Dialog.Close asChild><button className="button secondary" type="button">Đóng</button></Dialog.Close>
          <Link className="button" to={'/orders/invoices?id=' + id}>Mở phiếu</Link></div>
      </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

type Row = { id: string; code: string; completedAt: string; seller: string; totalVnd: string | null; status: keyof typeof documentStatuses };
function Documents({ title, codeLabel, totalLabel, empty, queryKey, load, link }: {
  title: string; codeLabel: string; totalLabel: string; empty: string; queryKey: unknown[];
  load: (page: number, signal: AbortSignal) => Promise<{ items: Row[]; total: number }>; link: (row: Row) => React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const list = useQuery({ queryKey: [...queryKey, page], retry: false, gcTime: 0, queryFn: ({ signal }) => load(page, signal) });
  return <section className="supplier-state" aria-label={title}>
    <h3>{title}</h3>
    {list.isError ? <WorkRetry onRetry={() => void list.refetch()}>{list.error.message}</WorkRetry> : !list.data ? <p role="status">Đang tải…</p>
      : !list.data.items.length ? <p className="supplier-empty">{empty}</p>
      : <div className="work-inset" tabIndex={0} role="region" aria-label={'Bảng ' + title.toLocaleLowerCase('vi')}><table className="work-table" data-cards="">
        <thead><tr><th scope="col">{codeLabel}</th><th scope="col">Thời gian</th><th scope="col">Người bán</th><th scope="col" className="numeric">{totalLabel}</th><th scope="col">Trạng thái</th></tr></thead>
        <tbody>{list.data.items.map(row => <tr key={row.id}><th scope="row">{link(row)}</th><td className="work-code" data-label="Thời gian">{time(row.completedAt)}</td>
          <td data-label="Người bán">{row.seller}</td><td className="numeric" data-label={totalLabel}>{money(row.totalVnd)}</td>
          <td data-label="Trạng thái"><span className="work-badge" data-tone={documentTones[row.status]}>{documentStatuses[row.status]}</span></td></tr>)}</tbody></table></div>}
    {list.data && list.data.total > pageSize && <ListPagination label={'Phân trang ' + title.toLocaleLowerCase('vi')} itemLabel="phiếu" page={page} pageCount={Math.ceil(list.data.total / pageSize)}
      pageSize={pageSize} pageSizes={[pageSize]} total={list.data.total} onPage={setPage} onPageSize={() => undefined} />}
  </section>;
}

export function CustomerSalesHistory({ customer, accountId, canViewInvoices, canViewReturns }: {
  customer: { id: string; code: string }; accountId: string; canViewInvoices: boolean; canViewReturns: boolean;
}) {
  const query = (page: number) => ({ customer: customer.code, page, pageSize } as const);
  // Máy chủ tìm theo mã in trên chứng từ, có thể khớp một phần mã khác; chỉ giữ đúng khách này.
  const own = <T extends { customerId?: string | null }>(rows: T[]) => rows.filter(row => row.customerId === customer.id);
  return <>
    {canViewInvoices && <Documents title="Hóa đơn" codeLabel="Mã hóa đơn" totalLabel="Tổng cộng" empty="Chưa có hóa đơn." queryKey={['customer-invoices', accountId, customer.id, customer.code]}
      load={async (page, signal) => {
        const answer = await api.GET('/api/v1/invoices', { params: { query: query(page) }, signal });
        if (!answer.data) throw new Error(answer.error?.detail ?? 'Không tải được hóa đơn của khách.');
        return { total: answer.data.total, items: own(answer.data.items).map(row => ({ id: row.id, code: row.code, completedAt: row.completedAt, seller: row.sellerName ?? 'Chưa ghi nhận', totalVnd: row.totalVnd, status: row.status })) };
      }} link={row => <InvoicePopup id={row.id} code={row.code} />} />}
    {canViewReturns && <Documents title="Phiếu trả hàng" codeLabel="Mã trả hàng" totalLabel="Giá trị trả" empty="Chưa có phiếu trả hàng." queryKey={['customer-returns', accountId, customer.id, customer.code]}
      load={async (page, signal) => {
        const answer = await api.GET('/api/v1/sales-returns', { params: { query: query(page) }, signal });
        if (!answer.data) throw new Error(answer.error?.detail ?? 'Không tải được phiếu trả của khách.');
        return { total: answer.data.total, items: own(answer.data.items).map(row => ({ id: row.id, code: row.code, completedAt: row.completedAt, seller: row.sellerName ?? 'Chưa ghi nhận',
          totalVnd: row.returnValueVnd === '0' ? '0' : '-' + row.returnValueVnd, status: row.status })) };
      }} link={row => <Link className="text-link" to={'/orders/sales-returns?id=' + row.id}>{row.code}</Link>} />}
    {(canViewInvoices || canViewReturns) && <p className="work-hint">Tìm theo mã {customer.code} ghi trên chứng từ. Chứng từ lập khi khách còn dùng mã khác không hiện ở đây.</p>}
  </>;
}
