import { useQuery } from '@tanstack/react-query';
import type { CatalogProduct } from './product-catalog.js';
import { formatProductPrice, summarizeStock } from './product-catalog.js';

const quantity = new Intl.NumberFormat('vi-VN');

export function RelatedSkus({ productId, load, canSeeSalePrice }: {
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
  const showBooking = skus.data.some(sku => sku.bookedQuantity !== undefined);
  return (
    <section>
      <div className="table-scroll" role="region" aria-label="Danh sách hàng hóa cùng loại" tabIndex={0}>
        <table className="data-table">
          <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th>{canSeeSalePrice && <th scope="col" className="numeric">Giá bán</th>}<th scope="col" className="numeric">Tồn thực tế</th>{showBooking && <th scope="col" className="numeric">Khách đặt</th>}</tr></thead>
          <tbody>{skus.data.map(sku => (
            <tr key={sku.id}>
              <th scope="row">{sku.sku}</th><td>{sku.name}</td>
              {canSeeSalePrice && <td className="numeric">{formatProductPrice(sku.salePrice)}</td>}
              <td className="numeric">{quantity.format(sku.onHand)}{sku.baseUnit ? ` ${sku.baseUnit.name}` : <small className="product-unit-missing">Chưa gán đơn vị</small>}</td>
              {showBooking && <td className="numeric">{sku.bookedQuantity === undefined ? '—' : quantity.format(BigInt(sku.bookedQuantity))}</td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p><strong>Tổng tồn theo đơn vị</strong>{' '}
        {[...summary.byUnit.values()].map(unit => `${quantity.format(unit.onHand)} ${unit.name}`).join(' · ')}
        {summary.unassigned > 0 && `${summary.byUnit.size ? ' · ' : ''}${summary.unassigned} SKU chưa gán đơn vị`}
      </p>
    </section>
  );
}
