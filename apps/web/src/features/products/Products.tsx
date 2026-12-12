import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ProductColumnsDialog } from './ProductColumnsDialog.js';
import { ProductCreateDialog } from './ProductCreateDialog.js';
import { ProductFilters, isStockFilter, isStockRange } from './ProductFilters.js';
import { ProductTable } from './ProductTable.js';
import { ProductToolbar } from './ProductToolbar.js';
import {
  catalogPageSizes, productCatalog, summarizeStock, type ProductCatalog, type ProductCopySource, type ProductFacetKey,
} from './product-catalog.js';
import { getProductColumns, productColumnsForDisplay, productColumnsKey } from './product-list-columns.js';
import './products.css';

type ProductsProps = {
  canWrite: boolean;
  canSeeLedger: boolean;
  canManageUnits?: boolean;
  catalog?: ProductCatalog;
  accountId?: string;
};

export function Products({ canWrite, canSeeLedger, canManageUnits = false, catalog = productCatalog, accountId }: ProductsProps) {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [hideDesktopFilters, setHideDesktopFilters] = useState(false);
  const [copyCount, setCopyCount] = useState(0);
  const [copyRequest, setCopyRequest] = useState<{ source: ProductCopySource; trigger: HTMLButtonElement } | null>(null);
  const filterId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const desktopToggleLabel = hideDesktopFilters ? 'Hiện bộ lọc' : 'Ẩn bộ lọc';
  const q = params.get('q') ?? '';
  const codeName = params.get('codeName') ?? '';
  const notes = params.get('notes') ?? '';
  const createdFrom = params.get('createdFrom') ?? '';
  const createdTo = params.get('createdTo') ?? '';
  const stockParam = params.get('stock');
  const stock = isStockFilter(stockParam) && catalog.previewFacets && !['all', 'in', 'out'].includes(stockParam)
    ? 'all' : isStockFilter(stockParam) ? stockParam : 'all';
  const stockFrom = params.get('stockFrom') ?? '';
  const stockTo = params.get('stockTo') ?? '';
  const rangeApplied = stock === 'range' && isStockRange(stockFrom, stockTo);
  const stockFilter = stock === 'range' && !rangeApplied ? 'all' : stock;
  const facets = (catalog.previewFacets ?? []).map(facet => {
    const value = params.get(facet.key) ?? '';
    return { ...facet, value: facet.options.some(option => option.value === value) ? value : '' };
  });
  const activeFacets = facets.filter(facet => facet.value);
  const unitStatus = params.get('unitStatus') === 'unassigned' ? 'unassigned' : undefined;
  const starredOnly = !catalog.previewFacets && params.get('starredOnly') === 'true';
  const listPage = catalog.listPage;
  const selectedSize = params.get('pageSize');
  const groupPageSize = catalogPageSizes.find(size => String(size) === selectedSize) ?? 20;
  const previewPageSize = listPageSizes.find(size => String(size) === selectedSize) ?? listPageSizes[0];
  const requestedPage = Number(params.get('page'));
  const validPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const previewRows = useQuery({
    queryKey: ['products', 'preview', q], enabled: !listPage, queryFn: () => catalog.list(q),
  });
  const catalogPage = useQuery({
    queryKey: ['products', accountId, 'grouped', q, stock, stockFrom, stockTo, unitStatus, codeName, notes, createdFrom, createdTo, starredOnly, validPage, groupPageSize],
    enabled: Boolean(listPage),
    queryFn: () => listPage!({
      q, page: validPage, pageSize: groupPageSize,
      ...(stockFilter !== 'all' ? { stock: stockFilter } : {}), ...(rangeApplied && stockFrom ? { stockFrom: Number(stockFrom) } : {}),
      ...(rangeApplied && stockTo ? { stockTo: Number(stockTo) } : {}), ...(unitStatus ? { unitStatus } : {}),
      ...(codeName ? { codeName } : {}), ...(notes ? { notes } : {}), ...(createdFrom ? { createdFrom } : {}), ...(createdTo ? { createdTo } : {}),
      ...(starredOnly ? { starredOnly: true as const } : {}),
    }),
  });
  const preferences = useQuery({
    queryKey: productColumnsKey(accountId), enabled: Boolean(accountId),
    refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: ({ signal }) => getProductColumns(signal),
  });
  const columns = productColumnsForDisplay(preferences.data);
  const products = listPage ? catalogPage : previewRows;
  const rows = listPage ? catalogPage.data?.items.flatMap(group => group.skus) : previewRows.data?.filter(product => {
    const stockMatches = stock === 'all' || (stock === 'out' ? product.onHand <= 0 : product.onHand > 0);
    return stockMatches && activeFacets.every(({ key, value }) => product[key] === value ||
      (key === 'expectedOut' && value === 'month' && product.expectedOut === 'week'));
  });
  const pageSize = listPage ? groupPageSize : previewPageSize;
  const total = listPage ? (catalogPage.data?.totalGroups ?? 0) : (rows?.length ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = catalogPage.data?.page ?? Math.min(validPage, pageCount);
  const offset = (page - 1) * pageSize;
  const visibleRows = listPage ? rows : rows?.slice(offset, offset + pageSize);
  const filtered = Boolean(q || unitStatus || stock !== 'all' || stockFrom || stockTo || codeName || notes || createdFrom || createdTo || activeFacets.length || starredOnly);
  const selectionScope = catalog.previewFacets ? (accountId ?? 'preview') : JSON.stringify([accountId ?? '', q.trim(), stock, stockFrom, stockTo, unitStatus ?? '', codeName.trim(), notes.trim(), createdFrom, createdTo, starredOnly, ...activeFacets.map(({ key, value }) => [key, value])]);
  const apiStockSummary = catalogPage.data?.stockSummary;
  const displayStockSummary = apiStockSummary ? {
    byUnit: new Map<string, { name: string; onHand: number | bigint }>(apiStockSummary.byUnit.map(unit => [unit.id, { name: unit.name, onHand: BigInt(unit.onHand) }])),
    unassigned: apiStockSummary.unassignedSkuCount,
    reserved: 0,
  } : rows && summarizeStock(rows);

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [params, page]);

  function changeFilters(values: Record<string, string>, replace = false) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      next.delete('page');
      return next;
    }, { replace });
  }

  function changeFilter(key: 'q' | 'stock' | 'unitStatus' | ProductFacetKey, value: string) {
    if (key === 'q') changeFilters({ q: value, codeName: '', notes: '' }, true);
    else changeFilters({ [key]: value });
  }

  function toggleStarred() {
    changeFilters({ starredOnly: starredOnly ? '' : 'true' });
  }

  function resetFilters() {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      ['q', 'stock', 'stockFrom', 'stockTo', 'unitStatus', 'codeName', 'notes', 'createdFrom', 'createdTo', 'starredOnly', 'page', ...facets.map(facet => facet.key)].forEach(key => next.delete(key));
      return next;
    });
  }

  function showCopyResult(kind: 'copy' | 'create') {
    if (kind === 'copy') setCopyCount(count => count + 1);
    resetFilters();
  }

  function changePage(nextPage: number) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (nextPage === 1) next.delete('page');
      else next.set('page', String(nextPage));
      return next;
    });
  }

  function changePageSize(size: number) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete('page');
      if (size === (listPage ? 20 : listPageSizes[0])) next.delete('pageSize');
      else next.set('pageSize', String(size));
      return next;
    });
  }

  return (
    <div className="products-page list-layout viewport-workspace" data-desktop-filters-hidden={hideDesktopFilters}>
      <header className="page-heading product-heading">
        <h1 ref={heading} tabIndex={-1}>Hàng hóa</h1>
        {catalog.previewFacets && <p className="product-preview-note">Dữ liệu mẫu</p>}
      </header>

      <ProductToolbar catalog={catalog} canWrite={canWrite} canManageUnits={canManageUnits} query={q} onSearch={value => changeFilter('q', value)}
        advanced={listPage ? { codeName, notes, onSearch: (codeName, notes) => changeFilters({ q: '', codeName, notes }) } : undefined}
        filterId={filterId} showFilters={showFilters} onToggleFilters={() => setShowFilters(open => !open)}
        onCreated={resetFilters}
        starredOnly={starredOnly} onToggleStarred={toggleStarred}
        columnsAction={accountId && <ProductColumnsDialog accountId={accountId} preferences={preferences} />} />
      {copyRequest && (
        <ProductCreateDialog catalog={catalog} copySource={copyRequest.source} canManageUnits={canManageUnits}
          startOpen onCreated={showCopyResult} onClosed={() => setCopyRequest(null)}
          launcher={{ restoreFocus: () => {
            if (copyRequest.trigger.isConnected) copyRequest.trigger.focus();
            else heading.current?.focus();
          } }} />
      )}

      <div className="list-filter-slot">
        <button type="button" className="button secondary list-desktop-filter-toggle"
          aria-label={desktopToggleLabel} title={desktopToggleLabel} aria-controls={filterId}
          aria-expanded={!hideDesktopFilters} onClick={() => setHideDesktopFilters(hidden => !hidden)}>
          <span className="list-filter-chevron" aria-hidden="true" />
        </button>
        <ProductFilters id={filterId} expanded={showFilters} stock={stock} stockFrom={stockFrom} stockTo={stockTo}
          facets={facets} filtered={filtered} onReset={resetFilters}
          createdDateFilter={listPage ? {
            from: createdFrom, to: createdTo, onChange: (createdFrom, createdTo) => changeFilters({ createdFrom, createdTo }),
          } : undefined}
          onStock={value => changeFilters({ stock: value === 'all' ? '' : value, stockFrom: '', stockTo: '' })}
          onStockRange={(from, to) => changeFilters({ stock: 'range', stockFrom: from, stockTo: to })}
          unitStatus={unitStatus} onUnitStatus={catalog.previewFacets ? undefined : value => changeFilter('unitStatus', value)}
          onFacet={changeFilter} />
      </div>

      <section className="product-results" aria-label="Danh sách hàng hóa">
        <div ref={scroller} className="table-scroll product-table-scroll" role="region"
          aria-label="Bảng hàng hóa có thể cuộn" tabIndex={0}>
          {products.isPending && <p className="product-list-message" role="status">Đang tải…</p>}
          {products.error && (
            <div className="product-list-message">
              <p className="status-error" role="alert">{products.error.message}</p>
              <button type="button" className="button secondary" onClick={() => void products.refetch()}>Thử lại</button>
            </div>
          )}
          {listPage && columns.includes('stock') && !!total && (
            <p className="product-list-message">{apiStockSummary
              ? 'Tổng tồn của tất cả SKU khớp bộ lọc.'
              : 'Tổng tồn trong bảng tính trên các SKU của trang hiện tại.'}</p>
          )}
          {rows?.length === 0 && <p className="product-list-message">Không có hàng hóa phù hợp.</p>}
          {copyCount > 0 && <p key={copyCount} className="product-list-message" role="status">Đã sao chép hàng hóa.</p>}
          <ProductTable rows={visibleRows ?? []} summary={displayStockSummary} catalog={catalog}
            canSeeLedger={canSeeLedger} canManageUnits={canManageUnits} canWrite={canWrite} preview={Boolean(catalog.previewFacets)}
            columns={columns} groups={catalogPage.data?.items}
            search={[q.trim(), codeName, notes, createdFrom, createdTo].some(Boolean)
              ? JSON.stringify([q.trim(), codeName, notes, createdFrom, createdTo, starredOnly]) : starredOnly ? 'starredOnly' : ''}
            selectionScope={selectionScope} accountId={accountId} starredOnly={starredOnly} onToggleStarred={toggleStarred}
            onCopyRequested={(source, trigger) => setCopyRequest({ source, trigger })} focusResults={() => heading.current?.focus()} />
        </div>
        {rows && (
          <ListPagination label="Phân trang hàng hóa" itemLabel="hàng hóa"
            page={page} pageCount={pageCount} pageSize={pageSize} total={total}
            pageSizes={listPage ? catalogPageSizes : listPageSizes} secondaryTotal={catalogPage.data?.totalSkus}
            onPage={changePage} onPageSize={changePageSize} />
        )}
      </section>
    </div>
  );
}
