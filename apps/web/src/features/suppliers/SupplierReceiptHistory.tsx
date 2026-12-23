import { formatVnd, formatVndDecimal } from '../../shared/vnd-format.js';
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { Link } from 'react-router';
import { formatReturnDate, purchaseReturnPath, purchaseReturns } from '../purchase-returns/purchase-return.js';
import { supplierResult } from './supplier-directory.js';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

function ErrorNotice({ text, retry }: { text: string; retry: () => void }) {
  return <div className="supplier-state"><p role="alert" className="status-error">{text}</p>
    <button type="button" className="button secondary" onClick={retry}>Thử lại</button></div>;
}

function ReceiptDocument({ id, accountId }: { id: string; accountId: string }) {
  const receipt = useQuery({
    queryKey: ['supplier-receipt-document', accountId, id],
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/purchase-receipts/{id}', {
      params: { path: { id } }, signal,
    }), 'Không mở được phiếu nhập.'),
  });
  const row = receipt.data;
  if (receipt.isError) return <ErrorNotice text={receipt.error.message} retry={() => void receipt.refetch()} />;
  if (!row) return <p role="status">Đang tải phiếu nhập…</p>;
  return <>
    <dl className="supplier-receipt-summary">
      <div><dt>Nhà cung cấp trên phiếu</dt><dd>{row.supplier}</dd></div>
      <div><dt>Hoàn thành</dt><dd>{date.format(new Date(row.completedAt))}</dd></div>
      <div><dt>Tổng cộng</dt><dd>{formatVnd(row.totalMinor)}</dd></div>
      <div><dt>Ghi chú</dt><dd>{row.note || '—'}</dd></div>
    </dl>
    <div className="supplier-table-scroll" tabIndex={0} role="region" aria-label="Dòng hàng trên phiếu nhập">
      <table className="work-table">
        <thead><tr><th scope="col">Mã SKU</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
          <th scope="col" className="numeric">Đơn giá</th><th scope="col" className="numeric">Thành tiền</th></tr></thead>
        <tbody>{row.lines.map((line, index) => <tr key={line.sku + '-' + index}>
          <td>{line.sku}</td><td>{line.name}</td><td className="numeric">{line.quantity}{line.unitName ? ' ' + line.unitName : ''}</td>
          <td className="numeric">{formatVndDecimal(line.unitPriceMinor)}</td><td className="numeric">{formatVnd(line.lineTotalMinor)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </>;
}

function ReceiptButton({ id, code, accountId }: { id: string; code: string; accountId: string }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild><button type="button" className="supplier-row-button">{code}</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>Phiếu nhập {code}</Dialog.Title>
        <Dialog.Description>Thông tin đã lưu khi phiếu nhập hoàn thành.</Dialog.Description>
        <ReceiptDocument id={id} accountId={accountId} />
        <div className="actions supplier-dialog-actions"><Dialog.Close asChild>
          <button className="button secondary" type="button">Đóng</button>
        </Dialog.Close></div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function SupplierReceiptHistory({ id, accountId, canViewReturns }: { id: string; accountId: string; canViewReturns: boolean }) {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ['supplier-receipt-history', accountId, id, page],
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/suppliers/{id}/receipts', {
      params: { path: { id }, query: { page } }, signal,
    }), 'Không tải được lịch sử nhập hàng.'),
  });
  const result = history.data;
  return <div className="supplier-history">
    <p className="supplier-state">Chỉ hiện phiếu nhập đã hoàn thành gắn với nhà cung cấp này.</p>
    {history.isError ? <ErrorNotice text={history.error.message} retry={() => void history.refetch()} />
      : !result ? <p role="status">Đang tải lịch sử nhập hàng…</p> : <>
        {result.items.length ? <div className="supplier-table-scroll" tabIndex={0} role="region" aria-label="Lịch sử phiếu nhập">
          <table className="work-table"><thead><tr><th scope="col">Mã phiếu</th>
            <th scope="col">Hoàn thành</th><th scope="col">Người tạo</th><th scope="col" className="numeric">Tổng cộng</th>
            <th scope="col">Trạng thái</th></tr></thead>
            <tbody>{result.items.map(row => <tr key={row.id}>
              <th scope="row"><ReceiptButton id={row.id} code={row.code} accountId={accountId} /></th>
              <td>{date.format(new Date(row.completedAt))}</td><td>{row.createdByName || '—'}</td>
              <td className="numeric">{formatVnd(row.totalMinor)}</td><td>Đã nhập kho</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>Không có phiếu nhập đã hoàn thành trên trang này.</p>}
        {(page > 1 || result.hasNext) && <div className="supplier-pagination">
          <span>Trang {page}</span>
          <div className="supplier-actions">
            <button type="button" className="button secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button>
            <button type="button" className="button secondary" disabled={!result.hasNext || page >= 10000} onClick={() => setPage(page + 1)}>Trang sau</button>
          </div>
        </div>}
      </>}
    {canViewReturns && <SupplierReturnHistory id={id} accountId={accountId} />}
  </div>;
}


function SupplierReturnHistory({ id, accountId }: { id: string; accountId: string }) {
  const [page, setPage] = useState(1);
  const returns = useQuery({
    queryKey: ['supplier-purchase-return-history', accountId, id, page],
    queryFn: ({ signal }) => purchaseReturns.supplierHistory(id, page, signal),
  });
  const result = returns.data;
  return <section className="supplier-state" aria-label="Phiếu trả hàng nhập đã hoàn thành">
    <h3>Phiếu trả hàng nhập</h3>
    {returns.error ? <ErrorNotice text={returns.error.message} retry={() => void returns.refetch()} />
      : !result ? <p role="status">Đang tải lịch sử trả hàng…</p> : result.items.length
        ? <div className="supplier-table-scroll" tabIndex={0} role="region" aria-label="Bảng lịch sử trả hàng nhập">
          <table className="work-table"><thead><tr><th scope="col">Mã phiếu trả</th><th scope="col">Phiếu nhập gốc</th>
            <th scope="col">Ngày trả</th><th scope="col" className="numeric">Giá trị trả</th></tr></thead>
            <tbody>{result.items.map(row => <tr key={row.id}>
              <th scope="row"><Link className="text-link" to={purchaseReturnPath + '?' + new URLSearchParams({ return: row.id })}>{row.code}</Link></th>
              <td>{row.receiptCode}</td><td>{formatReturnDate(row.completedAt)}</td><td className="numeric">{row.totalMinor == null ? '—' : formatVnd(row.totalMinor)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>Không có phiếu trả đã hoàn thành trên trang này.</p>}
    {result && (page > 1 || page * 20 < result.total) && <div className="supplier-actions">
      <button type="button" className="button secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trang trả trước</button>
      <button type="button" className="button secondary" disabled={page * 20 >= result.total} onClick={() => setPage(value => value + 1)}>Trang trả sau</button>
    </div>}
  </section>;
}
