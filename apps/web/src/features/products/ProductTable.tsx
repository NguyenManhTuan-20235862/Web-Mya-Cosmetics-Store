import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ProductDetails, ProductThumbnail } from './ProductDetails.js';
import { StockLedgerDialog } from './StockLedgerDialog.js';
import {
  formatProductPrice, type summarizeStock, type CatalogProduct, type ProductCatalog, type ProductCatalogGroup, type ProductCopySource,
} from './product-catalog.js';
import { productColumnLabels, type VisibleProductColumn } from './product-list-columns.js';

const stockNumber = new Intl.NumberFormat('vi-VN');
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const previewColumns = ['sku', 'name', 'salePrice', 'costPrice', 'stock', 'reserved', 'createdAt', 'expectedOut', 'status'] as const;
const numericColumns = ['salePrice', 'costPrice', 'stock', 'reserved'];
type TableColumn = typeof previewColumns[number] | 'barcode' | 'minStock' | 'maxStock';

type ProductTableProps = {
  rows: CatalogProduct[];
  summary: ReturnType<typeof summarizeStock> | undefined;
  catalog: ProductCatalog;
  canSeeLedger: boolean;
  canWrite: boolean;
  preview: boolean;
  columns: readonly VisibleProductColumn[];
  groups?: ProductCatalogGroup[] | undefined;
  search: string;
  canManageUnits: boolean;
  onCopyRequested: (source: ProductCopySource, trigger: HTMLButtonElement) => void;
  focusResults?: (() => void) | undefined;
  selectionScope: string;
  accountId?: string | undefined;
  starredOnly: boolean;
  onToggleStarred: () => void;
};

export function ProductTable({
  rows, summary, catalog, canSeeLedger, canWrite, canManageUnits, preview: showDetails, columns, groups, search, onCopyRequested, focusResults,
  selectionScope, accountId, starredOnly, onToggleStarred,
}: ProductTableProps) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [previewStars, setPreviewStars] = useState<Set<string>>(() => new Set());
  const [pendingStars, setPendingStars] = useState<Map<string, string>>(() => new Map());
  const [starErrors, setStarErrors] = useState<Map<string, string>>(() => new Map());
  const queryClient = useQueryClient();
  const currentAccount = useRef(accountId);
  const currentScope = useRef(selectionScope);
  currentAccount.current = accountId;
  currentScope.current = selectionScope;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState({ search: '', values: new Map<string, boolean>() });
  const detailId = useId();
  useEffect(() => {
    setSelected(new Set());
  }, [selectionScope]);
  if (!rows.length || !summary) return null;
  const currentPageIds = groups?.flatMap(group => group.skus.map(sku => sku.id)) ?? rows.map(product => product.id);
  const selectedOnPage = currentPageIds.filter(id => selected.has(id)).length;
  const allSelected = selectedOnPage > 0 && selectedOnPage === currentPageIds.length;
  const showLedgerColumn = canSeeLedger && !showDetails;
  const tableColumns: readonly TableColumn[] = showDetails ? previewColumns : columns;
  const columnCount = tableColumns.length + 2 + Number(showLedgerColumn);
  const showSummary = tableColumns.includes('stock');
  const summaryLabelColumn = tableColumns.find(column => column !== 'stock');
  const showName = tableColumns.includes('name');
  const stockTotals = (
    <>
      {[...summary.byUnit.entries()].map(([id, unit]) => (
        <div key={id}>{typeof unit.onHand === 'bigint' ? unit.onHand.toLocaleString('vi-VN') : stockNumber.format(unit.onHand)} {unit.name}</div>
      ))}
      {summary.unassigned > 0 && <div>{stockNumber.format(summary.unassigned)} SKU chưa gán đơn vị</div>}
    </>
  );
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

  async function toggleStar(id: string, starred: boolean) {
    if (showDetails) {
      setPreviewStars(current => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      return;
    }
    if (!catalog.setFavorite) {
      setStarErrors(current => new Map(current).set(id, 'Không có thao tác cập nhật dấu sao.'));
      return;
    }
    const token = crypto.randomUUID();
    const requestAccount = accountId;
    const requestScope = selectionScope;
    setPendingStars(current => new Map(current).set(id, token));
    setStarErrors(current => { const next = new Map(current); next.delete(id); return next; });
    try {
      await catalog.setFavorite(id, !starred);
      await queryClient.invalidateQueries({ queryKey: ['products', accountId] });
    } catch (error) {
      if (currentAccount.current === requestAccount && currentScope.current === requestScope) {
        setStarErrors(current => new Map(current).set(id, error instanceof Error ? error.message : 'Không cập nhật được dấu sao.'));
      }
    } finally {
      setPendingStars(current => {
        if (current.get(id) !== token) return current;
        const next = new Map(current); next.delete(id); return next;
      });
    }
  }

  function toggleDetails(id: string) {
    setExpandedId(current => current === id ? null : id);
  }

  function groupIsExpanded(id: string) {
    return (expandedGroups.search === search ? expandedGroups.values.get(id) : undefined) ?? Boolean(search);
  }

  function setGroupExpanded(id: string, expanded: boolean) {
    setExpandedGroups(current => ({ search, values: new Map(current.search === search ? current.values : []).set(id, expanded) }));
  }

  function renderSku(product: CatalogProduct, nested = false) {
    const expanded = expandedId === product.id;
    const toggle = {
      'aria-expanded': expanded,
      'aria-controls': expanded ? detailId : undefined,
      onClick: () => toggleDetails(product.id),
    };
    const cells: Record<TableColumn, { className?: string; value: ReactNode }> = {
      sku: { className: 'product-code', value: product.sku },
      barcode: { className: 'product-code', value: product.barcode ?? '—' },
      name: {
        className: 'product-name',
        value: (
          <button type="button" className="product-row-name" {...toggle}>
            {showDetails && <ProductThumbnail />}
            <span className="product-name-text" title={product.name}>{product.name}</span>
          </button>
        ),
      },
      salePrice: { className: 'numeric', value: formatProductPrice(product.salePrice) },
      costPrice: { className: 'numeric', value: formatProductPrice(product.costPrice) },
      stock: {
        className: 'numeric product-stock-value',
        value: (
          <>
            {stockNumber.format(product.onHand)}{product.baseUnit && ' ' + product.baseUnit.name}
            {!product.baseUnit && <small className="product-unit-missing">Chưa gán đơn vị</small>}
          </>
        ),
      },
      reserved: { className: 'numeric', value: stockNumber.format(product.reserved ?? 0) },
      minStock: { className: 'numeric', value: product.minStock == null ? '—' : stockNumber.format(product.minStock) },
      maxStock: { className: 'numeric', value: product.maxStock == null ? '—' : stockNumber.format(product.maxStock) },
      createdAt: { value: product.createdOn ? <time dateTime={product.createdOn}>{date.format(new Date(product.createdOn))}</time> : '—' },
      expectedOut: { value: stockForecast?.options.find(option => option.value === product.expectedOut)?.label ?? '—' },
      status: {
        value: (
          <span className="product-stock-status" data-in-stock={product.onHand > 0}>
            {product.onHand > 0 ? 'Còn hàng' : 'Hết hàng'}
          </span>
        ),
      },
    };
    return (
      <tbody key={product.id} data-expanded={expanded || undefined}>
        <tr data-product-variant={nested || undefined} className={showDetails ? 'product-preview-row' : undefined}
          data-checked={selected.has(product.id) || undefined}
          onClick={showDetails ? event => {
            if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleDetails(product.id);
          } : undefined}>
          <td className="product-row-control"><label className="product-checkbox">
            <input type="checkbox" aria-label={showDetails ? `Chọn ${product.sku}` : `${selected.has(product.id) ? 'Bỏ chọn' : 'Chọn'} ${product.sku}`} checked={selected.has(product.id)}
              onChange={event => selectRows([product.id], event.target.checked)} />
          </label></td>
          <td className="product-row-control">
            <button type="button" className="product-star-button" aria-label={`${showDetails ? 'Đánh dấu sao' : product.starred ? 'Bỏ đánh dấu sao' : 'Đánh dấu sao'} ${product.sku}`}
              aria-pressed={showDetails ? previewStars.has(product.id) : Boolean(product.starred)} aria-busy={pendingStars.has(product.id)} disabled={pendingStars.has(product.id)}
              onClick={() => void toggleStar(product.id, Boolean(product.starred))}><ProductStar /></button>
            {pendingStars.has(product.id) && <span className="product-favorite-pending" role="status">Đang lưu…</span>}
            {starErrors.has(product.id) && <span className="product-favorite-error status-error" role="alert">{starErrors.get(product.id)}</span>}
          </td>
          {tableColumns.map((column, index) => (
            <td key={column} className={cells[column].className}>
              {cells[column].value}
              {!showName && index === 0 && (
                <button type="button" className="button secondary" aria-label={`Xem chi tiết ${product.sku}`} {...toggle}>
                  Chi tiết
                </button>
              )}
            </td>
          ))}
          {showLedgerColumn && <td><StockLedgerDialog catalog={catalog} productId={product.id} sku={product.sku} /></td>}
        </tr>
        {expanded && (
          <tr className="product-detail-row"><td colSpan={columnCount}>
            <ProductDetails id={detailId} product={product} catalog={catalog} canSeeLedger={canSeeLedger} canWrite={canWrite}
              canManageUnits={canManageUnits} isGrouped={nested}
              onRelatedSaved={groupId => setGroupExpanded(groupId, true)} onCopyRequested={onCopyRequested} focusResults={focusResults} />
          </td></tr>
        )}
      </tbody>
    );
  }

  return (
    <table className={showDetails ? 'data-table product-table product-table-preview' : 'data-table product-table'}
      data-compact={!showDetails && tableColumns.length + Number(showLedgerColumn) <= 2 || undefined}>
      <caption className={selected.size && !showDetails ? 'product-selection-count' : 'sr-only'} aria-live="polite">Đã chọn {selected.size} SKU</caption>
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
          <th scope="col" className="product-row-control">
                <label className="product-checkbox">
                  <input type="checkbox" aria-label={showDetails ? 'Chọn tất cả hàng trên trang' : `${allSelected ? 'Bỏ chọn' : 'Chọn'} tất cả SKU trên trang`} checked={allSelected}
                    ref={input => { if (input) input.indeterminate = selectedOnPage > 0 && !allSelected; }}
                    onChange={event => selectRows(currentPageIds, event.target.checked)} />
                </label>
          </th>
          <th scope="col" className="product-row-control">
            {showDetails ? <><span className="sr-only">Đánh dấu sao</span><ProductStar /></> : (
              <button type="button" className="product-star-button" aria-label="Lọc theo dấu sao" title="Lọc theo dấu sao"
                aria-pressed={starredOnly} onClick={onToggleStarred}><ProductStar /></button>
            )}
          </th>
          {tableColumns.map(column => (
            <th scope="col" key={column}
              className={numericColumns.includes(column) ? 'numeric' : showDetails && column === 'name' ? 'product-name-header' : undefined}>
              {column === 'costPrice' ? 'Giá vốn' : productColumnLabels[column]}
            </th>
          ))}
          {showLedgerColumn && <th scope="col">Thẻ kho</th>}
        </tr>
      </thead>
      {showSummary && (
        <tbody className="product-table-summary">
          {showDetails ? (
            <tr>
              <th scope="row" colSpan={6} aria-label="Tổng tồn kho và khách đặt" />
              <td className="numeric product-stock-summary">{stockTotals}</td>
              <td className="numeric">{stockNumber.format(summary.reserved)}</td>
              <td colSpan={3} />
            </tr>
          ) : (
            <tr>
              <td colSpan={2} />
              {tableColumns.map(column => {
                if (column === 'stock') {
                  return !summaryLabelColumn && !showLedgerColumn
                    ? <th key={column} scope="row" aria-label="Tổng tồn kho" className="numeric product-stock-summary">{stockTotals}</th>
                    : <td key={column} className="numeric product-stock-summary">{stockTotals}</td>;
                }
                return column === summaryLabelColumn ? <th key={column} scope="row" aria-label="Tổng tồn kho" /> : <td key={column} />;
              })}
              {showLedgerColumn && (summaryLabelColumn ? <td /> : <th scope="row" aria-label="Tổng tồn kho" />)}
            </tr>
          )}
        </tbody>
      )}
      {groups ? groups.map(group => group.isGroup ? (
        <ProductGroupRows key={group.id} group={group} expanded={groupIsExpanded(group.id)} columns={columnCount}
          showPriceSummary={tableColumns.includes('salePrice')}
          onToggle={() => setGroupExpanded(group.id, !groupIsExpanded(group.id))} renderSku={renderSku}
          selected={selected} onSelect={selectRows}
          copyAction={canWrite && catalog.readCopy && catalog.saveCopy && group.skus.some(sku => sku.active !== false) && (
            <button type="button" className="button secondary"
              onClick={event => onCopyRequested({ kind: 'group', id: group.id }, event.currentTarget)}>Sao chép</button>
          )} />
      ) : group.skus.map(product => renderSku(product))) : rows.map(product => renderSku(product))}
    </table>
  );
}

function ProductGroupRows({ group, expanded, columns, showPriceSummary, onToggle, renderSku, copyAction, selected, onSelect }: {
  group: ProductCatalogGroup;
  expanded: boolean;
  columns: number;
  showPriceSummary: boolean;
  onToggle: () => void;
  renderSku: (product: CatalogProduct, nested: boolean) => ReactNode;
  copyAction: ReactNode;
  selected: Set<string>;
  onSelect: (ids: string[], checked: boolean) => void;
}) {
  const ids = group.skus.map(sku => sku.id);
  const selectedCount = ids.filter(id => selected.has(id)).length;
  const allSelected = ids.length > 0 && selectedCount === ids.length;
  const priceSummary = group.priceSummary;
  const priceRange = priceSummary?.min === null || priceSummary?.min === undefined ? null
    : priceSummary.min === priceSummary.max ? `${stockNumber.format(priceSummary.min)} ₫`
      : `${stockNumber.format(priceSummary.min)}–${stockNumber.format(priceSummary.max ?? priceSummary.min)} ₫`;
  return (
    <>
      <tbody className="product-group">
        <tr><th scope="row" colSpan={columns}>
          <label className="product-checkbox"><input type="checkbox" aria-label={`${allSelected ? 'Bỏ chọn' : 'Chọn'} nhóm ${group.name}`}
            checked={allSelected} ref={input => { if (input) input.indeterminate = selectedCount > 0 && !allSelected; }}
            onChange={event => onSelect(ids, event.target.checked)} /></label>
          <button type="button" className="product-row-name" aria-expanded={expanded} onClick={onToggle}>
            <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
            <span>{group.name}</span>
          </button>
          <span className="product-group-count">{stockNumber.format(group.skus.length)} SKU</span>
          {showPriceSummary && priceSummary && <span className="product-group-price">
            Giá bán: {priceRange ?? '—'}{priceSummary.unpricedSkuCount > 0 && ` · ${stockNumber.format(priceSummary.unpricedSkuCount)} SKU chưa có giá`}
          </span>}
          {copyAction}
        </th></tr>
      </tbody>
      {expanded && group.skus.map(product => renderSku(product, true))}
    </>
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
