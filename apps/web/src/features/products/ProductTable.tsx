import { useId, useState } from 'react';
import { formatProductPrice, ProductDetails, ProductThumbnail } from './ProductDetails.js';
import { StockLedgerDialog } from './StockLedgerDialog.js';
import type { CatalogProduct, ProductCatalog } from './product-catalog.js';

const stockNumber = new Intl.NumberFormat('vi-VN');
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' });

export function summarizeStock(rows: CatalogProduct[]) {
  const byUnit = new Map<string, { name: string; onHand: number }>();
  let unassigned = 0;
  let reserved = 0;
  for (const product of rows) {
    reserved += product.reserved ?? 0;
    if (!product.baseUnit) {
      unassigned++;
      continue;
    }
    const { id, name } = product.baseUnit;
    const previous = byUnit.get(id);
    byUnit.set(id, { name, onHand: (previous?.onHand ?? 0) + product.onHand });
  }
  return { byUnit, unassigned, reserved };
}

type ProductTableProps = {
  rows: CatalogProduct[];
  summary: ReturnType<typeof summarizeStock> | undefined;
  catalog: ProductCatalog;
  canSeeLedger: boolean;
  preview: boolean;
  canManageUnits: boolean;
  onAssigned?: (() => void) | undefined;
};

export function ProductTable({ rows, summary, catalog, canSeeLedger, canManageUnits, preview: showDetails, onAssigned }: ProductTableProps) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [starred, setStarred] = useState<Set<string>>(() => new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const detailId = useId();
  if (!rows.length || !summary) return null;

  const selectedOnPage = rows.filter(product => selected.has(product.id)).length;
  const allSelected = selectedOnPage === rows.length;
  const showLedgerColumn = canSeeLedger && !showDetails;
  const stockForecast = catalog.previewFacets?.find(facet => facet.key === 'expectedOut');

  function selectRows(ids: string[], checked: boolean) {
    setSelected(current => {
      const next = new Set(current);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function toggleStar(id: string) {
    setStarred(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleDetails(id: string) {
    setExpandedId(current => current === id ? null : id);
  }

  return (
    <table className={showDetails ? 'data-table product-table product-table-preview' : 'data-table product-table'}>
      {showDetails && (
        <colgroup>
          <col className="product-control-col" span={2} />
          <col className="product-code-col" />
          <col className="product-name-col" />
          <col span={4} />
          <col className="product-date-col" />
          <col span={2} />
        </colgroup>
      )}
      <thead>
        <tr>
          {showDetails && (
            <>
              <th scope="col" className="product-row-control">
                <label className="product-checkbox">
                  <input type="checkbox" aria-label="Chọn tất cả hàng trên trang" checked={allSelected}
                    ref={input => { if (input) input.indeterminate = selectedOnPage > 0 && !allSelected; }}
                    onChange={event => selectRows(rows.map(product => product.id), event.target.checked)} />
                </label>
              </th>
              <th scope="col" className="product-row-control">
                <span className="sr-only">Đánh dấu sao</span><ProductStar />
              </th>
            </>
          )}
          <th scope="col">Mã hàng</th>
          <th scope="col" className={showDetails ? 'product-name-header' : undefined}>Tên hàng</th>
          {showDetails && <th scope="col" className="numeric">Giá bán</th>}
          {showDetails && <th scope="col" className="numeric">Giá vốn</th>}
          <th scope="col" className="numeric">Tồn thực tế</th>
          {showDetails && <th scope="col" className="numeric">Khách đặt</th>}
          {showDetails && <th scope="col">Thời gian tạo</th>}
          {showDetails && <th scope="col">Dự kiến hết hàng</th>}
          <th scope="col">Trạng thái tồn</th>
          {showLedgerColumn && <th scope="col">Thẻ kho</th>}
        </tr>
      </thead>
      <tbody className="product-table-summary">
        <tr>
          <th scope="row" colSpan={showDetails ? 6 : 2}
            aria-label={showDetails ? 'Tổng tồn kho và khách đặt' : 'Tổng tồn kho'} />
          <td className="numeric product-stock-summary">
            {[...summary.byUnit.entries()].map(([id, unit]) => (
              <div key={id}>{stockNumber.format(unit.onHand)} {unit.name}</div>
            ))}
            {summary.unassigned > 0 && <div>{stockNumber.format(summary.unassigned)} SKU chưa gán đơn vị</div>}
          </td>
          {showDetails && <td className="numeric">{stockNumber.format(summary.reserved)}</td>}
          <td colSpan={showDetails ? 3 : 1 + Number(showLedgerColumn)} />
        </tr>
      </tbody>
      {rows.map(product => {
        const expanded = expandedId === product.id;
        return (
          <tbody key={product.id} data-expanded={expanded || undefined}>
            <tr className={showDetails ? 'product-preview-row' : undefined}
              data-checked={showDetails && selected.has(product.id) || undefined}
              onClick={showDetails ? event => {
                if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleDetails(product.id);
              } : undefined}>
              {showDetails && (
                <>
                  <td className="product-row-control">
                    <label className="product-checkbox">
                      <input type="checkbox" aria-label={`Chọn ${product.sku}`} checked={selected.has(product.id)}
                        onChange={event => selectRows([product.id], event.target.checked)} />
                    </label>
                  </td>
                  <td className="product-row-control">
                    <button type="button" className="product-star-button" aria-label={`Đánh dấu sao ${product.sku}`}
                      aria-pressed={starred.has(product.id)} onClick={() => toggleStar(product.id)}><ProductStar /></button>
                  </td>
                </>
              )}
              <td className="product-code">{product.sku}</td>
              <td className="product-name">
                <button type="button" className="product-row-name" aria-expanded={expanded}
                  aria-controls={expanded ? detailId : undefined} onClick={() => toggleDetails(product.id)}>
                  {showDetails && <ProductThumbnail />}
                  <span className="product-name-text" title={product.name}>{product.name}</span>
                </button>
              </td>
              {showDetails && <td className="numeric">{formatProductPrice(product.salePrice)}</td>}
              {showDetails && <td className="numeric">{formatProductPrice(product.costPrice)}</td>}
              <td className="numeric product-stock-value">
                {product.baseUnit ? stockNumber.format(product.onHand) + ' ' + product.baseUnit.name : stockNumber.format(product.onHand)}
                {!product.baseUnit && <small className="product-unit-missing">Chưa gán đơn vị</small>}
              </td>
              {showDetails && <td className="numeric">{stockNumber.format(product.reserved ?? 0)}</td>}
              {showDetails && <td>{product.createdOn ? <time dateTime={product.createdOn}>{date.format(new Date(product.createdOn))}</time> : '—'}</td>}
              {showDetails && <td>{stockForecast?.options.find(option => option.value === product.expectedOut)?.label ?? '—'}</td>}
              <td>
                <span className="product-stock-status" data-in-stock={product.onHand > 0}>
                  {product.onHand > 0 ? 'Còn hàng' : 'Hết hàng'}
                </span>
              </td>
              {showLedgerColumn && <td><StockLedgerDialog catalog={catalog} productId={product.id} sku={product.sku} /></td>}
            </tr>
            {expanded && (
              <tr className="product-detail-row"><td colSpan={showDetails ? 11 : 4 + Number(showLedgerColumn)}>
                <ProductDetails id={detailId} product={product} catalog={catalog} canSeeLedger={canSeeLedger}
                  canManageUnits={canManageUnits} onAssigned={onAssigned} />
              </td></tr>
            )}
          </tbody>
        );
      })}
    </table>
  );
}

function ProductStar() {
  return (
    <svg className="product-star" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6"
      strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9L12 3Z" />
    </svg>
  );
}
