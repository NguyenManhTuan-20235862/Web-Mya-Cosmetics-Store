import {ForecastFilter,readForecastPreset,validForecastRange} from './ProductForecast.js';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkRetry } from '../../app/WorkSearch.js';
import { ProductCatalogExport } from './ProductCatalogExport.js';
import { ProductColumnsDialog } from './ProductColumnsDialog.js';
import { ProductCreateDialog } from './ProductCreateDialog.js';
import { ProductFilters, isStockFilter, isStockRange } from './ProductFilters.js';
import { ProductTable } from './ProductTable.js';
import { CategoryCreateButton } from './ProductInfoFields.js';
import { CatalogFilters, catalogFilterKeys } from './CatalogFilters.js';
import type { CatalogSelection, ProductCatalogQuery } from './product-catalog.js';
import { ProductToolbar } from './ProductToolbar.js';
import {
  catalogPageSizes, productCatalog, summarizeStock, type ProductCatalog, type ProductCopySource, type ProductFacetKey,
} from './product-catalog.js';
import { getProductColumns, productColumnsForDisplay, productColumnsKey } from './product-list-columns.js';
import './products.css';
import './product-list.css';

type ProductsProps = {
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canSeeSalePrice?: boolean;
  trialGoodsActions?: boolean;
  canEditPrice?: boolean;
  canSeeLedger?: boolean;
  canSeeReceipts?: boolean;
  canPrint?: boolean;
  canSeeInactive?: boolean;
  canSeeSuppliers?: boolean;
  /** Preview-only compatibility. Live routes pass explicit permission flags. */
  canWrite?: boolean;
  canManageUnits?: boolean;
  catalog?: ProductCatalog;
  accountId?: string;
};

export function Products({
  canCreate = false, canEdit = false, canDelete = false, canSeeSalePrice = false, trialGoodsActions = false, canEditPrice = false,
  canSeeLedger = false, canSeeReceipts = false, canSeeInactive = false, canSeeSuppliers = false, canWrite = false,
  canPrint = false,
  canManageUnits = false, catalog = productCatalog, accountId,
}: ProductsProps) {
  const preview = Boolean(catalog.previewFacets);
  const allowCreate = preview ? canWrite : canCreate;
  const allowEdit = preview ? canWrite : canEdit;
  const allowSalePrice = preview || canSeeSalePrice;
  const allowPriceEdit = preview || canEditPrice;
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(width >= 75rem)').matches);
  const [hideDesktopFilters, setHideDesktopFilters] = useState(false);
  const [copyCount, setCopyCount] = useState(0);
  const [businessMessage, setBusinessMessage] = useState('');
  const [copyRequest, setCopyRequest] = useState<{ source: ProductCopySource; trigger: HTMLButtonElement } | null>(null);
  const filterId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const desktopToggleLabel = hideDesktopFilters ? 'Hiện bộ lọc' : 'Ẩn bộ lọc';
  const q = params.get('q') ?? '';
  const inspect = params.get('inspect') ?? '';
  const codeName = params.get('codeName') ?? '';
  const notes = params.get('notes') ?? '';
  const createdFrom = params.get('createdFrom') ?? '';
  const createdTo = params.get('createdTo') ?? '';
  const forecastPreset = readForecastPreset(params.get('forecastPreset'));
  const forecastFrom=params.get('forecastFrom')??'';
  const forecastTo=params.get('forecastTo')??'';
  const customValid=validForecastRange(forecastFrom,forecastTo);
  const forecastActive=forecastPreset!=='all' && (forecastPreset!=='custom'||customValid);
  const stockParam = params.get('stock');
  const stock = isStockFilter(stockParam) && catalog.previewFacets && !['all', 'in', 'out'].includes(stockParam)
    ? 'all' : isStockFilter(stockParam) ? stockParam : 'all';
  const stockFrom = params.get('stockFrom') ?? '';
  const stockTo = params.get('stockTo') ?? '';
  const rangeApplied = stock === 'range' && isStockRange(stockFrom, stockTo);
  const stockFilter = stock === 'range' && !rangeApplied ? 'all' : stock;
  const listPage = catalog.listPage;
  const facets = (catalog.previewFacets ?? []).map(facet => {
    const value = params.get(facet.key) ?? '';
    return { ...facet, value: facet.options.some(option => option.value === value) ? value : '' };
  });
  const activeFacets = facets.filter(facet => facet.value);
  const rawUnitStatus = params.getAll('unitStatus');
  const unitStatus = listPage && canManageUnits && rawUnitStatus.length === 1 && rawUnitStatus[0] === 'unassigned' ? 'unassigned' : undefined;
  const rawBusinessStatus = params.getAll('businessStatus');
  const businessStatus = listPage && canSeeInactive && rawBusinessStatus.length === 1 &&
      ['active', 'inactive', 'all'].includes(rawBusinessStatus[0]!)
    ? rawBusinessStatus[0] as 'active' | 'inactive' | 'all' : undefined;
  const rawDirectSale = params.getAll('directSale');
  const directSale = listPage && rawDirectSale.length === 1 && ['yes', 'no'].includes(rawDirectSale[0]!)
    ? rawDirectSale[0] as 'yes' | 'no' : undefined;
  const starredOnly = !catalog.previewFacets && params.get('starredOnly') === 'true';
  const allowFilters = Boolean(listPage && !preview);
  const businessStatusForDisplay = businessStatus ?? (canManageUnits && unitStatus === 'unassigned' ? 'all' : 'active');
  const selectedFilters: CatalogSelection = {};
  if (allowFilters) {
    for (const key of catalogFilterKeys) {
      if (key === 'supplierId' && !canSeeSuppliers) continue;
      const values = params.getAll(key);
      if (values.length) selectedFilters[key] = values;
    }
  }
  useEffect(() => {
    if (!listPage) return;
    const businessValues = params.getAll('businessStatus');
    const directValues = params.getAll('directSale');
    const unitValues = params.getAll('unitStatus');
    const removeSupplier = !canSeeSuppliers && params.has('supplierId');
    const removeUnitStatus = params.has('unitStatus') && (
      !canManageUnits || unitValues.length !== 1 || unitValues[0] !== 'unassigned'
    );
    const removeBusinessStatus = params.has('businessStatus') && (
      !canSeeInactive || businessValues.length !== 1 || !['active', 'inactive', 'all'].includes(businessValues[0]!)
    );
    const removeDirectSale = params.has('directSale') && (
      directValues.length !== 1 || !['yes', 'no'].includes(directValues[0]!)
    );
    if (!removeSupplier && !removeUnitStatus && !removeBusinessStatus && !removeDirectSale) return;
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (removeSupplier) next.delete('supplierId');
      if (removeUnitStatus) next.delete('unitStatus');
      if (removeBusinessStatus) next.delete('businessStatus');
      if (removeDirectSale) next.delete('directSale');
      return next;
    }, { replace: true });
  }, [canManageUnits, canSeeSuppliers, canSeeInactive, listPage, params, setParams]);
  const hasSelection = Object.keys(selectedFilters).length > 0;
  const selectedSize = params.get('pageSize');
  const groupPageSize = catalogPageSizes.find(size => String(size) === selectedSize) ?? 20;
  const previewPageSize = listPageSizes.find(size => String(size) === selectedSize) ?? listPageSizes[0];
  const requestedPage = Number(params.get('page'));
  const validPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const previewRows = useQuery({
    queryKey: ['products', 'preview', q], enabled: !listPage, queryFn: () => catalog.list(q),
  });
  const preferences = useQuery({
    queryKey: productColumnsKey(accountId), enabled: Boolean(accountId),
    refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: ({ signal }) => getProductColumns(signal),
  });
  const preferenceColumns = productColumnsForDisplay(preferences.data, allowSalePrice, true, true);
  const includePrimaryImage = !preview && preferenceColumns.includes('image');
  const pageQuery:ProductCatalogQuery={
      q, page:validPage, pageSize:groupPageSize,
      ...(!preview && preferenceColumns.includes('expectedOut') ? {includeForecast:true as const}:{}),
      ...(!preview && forecastActive ? {forecastPreset,...(forecastPreset==='custom'?{forecastFrom,forecastTo}:{})}:{}),
      ...(allowFilters ? selectedFilters : {}),
      ...(stockFilter !== 'all' ? { stock: stockFilter } : {}), ...(rangeApplied && stockFrom ? { stockFrom: Number(stockFrom) } : {}),
      ...(rangeApplied && stockTo ? { stockTo: Number(stockTo) } : {}), ...(unitStatus ? { unitStatus } : {}),
      ...(businessStatus ? { businessStatus } : {}), ...(directSale ? { directSale } : {}),
      ...(codeName ? { codeName } : {}), ...(notes ? { notes } : {}), ...(createdFrom ? { createdFrom } : {}), ...(createdTo ? { createdTo } : {}),
      ...(starredOnly ? { starredOnly: true as const } : {}),
  };
  const catalogPage = useQuery({
    queryKey: ['products', accountId, 'grouped', pageQuery, allowFilters, includePrimaryImage],
    enabled: Boolean(listPage),
    queryFn: () => listPage!({...pageQuery,
      ...(allowFilters ? {includeFilters:true as const}:{}),
      ...(includePrimaryImage ? {includePrimaryImage:true as const}:{}),
    }),
  });
  const bulkPageQuery = catalogPage.data ? Object.fromEntries(Object.entries({...pageQuery,page:catalogPage.data.page})
    .map(([name,value])=>[name,Array.isArray(value)?value:String(value)])) : undefined;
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
  const filtered = Boolean(hasSelection || q || unitStatus || stock !== 'all' || stockFrom || stockTo || codeName || notes || createdFrom || createdTo || forecastActive || activeFacets.length || starredOnly || businessStatus || directSale);
  const selectionScope = catalog.previewFacets ? (accountId ?? 'preview') : JSON.stringify([accountId ?? '', q.trim(), stock, stockFrom, stockTo, unitStatus ?? '', businessStatus ?? '', directSale ?? '', codeName.trim(), notes.trim(), createdFrom, createdTo, forecastPreset, forecastFrom, forecastTo, starredOnly, selectedFilters]);
  const bookingAvailable = catalogPage.data?.bookingDemandAvailable === true;
  // Keep the last known answer while another page loads, so the filter keeps its draft and focus.
  const [forecastAvailable, setForecastAvailable] = useState(false);
  const loadedForecast = catalogPage.data && catalogPage.data.forecastAvailable === true;
  if (loadedForecast !== undefined && loadedForecast !== forecastAvailable) setForecastAvailable(loadedForecast);
  // Giữ danh mục lọc của lần tải trước để cột lọc không nhảy khi đổi điều kiện.
  const [filterOptions, setFilterOptions] = useState(catalogPage.data?.filterOptions);
  if (catalogPage.data?.filterOptions && catalogPage.data.filterOptions !== filterOptions) setFilterOptions(catalogPage.data.filterOptions);
  const hiddenForecastFilter = loadedForecast === false && ['forecastPreset', 'forecastFrom', 'forecastTo'].some(key => params.has(key));
  useEffect(() => {
    if (!hiddenForecastFilter) return;
    setParams(previous => {
      const next = new URLSearchParams(previous);
      ['forecastPreset', 'forecastFrom', 'forecastTo'].forEach(key => next.delete(key));
      return next;
    }, { replace: true });
  }, [hiddenForecastFilter, setParams]);
  const columns = productColumnsForDisplay(preferences.data, allowSalePrice, bookingAvailable, forecastAvailable);
  const apiStockSummary = catalogPage.data?.stockSummary;
  const displayStockSummary = apiStockSummary ? {
    byUnit: new Map<string, { name: string; onHand: number | bigint }>(apiStockSummary.byUnit.map(unit => [unit.id, { name: unit.name, onHand: BigInt(unit.onHand) }])),
    bookedByUnit: new Map(apiStockSummary.byUnit.flatMap(unit => unit.bookedQuantity === undefined ? [] : [[unit.id, { name: unit.name, quantity: BigInt(unit.bookedQuantity) }] as const])),
    unassigned: apiStockSummary.unassignedSkuCount,
    reserved: 0,
  } : rows && summarizeStock(rows);

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [params, page]);

  function changeFilters(values: Record<string, string | string[]>, replace = false) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        next.delete(key);
        if (Array.isArray(value)) value.forEach(id => next.append(key, id));
        else if (value) next.set(key, value);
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
      ['q', 'stock', 'stockFrom', 'stockTo', 'unitStatus', 'businessStatus', 'directSale', 'codeName', 'notes', 'createdFrom', 'createdTo', 'forecastPreset', 'forecastFrom', 'forecastTo', 'starredOnly', 'page', ...catalogFilterKeys, ...facets.map(facet => facet.key)].forEach(key => next.delete(key));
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

  const summaryNote = listPage && columns.includes('stock') && total ? apiStockSummary
    ? 'Tổng tồn của tất cả SKU khớp bộ lọc.' : 'Tổng tồn trong bảng tính trên các SKU của trang hiện tại.' : undefined;
  // Từ khóa và dấu sao đã thấy ngay trên thanh công cụ nên không tính vào số bộ lọc.
  const filterCount = Object.keys(selectedFilters).length + [stock !== 'all', unitStatus, businessStatus, directSale,
    createdFrom || createdTo, forecastActive].filter(Boolean).length;

  const filterPanel = (
        <ProductFilters id={filterId} expanded={preview ? showFilters : filtersOpen} stock={stock} stockFrom={stockFrom} stockTo={stockTo}
          facets={facets} filtered={filtered} onReset={resetFilters}
          createdDateFilter={listPage ? {
            from: createdFrom, to: createdTo, onChange: (createdFrom, createdTo) => changeFilters({ createdFrom, createdTo }),
          } : undefined}
          onStock={value => changeFilters({ stock: value === 'all' ? '' : value, stockFrom: '', stockTo: '' })}
          onStockRange={(from, to) => changeFilters({ stock: 'range', stockFrom: from, stockTo: to })}
          unitStatus={unitStatus} onUnitStatus={canManageUnits && listPage ? value => changeFilter('unitStatus', value) : undefined}
          businessStatus={businessStatusForDisplay} onBusinessStatus={canSeeInactive && listPage
            ? value => changeFilters({ businessStatus: value === 'active' && unitStatus !== 'unassigned' ? '' : value }) : undefined}
          directSale={directSale} onDirectSale={listPage ? value => changeFilters({ directSale: value }) : undefined}
          onFacet={changeFilter}
          category={allowFilters && filterOptions && <CatalogFilters keys={['categoryId']} options={filterOptions} selection={selectedFilters}
            action={canManageUnits && <CategoryCreateButton />} onApply={(key, values) => changeFilters({ [key]: values })} />}
          forecast={listPage && !preview && forecastAvailable && <ForecastFilter preset={forecastPreset} from={forecastFrom} to={forecastTo} onChange={(pre,from,to)=>changeFilters({forecastPreset:pre==='all'?'':pre,forecastFrom:from,forecastTo:to})} />}>
          {allowFilters && filterOptions && <CatalogFilters options={filterOptions} selection={selectedFilters}
            keys={catalogFilterKeys.filter(key => key !== 'categoryId' && (key !== 'supplierId' || canSeeSuppliers))}
            onApply={(key, values) => changeFilters({ [key]: values })} />}
        </ProductFilters>
  );
  const productTable = (
          <ProductTable trialGoodsActions={trialGoodsActions} initialExpandedId={inspect || undefined} canDelete={canDelete && !preview} onProductDeleted={sku=>setBusinessMessage('Đã xóa SKU '+sku+'.')} canSeeInactive={canSeeInactive} bulkPageQuery={bulkPageQuery} onBusinessStatusSaved={(quantity,active,skipped)=>{
            const message=quantity ? (active?'Đã mở bán lại ':'Đã ngừng kinh doanh ')+quantity+' SKU.' : 'Không có SKU nào đổi trạng thái.';
            setBusinessMessage(skipped===undefined ? message : message+' Bỏ qua '+skipped+' SKU đã đúng trạng thái.');
          }} rows={visibleRows ?? []} summaryNote={summaryNote} summary={displayStockSummary} catalog={catalog} forecastAvailable={forecastAvailable}
            canSeeLedger={canSeeLedger} canSeeReceipts={canSeeReceipts} canSeeSuppliers={canSeeSuppliers} canManageUnits={canManageUnits} canCreate={allowCreate} canEdit={allowEdit} canEditPrice={allowPriceEdit}
            canSeeSalePrice={allowSalePrice} canPrint={canPrint} preview={preview}
            columns={columns} groups={catalogPage.data?.items}
            search={hasSelection ? selectionScope : [q.trim(), stock !== 'all' ? stock : '', stockFrom, stockTo, unitStatus,
              codeName, notes, createdFrom, createdTo, forecastActive, businessStatus, directSale, starredOnly ? 'starredOnly' : ''].some(Boolean)
              ? JSON.stringify([q.trim(), stock, stockFrom, stockTo, unitStatus, codeName, notes, createdFrom, createdTo,
                forecastPreset, forecastFrom, forecastTo, businessStatus, directSale, starredOnly]) : ''}
            selectionScope={selectionScope} accountId={accountId} starredOnly={starredOnly} onToggleStarred={toggleStarred}
            onCopyRequested={(source, trigger) => setCopyRequest({ source, trigger })} focusResults={() => heading.current?.focus()} />
  );
  const pager = rows && (
          <ListPagination label="Phân trang hàng hóa" itemLabel="hàng hóa"
            page={page} pageCount={pageCount} pageSize={pageSize} total={total}
            pageSizes={listPage ? catalogPageSizes : listPageSizes} secondaryTotal={catalogPage.data?.totalSkus}
            onPage={changePage} onPageSize={changePageSize} />
  );
  const toolbar = (
      <ProductToolbar catalog={catalog} canSeeSuppliers={canSeeSuppliers} canCreate={allowCreate} canSeeSalePrice={allowSalePrice}
        canEditPrice={allowPriceEdit} canManageUnits={canManageUnits} query={q} onSearch={value => changeFilter('q', value)}
        advanced={listPage ? { codeName, notes, onSearch: (codeName, notes) => changeFilters({ q: '', codeName, notes }) } : undefined}
        filterCount={filterCount} filterId={filterId} showFilters={preview ? showFilters : filtersOpen}
        onToggleFilters={() => preview ? setShowFilters(open => !open) : setFiltersOpen(open => !open)}
        onCreated={resetFilters}
        starredOnly={starredOnly} onToggleStarred={toggleStarred}
        exportAction={trialGoodsActions && !preview && bulkPageQuery && <ProductCatalogExport filters={bulkPageQuery} />}
        columnsAction={accountId && <ProductColumnsDialog accountId={accountId} bookingAvailable={bookingAvailable} forecastAvailable={forecastAvailable} preferences={preferences} canSeeSalePrice={allowSalePrice} />} />
  );

  if (preview) return (
    <div className="products-page filter-page list-layout viewport-workspace" data-desktop-filters-hidden={hideDesktopFilters}>
      <header className="page-heading product-heading">
        <h1 ref={heading} tabIndex={-1}>Hàng hóa</h1>
        <p className="product-preview-note">Dữ liệu mẫu</p>
      </header>
      {toolbar}
      <div className="list-filter-slot">
        <button type="button" className="button secondary list-desktop-filter-toggle"
          aria-label={desktopToggleLabel} title={desktopToggleLabel} aria-controls={filterId}
          aria-expanded={!hideDesktopFilters} onClick={() => setHideDesktopFilters(hidden => !hidden)}>
          <span className="list-filter-chevron" aria-hidden="true" />
        </button>
        {filterPanel}
      </div>
      <section className="product-results" aria-label="Danh sách hàng hóa">
        <div ref={scroller} className="table-scroll product-table-scroll" role="region"
          aria-label="Bảng hàng hóa có thể cuộn" tabIndex={0}>
          {products.isPending && <p className="product-list-message" role="status">Đang tải…</p>}
          {products.error && <p className="product-list-message status-error" role="alert">{products.error.message}</p>}
          {rows?.length === 0 && <p className="product-list-message">Không tìm thấy hàng phù hợp.</p>}
          {productTable}
        </div>
        {pager}
      </section>
    </div>
  );

  return (
    <div className="products-page filter-page work-page">
      <header className="work-bar">
        <h1 ref={heading} tabIndex={-1}>Hàng hóa</h1>
        {toolbar}
      </header>
      {copyRequest && (
        <ProductCreateDialog catalog={catalog} canSeeSuppliers={canSeeSuppliers} copySource={copyRequest.source} canManageUnits={canManageUnits}
          canSeeSalePrice={allowSalePrice} canEditPrice={allowPriceEdit}
          startOpen onCreated={showCopyResult} onClosed={() => setCopyRequest(null)}
          launcher={{ restoreFocus: () => {
            if (copyRequest.trigger.isConnected) copyRequest.trigger.focus();
            else heading.current?.focus();
          } }} />
      )}

      <div className="work-body">
        {filterPanel}
        <button type="button" className="filter-handle" aria-label={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'} title={filtersOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
          aria-expanded={filtersOpen} aria-controls={filterId} data-active={!filtersOpen && filterCount > 0 || undefined}
          onClick={() => setFiltersOpen(open => !open)}><ListToolbarIcon name={filtersOpen ? 'chevronLeft' : 'chevronRight'} /></button>
        <section className="work-frame" aria-label="Danh sách hàng hóa">
          {copyCount > 0 && <p key={copyCount} className="work-notice" data-tone="success" role="status">Đã sao chép hàng hóa.</p>}
          {businessMessage && <p role="status" className="work-notice" data-tone="success">{businessMessage}</p>}
          <div ref={scroller} className="work-scroll" role="region" aria-label="Bảng hàng hóa có thể cuộn" tabIndex={0}>
            {products.isPending && <p className="work-state" role="status">Đang tải…</p>}
            {products.error && <WorkRetry onRetry={() => void products.refetch()}>{products.error.message}</WorkRetry>}
            {rows?.length === 0 && <p className="work-state">Không tìm thấy hàng phù hợp.</p>}
            {productTable}
          </div>
          {pager}
        </section>
      </div>
    </div>
  );
}
