import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { GoodsSettingsLink } from '../attributes/GoodsSettingsNav.js';
import { WorkFilterButton } from '../../app/WorkSearch.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { ProductCreateDialog } from './ProductCreateDialog.js';
import type { ProductCatalog } from './product-catalog.js';

const sampleActions = [
  { label: 'Import file', icon: 'import', iconOnly: false },
  { label: 'Xuất file', icon: 'export', iconOnly: false },
  { label: 'Hiển thị cột', icon: 'columns', iconOnly: true },
  { label: 'Cài đặt', icon: 'settings', iconOnly: true },
  { label: 'Trợ giúp', icon: 'help', iconOnly: true },
] as const;

type ProductToolbarProps = {
  catalog: ProductCatalog;
  canCreate: boolean;
  canSeeSuppliers: boolean;
  canSeeSalePrice: boolean;
  canEditPrice: boolean;
  canManageUnits: boolean;
  query: string;
  onSearch: (query: string) => void;
  advanced?: { codeName: string; notes: string; onSearch: (codeName: string, notes: string) => void } | undefined;
  filterId: string;
  filterCount: number;
  showFilters: boolean;
  onToggleFilters: () => void;
  onCreated: () => void;
  starredOnly: boolean;
  onToggleStarred: () => void;
  columnsAction: ReactNode;
  exportAction?: ReactNode;
};

export function ProductToolbar({
  catalog, canCreate, canSeeSuppliers, canSeeSalePrice, canEditPrice, canManageUnits, query, onSearch, advanced, filterId, filterCount, showFilters, onToggleFilters, onCreated, columnsAction,
  starredOnly, onToggleStarred, exportAction,
}: ProductToolbarProps) {
  const preview = Boolean(catalog.previewFacets);
  const [panel, setPanel] = useState<'search' | 'create' | null>(null);
  const [draft, setDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const toolbar = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const searchPanelId = useId();
  const createPanelId = useId();
  const searchLabel = preview ? 'Theo mã, tên hàng' : 'Tìm theo mã, tên hoặc mã vạch';
  const advancedLabel = 'Theo mã, tên hàng';
  const notesLabel = 'Theo ghi chú, mô tả đặt hàng';

  useEffect(() => {
    if (!panel) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !toolbar.current?.contains(event.target)) setPanel(null);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [panel]);

  return (
    <div className={preview ? 'list-toolbar' : 'product-toolbar'} data-preview={preview} data-advanced={Boolean(advanced) || undefined} ref={toolbar} onKeyDown={event => {
      if (event.key !== 'Escape' || !panel) return;
      event.preventDefault();
      setPanel(null);
      (panel === 'search' ? searchButton : createButton).current?.focus();
    }}>
      {!preview && <WorkFilterButton open={showFilters} count={filterCount} controls={filterId} onToggle={onToggleFilters} />}
      <div className="list-search" data-advanced={Boolean(advanced) || undefined}>
        <label className="field list-search-field">
          <span className="sr-only">{searchLabel}</span>
          <ListToolbarIcon name="search" />
          <input type="search" placeholder={searchLabel} maxLength={100} value={query}
            onChange={event => {
              setPanel(null);
              onSearch(event.target.value);
            }} />
        </label>
        {(preview || advanced) && (
          <>
            <button type="button" ref={searchButton} className="list-advanced-toggle"
              aria-label="Tìm kiếm nâng cao" title="Tìm kiếm nâng cao"
              aria-controls={panel === 'search' ? searchPanelId : undefined} aria-expanded={panel === 'search'}
              onClick={() => {
                setDraft(advanced ? advanced.codeName || query : query);
                setNotesDraft(advanced?.notes ?? '');
                setPanel(panel === 'search' ? null : 'search');
              }}>
              <ListToolbarIcon name="sliders" />
            </button>
            {panel === 'search' && (
              <form id={searchPanelId} aria-label="Tìm kiếm nâng cao" className="list-toolbar-popover" onSubmit={event => {
                event.preventDefault();
                if (advanced) advanced.onSearch(draft.trim(), notesDraft.trim());
                else onSearch(draft.trim());
                setPanel(null);
                searchButton.current?.focus();
              }}>
                <div className="list-advanced-fields">
                  <label className="field">
                    <span className="sr-only">{advancedLabel}</span>
                    <input type="text" placeholder={advancedLabel} maxLength={100} value={draft} autoFocus
                      onChange={event => setDraft(event.target.value)} />
                  </label>
                  <label className="field">
                    <span className="sr-only">{advanced ? notesLabel : 'Theo ghi chú, mô tả đặt hàng'}</span>
                    <input type="text" placeholder={advanced ? notesLabel : 'Theo ghi chú, mô tả đặt hàng'}
                      maxLength={100} value={notesDraft} disabled={!advanced} onChange={event => setNotesDraft(event.target.value)} />
                  </label>
                </div>
                <div className="list-advanced-footer">
                  <button type="submit" className="button">Tìm kiếm</button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
      {preview ? <button type="button" className="button secondary list-filter-toggle" aria-controls={filterId}
        aria-expanded={showFilters} onClick={onToggleFilters}>Bộ lọc</button>
        : <button type="button" className="button secondary list-toolbar-icon-button product-favorite-filter"
          aria-label="Chỉ hiện SKU đã đánh sao" title="Chỉ hiện SKU đã đánh sao"
          aria-pressed={starredOnly} onClick={onToggleStarred}><ListToolbarIcon name="star" /></button>}
      {preview ? (
        <div className="list-toolbar-actions" role="group" aria-label="Thao tác hàng hóa">
          {canCreate && (
            <div className="product-create-menu">
              <button type="button" className="button" ref={createButton} aria-expanded={panel === 'create'}
                aria-controls={createPanelId} onClick={() => setPanel(panel === 'create' ? null : 'create')}>
                <ListToolbarIcon name="plus" /> Tạo mới <ListToolbarIcon name="chevron" />
              </button>
              <div id={createPanelId} className="list-toolbar-popover product-create-options" hidden={panel !== 'create'}>
                <ProductCreateDialog catalog={catalog} canManageUnits={canManageUnits} canSeeSalePrice={canSeeSalePrice}
                  canEditPrice={canEditPrice} onCreated={onCreated} launcher={{
                  button: <button type="button" className="button secondary" onClick={() => setPanel(null)}>Tạo hàng hóa</button>,
                  restoreFocus: () => createButton.current?.focus(),
                }} />
              </div>
            </div>
          )}
          {sampleActions.map(({ label, icon, iconOnly }) => (
            <button type="button" className={iconOnly ? 'button secondary list-toolbar-icon-button' : 'button secondary'}
              key={icon} aria-label={iconOnly ? label : undefined} title={label + ' (bản xem thử)'} disabled>
              <ListToolbarIcon name={icon} />{!iconOnly && label}
            </button>
          ))}
        </div>
      ) : (
        <div className="work-bar-actions">
          {canCreate && <ProductCreateDialog catalog={catalog} canSeeSuppliers={canSeeSuppliers} canManageUnits={canManageUnits} canSeeSalePrice={canSeeSalePrice}
            canEditPrice={canEditPrice} onCreated={onCreated} launcher={{
            button: <button type="button" ref={createButton} className="button secondary product-create"><ListToolbarIcon name="plus" /> Tạo mới</button>,
            restoreFocus: () => createButton.current?.focus(),
          }} />}
          {exportAction}
          {columnsAction}
          {canManageUnits && <GoodsSettingsLink />}
        </div>
      )}
    </div>
  );
}
