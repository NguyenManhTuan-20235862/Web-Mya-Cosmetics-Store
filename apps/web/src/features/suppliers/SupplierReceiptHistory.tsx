import { formatVnd, formatVndDecimal } from '../../shared/vnd-format.js';
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { Link } from 'react-router';
import { formatReturnDate, purchaseReturnPath, purchaseReturns } from '../purchase-returns/purchase-return.js';
import { supplierResult } from './supplier-directory.js';
import { ListPagination, ListStepper } from '../../app/ListPagination.js';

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
    <div className="work-inset" tabIndex={0} role="region" aria-label="Dòng hàng trên phiếu nhập">
      <table className="work-table" data-cards>
        <thead><tr><th scope="col">Mã SKU</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
          <th scope="col" className="numeric">Đơn giá</th><th scope="col" className="numeric">Thành tiền</th></tr></thead>
        <tbody>{row.lines.map((line, index) => <tr key={line.sku + '-' + index}>
          <td data-label="Mã SKU">{line.sku}</td><td className="work-wide work-line-name">{line.name}</td><td className="numeric" data-label="Số lượng">{line.quantity}{line.unitName ? ' ' + line.unitName : ''}</td>
          <td className="numeric" data-label="Đơn giá">{formatVndDecimal(line.unitPriceMinor)}</td><td className="numeric" data-label="Thành tiền">{formatVnd(line.lineTotalMinor)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </>;
}

function ReceiptButton({ id, code, accountId }: { id: string; code: string; accountId: string }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild><button type="button" className="work-row-button">{code}</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>Phiếu nhập {code}</Dialog.Title>
        <Dialog.Description>Thông tin đã lưu khi phiếu nhập hoàn thành.</Dialog.Description>
        <ReceiptDocument id={id} accountId={accountId} />
        <div className="dialog-foot"><Dialog.Close asChild>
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
        {result.items.length ? <div className="work-inset" tabIndex={0} role="region" aria-label="Lịch sử phiếu nhập">
          <table className="work-table" data-cards><thead><tr><th scope="col">Mã phiếu</th>
            <th scope="col">Hoàn thành</th><th scope="col">Người tạo</th><th scope="col" className="numeric">Tổng cộng</th>
            <th scope="col">Trạng thái</th></tr></thead>
            <tbody>{result.items.map(row => <tr key={row.id}>
              <th scope="row"><ReceiptButton id={row.id} code={row.code} accountId={accountId} /></th>
              <td data-label="Hoàn thành">{date.format(new Date(row.completedAt))}</td><td data-label="Người tạo">{row.createdByName || '—'}</td>
              <td className="numeric" data-label="Tổng cộng">{formatVnd(row.totalMinor)}</td><td data-label="Trạng thái"><span className="work-badge" data-tone="success">Đã nhập kho</span></td>
            </tr>)}</tbody>
          </table>
        </div> : <p>Không có phiếu nhập đã hoàn thành trên trang này.</p>}
        {(page > 1 || result.hasNext) && <ListStepper label="Phân trang phiếu nhập" page={page} pageSize={20} pageSizes={[20]} hasNext={result.hasNext && page < 10000} onPage={setPage} onPageSize={() => undefined} />}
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
        ? <div className="work-inset" tabIndex={0} role="region" aria-label="Bảng lịch sử trả hàng nhập">
          <table className="work-table" data-cards><thead><tr><th scope="col">Mã phiếu trả</th><th scope="col">Phiếu nhập gốc</th>
            <th scope="col">Ngày trả</th><th scope="col" className="numeric">Giá trị trả</th></tr></thead>
            <tbody>{result.items.map(row => <tr key={row.id}>
              <th scope="row"><Link className="text-link" to={purchaseReturnPath + '?' + new URLSearchParams({ return: row.id })}>{row.code}</Link></th>
              <td data-label="Phiếu nhập gốc">{row.receiptCode}</td><td data-label="Ngày trả">{formatReturnDate(row.completedAt)}</td><td className="numeric" data-label="Giá trị trả">{row.totalMinor == null ? '—' : formatVnd(row.totalMinor)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>Không có phiếu trả đã hoàn thành trên trang này.</p>}
    {result && (page > 1 || page * 20 < result.total) && <ListPagination label="Phân trang phiếu trả hàng nhập" itemLabel="phiếu" page={page} pageCount={Math.max(1, Math.ceil(result.total / 20))} pageSize={20} pageSizes={[20]}
      total={result.total} onPage={setPage} onPageSize={() => undefined} />}
  </section>;
}
