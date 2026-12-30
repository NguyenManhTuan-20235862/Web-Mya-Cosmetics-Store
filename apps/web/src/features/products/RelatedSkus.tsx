import { useQuery } from '@tanstack/react-query';
import type { CatalogProduct } from './product-catalog.js';
import { formatProductPrice, summarizeStock } from './product-catalog.js';

const quantity = new Intl.NumberFormat('vi-VN');

export function RelatedSkus({ productId, load, canSeeSalePrice, canOpen, onOpen }: {
  canOpen: (id: string) => boolean;
  onOpen: (id: string) => void;
  canSeeSalePrice: boolean;
  productId: string;
  load: (id: string, signal: AbortSignal) => Promise<CatalogProduct[]>;
}) {
  const skus = useQuery({
    queryKey: ['products', 'related-skus', productId],
    queryFn: ({ signal }) => load(productId, signal),
  });

  if (skus.isPending) return <p role="status">Đang tải hàng hóa cùng loại…</p>;
  if (skus.isError) return <div role="alert"><p>Không tải được hàng hóa cùng loại.</p><button type="button" className="button secondary" onClick={() => void skus.refetch()}>Thử lại</button></div>;
  if (!skus.data.length) return <p>Chưa có hàng hóa cùng loại.</p>;

  const summary = summarizeStock(skus.data);
  const unitTotals = [...summary.byUnit.values()].map(unit => `${quantity.format(unit.onHand)} ${unit.name}`);
  if (summary.unassigned > 0) unitTotals.push(`${summary.unassigned} SKU chưa gán đơn vị`);
  // Khác đơn vị thì không cộng lượng khách đặt.
  const booked = summary.byUnit.size === 1 && !summary.unassigned && skus.data.every(sku => sku.bookedQuantity !== undefined)
    ? quantity.format(skus.data.reduce((sum, sku) => sum + BigInt(sku.bookedQuantity!), 0n)) : '—';
  const showBooking = skus.data.some(sku => sku.bookedQuantity !== undefined);
  return (
    <section>
      <div className="table-scroll" role="region" aria-label="Danh sách hàng hóa cùng loại" tabIndex={0}>
        <table className="work-table">
          <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th>{canSeeSalePrice && <th scope="col" className="numeric">Giá bán</th>}<th scope="col" className="numeric">Tồn thực tế</th>{showBooking && <th scope="col" className="numeric">Khách đặt</th>}</tr></thead>
          <tbody>
            <tr className="product-related-total"><td colSpan={canSeeSalePrice ? 3 : 2}><span className="sr-only">Tổng tồn theo đơn vị</span></td>
              <td className="numeric">{unitTotals.join(' · ')}</td>{showBooking && <td className="numeric">{booked}</td>}</tr>
            {skus.data.map(sku => (
            <tr key={sku.id}>
              <th scope="row">{canOpen(sku.id) ? <button type="button" className="work-row-button" onClick={() => onOpen(sku.id)}>{sku.sku}</button> : sku.sku}</th><td>{sku.name}</td>
              {canSeeSalePrice && <td className="numeric">{formatProductPrice(sku.salePrice)}</td>}
              <td className="numeric">{quantity.format(sku.onHand)}{sku.baseUnit ? ` ${sku.baseUnit.name}` : <small className="product-unit-missing">Chưa gán đơn vị</small>}</td>
              {showBooking && <td className="numeric">{sku.bookedQuantity === undefined ? '—' : quantity.format(BigInt(sku.bookedQuantity))}</td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
