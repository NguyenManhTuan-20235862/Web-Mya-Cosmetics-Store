import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import type { ProductCatalog } from './product-catalog.js';

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });
const quantity = new Intl.NumberFormat('vi-VN');
const delta = new Intl.NumberFormat('vi-VN', { signDisplay: 'exceptZero' });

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
  const ledger = useQuery({
    queryKey: ['ledger', productId],
    queryFn: () => catalog.ledger(productId),
  });
  if (ledger.isPending) return <p role="status">Đang tải…</p>;
  if (ledger.error) return <p className="status-error" role="alert">{ledger.error.message}</p>;
  if (!ledger.data?.length) return <p>Chưa có biến động.</p>;

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th scope="col">Thời gian</th><th scope="col" className="numeric">Thay đổi</th><th scope="col" className="numeric">Trước</th><th scope="col" className="numeric">Sau</th></tr></thead>
        <tbody>{ledger.data.map(row => (
          <tr key={row.id}>
            <td><time dateTime={row.occurredAt}>{dateTime.format(new Date(row.occurredAt))}</time></td>
            <td className="numeric">{delta.format(row.delta)}</td>
            <td className="numeric">{quantity.format(row.before)}</td>
            <td className="numeric">{quantity.format(row.after)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
