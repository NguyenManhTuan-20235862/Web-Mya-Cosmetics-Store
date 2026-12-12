import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import type { ProductCatalog } from './product-catalog.js';

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });
const quantity = new Intl.NumberFormat('vi-VN');
const delta = new Intl.NumberFormat('vi-VN', { signDisplay: 'exceptZero' });
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const minorMoney = (value: string) => money.format(BigInt(value));

export function StockLedgerDialog({ catalog, productId, sku }: { catalog: ProductCatalog; productId: string; sku: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="button secondary" aria-label={`Xem thẻ kho ${sku}`}>Xem thẻ kho</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Thẻ kho</Dialog.Title>
          <Dialog.Description className="dialog-description">SKU {sku}</Dialog.Description>
          <LedgerEntries catalog={catalog} productId={productId} />
          <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function LedgerEntries({ catalog, productId }: { catalog: ProductCatalog; productId: string }) {
  const ledger = useQuery({ queryKey: ['ledger', productId], queryFn: () => catalog.ledger(productId) });
  if (ledger.isPending) return <p role="status">Đang tải…</p>;
  if (ledger.error) return <p className="status-error" role="alert">{ledger.error.message}</p>;
  if (!ledger.data?.length) return <p>Chưa có biến động.</p>;

  return (
    <div>
      <p className="dialog-description">Tối đa 100 giao dịch mới nhất cho SKU này.</p>
      <div className="table-scroll" role="region" aria-label="Giao dịch thẻ kho có thể cuộn" tabIndex={0}>
        <table className="data-table">
          <thead><tr>
            <th scope="col">Thời gian</th>
            <th scope="col">Chứng từ</th>
            <th scope="col">Loại giao dịch</th>
            <th scope="col">Đối tác</th>
            <th scope="col" className="numeric">Thay đổi</th>
            <th scope="col" className="numeric">Trước</th>
            <th scope="col" className="numeric">Sau</th>
          </tr></thead>
          <tbody>{ledger.data.map(row => (
            <tr key={row.id}>
              <td><time dateTime={row.occurredAt}>{dateTime.format(new Date(row.occurredAt))}</time></td>
              <td>{row.receipt ? <ReceiptDialog receiptId={row.receipt.id} code={row.receipt.code} /> : '—'}</td>
              <td>{row.kind === 'RECEIPT' ? 'Nhập hàng' : '—'}</td>
              <td>{row.receipt?.supplier ?? '—'}</td>
              <td className="numeric">{delta.format(row.delta)}</td>
              <td className="numeric">{quantity.format(row.before)}</td>
              <td className="numeric">{quantity.format(row.after)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function ReceiptDialog({ receiptId, code }: { receiptId: string; code: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild><button type="button" className="text-link">{code}</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Chi tiết phiếu nhập</Dialog.Title>
          <Dialog.Description className="dialog-description">{code} · Thông tin phiếu đã hoàn thành, chỉ xem.</Dialog.Description>
          <ReceiptContent receiptId={receiptId} />
          <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ReceiptContent({ receiptId }: { receiptId: string }) {
  const receipt = useQuery({
    queryKey: ['completed-receipt', receiptId],
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/purchase-receipts/{id}', { params: { path: { id: receiptId } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu nhập.');
      return data;
    },
    refetchInterval: query => query.state.data?.documentStatus === 'PENDING' ? 2000 : false,
  });
  if (receipt.isPending) return <p role="status">Đang tải phiếu nhập…</p>;
  if (receipt.error) return (
    <div>
      <p className="status-error" role="alert">{receipt.error.message}</p>
      <button type="button" className="button secondary" onClick={() => void receipt.refetch()}>Thử lại</button>
    </div>
  );
  const data = receipt.data;
  if (!data) return null;
  return (
    <>
      <dl className="product-detail-fields">
        <div><dt>Mã phiếu</dt><dd>{data.code}</dd></div>
        <div><dt>Nhà cung cấp</dt><dd>{data.supplier}</dd></div>
        <div><dt>Ngày hoàn thành</dt><dd><time dateTime={data.completedAt}>{dateTime.format(new Date(data.completedAt))}</time></dd></div>
      </dl>
      <div className="table-scroll" role="region" aria-label="Hàng trên phiếu có thể cuộn" tabIndex={0}>
        <table className="data-table">
          <thead><tr>
            <th scope="col">Mã hàng</th>
            <th scope="col">Tên hàng</th>
            <th scope="col" className="numeric">Số lượng</th>
            <th scope="col" className="numeric">Đơn giá</th>
            <th scope="col" className="numeric">Thành tiền</th>
          </tr></thead>
          <tbody>{data.lines.map(line => (
            <tr key={line.sku}>
              <td>{line.sku}</td>
              <td>{line.name}</td>
              <td className="numeric">{quantity.format(line.quantity)}</td>
              <td className="numeric">{minorMoney(line.unitPriceMinor)}</td>
              <td className="numeric">{minorMoney(line.lineTotalMinor)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <label className="field">Ghi chú<textarea readOnly rows={3} value={data.note} placeholder="Chưa có ghi chú" /></label>
      <p><strong>Tổng cộng</strong> <span className="numeric">{minorMoney(data.totalMinor)}</span></p>
      {data.documentStatus === 'READY' && data.documentId ? <a className="text-link" href={`/api/v1/documents/${data.documentId}/pdf`} target="_blank" rel="noreferrer">Mở PDF</a>
        : data.documentStatus === 'FAILED' ? <p className="status-error" role="status">Tạo PDF thất bại.</p>
          : <p role="status">Đang tạo PDF…</p>}
    </>
  );
}
