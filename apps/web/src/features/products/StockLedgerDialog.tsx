import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@mya/api-client';
import type { ProductCatalog, StockMovement } from './product-catalog.js';
import { StockLedgerExport } from './ProductCatalogExport.js';

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });
const quantity = new Intl.NumberFormat('vi-VN');
const delta = new Intl.NumberFormat('vi-VN', { signDisplay: 'exceptZero' });
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const minorMoney = (value: string) => {
  const [whole, fraction] = value.split('.');
  const decimals = fraction?.replace(/0+$/u, '');
  const parts = money.formatToParts(BigInt(whole!));
  const last = parts.findLastIndex(part => part.type === 'integer');
  return parts.map((part, index) => part.value + (index === last && decimals ? ',' + decimals : '')).join('');
};

const movementLabels = {
  RECEIPT: 'Nhập hàng', STOCKTAKE: 'Kiểm kho', POS_SALE: 'Bán tại quầy',
  PICKUP: 'Lấy hàng giao', SALES_RETURN: 'Trả hàng bán', PURCHASE_RETURN: 'Trả hàng nhập',
  DELIVERY_RETURN: 'Chuyển hoàn', OPENING: 'Tồn đầu kỳ',
} satisfies Record<NonNullable<StockMovement['kind']>, string>;

function historicalCost(value: string | null | undefined) {
  if (value == null) return '—';
  const [whole = '', fraction = ''] = value.split('.');
  const decimals = fraction.replace(/0+$/g, '');
  return quantity.format(BigInt(whole)) + (decimals ? ',' + decimals : '') + ' ₫';
}

export function StockLedgerDialog({ canPrint, canSeeReceipts, canSeeCost = false, catalog, productId, sku }: { canPrint: boolean; canSeeReceipts: boolean; canSeeCost?: boolean; catalog: ProductCatalog; productId: string; sku: string }) {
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
          <LedgerEntries canPrint={canPrint} canSeeReceipts={canSeeReceipts} canSeeCost={canSeeCost} catalog={catalog} productId={productId} sku={sku} />
          <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function LedgerEntries({ canPrint, canSeeReceipts, canSeeCost = false, catalog, productId, sku }: { canPrint: boolean; canSeeReceipts: boolean; canSeeCost?: boolean; catalog: ProductCatalog; productId: string; sku: string }) {
  const ledger = useQuery({ queryKey: ['ledger', productId, canSeeCost], queryFn: () => catalog.ledger(productId) });
  if (ledger.isPending) return <p role="status">Đang tải…</p>;
  if (ledger.error) return <p className="status-error" role="alert">{ledger.error.message}</p>;
  if (!ledger.data?.length) return <p>Chưa có biến động.</p>;

  return (
    <div>
      <p className="dialog-description">Tối đa 100 giao dịch mới nhất cho SKU này.</p>
      {import.meta.env.DEV && !catalog.previewFacets && <StockLedgerExport key={productId} productId={productId} sku={sku} />}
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
            {canSeeCost && <><th scope="col" className="numeric">Đơn giá vốn</th><th scope="col" className="numeric">Giá vốn sau</th></>}
          </tr></thead>
          <tbody>{ledger.data.map(row => (
            <tr key={row.id}>
              <td><time dateTime={row.occurredAt}>{dateTime.format(new Date(row.occurredAt))}</time></td>
              <td>{row.receipt && canSeeReceipts
                ? <ReceiptDialog canPrint={canPrint} receiptId={row.receipt.id} code={row.receipt.code} />
                : row.purchaseReturn && canSeeReceipts
                  ? <Link className="text-link" to={'/warehouse/purchase-returns?' + new URLSearchParams({ return: row.purchaseReturn.id })}>{row.purchaseReturn.code}</Link>
                : row.stocktake
                  ? <Link className="text-link" to={'/inventory/stocktakes?draft=' + encodeURIComponent(row.stocktake.id)}>{row.stocktake.code}</Link>
                  : row.pos && canSeeCost ? <PosLedgerDialog source={row.pos} /> : '—'}</td>
              <td>{row.kind ? movementLabels[row.kind] : '—'}</td>
              <td>{canSeeReceipts ? row.receipt?.supplier ?? row.purchaseReturn?.supplier ?? '—' : '—'}</td>
              <td className="numeric">{delta.format(row.delta)}</td>
              <td className="numeric">{quantity.format(row.before)}</td>
              <td className="numeric">{quantity.format(row.after)}</td>
              {canSeeCost && <><td className="numeric">{historicalCost(row.unitCost)}</td><td className="numeric">{historicalCost(row.avgCostAfter)}</td></>}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function PosLedgerDialog({ source }: { source: NonNullable<StockMovement['pos']> }) {
  const invoice = source.kind === 'INVOICE';
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild><button type="button" className="text-link">{source.code}</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>{invoice ? 'Chi tiết hóa đơn tại quầy' : 'Chi tiết trả hàng tại quầy'}</Dialog.Title>
          <Dialog.Description className="dialog-description">{source.code} · Dòng hàng trên bản thử, chỉ xem.</Dialog.Description>
          <dl className="product-detail-fields">
            {source.originalCode && <div><dt>Hóa đơn gốc</dt><dd>{source.originalCode}</dd></div>}
            <div><dt>Mã hàng đã lưu</dt><dd>{source.sku}</dd></div>
            <div><dt>Số lượng trên chứng từ</dt><dd>{quantity.format(source.quantity)} {source.unit}</dd></div>
            <div><dt>Đơn giá đã lưu</dt><dd>{minorMoney(source.unitPriceVnd)}</dd></div>
            <div><dt>{invoice ? 'Phiếu thu' : 'Phiếu chi'}</dt><dd>{source.voucherCode ?? 'Không phát sinh'}</dd></div>
          </dl>
          <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ReceiptDialog({ canPrint, receiptId, code }: { canPrint: boolean; receiptId: string; code: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild><button type="button" className="text-link">{code}</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Chi tiết phiếu nhập</Dialog.Title>
          <Dialog.Description className="dialog-description">{code} · Thông tin phiếu đã hoàn thành, chỉ xem.</Dialog.Description>
          <ReceiptContent canPrint={canPrint} receiptId={receiptId} />
          <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ReceiptContent({ canPrint, receiptId }: { canPrint: boolean; receiptId: string }) {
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
              <td className="numeric">{quantity.format(line.quantity)}{line.unitName && ' ' + line.unitName}</td>
              <td className="numeric">{minorMoney(line.unitPriceMinor)}</td>
              <td className="numeric">{minorMoney(line.lineTotalMinor)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <label className="field">Ghi chú<textarea readOnly rows={3} value={data.note} placeholder="Chưa có ghi chú" /></label>
      <p><strong>Tổng cộng</strong> <span className="numeric">{minorMoney(data.totalMinor)}</span></p>
      {canPrint && (data.documentStatus === 'READY' && data.documentId ? <a className="text-link" href={`/api/v1/documents/${data.documentId}/pdf`} target="_blank" rel="noreferrer">Mở PDF</a>
        : data.documentStatus === 'FAILED' ? <p className="status-error" role="status">Tạo PDF thất bại.</p>
          : <p role="status">Đang tạo PDF…</p>)}
    </>
  );
}
