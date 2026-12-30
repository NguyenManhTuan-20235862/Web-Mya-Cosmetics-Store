import {forecastLabel} from './ProductForecast.js';
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoreMenu } from '../../app/MoreMenu.js';
import { BulkProductStatus } from './BulkProductStatus.js';
import { ProductBusinessStatus } from './ProductBusinessStatus.js';
import { AddRelatedSkuDialog } from './AddRelatedSkuDialog.js';
import { ProductDetails, ProductThumbnail } from './ProductDetails.js';
import { ProductPhotoIcon, productPhotoUrl } from './ProductPhotos.js';
import { StockLedgerDialog } from './StockLedgerDialog.js';
import {
  formatProductPrice, summarizeStock, type CatalogProduct, type ProductCatalog, type ProductCatalogGroup, type ProductCopySource,
} from './product-catalog.js';
import { productColumnLabels, type VisibleProductColumn } from './product-list-columns.js';

const stockNumber = new Intl.NumberFormat('vi-VN');
const date = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const previewColumns = ['sku', 'name', 'salePrice', 'costPrice', 'stock', 'reserved', 'createdAt', 'expectedOut', 'status'] as const;
const numericColumns = ['salePrice', 'costPrice', 'stock', 'reserved'];
type TableColumn = typeof previewColumns[number] | 'barcode' | 'minStock' | 'maxStock' | 'category' | 'brand' | 'location' | 'image';

/** Bấm chỗ nào trên hàng cũng mở chi tiết, trừ nút, ô chọn, hộp thoại mở từ hàng và lúc đang bôi chữ. */
function rowClick(open: () => void) {
  return (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return;
    if (event.target.closest('button, input, label, a') || getSelection()?.toString()) return;
    open();
  };
}

function createdTime(value: string) {
  return <time dateTime={value}>{date.format(new Date(value)).replace(/^(\S+) (\S+)$/u, '$2 $1')}</time>;
}

type ProductTableProps = {
  rows: CatalogProduct[];
  initialExpandedId?: string | undefined;
  summary: (ReturnType<typeof summarizeStock> & { bookedByUnit?: ReadonlyMap<string, { name: string; quantity: bigint }> }) | undefined;
  summaryNote?: string | undefined;
  catalog: ProductCatalog;
  forecastAvailable?: boolean;
  canSeeLedger: boolean;
  trialGoodsActions: boolean;
  canSeeReceipts: boolean;
  canSeeSuppliers: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onProductDeleted: (sku:string)=>void;
  canSeeInactive: boolean;
  onBusinessStatusSaved: (quantity: number, active: boolean, skipped?: number) => void;
  bulkPageQuery?: Record<string,string|string[]> | undefined;
  canCreate: boolean;
  canSeeSalePrice: boolean;
  canEditPrice: boolean;
  canPrint: boolean;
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
  rows, initialExpandedId, summary, summaryNote, catalog, forecastAvailable = false, canSeeLedger, trialGoodsActions, canSeeReceipts, canSeeSuppliers, canEdit, canCreate, canSeeSalePrice, canEditPrice, canPrint, canManageUnits, preview: showDetails, columns, groups, search, onCopyRequested, focusResults,
  selectionScope, accountId, starredOnly, onToggleStarred, canSeeInactive, onBusinessStatusSaved, bulkPageQuery, canDelete, onProductDeleted,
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
  const [expandedId, setExpandedId] = useState<string | null>(initialExpandedId ?? null);
  const [expandedGroups, setExpandedGroups] = useState({ search: '', values: new Map<string, boolean>() });
  const detailId = useId();
  useEffect(() => {
    setSelected(new Set());
  }, [selectionScope]);
  if (!rows.length || !summary) return null;
  const currentPageIds = groups?.flatMap(group => group.skus.map(sku => sku.id)) ?? rows.map(product => product.id);
  const selectedPageIds=currentPageIds.filter(id=>selected.has(id));
  const selectedOnPage=selectedPageIds.length;
  const allSelected = selectedOnPage > 0 && selectedOnPage === currentPageIds.length;
  const showLedgerColumn = canSeeLedger && !showDetails;
  const tableColumns: readonly TableColumn[] = showDetails ? previewColumns : columns;
  const columnCount = tableColumns.length + 2 + Number(showLedgerColumn);
  const showSummary = tableColumns.includes('stock') || (tableColumns.includes('reserved') && !showDetails);
  const summaryLabelColumn = tableColumns.find(column => column !== 'stock' && column !== 'reserved');
  // Nhãn của hàng tổng trải tới ngay trước cột số liệu tổng đầu tiên.
  const summaryLabelStart = tableColumns.findIndex(column => column === summaryLabelColumn);
  const summaryLabelLength = tableColumns.slice(summaryLabelStart).findIndex(column => column === 'stock' || column === 'reserved');
  const summaryLabelEnd = summaryLabelLength < 0 ? tableColumns.length : summaryLabelStart + summaryLabelLength;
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

  function statusSaved(quantity: number, active: boolean) {
    setExpandedId(null);
    setSelected(new Set());
    onBusinessStatusSaved(quantity,active);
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
      image: {
        className: 'product-list-photo-cell',
        value: product.primaryImageId
          ? <ProductListPhoto key={product.primaryImageId} id={product.primaryImageId} name={product.name} />
          : <ProductListPhotoFallback label="Chưa có ảnh" />,
      },
      sku: { className: 'product-code product-sku-cell', value: product.sku },
      barcode: { className: 'product-code', value: product.barcode ?? '—' },
      category: { value: product.category ?? '—' },
      brand: { value: product.brand ?? '—' },
      location: { value: product.locations?.join(', ') || '—' },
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
            {!showDetails && <StockGauge onHand={product.onHand} minStock={product.minStock} />}
            <span className="product-stock-amount">{stockNumber.format(product.onHand)}{product.baseUnit && ' ' + product.baseUnit.name}</span>
            {!product.baseUnit && <small className="product-unit-missing">Chưa gán đơn vị</small>}
          </>
        ),
      },
      reserved: { className: 'numeric', value: showDetails ? stockNumber.format(product.reserved ?? 0) : product.bookedQuantity === undefined ? '—' : stockNumber.format(BigInt(product.bookedQuantity)) },
      minStock: { className: 'numeric', value: product.minStock == null ? '—' : stockNumber.format(product.minStock) },
      maxStock: { className: 'numeric', value: product.maxStock == null ? '—' : stockNumber.format(product.maxStock) },
      createdAt: { value: product.createdOn ? createdTime(product.createdOn) : '—' },
      expectedOut: { value: stockForecast ? stockForecast.options.find(option => option.value === product.expectedOut)?.label ?? '—' : forecastLabel(product.forecast) },
      status: {
        value: (
          <span className="product-stock-status" data-in-stock={product.onHand > 0} data-level={stockLevel(product)}>
            {stockLabels[stockLevel(product)]}
          </span>
        ),
      },
    };
    return (
      <tbody key={product.id} data-expanded={expanded || undefined} data-nested={nested || undefined}>
        <tr data-product-variant={nested || undefined} className={showDetails ? 'product-preview-row' : undefined}
          data-checked={selected.has(product.id) || undefined}
          onClick={rowClick(() => toggleDetails(product.id))}>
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
            <td key={column} className={cells[column].className}
              data-label={showDetails || column === 'name' || column === 'image' ? undefined : column === 'costPrice' ? 'Giá vốn' : productColumnLabels[column]}>
              {cells[column].value}
              {!showName && index === 0 && (
                <button type="button" className="button secondary" aria-label={`Xem chi tiết ${product.sku}`} {...toggle}>
                  Chi tiết
                </button>
              )}
            </td>
          ))}
          {showLedgerColumn && <td className="product-ledger-cell"><StockLedgerDialog canExport={trialGoodsActions} canPrint={canPrint} canSeeReceipts={canSeeReceipts} canSeeCost={canManageUnits} catalog={catalog} forecastAvailable={forecastAvailable} productId={product.id} sku={product.sku} /></td>}
        </tr>
        {expanded && (
          <tr className="product-detail-row"><td colSpan={columnCount}>
            <ProductDetails trialGoodsActions={trialGoodsActions} id={detailId} product={product} catalog={catalog} forecastAvailable={forecastAvailable} canSeeLedger={canSeeLedger} canSeeReceipts={canSeeReceipts} canSeeSuppliers={canSeeSuppliers} canManageUnits={canManageUnits} canWrite={canEdit} canCreate={canCreate} canSeeSalePrice={canSeeSalePrice} canEditPrice={canEditPrice} canPrint={canPrint}
              isGrouped={nested} canOpenRelated={id => currentPageIds.includes(id)} onOpenRelated={setExpandedId} canSeeInactive={canSeeInactive} onBusinessStatusSaved={statusSaved} canDelete={canDelete}
              onProductDeleted={sku=>{selectRows([product.id],false);setExpandedId(null);onProductDeleted(sku);}}
              onRelatedSaved={groupId => setGroupExpanded(groupId, true)} onCopyRequested={onCopyRequested} focusResults={focusResults} />
          </td></tr>
        )}
      </tbody>
    );
  }

  const bulkStatus = trialGoodsActions && !showDetails && canEdit && bulkPageQuery && selectedOnPage > 0;

  return (
    <>
    {bulkStatus &&
      <BulkProductStatus key={selectionScope+'|'+bulkPageQuery.page} ids={selectedPageIds} pageQuery={bulkPageQuery}
        canSeeInactive={canSeeInactive} focusResults={focusResults}
        onDone={(input,result)=>{
          selectRows(input.ids,false);
          if(result){
            setExpandedId(null);
            onBusinessStatusSaved(result.updatedSkus,input.active,result.skippedSkus);
          }
        }} />}
    <table className={showDetails ? 'data-table product-table product-table-preview' : 'work-table product-table'} data-cards={!showDetails || undefined}
      data-compact={!showDetails && tableColumns.length + Number(showLedgerColumn) <= 2 || undefined}>
      <caption className={selected.size && !showDetails && !bulkStatus ? 'product-selection-count' : 'sr-only'} aria-live="polite">Đã chọn {selected.size} SKU</caption>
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
                  {!showDetails && <span className="product-select-page" aria-hidden="true">Chọn cả trang</span>}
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
              {tableColumns.map((column, index) => {
                if (column === summaryLabelColumn) return <th key={column} scope="row" aria-label="Tổng tồn kho"
                  colSpan={summaryLabelEnd - summaryLabelStart} className="product-summary-note"><span className="sr-only">{summaryNote}</span></th>;
                if (index > summaryLabelStart && index < summaryLabelEnd) return null;
                if (column === 'reserved') {
                  const amounts = [...(summary.bookedByUnit?.values() ?? [])]
                    .map(unit => stockNumber.format(unit.quantity) + ' ' + unit.name).join(' · ') || '—';
                  return !summaryLabelColumn && !tableColumns.includes('stock') && !showLedgerColumn
                    ? <th key={column} scope="row" aria-label="Tổng khách đặt theo đơn vị" className="numeric">{amounts}</th>
                    : <td key={column} className="numeric" data-label="Khách đặt" aria-label="Tổng khách đặt theo đơn vị">{amounts}</td>;
                }
                if (column === 'stock') {
                  return !summaryLabelColumn && !showLedgerColumn
                    ? <th key={column} scope="row" aria-label="Tổng tồn kho" className="numeric product-stock-summary">{stockTotals}</th>
                    : <td key={column} title={summaryNote} className="numeric product-stock-summary" data-label="Tổng tồn">{stockTotals}</td>;
                }
                return <td key={column} />;
              })}
              {showLedgerColumn && (summaryLabelColumn ? <td /> : <th scope="row" aria-label="Tổng tồn kho" />)}
            </tr>
          )}
        </tbody>
      )}
      {groups ? groups.map(group => group.isGroup ? (
        <ProductGroupRows key={group.id} group={group} expanded={groupIsExpanded(group.id)} columns={tableColumns} columnCount={columnCount} ledger={showLedgerColumn}
          onToggle={() => setGroupExpanded(group.id, !groupIsExpanded(group.id))} renderSku={renderSku}
          selected={selected} onSelect={selectRows}
          businessActions={trialGoodsActions && !showDetails && canEdit && (
            <MoreMenu label={'Thao tác khác với nhóm ' + group.name}>
              {group.skus.some(sku=>sku.active!==false) && <ProductBusinessStatus scope="group" id={group.id}
                label={group.name} active={false} onSaved={statusSaved} focusResults={focusResults} />}
              {canSeeInactive && group.skus.some(sku=>sku.active===false) && <ProductBusinessStatus scope="group" id={group.id}
                label={group.name} active onSaved={statusSaved} focusResults={focusResults} />}
            </MoreMenu>
          )}
          addAction={canCreate && canEditPrice && catalog.addRelatedSku && groupSource(group) && (
            <AddRelatedSkuDialog primary product={groupSource(group)!} isGrouped canSeeSalePrice={canSeeSalePrice} loadUnits={catalog.units}
              save={catalog.addRelatedSku} onSaved={id => setGroupExpanded(id, true)} />
          )}
          copyAction={canCreate && canEditPrice && catalog.readCopy && catalog.saveCopy && groupSource(group) && (
            <button type="button" className="button secondary product-quiet-action"
              onClick={event => onCopyRequested({ kind: 'group', id: group.id }, event.currentTarget)}><ListToolbarIcon name="copy" /> Sao chép</button>
          )} />
      ) : group.skus.map(product => renderSku(product))) : rows.map(product => renderSku(product))}
    </table>
    </>
  );
}

/** SKU đang kinh doanh đầu tiên của nhóm, dùng làm mẫu khi thêm hàng cùng loại. */
function groupSource(group: ProductCatalogGroup) {
  return group.skus.find(sku => sku.active !== false);
}

/** Giá trị chung của cả nhóm; các SKU khác nhau thì để gạch ngang. */
function shared(group: ProductCatalogGroup, read: (sku: CatalogProduct) => string | undefined) {
  const value = read(group.skus[0]!);
  return value && group.skus.every(sku => read(sku) === value) ? value : '—';
}

function ProductGroupRows({ group, expanded, columns, columnCount, ledger, onToggle, renderSku, copyAction, addAction, businessActions, selected, onSelect }: {
  group: ProductCatalogGroup;
  expanded: boolean;
  columns: readonly TableColumn[];
  columnCount: number;
  ledger: boolean;
  onToggle: () => void;
  renderSku: (product: CatalogProduct, nested: boolean) => ReactNode;
  copyAction: ReactNode;
  addAction: ReactNode;
  businessActions: ReactNode;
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
  const stock = summarizeStock(group.skus);
  const photo = group.skus.find(sku => sku.primaryImageId);
  const booked = group.skus.reduce<bigint | undefined>((sum, sku) => sum === undefined || sku.bookedQuantity === undefined ? undefined : sum + BigInt(sku.bookedQuantity), 0n);
  const created = group.skus.flatMap(sku => sku.createdOn ? [sku.createdOn] : []).sort()[0];
  const count = `(${stockNumber.format(group.skus.length)}) Mã hàng`;
  // Nút mở nhóm nằm ở cột tên; người dùng ẩn cột tên thì chuyển sang cột đầu tiên.
  const toggleColumn = columns.includes('name') ? 'name' : columns[0];
  const cells: Partial<Record<TableColumn, { className?: string; value: ReactNode }>> = {
    image: { className: 'product-list-photo-cell', value: photo?.primaryImageId
      ? <ProductListPhoto key={photo.primaryImageId} id={photo.primaryImageId} name={group.name} /> : <ProductListPhotoFallback label="Chưa có ảnh" /> },
    sku: { className: 'product-code product-sku-cell', value: <>{count}<small className="product-group-codes">{group.skus[0]?.sku}…</small></> },
    name: { className: 'product-name', value: group.name },
    salePrice: { className: 'numeric', value: <span title={priceSummary?.unpricedSkuCount ? stockNumber.format(priceSummary.unpricedSkuCount) + ' SKU chưa có giá' : undefined}>{priceRange ?? '—'}</span> },
    stock: { className: 'numeric product-stock-value', value: <>
      {[...stock.byUnit.entries()].map(([id, unit]) => <div key={id}>{stockNumber.format(unit.onHand)} {unit.name}</div>)}
      {stock.unassigned > 0 && <div>{stockNumber.format(stock.unassigned)} SKU chưa gán đơn vị</div>}</> },
    // Chỉ cộng khi mọi SKU cùng một đơn vị, vì khác đơn vị thì tổng không có nghĩa.
    reserved: { className: 'numeric', value: booked === undefined || stock.byUnit.size > 1 ? '—' : stockNumber.format(booked) },
    createdAt: { value: created ? createdTime(created) : '—' },
    expectedOut: { value: shared(group, sku => forecastLabel(sku.forecast)) },
    category: { value: shared(group, sku => sku.category) },
    brand: { value: shared(group, sku => sku.brand) },
    location: { value: shared(group, sku => sku.locations?.join(', ')) },
    status: { value: shared(group, sku => stockLabels[stockLevel(sku)]) },
  };
  return (
    <>
      <tbody className="product-group" data-open={expanded || undefined}>
        <tr data-open={expanded || undefined} onClick={rowClick(onToggle)}>
          <td className="product-row-control"><label className="product-checkbox"><input type="checkbox" aria-label={`${allSelected ? 'Bỏ chọn' : 'Chọn'} nhóm ${group.name}`}
            checked={allSelected} ref={input => { if (input) input.indeterminate = selectedCount > 0 && !allSelected; }}
            onChange={event => onSelect(ids, event.target.checked)} /></label></td>
          <td className="product-row-control" />
          {columns.map(column => <td key={column} className={cells[column]?.className}
            data-label={cells[column] && column !== 'name' && column !== 'image' && column !== 'costPrice' ? productColumnLabels[column] : undefined}>
            {column === toggleColumn ? <button type="button" className="product-row-name" aria-expanded={expanded} aria-label={column === 'name' ? undefined : 'Mở nhóm ' + group.name} onClick={onToggle}>
              <span className="product-name-text">{cells[column]?.value ?? group.name}</span>
            </button> : cells[column]?.value}
          </td>)}
          {ledger && <td />}
        </tr>
      </tbody>
      {expanded && group.skus.map(product => renderSku(product, true))}
      {expanded && <tbody className="product-group-foot"><tr><td colSpan={columnCount}><div className="product-detail-foot">
        {copyAction}<span className="product-detail-foot-end">{addAction}{businessActions}</span>
      </div></td></tr></tbody>}
    </>
  );
}

const stockLabels = { negative: 'Tồn âm', none: 'Hết hàng', low: 'Sắp hết hàng', normal: 'Còn hàng' };
/** Cùng mức với Tổng quan: sắp hết là hàng đang kinh doanh, còn hàng nhưng không vượt định mức ít nhất. */
function stockLevel({ onHand, minStock, active }: CatalogProduct): keyof typeof stockLabels {
  if (onHand < 0) return 'negative';
  if (onHand === 0) return 'none';
  return active !== false && minStock != null && onHand <= minStock ? 'low' : 'normal';
}

/** Vạch trắng trên thước là định mức ít nhất, đặt ở một phần tư thước. */
function StockGauge({ onHand, minStock }: { onHand: number; minStock?: number | null | undefined }) {
  if (!minStock || minStock < 0) return null;
  const level = onHand <= 0 ? 'none' : onHand <= minStock ? 'low' : 'normal';
  return <span className="product-stock-gauge" data-level={level} title={'Định mức ít nhất ' + stockNumber.format(minStock)} aria-hidden="true">
    <span style={{ inlineSize: Math.max(0, Math.min(100, onHand / minStock * 25)) + '%' }} />
  </span>;
}

function ProductListPhoto({ id, name }: { id: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <ProductListPhotoFallback label="Không tải được ảnh" />
    : <img className="product-list-photo" src={productPhotoUrl(id)} alt={`Ảnh ${name}`}
        width={36} height={36} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

function ProductListPhotoFallback({ label }: { label: string }) {
  return <span className="product-list-photo product-list-photo-empty">
    <ProductPhotoIcon /><span className="sr-only">{label}</span>
  </span>;
}

function ProductStar() {
  return (
    <svg className="product-star" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6"
      strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9L12 3Z" />
    </svg>
  );
}
