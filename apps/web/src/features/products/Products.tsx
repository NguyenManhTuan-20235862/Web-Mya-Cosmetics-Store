import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ProductFilters, isStockFilter } from './ProductFilters.js';
import { ProductTable, summarizeStock } from './ProductTable.js';
import { ProductToolbar } from './ProductToolbar.js';
import { productCatalog, type ProductCatalog, type ProductFacetKey } from './product-catalog.js';
import './products.css';

type ProductsProps = {
  canWrite: boolean;
  canSeeLedger: boolean;
  canManageUnits?: boolean;
  catalog?: ProductCatalog;
};

export function Products({ canWrite, canSeeLedger, canManageUnits = false, catalog = productCatalog }: ProductsProps) {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [hideDesktopFilters, setHideDesktopFilters] = useState(false);
  const filterId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const desktopToggleLabel = hideDesktopFilters ? 'Hiện bộ lọc' : 'Ẩn bộ lọc';
  const q = params.get('q') ?? '';
  const stockParam = params.get('stock');
  const stock = isStockFilter(stockParam) ? stockParam : 'all';
  const facets = (catalog.previewFacets ?? []).map(facet => {
    const value = params.get(facet.key) ?? '';
    return { ...facet, value: facet.options.some(option => option.value === value) ? value : '' };
  });
  const activeFacets = facets.filter(facet => facet.value);
  const unitStatus = params.get('unitStatus') === 'unassigned' ? 'unassigned' : undefined;
  const products = useQuery({ queryKey: ['products', q, unitStatus], queryFn: () => catalog.list(q, unitStatus) });
  const rows = products.data?.filter(product => {
    const stockMatches = stock === 'all' || (stock === 'out' ? product.onHand === 0 : product.onHand > 0);
    return stockMatches && activeFacets.every(({ key, value }) => product[key] === value ||
      (key === 'expectedOut' && value === 'month' && product.expectedOut === 'week'));
  });
  const total = rows?.length ?? 0;
  const pageSize = listPageSizes.find(size => String(size) === params.get('pageSize')) ?? listPageSizes[0];
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, pageCount) : 1;
  const offset = (page - 1) * pageSize;
  const visibleRows = rows?.slice(offset, offset + pageSize);
  const filtered = Boolean(q || unitStatus || stock !== 'all' || activeFacets.length);
  const summary = rows && summarizeStock(rows);

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [params, page]);

  function changeFilter(key: 'q' | 'stock' | 'unitStatus' | ProductFacetKey, value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete('page');
      return next;
    }, { replace: key === 'q' });
  }

  function resetFilters() {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      ['q', 'stock', 'unitStatus', 'page', ...facets.map(facet => facet.key)].forEach(key => next.delete(key));
      return next;
    });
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
      if (size === listPageSizes[0]) next.delete('pageSize');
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
        filterId={filterId} showFilters={showFilters} onToggleFilters={() => setShowFilters(open => !open)}
        onCreated={resetFilters} />

      <div className="list-filter-slot">
        <button type="button" className="button secondary list-desktop-filter-toggle"
          aria-label={desktopToggleLabel} title={desktopToggleLabel} aria-controls={filterId}
          aria-expanded={!hideDesktopFilters} onClick={() => setHideDesktopFilters(hidden => !hidden)}>
          <span className="list-filter-chevron" aria-hidden="true" />
        </button>
        <ProductFilters id={filterId} expanded={showFilters} stock={stock}
          facets={facets} filtered={filtered} onReset={resetFilters}
          onStock={value => changeFilter('stock', value === 'all' ? '' : value)}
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
          {catalog.resultLimit && products.data?.length === catalog.resultLimit && (
            <p className="product-list-message">Tổng tồn chỉ tính trên tối đa {catalog.resultLimit} kết quả đã tải.</p>
          )}
          {rows?.length === 0 && <p className="product-list-message">Không có hàng hóa phù hợp.</p>}
          <ProductTable rows={visibleRows ?? []} summary={summary} catalog={catalog}
            canSeeLedger={canSeeLedger} canManageUnits={canManageUnits} preview={Boolean(catalog.previewFacets)}
            onAssigned={() => heading.current?.focus()} />
        </div>
        {rows && (
          <ListPagination label="Phân trang hàng hóa" itemLabel="hàng hóa"
            page={page} pageCount={pageCount} pageSize={pageSize} total={total}
            onPage={changePage} onPageSize={changePageSize} />
        )}
      </section>
    </div>
  );
}
